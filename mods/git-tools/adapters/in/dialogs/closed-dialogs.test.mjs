// bun closed-dialogs.test.mjs: what a closed dialog keeps. A closed copy's screen stays in
// memory for good (let-go.js), so the VCS popup, Merge Revisions and the two patch dialogs give
// up the big values they read when they close, also those of a read that answers after the
// close, and still draw. Each reads a real repository (git runs; Herdr's modules are stood
// in, as push-shown.test.mjs does) and is closed the way main.js closes a copy: the screen's
// close, then letGo. What is kept is found by walking the screen's fields for a name only the
// repository's big lists hold.
import "../../../../../tools/test-env.mjs";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

if (typeof Bun === "undefined") {
  console.log("skip: the stand-ins for Herdr's modules need bun");
  process.exit(0);
}

const here = dirname(fileURLToPath(import.meta.url));
const MOD = join(here, "../../..");

const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_ASKPASS: "", SSH_ASKPASS: "" };
const exec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd, env, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
    if (err && typeof err.code !== "number") return reject(err);
    resolve({ code: err ? err.code : 0, stdout, stderr });
  });
});
const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" });

const ANY = new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? (hint) => (hint === "number" ? 0 : "") : k === "then" ? undefined : k === Symbol.iterator ? function* () {} : ANY),
  apply: () => ANY,
  construct: () => ANY,
});
const element = () => {
  const self = new Proxy({}, {
    get(_t, k) {
      if (k === "then" || typeof k === "symbol") return undefined;
      if (k === "when") return (on, fn) => (on ? fn(self) : self);
      return () => self;
    },
  });
  return self;
};
const FAKES = {
  "gpui-kit": { div: element, svg: element, image: element, list: element, View: class {} },
  "gpui-base": { h_flex: element, v_flex: element },
  herdr: {
    exec, theme: () => new Proxy({}, { get: () => "#808080" }), settings: () => ({}), shared: () => null, setShared: () => {},
    spaces: () => [], panes: () => [], focused: () => null, layout: () => null, notify: () => {},
    openOverlay: () => {}, closeOverlay: () => {}, appHome: () => tmpdir(), home: async () => tmpdir(),
    readTextFile: async (path) => readFileSync(path, "utf8"),
  },
};
const imported = {};
for (const path of readdirSync(MOD, { recursive: true }).filter((p) => p.endsWith(".js") && !p.startsWith("icons/"))) {
  for (const m of readFileSync(join(MOD, path), "utf8").matchAll(/import \{([^}]+)\} from "(gpui-kit|gpui-base|herdr)"/g)) {
    for (const name of m[1].split(",").map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean)) (imported[m[2]] ??= new Set()).add(name);
  }
}
Bun.plugin({
  setup(build) {
    for (const [spec, names] of Object.entries(imported)) {
      build.module(spec, () => ({ loader: "object", exports: Object.fromEntries([...names].map((n) => [n, FAKES[spec]?.[n] ?? ANY])) }));
    }
  },
});

const { default: VcsPopup } = await import("./view-vcs-popup.js");
const { default: MergeRevisions } = await import("./view-merge-revisions.js");
const { default: CreatePatch } = await import("./view-create-patch.js");
const { default: ApplyPatch } = await import("./view-apply-patch.js");
const { letGo } = await import("../logic/let-go.js");
const { translator } = await import("../../../core/i18n/i18n.js");

// The host's context: tasks run when a check settles them, timers never.
let tasks = [];
let clipboard = "";
const cx = new Proxy({}, {
  get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(cx)); return ANY; }
    : k === "notify" ? () => {} : k === "read_from_clipboard" ? () => clipboard : k === "then" ? undefined : ANY),
});
async function settle() { while (tasks.length) { const now = tasks; tasks = []; await Promise.all(now); } }

function open(Screen, props) {
  const view = new Screen();
  view.bus = ANY; view.locks = { holder: () => null };
  view.lang = "en"; view.t = translator("en");
  view.init({ overlay: "o", ...props }, cx);
  return view;
}
// As main.js closes a copy: the screen's own close, then letGo.
async function shut(view) {
  await view.close?.(cx);
  letGo(view);
}
// Whether any string reachable from the screen's fields (objects, arrays, Maps, Sets; not
// functions or the stand-ins) holds `marker`.
function holds(root, marker) {
  const seen = new Set(), stack = [root];
  while (stack.length) {
    const v = stack.pop();
    if (typeof v === "string") { if (v.includes(marker)) return true; continue; }
    if (v === null || typeof v !== "object" || seen.has(v)) continue;
    seen.add(v);
    if (v instanceof Map) for (const [k, x] of v) stack.push(k, x);
    else if (v instanceof Set) for (const x of v) stack.push(x);
    else for (const k of Object.keys(v)) stack.push(v[k]);
  }
  return false;
}
// A late redraw of the closed screen must not throw.
const draws = (view, what) => assert.doesNotThrow(() => view.render(cx), what);

