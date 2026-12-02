// bun log-wait.test.mjs: the Log panel draws its columns while it looks for the repository
// (log-frame.js), and none of its parts throws while drawing without one. The panel imports
// Herdr's modules, which only the app has: here bun's module plugin puts stand-ins in their
// place, elements that take any call and note the ids they are given, and the panel is
// drawn as it is before its first search answers, after one that couldn't reach git, and
// outside a repository; on the first frame after a move; in a narrow column. Nothing is
// read: the timers and tasks it asks for never run.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

if (typeof Bun === "undefined") {
  console.log("skip: the stand-ins for Herdr's modules need bun");
  process.exit(0);
}

const here = dirname(fileURLToPath(import.meta.url));
const MOD = join(here, "../../..");

// Anything: each property and each call gives it back, so a chain of calls never throws.
const ANY = new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? (hint) => (hint === "number" ? 0 : "") : k === "then" ? undefined : k === Symbol.iterator ? function* () {} : ANY),
  apply: () => ANY,
  construct: () => ANY,
});

// The ids given to elements since the last draw, the min_w given to an element after its
// id, and the input states drawn as Inputs (the ones that take the keyboard).
let ids = [], mins = new Map(), inputs = [];
function element() {
  let name = null;
  const self = new Proxy({}, {
    get(_t, k) {
      if (k === "then" || typeof k === "symbol") return undefined;
      if (k === "when") return (on, fn) => (on ? fn(self) : self);
      if (k === "id") return (id) => { name = String(id); ids.push(name); return self; };
      if (k === "min_w") return (w) => { if (name) mins.set(name, w); return self; };
      return () => self;
    },
  });
  return self;
}
// An input state: its value, and its handlers, which fire() calls as a key would.
function inputState({ value = "" } = {}) {
  const on = {};
  const state = { value: () => value, set_value: (v) => { value = String(v); }, on: (e, f) => { on[e] = f; return true; }, fire: (e, cx) => on[e]?.({}, cx) };
  return new Proxy(state, { get: (t, k) => (k in t ? t[k] : k === "then" ? undefined : ANY) });
}
const never = () => new Promise(() => {});
const FAKES = {
  "gpui-kit": { div: element, svg: element, image: element, list: element, View: class {} },
  "gpui-base": { h_flex: element, v_flex: element, InputState: { new: inputState }, Input: { new: (state) => { inputs.push(state); return element(); } } },
  herdr: {
    theme: () => new Proxy({}, { get: () => "#808080" }),
    props: () => ({ view: "log" }), settings: () => ({}), shared: () => null,
    spaces: () => [], panes: () => [], focused: () => null, layout: () => null,
    exec: never, run: never, readTextFile: never, writeTextFile: never, appHome: never, home: never,
    pickFolder: never, watchFolder: never, notify: () => {}, setShared: () => {},
    openOverlay: () => {}, closeOverlay: () => {}, nextCommand: () => null,
  },
};

// Every name the mod imports from each, so the stand-in modules link.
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

const { default: Log } = await import("./view-log.js");
const { translator } = await import("../../../core/i18n/i18n.js");

// The host's context: timers and tasks are taken and never run; anything else is ANY.
// notify counts the redraws asked for.
const TIMER = { after: () => ANY, every: () => ANY };
let notified = 0;
const cx = new Proxy({}, { get: (_t, k) => (k === "timer" ? TIMER : k === "notify" ? () => { notified++; } : k === "then" ? undefined : ANY) });
function panel(props) {
  const log = new Log();
  log.bus = ANY; log.locks = ANY; log.wait = () => () => {}; log.lang = "en"; log.t = translator("en");
  log.init(props, cx);
  return log;
}
function draw(log) {
  ids = []; mins = new Map(); inputs = [];
  log.render(cx);
  return new Set(ids);
}
// The panel on repository `root`, found, its folder taken up.
function found(log, root) {
  log.repo = { git: ANY, root, on: null, folder: root }; log.folder = root; log.read = true; log.notRepo = false;
  log.context = log.contextKey();
}
const has = (seen, list) => list.filter((id) => !seen.has(id));
const COLUMNS = ["log-columns", "log-branches", "log-branch-tree", "log-branch-tools", "log-center", "log-details"];

