// bun log-frame.test.mjs: what the Log panel draws while it looks for the repository.
import assert from "node:assert/strict";
import { logFrame, inRepo } from "./log-frame.js";

const repo = { root: "/r", on: null };

// The first frame of a new copy, and a folder moved to with nothing remembered: the
// columns, each with its skeleton, and nothing that acts on a repository.
assert.deepEqual(logFrame({ repo: null, notRepo: false, read: false }), { columns: true, waiting: true, empty: false, moved: false });
// A panel's state before refresh ever ran has notRepo undefined.
assert.deepEqual(logFrame({ repo: null, read: false }), { columns: true, waiting: true, empty: false, moved: false });

// A repository: found, or recalled for the folder moved to (read set by recall).
assert.deepEqual(logFrame({ repo, notRepo: false, read: true }), { columns: true, waiting: false, empty: false, moved: false });
// Found, its first reads still going: the parts wait each in its own column.
assert.deepEqual(logFrame({ repo, notRepo: false, read: false }), { columns: true, waiting: false, empty: false, moved: false });

// Not a repository: the panel's toolbar and the notice instead of the columns.
assert.deepEqual(logFrame({ repo: null, notRepo: true, read: true }), { columns: false, waiting: true, empty: true, moved: false });

// git couldn't be reached on the first search: the columns stay, empty, under the strip.
assert.deepEqual(logFrame({ repo: null, notRepo: false, read: true }), { columns: true, waiting: true, empty: true, moved: false });

// The first frame after a move, before refresh takes it up: whatever the panel holds is the
// folder left's, so the columns wait with their skeletons, a repository or not.
for (const state of [{ repo, notRepo: false, read: true }, { repo: null, notRepo: true, read: true }, { repo: null, notRepo: false, read: true }]) {
  assert.deepEqual(logFrame({ ...state, moved: true }), { columns: true, waiting: true, empty: false, moved: true });
}

// A cd inside the repository shown is no move; beside it, above it, on another machine or
// with no repository shown it is.
assert.equal(inRepo({ folder: "/r", on: null }, repo), true);
assert.equal(inRepo({ folder: "/r/src/deep", on: null }, repo), true);
assert.equal(inRepo({ folder: "/r/src", on: undefined }, repo), true);
assert.equal(inRepo({ folder: "/r/src", on: null }, { root: "/r/", on: null }), true);
assert.equal(inRepo({ folder: "/rr", on: null }, repo), false);
assert.equal(inRepo({ folder: "/", on: null }, repo), false);
assert.equal(inRepo({ folder: "/r/src", on: "box" }, repo), false);
assert.equal(inRepo({ folder: "/r/src", on: "box" }, { root: "/r", on: "box" }), true);
assert.equal(inRepo({ folder: "/r/src", on: null }, null), false);
assert.equal(inRepo({ folder: null, on: null }, repo), false);

console.log("log-frame: ok");
