// bun reread.test.mjs: how far the Commit list reads when read again over itself.
import assert from "node:assert/strict";
import { readsShort, rereadCount, misses } from "./reread.js";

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

// Whether an answer lacks a commit kept (a row drawn, a pick, the anchor), by hash.
const answer = Array.from({ length: 1000 }, (_, i) => ({ hash: `h${i}` }));
const top31 = answer.slice(0, 31).map((c) => c.hash);
assert.equal(misses([], answer), false, "nothing to keep: nothing missed");
assert.equal(misses([], []), false, "nothing to keep, an empty answer: nothing missed");
assert.equal(misses([...top31, "h5"], answer), false, "every row drawn and the pick in the answer: nothing missed");
assert.equal(misses(["h7", "h7"], answer.slice(7, 8)), false, "a hash kept twice (picked and drawn) found once: nothing missed");
assert.equal(misses(top31, answer.slice(1)), true, "the top row not in the answer: missed");
assert.equal(misses([...top31, "h2500"], answer), true, "a commit picked past the answer: missed");
assert.equal(misses(["h0"], []), true, "an empty answer: what is kept is missed");
// Found among git's first commits, the walk ends there.
let reads = 0;
const counted = new Proxy(answer, {
  get(t, k, self) {
    if (typeof k === "string" && /^\d+$/.test(k)) reads++;
    return Reflect.get(t, k, self);
  },
});
assert.equal(misses([...top31, "h5"], counted), false, "31 rows drawn at the top: nothing missed");
assert.ok(reads <= 31, `31 rows drawn at the top: the answer walked no further, ${reads} commits read`);

console.log("reread: ok");