for (const props of [{ view: "log" }, { view: "log", folder: "/somewhere" }]) {
  const what = props.folder ? "a Log tab on a chosen folder" : "the Log panel";
  // Before the first search answers: the columns, each with its skeleton, the filters faded.
  const log = panel(props);
  let seen = draw(log);
  assert.deepEqual(has(seen, [...COLUMNS, "branch-tree-wait", "commit-list-wait", "log-details-notice", "log-branch-filter-wait", "log-filters-wait"]), [], `${what}, looking`);
  // git couldn't be reached: the same columns, empty, under the error strip. The search
  // took the folder up, as refresh does.
  log.context = log.contextKey(); log.read = true; log.lost = true; log.error = "git did not answer in 10 s.";
  seen = draw(log);
  assert.deepEqual(has(seen, [...COLUMNS, "log-error", "log-filters-wait"]), [], `${what}, git not reached`);
  assert.deepEqual(["branch-tree-wait", "commit-list-wait"].filter((id) => seen.has(id)), [], `${what}, git not reached: no skeleton`);
  // Outside a repository: the panel's own toolbar over the notice, no columns.
  log.lost = false; log.error = null; log.notRepo = true;
  seen = draw(log);
  assert.deepEqual(has(seen, ["log-refresh"]), [], `${what}, not a repository`);
  assert.deepEqual(COLUMNS.filter((id) => seen.has(id)), [], `${what}, not a repository: no columns`);
}

// The Branch tree hidden: its toolbar alone, also while looking.
{
  const log = panel({ view: "log" });
  log.branches.settings = { ...log.branches.settings, hidden: true };
  const seen = draw(log);
  assert.deepEqual(has(seen, ["log-columns", "log-branch-tree", "log-branch-tools"]), [], "Branch tree hidden, looking");
}

// Waiting, the two filter boxes take no keys: drawn as their text, not as Inputs, so an Enter
// can't set the search on whichever repository is found. Once it is found they are Inputs.
{
  const log = panel({ view: "log", folder: "/a" });
  draw(log);
  assert.deepEqual([log.filters.search, log.branches.input].filter((s) => inputs.includes(s)), [], "waiting, no filter box takes keys");
  found(log, "/a");
  draw(log);
  assert.ok(inputs.includes(log.filters.search) && inputs.includes(log.branches.input), "found, both filter boxes are Inputs");
}

// The first frame after a move, drawn before refresh takes the move up in a timer: none of
// the folder left's rows, the columns waiting.
{
  const log = panel({ view: "log", folder: "/b" });
  found(log, "/a");
  log.context = JSON.stringify(["/a", null]);
  log.list.read = true;
  log.list.add({ commits: [{ hash: "a".repeat(40), parents: [], subject: "A change", author: "A", email: "a@example.com", date: 0, time: 0, refs: [] }] }, true);
  log.error = "a's error";
  const seen = draw(log);
  assert.ok(!seen.has("log-commit-0"), "the first frame after a move shows none of the folder left's commits");
  assert.deepEqual(has(seen, [...COLUMNS, "commit-list-wait", "branch-tree-wait", "log-filters-wait"]), [], "and the columns waiting");
  assert.ok(!seen.has("log-error"), "nor the folder left's error");
  // The same rows on their own folder are drawn.
  found(log, "/a");
  log.fixed = { folder: "/a", on: null }; log.context = log.contextKey();
  assert.ok(draw(log).has("log-commit-0"), "the folder's own commits are drawn");
}

// A narrow column: the toolbar's buttons keep their room, the filter row takes what is
// left. 600px inside the card with the Branch tree shown leaves the Commit list 375px.
for (const state of ["waiting", "found"]) {
  const log = panel({ view: "log" });
  if (state === "found") found(log, "/a");
  log.width = 600;
  const seen = draw(log), c = log.columns();
  const buttons = ["log-graph-options", "log-refresh", "log-fetch", "log-cherry-pick", "log-display-options", "log-go-to-hash", "log-hide"].filter((id) => seen.has(id));
  assert.ok(c.showBranches && buttons.includes("log-hide"), `narrow, ${state}: the Branch tree and Hide shown`);
  const need = 6 * 2 + mins.get("log-filter-box") + buttons.length * (24 + 2);
  assert.ok(need <= c.list, `narrow, ${state}: the filter row's least width and ${buttons.length} buttons need ${need}px of ${c.list}`);
}

// Collapse All pressed while the panel looks for the repository holds on the first tree; a
// repository after another one starts unfolded.
{
  const log = panel({ view: "log", folder: "/b" });
  log.branches.collapseAll(cx);
  found(log, "/b");
  log.branches.reload(cx);
  assert.deepEqual([...log.branches.collapsed].sort(), ["local", "remote", "tags"], "folded while looking, folded once found");
  log.repo = { git: ANY, root: "/c", on: null, folder: "/c" };
  log.branches.reload(cx);
  assert.equal(log.branches.collapsed.size, 0, "another repository starts unfolded");
}

// A move to a folder with nothing remembered is drawn at once: the folder left's commits
// would stay up through the DWELL ms the move waits, and the search after it.
{
  const log = panel({ view: "log", folder: "/b" });
  log.context = JSON.stringify(["/a", null]);
  notified = 0;
  log.refresh(cx);
  assert.equal(log.context, JSON.stringify(["/b", null]), "the move is taken up");
  assert.ok(notified > 0, "a move with nothing remembered asks for a redraw");
  assert.deepEqual(has(draw(log), [...COLUMNS, "commit-list-wait"]), [], "and draws the columns waiting");
}

console.log("log-wait: ok");
