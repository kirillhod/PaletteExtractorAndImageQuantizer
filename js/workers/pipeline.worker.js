// @ts-check
/// <reference lib="webworker" />

import { runPreview, exportStrip, exportReduced, exportIndexed } from '../core/pipeline.js';
import { computeQualityAsync } from '../core/metrics/index.js';
import { ERROR_CODES, appError, errorPayload } from '../core/errors.js';

/** @type {Set<number>} */
const cancelled = new Set();
/** @type {Set<number>} */
const pending = new Set();
/** @type {Promise<void>} */
let queue = Promise.resolve();

self.onmessage = (event) => {
  const message = /** @type {any} */ (event.data);
  if (!message || typeof message.type !== 'string') return;

  if (message.type === 'cancel') {
    // Only active or queued jobs can be cancelled; cancels for completed ids are ignored.
    if (pending.has(message.requestId)) cancelled.add(message.requestId);
    return;
  }

  pending.add(message.requestId);
  queue = queue.then(() => handleMessage(message)).catch(() => {});
};

/**
 * @param {any} message
 */
async function handleMessage(message) {
  const { requestId } = message;
  const shouldCancel = () => cancelled.has(requestId);
  try {
    if (shouldCancel()) return;
    if (message.type === 'process') {
      const stage = message.params?.mode === 'map' ? 'map' : 'extract';
      self.postMessage({ type: 'progress', requestId, stage, value: 0.15 });

      const image = {
        data: new Uint8ClampedArray(message.image.data),
        width: message.image.width,
        height: message.image.height,
      };
      const paletteImage = message.paletteImage
        ? {
            data: new Uint8ClampedArray(message.paletteImage.data),
            width: message.paletteImage.width,
            height: message.paletteImage.height,
          }
        : undefined;
      const result = await runPreview({
        image,
        paletteImage,
        params: { ...message.params, shouldCancel },
      });
      if (shouldCancel()) return;

      self.postMessage(
        {
          type: 'result',
          requestId,
          palette: result.palette,
          uniqueColors: result.uniqueColors,
          preview: {
            data: result.preview.data.buffer,
            width: result.preview.width,
            height: result.preview.height,
          },
          timings: result.timings,
        },
        [result.preview.data.buffer],
      );
      return;
    }

    if (message.type === 'export-strip') {
      self.postMessage({ type: 'progress', requestId, stage: 'strip', value: 0.3 });
      const result = await exportStrip({
        palette: message.palette,
        name: message.name,
        orientation: message.orientation,
        transparentIndex: message.transparentIndex,
        shouldCancel,
      });
      if (shouldCancel()) return;
      self.postMessage(
        {
          type: 'exported',
          requestId,
          files: result.files,
        },
        result.files.map((file) => file.data),
      );
      return;
    }

    if (message.type === 'export-indexed') {
      self.postMessage({ type: 'progress', requestId, stage: 'index', value: 0.25 });
      const image = {
        data: new Uint8ClampedArray(message.image.data),
        width: message.image.width,
        height: message.image.height,
      };
      const result = await exportIndexed({
        image,
        palette: message.palette,
        params: { ...message.params, shouldCancel },
        name: message.name,
      });
      if (shouldCancel()) return;
      self.postMessage(
        {
          type: 'exported',
          requestId,
          files: result.files,
        },
        result.files.map((file) => file.data),
      );
      return;
    }

    if (message.type === 'export-reduced') {
      self.postMessage({ type: 'progress', requestId, stage: 'encode', value: 0.2 });
      const image = {
        data: new Uint8ClampedArray(message.image.data),
        width: message.image.width,
        height: message.image.height,
      };
      const result = await exportReduced({
        image,
        palette: message.palette,
        params: { ...message.params, shouldCancel },
        name: message.name,
      });
      if (shouldCancel()) return;
      self.postMessage(
        {
          type: 'exported',
          requestId,
          palette: result.palette,
          timings: result.timings,
          files: result.files,
        },
        result.files.map((file) => file.data),
      );
      return;
    }

    if (message.type === 'qa') {
      if (shouldCancel()) return;
      const original = {
        data: new Uint8ClampedArray(message.original.data),
        width: message.width,
        height: message.height,
      };
      const mapped = {
        data: new Uint8ClampedArray(message.mapped.data),
        width: message.width,
        height: message.height,
      };
      const result = await computeQualityAsync({
        original,
        mapped,
        width: message.width,
        height: message.height,
        checkpoint: async () => {
          await new Promise((resolve) => setTimeout(resolve, 0));
          if (shouldCancel()) throw new Error('cancelled');
        },
      });
      if (shouldCancel()) return;
      self.postMessage(
        {
          type: 'quality',
          requestId,
          result: {
            deltaE00Mean: result.deltaE00Mean,
            deltaE00P95: result.deltaE00P95,
            deltaE00Max: result.deltaE00Max,
            pixels: result.pixels,
            worstPixels: result.worstPixels,
            errorMap: {
              data: result.errorMap.data.buffer,
              width: result.errorMap.width,
              height: result.errorMap.height,
            },
          },
        },
        [result.errorMap.data.buffer],
      );
      return;
    }

    throw appError(
      ERROR_CODES.INVALID_PARAMS,
      `unknown worker message: ${message.type}`,
    );
  } catch (error) {
    if (shouldCancel()) return;
    self.postMessage({
      type: 'error',
      requestId,
      ...errorPayload(error),
    });
  } finally {
    cancelled.delete(requestId);
    pending.delete(requestId);
  }
}
