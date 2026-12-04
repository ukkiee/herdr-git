// How many commits the Commit list reads when it is read again over itself (refs moved):
// as far as the person can see or has picked, not as far as they once scrolled. Pure: no
// herdr import (reread.test.mjs).
//
// There is no seam to join a new top onto the old rows below it: with commits of the same
// second, one commit added on top can reorder thousands below it under --date-order. So
// the list is read from the top again, and the rows past what this count reaches are let
// go; scrolling down reads them as the next batches.

// rereadCount(ends, need, batch) → git's --max-count for the read again.
//   ends: [shown, seen] after each batch added, in order: how many commits the list held
//   and how many git had given by then (they differ under No Merges, which drops merges
//   after git gives them; see git-log.js readLog's read).
//   need: how many of the commits held, from the top, must be in the list again; past the
//   last one shown (Infinity), every batch read, also those below it that showed nothing.
//   batch: the size of one batch.
// Whole batches, so the next batch goes on from a batch's end as it does on a first read;
// at least one; never more than git had given (a list read to its end stays read to it).
export function rereadCount(ends, need, batch) {
  if (!ends.length) return batch;
  const end = ends.find(([shown]) => shown >= need) ?? ends[ends.length - 1];
  return Math.max(batch, Math.ceil(end[1] / batch) * batch);
}
