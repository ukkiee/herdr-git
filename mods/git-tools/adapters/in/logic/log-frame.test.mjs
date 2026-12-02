// bun log-frame.test.mjs: what the Log panel draws while it looks for the repository.
import assert from "node:assert/strict";
import { logFrame, inRepo } from "./log-frame.js";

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

// Inside the repository shown: its root or below it, on the same machine; beside it, above
// it, on another machine or with no repository shown it is not.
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

// Windows: git writes / where the terminal writes \, and either may name the drive in the
// other case; a share (\\server\share) the same. Beside the root it is still a move, and
// a POSIX path keeps its case.
const win = { root: "C:/work/repo", on: null };
assert.equal(inRepo({ folder: "C:\\work\\repo\\src", on: null }, win), true);
assert.equal(inRepo({ folder: "c:\\Work\\Repo", on: null }, win), true);
assert.equal(inRepo({ folder: "C:\\work\\repo2", on: null }, win), false);
assert.equal(inRepo({ folder: "\\\\server\\share\\repo\\src", on: null }, { root: "//server/share/repo", on: null }), true);
assert.equal(inRepo({ folder: "C:\\", on: null }, { root: "C:/", on: null }), true);
assert.equal(inRepo({ folder: "/R/src", on: null }, repo), false);
assert.equal(inRepo({ folder: "//Server/Share/repo/src", on: null }, { root: "//server/share/repo", on: null }), true);

console.log("log-frame: ok");
