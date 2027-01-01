// @ts-check
/**
 * Helpers for long-running core loops that yield between fixed-size chunks. A generator
 * expresses the work once: the sync driver ignores yields for the plain API, while the
 * async driver awaits a checkpoint (event-loop yield plus cancellation check) on each
 * yield.
 */
export const CHECKPOINT_ROWS = 64;

/**
 * @template T
 * @param {Generator<unknown, T, unknown>} iterator
 * @returns {T}
 */
export function runSync(iterator) {
  let step = iterator.next();
  while (!step.done) step = iterator.next();
  return step.value;
}

/**
 * @template T
 * @param {Generator<unknown, T, unknown>} iterator
 * @param {(() => void|Promise<void>)|undefined} checkpoint
 * @returns {Promise<T>}
 */
export async function runAsync(iterator, checkpoint) {
  if (!checkpoint) return runSync(iterator);
  let step = iterator.next();
  while (!step.done) {
    await checkpoint();
    step = iterator.next();
  }
  return step.value;
}
