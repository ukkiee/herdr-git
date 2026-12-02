// bun log-frame.test.mjs: what the Log panel draws while it looks for the repository.
import assert from "node:assert/strict";
import { logFrame, inRepo, sameRoot } from "./log-frame.js";

const repo = { root: "/r", on: null };

// The first frame of a new copy, and a folder moved to with nothing remembered: the
// columns, each with its skeleton, and nothing that acts on a repository.
assert.deepEqual(logFrame({ repo: null, notRepo: false, read: false }), { columns: true, waiting: true, empty: false, moved: false, checking: false });
// A panel's state before refresh ever ran has notRepo undefined.
assert.deepEqual(logFrame({ repo: null, read: false }), { columns: true, waiting: true, empty: false, moved: false, checking: false });

// A repository: found, or recalled for the folder moved to (read set by recall).
assert.deepEqual(logFrame({ repo, notRepo: false, read: true }), { columns: true, waiting: false, empty: false, moved: false, checking: false });
// Found, its first reads still going: the parts wait each in its own column.
assert.deepEqual(logFrame({ repo, notRepo: false, read: false }), { columns: true, waiting: false, empty: false, moved: false, checking: false });

// A cd inside it not looked up yet: the rows stay, nothing writes. Only with a repository
// and no move: a move waits, and so does a folder with none.
assert.deepEqual(logFrame({ repo, notRepo: false, read: true, checking: true }), { columns: true, waiting: false, empty: false, moved: false, checking: true });
assert.equal(logFrame({ repo, notRepo: false, read: true, moved: true, checking: true }).checking, false);
assert.equal(logFrame({ repo: null, notRepo: false, read: false, checking: true }).checking, false);

// Not a repository: the panel's toolbar and the notice instead of the columns.
assert.deepEqual(logFrame({ repo: null, notRepo: true, read: true }), { columns: false, waiting: true, empty: true, moved: false, checking: false });

// git couldn't be reached on the first search: the columns stay, empty, under the strip.
assert.deepEqual(logFrame({ repo: null, notRepo: false, read: true }), { columns: true, waiting: true, empty: true, moved: false, checking: false });

// The first frame after a move, before refresh takes it up: whatever the panel holds is the
// folder left's, so the columns wait with their skeletons, a repository or not.
for (const state of [{ repo, notRepo: false, read: true }, { repo: null, notRepo: true, read: true }, { repo: null, notRepo: false, read: true }]) {
  assert.deepEqual(logFrame({ ...state, moved: true }), { columns: true, waiting: true, empty: false, moved: true, checking: false });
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

// sameRoot: git's answer for a folder against the repository drawn, by inRepo's rule: one
// in another case or with / for \ on Windows (a share written // on both sides too) is the
// same repository; elsewhere a case apart is another, as is another machine.
assert.equal(sameRoot({ root: "C:/Work/Repo", on: null }, { root: "c:/work/repo", on: null }), true);
assert.equal(sameRoot({ root: "//Server/Share/repo", on: null }, { root: "//server/share/repo", on: null }), true);
assert.equal(sameRoot({ root: "/r/", on: null }, { root: "/r", on: undefined }), true);
assert.equal(sameRoot({ root: "/r", on: null }, { root: "/R", on: null }), false);
assert.equal(sameRoot({ root: "/r", on: "box" }, { root: "/r", on: null }), false);
assert.equal(sameRoot(null, { root: "/r", on: null }), false);

console.log("log-frame: ok");
