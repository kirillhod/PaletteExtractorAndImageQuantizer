// @ts-check
import { clampCanvasZoom } from './zoom.js';

/**
 * Keep the image point under the frame center fixed when the frame changes size
 * without a refit. Half of the size delta moves the old offsets with the center,
 * so a panel opening or closing does not push the image off-center.
 *
 * @param {{ offsetX:number, offsetY:number }} offsets
 * @param {{ width:number, height:number }} size
 * @param {{ width:number, height:number }} previous
 * @returns {{ offsetX:number, offsetY:number }}
 */
export function recenterOffsets(offsets, size, previous) {
  return {
    offsetX: offsets.offsetX + (size.width - previous.width) / 2,
    offsetY: offsets.offsetY + (size.height - previous.height) / 2,
  };
}

/**
 * Keep the same image region on screen when the working image changes resolution, for
 * example when **Resize output** is toggled or its width is edited. `scale` is CSS pixels
 * per working-image pixel, so the visible framing is `scale * imageWidth`; a working image
 * at half resolution must therefore be drawn at twice the scale. The image point under the
 * old frame center stays under the new frame center.
 *
 * @param {{ scale:number, offsetX:number, offsetY:number }} view
 * @param {{ width:number, height:number }} previousImage
 * @param {{ width:number, height:number }} nextImage
 * @param {{ width:number, height:number }} frame
 * @param {{ width:number, height:number }} previousFrame
 * @returns {{ scale:number, offsetX:number, offsetY:number }}
 */
export function mapViewToImage(view, previousImage, nextImage, frame, previousFrame) {
  const { scale, offsetX, offsetY } = view;
  if (
    !Number.isFinite(scale) ||
    scale <= 0 ||
    previousImage.width <= 0 ||
    previousImage.height <= 0 ||
    nextImage.width <= 0 ||
    nextImage.height <= 0 ||
    frame.width <= 0 ||
    frame.height <= 0 ||
    previousFrame.width <= 0 ||
    previousFrame.height <= 0
  ) {
    return { scale, offsetX, offsetY };
  }

  const centerU = (previousFrame.width / 2 - offsetX) / (scale * previousImage.width);
  const centerV = (previousFrame.height / 2 - offsetY) / (scale * previousImage.height);
  const nextScale = clampCanvasZoom(scale * (previousImage.width / nextImage.width));
  return {
    scale: nextScale,
    offsetX: frame.width / 2 - centerU * nextImage.width * nextScale,
    offsetY: frame.height / 2 - centerV * nextImage.height * nextScale,
  };
}
