// How many commits the Commit list reads when it is read again over the same view (refs
// moved): as far as the person can see or has picked, not as far as they once scrolled,
// when it may read that little at all, and whether a short answer lacks what they see.
// Pure: no herdr import (reread.test.mjs).
//
// There is no seam to join a new top onto the old rows below it: with commits of the same
// second, one commit added on top can reorder thousands below it under --date-order. So
// the list is read from the top again, and the rows past this count are let go; scrolling
// down reads them as the next batches.

// readsShort(read) → whether a read again may stop at rereadCount(depth, …) instead of as
// far as the list was read. read: what the screen sampled for this read.
//   fresh: a read from the top (false: the next batch, one batch on from the rows held).
//   moved: the read is the first of another view (a branch, a filter, an option changed).
//   rowsView, view: the view the rows held are of, and the view this read is of.
//   noMerges: No Merges is on. collapsed: Collapse Linear Branches is in effect.
//   searching: a Go to Hash search still reads on for the person.
// Only where each row is one commit git gave (No Merges and Collapse off) does a row number
// say how many commits to read; only over rows of the same view does depth say anything
// about the new answer; and a live search reads batches where it looks, not where the
// person is, so cutting at depth would let go of what it read.
export function readsShort({ fresh, moved, rowsView, view, noMerges, collapsed, searching }) {
  return fresh && !moved && rowsView === view && !noMerges && !collapsed && !searching;
}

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

// misses(keep, commits) → whether a read again's answer lacks a commit the person sees or
// uses, so it is read once more as far as the list was read.
//   keep: the hashes to find (a commit picked, the anchor, a row drawn), repeats allowed.
//   commits: git's answer, in its order.
// Nothing to keep misses nothing. Found by hash: where a commit was says nothing about where
// it is once commits land on top, and one gone from history (amended, its branch deleted)
// looks the same. Struck off as the answer is walked, so no set as big as the answer sits in
// the heap beside the rows and the answer; the walk ends once all are found.
export function misses(keep, commits) {
  const left = new Set(keep);
  if (!left.size) return false;
  for (const c of commits) if (left.delete(c.hash) && !left.size) return false;
  return true;
}
