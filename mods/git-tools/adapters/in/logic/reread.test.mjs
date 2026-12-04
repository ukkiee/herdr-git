// bun reread.test.mjs: how far the Commit list reads when read again over itself.
import assert from "node:assert/strict";
import { rereadCount } from "./reread.js";

const B = 1000;
// Ten whole batches, each commit shown: ends at 1,000, 2,000, … 10,000.
const whole = Array.from({ length: 10 }, (_, i) => [(i + 1) * B, (i + 1) * B]);

assert.equal(rereadCount([], 0, B), B, "nothing read yet: one batch");
assert.equal(rereadCount(whole, 0, B), B, "nothing needed: still one batch");
assert.equal(rereadCount(whole, 61, B), B, "the top in view: one batch, not the ten read");
assert.equal(rereadCount(whole, 1000, B), B, "the first batch's last commit: that batch");
assert.equal(rereadCount(whole, 1001, B), 2 * B, "one commit past it: the batch that holds it");
assert.equal(rereadCount(whole, 9500, B), 10 * B, "a commit picked deep down: every batch to it");
assert.equal(rereadCount(whole, 20000, B), 10 * B, "never past what git gave");

// No Merges: git gave 1,000 a batch, the list shows fewer (merges dropped). A commit shown
// as the 950th is in git's second batch when the first showed 900.
const merges = [[900, 1000], [1800, 2000], [2650, 2650]];
assert.equal(rereadCount(merges, 900, B), B, "No Merges: within the first batch shown");
assert.equal(rereadCount(merges, 950, B), 2 * B, "No Merges: the batch git gave it in, by what git gave");
assert.equal(rereadCount(merges, 2650, B), 3 * B, "No Merges: the last, short batch rounds up to whole batches");

// A list read to its end in a short last batch: read again to that batch's whole size, so
// the commits git gave then (and any new ones) are all there.
assert.equal(rereadCount([[1000, 1000], [1400, 1400]], 1400, B), 2 * B, "a short last batch: rounded up");

console.log("reread: ok");
