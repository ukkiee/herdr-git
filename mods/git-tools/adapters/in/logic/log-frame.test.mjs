// bun log-frame.test.mjs: what the Log panel draws while it looks for the repository.
import assert from "node:assert/strict";
import { logFrame } from "./log-frame.js";

const repo = { root: "/r", on: null };

// The first frame of a new copy, and a folder moved to with nothing remembered: the
// columns, each with its skeleton, and nothing that acts on a repository.
assert.deepEqual(logFrame({ repo: null, notRepo: false, read: false }), { columns: true, waiting: true, empty: false });
// A panel's state before refresh ever ran has notRepo undefined.
assert.deepEqual(logFrame({ repo: null, read: false }), { columns: true, waiting: true, empty: false });

// A repository: found, or recalled for the folder moved to (read set by recall).
assert.deepEqual(logFrame({ repo, notRepo: false, read: true }), { columns: true, waiting: false, empty: false });
// Found, its first reads still going: the parts wait each in its own column.
assert.deepEqual(logFrame({ repo, notRepo: false, read: false }), { columns: true, waiting: false, empty: false });

// Not a repository: the panel's toolbar and the notice instead of the columns.
assert.deepEqual(logFrame({ repo: null, notRepo: true, read: true }), { columns: false, waiting: true, empty: true });

// git couldn't be reached on the first search: the columns stay, empty, under the strip.
assert.deepEqual(logFrame({ repo: null, notRepo: false, read: true }), { columns: true, waiting: true, empty: true });

console.log("log-frame: ok");
