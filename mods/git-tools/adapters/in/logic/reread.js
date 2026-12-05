// How many commits the Commit list reads when it is read again over the same view (refs
// moved): as far as the person can see or has picked, not as far as they once scrolled.
// Pure: no herdr import (reread.test.mjs).
//
// There is no seam to join a new top onto the old rows below it: with commits of the same
// second, one commit added on top can reorder thousands below it under --date-order. So
// the list is read from the top again, and the rows past this count are let go; scrolling
// down reads them as the next batches.

// rereadCount(depth, held, seen, batch) → git's --max-count for the read again.
//   depth: how many rows, from the top, must be rows again (Infinity: all of them).
//   held: how many rows the list holds, each one commit git gave (no merges dropped, no
//   branches collapsed); seen: how many commits git gave the list so far.
//   batch: the size of one batch.
// Whole batches down to depth, so the next batch goes on from a batch's end as on a first
// read. A depth that reaches every row held reads as far as the list was read (whole
// batches of seen, at least one), and no count goes past that.
export function rereadCount(depth, held, seen, batch) {
  const all = Math.max(batch, Math.ceil(seen / batch) * batch);
  if (depth >= held) return all;
  return Math.min(all, Math.max(batch, Math.ceil(depth / batch) * batch));
}
