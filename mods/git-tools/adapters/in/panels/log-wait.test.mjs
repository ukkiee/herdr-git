// bun log-wait.test.mjs: the Log panel draws its columns while it looks for the repository
// (log-frame.js), and none of its parts throws while drawing without one. The panel imports
// Herdr's modules, which only the app has: here bun's module plugin puts stand-ins in their
// place, elements that take any call and note the ids they are given, and the panel is
// drawn as it is before its first search answers, after one that couldn't reach git, and
// outside a repository; on the first frame after a move, with the folder left's picks,
// branch limit, filter values and operation in progress still held; after a cd inside the
// repository shown; with the VCS widget's place waiting; in a narrow column.
// Nothing is read: the timers and tasks it asks for never run.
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

// Since the last draw: the ids given to elements; the min_w, max_w and w given to an element
// after its id, and its size handler; the ids of elements given a key handler or a click
// handler; the texts drawn; the input states drawn as Inputs (the ones that take the keyboard).
let ids = [], mins = new Map(), maxes = new Map(), widths = new Map(), sized = new Map(), keyed = new Set(), clicked = new Set(), texts = [], inputs = [];
function element() {
  let name = null;
  const self = new Proxy({}, {
    get(_t, k) {
      if (k === "then" || typeof k === "symbol") return undefined;
      if (k === "when") return (on, fn) => (on ? fn(self) : self);
      if (k === "id") return (id) => { name = String(id); ids.push(name); return self; };
      if (k === "min_w") return (w) => { if (name) mins.set(name, w); return self; };
      if (k === "max_w") return (w) => { if (name) maxes.set(name, w); return self; };
      if (k === "w") return (w) => { if (name) widths.set(name, w); return self; };
      if (k === "on_size_change") return (fn) => { if (name) sized.set(name, fn); return self; };
      if (k === "on_key_down") return () => { if (name) keyed.add(name); return self; };
      if (k === "on_click") return () => { if (name) clicked.add(name); return self; };
      if (k === "child") return (c) => { if (typeof c === "string") texts.push(c); return self; };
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
  // No write runs anywhere: no copy holds a repository's lock.
  log.bus = ANY; log.locks = new Proxy({}, { get: (_t, k) => (k === "holder" ? () => null : k === "then" ? undefined : ANY) });
  log.wait = () => () => {}; log.lang = "en"; log.t = translator("en");
  log.init(props, cx);
  return log;
}
function draw(log) {
  ids = []; mins = new Map(); maxes = new Map(); widths = new Map(); sized = new Map(); keyed = new Set(); clicked = new Set(); texts = []; inputs = [];
  log.render(cx);
  return new Set(ids);
}
// The panel on repository `root`, found, its folder taken up.
function found(log, root) {
  log.repo = { git: ANY, root, on: null, folder: root }; log.folder = root; log.read = true; log.notRepo = false;
  log.context = log.contextKey();
}
const has = (seen, list) => list.filter((id) => !seen.has(id));
const COMMIT = { hash: "a".repeat(40), parents: [], subject: "A change", author: "A", email: "a@example.com", date: 0, time: 0, refs: [] };
// The VCS widget on `key`'s folder, showing a branch, or an operation in progress on it.
function widgetOn(log, key, name, op = null) {
  log.widget.context = key;
  log.widget.heads = { ok: true, head: { branch: name }, current: { name, ahead: 1, behind: 0 } };
  log.widget.op = op;
}
const WIDGET = ["vcs-widget", "vcs-widget-progress", "vcs-widget-next", "vcs-widget-stop"];
// A button with a tooltip takes a second id, its own with a suffix (ui.js tip).
const pressable = (id) => [...clicked].some((c) => c === id || c.startsWith(`${id}~`));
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
// the folder left's rows, commit shown or strips, the columns waiting.
{
  const log = panel({ view: "log", folder: "/b" });
  found(log, "/a");
  log.context = JSON.stringify(["/a", null]);
  log.list.read = true;
  log.list.add({ commits: [COMMIT] }, true);
  log.branches.read = true;
  log.details.commit = COMMIT; log.details.describe();
  log.error = "a's error";
  log.deleted = { repo: { root: "/a", on: null }, name: "gone-a", hash: "b".repeat(40) };
  log.busy = { key: "log.fetching" }; log.held = log.repo;
  let seen = draw(log);
  assert.ok(!seen.has("log-commit-0"), "the first frame after a move shows none of the folder left's commits");
  assert.deepEqual(has(seen, [...COLUMNS, "commit-list-wait", "branch-tree-wait", "log-filters-wait"]), [], "and the columns waiting");
  assert.ok(seen.has("branch-tree-wait"), "nor the folder left's branches");
  assert.ok(seen.has("log-details-notice"), "nor the folder left's commit in Commit details");
  assert.deepEqual(["log-error", "log-progress", "log-deleted"].filter((id) => seen.has(id)), [], "nor the folder left's error, write or deleted branch");
  // The same state on its own folder is drawn, so the checks above can fail.
  found(log, "/a");
  log.fixed = { folder: "/a", on: null }; log.context = log.contextKey();
  seen = draw(log);
  assert.ok(seen.has("log-commit-0"), "the folder's own commits are drawn");
  assert.deepEqual(["branch-tree-wait", "log-details-notice"].filter((id) => seen.has(id)), [], "its tree and its commit in Commit details");
  assert.deepEqual(has(seen, ["log-error", "log-progress", "log-deleted"]), [], "its error, write and deleted branch");
}

// The first frame after a move is a waiting like any other: with A's commit picked, the
// list limited to A's branch, a search and a path filter set and a merge in progress in A, B's first frame
// draws none of them and takes no Cherry-Pick press or tree key. The panel follows the
// focused pane, which here shows no folder: B.
{
  const log = panel({ view: "log" });
  found(log, "/a");
  const left = JSON.stringify(["/a", null]);
  log.list.read = true;
  log.list.add({ commits: [COMMIT] }, true);
  log.select(COMMIT.hash, cx);
  log.branch = "feature-a";
  log.filters.values.text = "fix"; log.filters.search.set_value("fix"); log.filters.values.path = "src";
  widgetOn(log, left, "feature-a", { kind: "merge", branch: "feature-a", conflicts: [] });
  log.context = left;
  let seen = draw(log);
  assert.equal(log.picks.picked.size, 1, "A's commit is still picked when B is first drawn");
  assert.deepEqual(WIDGET.filter((id) => seen.has(id)), [], "B's first frame: no widget face, no Continue or Abort");
  assert.ok(!pressable("log-cherry-pick"), "B's first frame: Cherry-Pick takes no press");
  assert.ok(!keyed.has("log-branch-list"), "B's first frame: the Branch tree takes no keys");
  assert.deepEqual(texts.filter((s) => ["feature-a", "fix", "src"].includes(s)), [], "B's first frame: neither A's branch limit, its search nor its Path filter");
  // The same state on A's own folder is drawn, so the checks above can fail.
  log.context = log.contextKey(); log.widget.context = log.context;
  seen = draw(log);
  assert.deepEqual(has(seen, WIDGET), [], "on A: the widget's face with Continue and Abort");
  assert.ok(pressable("log-cherry-pick") && keyed.has("log-branch-list"), "on A: Cherry-Pick and the tree's keys");
  assert.ok(texts.includes("feature-a") && texts.includes("src"), "on A: the Branch and Path filters' values");
}

// A cd below the repository shown is no move: the panel follows the terminal's folder, and
// what it shows is still that repository's. The first frame keeps the rows, the pick, the
// branch limit and the filter values, and refresh keeps them while it asks again which
// repository holds the folder (one nested inside takes over once found). A folder beside
// the root, or the same path on another machine, is a move.
{
  const log = panel({ view: "log" });
  log.fixed = { folder: "/a", on: null };
  found(log, "/a");
  log.list.read = true;
  log.list.add({ commits: [COMMIT] }, true);
  log.branches.read = true;
  log.select(COMMIT.hash, cx);
  log.branch = "feature-a";
  log.filters.values.path = "src";
  log.fixed = { folder: "/a/src", on: null };
  let seen = draw(log);
  assert.ok(seen.has("log-commit-0") && !seen.has("branch-tree-wait") && !seen.has("log-filters-wait"), "a cd below the root: the first frame keeps the rows, nothing waits");
  assert.ok(pressable("log-cherry-pick") && texts.includes("feature-a") && texts.includes("src"), "a cd below the root: the pick, the branch limit and the filter values stay");
  log.refresh(cx);
  assert.equal(log.context, log.contextKey(), "refresh takes the folder up");
  assert.deepEqual([log.repo?.root, log.picks.picked.size, log.branch], ["/a", 1, "feature-a"], "refresh keeps the repository, the pick and the branch limit");
  seen = draw(log);
  assert.ok(seen.has("log-commit-0") && !seen.has("branch-tree-wait"), "and the rows");
  for (const where of [{ folder: "/ab", on: null }, { folder: "/a/src", on: "box" }]) {
    log.fixed = where;
    seen = draw(log);
    assert.ok(!seen.has("log-commit-0") && seen.has("log-filters-wait"), `a move to ${where.folder} on ${where.on ?? "this computer"} waits`);
  }
}

// The VCS widget's place keeps its width while the panel waits: the widget's waiting bar
// is as wide as the widget last was here (100px before it ever was), so the filter row
// doesn't move when the face comes, nor when it goes on a move.
{
  const log = panel({ view: "log" });
  draw(log);
  assert.equal(widths.get("log-vcs-widget-wait"), 100, "waiting, never drawn: the bar's own width");
  found(log, "/a");
  widgetOn(log, log.context, "main");
  let seen = draw(log);
  assert.ok(seen.has("vcs-widget") && sized.has("log-vcs-widget-face"), "found: the face, measured");
  sized.get("log-vcs-widget-face")({ width: 143 }, cx);
  log.context = JSON.stringify(["/a", null]);
  seen = draw(log);
  assert.ok(!seen.has("vcs-widget"), "the first frame after a move: no face");
  assert.equal(widths.get("log-vcs-widget-wait"), 143, "the waiting bar is as wide as the face was");
  // Found again before the widget has answered there: the bar still holds the place.
  log.context = log.contextKey(); log.widget.heads = null;
  draw(log);
  assert.equal(widths.get("log-vcs-widget-wait"), 143, "the widget not answered yet: the same bar");
}

// While waiting, only the commands that act on no row, pick or repository run.
{
  const log = panel({ view: "log", folder: "/b" });
  const routed = [];
  log.branches.command = (name) => routed.push(name);
  for (const name of ["branches-checkout", "branches-toggle", "branches-collapse-all"]) log.route(name, cx);
  assert.deepEqual(routed, ["branches-collapse-all"], "waiting: a row's command does nothing");
  found(log, "/b");
  log.route("branches-toggle", cx);
  assert.deepEqual(routed, ["branches-collapse-all", "branches-toggle"], "found: it runs");
}

// A narrow column: the toolbar's buttons keep their room, the VCS widget takes at most what
// they leave, the filter row the rest. 600px inside the card with the Branch tree shown
// leaves the Commit list 375px. Found, the widget shows a long branch name.
for (const state of ["waiting", "found"]) {
  const log = panel({ view: "log" });
  if (state === "found") { found(log, "/a"); widgetOn(log, log.context, "feature/a-branch-name-much-wider-than-the-column-has-room-for"); }
  log.width = 600;
  const seen = draw(log), c = log.columns();
  const buttons = ["log-graph-options", "log-refresh", "log-fetch", "log-cherry-pick", "log-display-options", "log-go-to-hash", "log-hide"].filter((id) => seen.has(id));
  assert.ok(c.showBranches && buttons.includes("log-hide"), `narrow, ${state}: the Branch tree and Hide shown`);
  assert.ok(seen.has("log-vcs-widget") && (state === "waiting" || seen.has("vcs-widget")), `narrow, ${state}: the widget's slot, and once found its face`);
  const need = 6 * 2 + maxes.get("log-vcs-widget") + 2 + mins.get("log-filter-box") + buttons.length * (24 + 2);
  assert.ok(need <= c.list, `narrow, ${state}: the widget's widest, the filter row's least width and ${buttons.length} buttons need ${need}px of ${c.list}`);
}

// Collapse All pressed while the panel looks for the repository holds on the first tree,
// through a settings change that reloads the tree meanwhile; a repository after another
// one starts unfolded, and so does another folder.
{
  const log = panel({ view: "log", folder: "/b" });
  log.context = log.contextKey();
  log.branches.reload(cx); // the move to /b: setRepo(null) reloads the tree with no repository
  log.branches.collapseAll(cx);
  log.branches.useSettings({ ...log.branches.settings, mine: true }, cx);
  found(log, "/b");
  log.branches.reload(cx);
  assert.deepEqual([...log.branches.collapsed].sort(), ["local", "remote", "tags"], "folded while looking, through Show My Branches, folded once found");
  log.repo = { git: ANY, root: "/c", on: null, folder: "/c" };
  log.branches.reload(cx);
  assert.equal(log.branches.collapsed.size, 0, "another repository starts unfolded");
  log.branches.collapseAll(cx);
  log.repo = null; log.context = JSON.stringify(["/d", null]);
  log.branches.reload(cx);
  assert.equal(log.branches.collapsed.size, 0, "another folder starts unfolded");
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