const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-closed-dialogs-")));
try {
  // repo: tags and branches only it names, and untracked files under a folder only it names.
  const repo = join(base, "repo");
  git(base, "init", "-q", "-b", "main", repo);
  git(repo, "config", "user.email", "t@t");
  git(repo, "config", "user.name", "Test Person");
  writeFileSync(join(repo, "a.txt"), "1\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "first");
  for (let i = 0; i < 40; i++) git(repo, "tag", `tagmark-${i}`);
  for (let i = 0; i < 5; i++) git(repo, "branch", `branchmark-${i}`);
  mkdirSync(join(repo, "filemark-dir"));
  for (let i = 0; i < 30; i++) writeFileSync(join(repo, "filemark-dir", `filemark-${i}.txt`), `${i}\n`);

  // VCS popup: the branches and tags it read.
  {
    const view = open(VcsPopup, { view: "vcs-popup", key: "k1", root: repo, on: null, side: "right" });
    view.reload(cx);
    await settle();
    assert.ok(view.heads?.tags?.length >= 40, "the popup read the tags");
    assert.ok(holds(view, "tagmark-"), "an open popup holds its tags");
    await shut(view);
    assert.equal(holds(view, "tagmark-"), false, "a closed popup keeps no tag");
    assert.equal(holds(view, "branchmark-"), false, "a closed popup keeps no branch");
    draws(view, "a closed popup draws");
  }
  {
    // Closed while its read runs: the answer is not kept.
    const view = open(VcsPopup, { view: "vcs-popup", key: "k2", root: repo, on: null, side: "right" });
    view.reload(cx);
    await shut(view);
    await settle();
    assert.equal(holds(view, "tagmark-"), false, "a read that answers after the close keeps nothing");
    view.reload(cx);
    await settle();
    assert.equal(holds(view, "tagmark-"), false, "a closed popup starts no read");
    draws(view, "a closed popup draws after a late read");
  }

  // Create Patch: the changed files of the tree.
  {
    const view = open(CreatePatch, { view: "create-patch", root: repo, on: null, checked: [], message: "" });
    await settle();
    assert.ok(view.tree.files.length >= 30, "the dialog read the changed files");
    assert.ok(holds(view, "filemark-"), "an open dialog holds its files");
    await shut(view);
    assert.equal(holds(view, "filemark-"), false, "a closed Create Patch keeps no file");
    draws(view, "a closed Create Patch draws");
  }
  {
    const view = open(CreatePatch, { view: "create-patch", root: repo, on: null, checked: [], message: "" });
    await shut(view);
    await settle();
    assert.equal(holds(view, "filemark-"), false, "a status read that answers after the close keeps nothing");
    draws(view, "a closed Create Patch draws after a late read");
  }

  // Apply Patch: the patch's files, from the clipboard and from a file.
  const patchText = Array.from({ length: 30 }, (_, i) => {
    const path = `filemark-dir/filemark-${i}.txt`;
    return `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n@@ -0,0 +1 @@\n+${i}\n`;
  }).join("");
  const patchFile = join(base, "change.patch");
  writeFileSync(patchFile, patchText);
  {
    clipboard = patchText;
    const view = open(ApplyPatch, { view: "apply-patch", root: repo, on: null, clipboard: true });
    clipboard = "";
    assert.ok(view.tree.files.length >= 30, "the dialog read the patch's files");
    assert.ok(holds(view, "filemark-"), "an open dialog holds the patch's files");
    await shut(view);
    assert.equal(holds(view, "filemark-"), false, "a closed Apply Patch keeps no file");
    draws(view, "a closed Apply Patch draws");
  }
  {
    const view = open(ApplyPatch, { view: "apply-patch", root: repo, on: null, clipboard: false });
    view.pathInput = { value: () => patchFile, focus: () => {}, set_value: () => {} };
    view.load(cx);
    await settle();
    assert.ok(holds(view, "filemark-"), "the typed patch file was read");
    view.load(cx);
    await shut(view);
    await settle();
    assert.equal(holds(view, "filemark-"), false, "a patch read that answers after the close keeps nothing");
    view.load(cx);
    await settle();
    assert.equal(holds(view, "filemark-"), false, "a closed Apply Patch starts no read");
    draws(view, "a closed Apply Patch draws after a late read");
  }

  // Merge Revisions: the three versions of a conflicted file and their chunks.
  const merging = join(base, "merging");
  git(base, "init", "-q", "-b", "main", merging);
  git(merging, "config", "user.email", "t@t");
  git(merging, "config", "user.name", "Test Person");
  const lines = (side) => Array.from({ length: 400 }, (_, i) => `linemark-${i}${i % 50 === 7 ? ` ${side}` : ""}\n`).join("");
  writeFileSync(join(merging, "big.txt"), lines(""));
  git(merging, "add", "-A");
  git(merging, "commit", "-q", "-m", "base");
  git(merging, "checkout", "-q", "-b", "other");
  writeFileSync(join(merging, "big.txt"), lines("theirs"));
  git(merging, "commit", "-q", "-am", "theirs");
  git(merging, "checkout", "-q", "main");
  writeFileSync(join(merging, "big.txt"), lines("ours"));
  git(merging, "commit", "-q", "-am", "ours");
  try { git(merging, "merge", "-q", "other"); } catch { /* the conflict is the point */ }
  assert.match(git(merging, "status", "--porcelain"), /^UU big\.txt/m, "big.txt is in conflict");
  {
    const view = open(MergeRevisions, { view: "merge-revisions", root: merging, on: null, path: "big.txt" });
    await settle();
    assert.ok(view.file?.state, "the dialog read the file's versions");
    assert.ok(holds(view, "linemark-"), "an open dialog holds the file's lines");
    await shut(view);
    assert.equal(holds(view, "linemark-"), false, "a closed Merge Revisions keeps no line");
    draws(view, "a closed Merge Revisions draws");
  }
  {
    const view = open(MergeRevisions, { view: "merge-revisions", root: merging, on: null, path: "big.txt" });
    await shut(view);
    await settle();
    assert.equal(holds(view, "linemark-"), false, "a read that answers after the close keeps nothing");
    view.load(cx);
    await settle();
    assert.equal(holds(view, "linemark-"), false, "a closed Merge Revisions starts no read");
    draws(view, "a closed Merge Revisions draws after a late read");
  }
} finally {
  rmSync(base, { recursive: true, force: true });
}
console.log("ok");
