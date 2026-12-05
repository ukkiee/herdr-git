// How many commits the Commit list reads when it is read again over the same view (refs
// moved): as far as the person can see or has picked, not as far as they once scrolled.
// Pure: no herdr import (reread.test.mjs).
//
// There is no seam to join a new top onto the old rows below it: with commits of the same
// second, one commit added on top can reorder thousands below it under --date-order. So
// the list is read from the top again, and the rows past this count are let go; scrolling
// down reads them as the next batches.

// rereadCount(depth, deepest, batch) → git's --max-count for the read again.
//   depth: how many rows, from the top, must be rows again (Infinity: all of them).
//   deepest: the most commits git gave the list in this view, the rows held now or a
//   deeper read before a read again kept fewer.
//   batch: the size of one batch.
// Whole batches down to depth, at least one, so the next batch goes on from a batch's end
// as on a first read; never past whole batches of deepest, the most a list read again
// reads. A depth past the rows held but within deepest reads to depth, not to deepest:
// the rows past it would be let go again by the next read again.
export function rereadCount(depth, deepest, batch) {
  const all = Math.max(batch, Math.ceil(deepest / batch) * batch);
  return Math.min(all, Math.max(batch, Math.ceil(depth / batch) * batch));
}
