// bun reread.test.mjs: how far the Commit list reads when read again over itself.
import assert from "node:assert/strict";
import { readsShort, rereadCount } from "./reread.js";

const B = 1000;

assert.equal(rereadCount(0, 0, B), B, "nothing read yet: one batch");
assert.equal(rereadCount(91, 10000, B), B, "the top in view (30 rows and 60 below): one batch, not the ten read");
assert.equal(rereadCount(1000, 10000, B), B, "down to the first batch's last row: that batch");
assert.equal(rereadCount(1001, 10000, B), 2 * B, "one row past it: the batch that holds it");
assert.equal(rereadCount(9500, 10000, B), 10 * B, "a commit picked deep down: every batch to it");
assert.equal(rereadCount(10000, 10000, B), 10 * B, "every row read: as far as the list was read");
assert.equal(rereadCount(Infinity, 3000, B), 3 * B, "all of them: as far as the list was read");
assert.equal(rereadCount(1400, 1400, B), 2 * B, "a list read to its end in a short batch: rounded up to whole batches");
assert.equal(rereadCount(1200, 1400, B), 2 * B, "short of the end: never past whole batches of what git gave");
// 1,000 rows held after a read again kept one batch of the three read: 950 + 31 drawn + 60
// below is 1,041 rows, two batches, within the three read before.
assert.equal(rereadCount(1041, 3000, B), 2 * B, "past the rows held, within the deepest read: to depth, not to the deepest");
assert.equal(rereadCount(1041, 1000, B), B, "past every row git ever gave: no further than that");

// A read again over rows of the same view, each row one commit git gave, no search reading
// on: the one case that may stop short. Each condition turned alone makes it read as far as
// the list was read.
const SHORT = { fresh: true, moved: false, rowsView: "main", view: "main", noMerges: false, collapsed: false, searching: false };
assert.equal(readsShort(SHORT), true, "refs moved under the same view: short");
assert.equal(readsShort({ ...SHORT, fresh: false }), false, "the next batch: not a read again");
assert.equal(readsShort({ ...SHORT, moved: true }), false, "the first read of another view: as far as the list was read");
assert.equal(readsShort({ ...SHORT, rowsView: "dev" }), false, "rows held of another view than the one read: as far as the list was read");
assert.equal(readsShort({ ...SHORT, rowsView: null }), false, "no rows of any view held yet: as far as the list was read");
assert.equal(readsShort({ ...SHORT, noMerges: true }), false, "No Merges: git skips merges a row number does not count");
assert.equal(readsShort({ ...SHORT, collapsed: true }), false, "Collapse Linear Branches: a row stands for more than one commit");
assert.equal(readsShort({ ...SHORT, searching: true }), false, "a live Go to Hash search: its batches are where it looks");

console.log("reread: ok");
