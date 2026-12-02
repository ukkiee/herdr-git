// bun log-wait.test.mjs: the Log panel draws its columns while it looks for the repository
// (log-frame.js), and none of its parts throws while drawing without one. The panel imports
// Herdr's modules, which only the app has: here bun's module plugin puts stand-ins in their
// place, elements that take any call and note the ids they are given, and the panel is
// drawn as it is before its first search answers, after one that couldn't reach git, and
// outside a repository; on the first frame after a move, with the folder left's picks,
// branch limit, filter values and operation in progress still held; after a cd inside the
// repository shown, while the search looks the folder up and once it answers; with the VCS
// widget's place waiting, its read failed, at a zoom; in a narrow column. And which
// commands run while it waits or looks a folder up, that nothing that writes starts while
// it checks a folder after a cd, and how often a frame or a command reads where it is.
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
let SETTINGS = {}; // what herdr's settings() gives: a test sets the zoom
let looked = 0; // calls to herdr's spaces(): each location() reads it
let opened = []; // the overlays opened (a dialog, a popup): { kind, view }
const FAKES = {
  "gpui-kit": { div: element, svg: element, image: element, list: element, View: class {} },
  "gpui-base": { h_flex: element, v_flex: element, InputState: { new: inputState }, Input: { new: (state) => { inputs.push(state); return element(); } } },
  herdr: {
    theme: () => new Proxy({}, { get: () => "#808080" }),
    props: () => ({ view: "log" }), settings: () => SETTINGS, shared: () => null,
    spaces: () => { looked++; return []; }, panes: () => [], focused: () => null, layout: () => null,
    exec: never, run: never, readTextFile: never, writeTextFile: never, appHome: never, home: never,
    pickFolder: never, watchFolder: never, notify: () => {}, setShared: () => {},
    openOverlay: (o) => { opened.push({ kind: o?.kind, view: o?.props?.view }); }, closeOverlay: () => {}, nextCommand: () => null,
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
// The panel on repository `root`, found for the folder shown, its folder taken up.
function found(log, root) {
  log.repo = { git: ANY, root, on: null, folder: root }; log.folder = root; log.read = true; log.notRepo = false;
  log.context = log.contextKey(); log.confirmed = log.context;
}
// The search's answer for the folder shown, as refresh takes it up.
const answer = (log, root) => log.tookRoot({ ok: true, root }, { git: ANY, folder: log.where().folder, on: null, context: log.context }, cx);
const has = (seen, list) => list.filter((id) => !seen.has(id));
const COMMIT = { hash: "a".repeat(40), parents: [], subject: "A change", author: "A", email: "a@example.com", date: 0, time: 0, refs: [] };
// The VCS widget on `key`'s folder, showing a branch, or an operation in progress on it,
// in repository `root` (the panel's by default).
function widgetOn(log, key, name, op = null, root = log.drawnRepo()?.root ?? JSON.parse(key)[0]) {
  log.widget.context = key;
  log.widget.repo = { git: ANY, root, on: null };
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

// One frame reads where the panel is once (location() reads every space, tab and pane,
// and Herdr cuts a render off at about 50 ms), however often the parts ask through frame.
{
  const log = panel({ view: "log" });
  log.fixed = null;
  found(log, "/a");
  log.list.read = true;
  log.list.add({ commits: [COMMIT] }, true);
  log.branches.read = true;
  looked = 0;
  draw(log);
  assert.ok(looked > 0 && looked <= 2, `one frame reads where the panel is at most twice (the VCS widget's own look included), not ${looked} times`);
  looked = 0;
  log.contextKey();
  assert.equal(looked, 1, "after the frame a handler or a timer looks again: the frame's look is gone");
  // A command looks once too, its checks and what it runs included, and so does main.js's
  // question before the VCS Operations popup.
  looked = 0;
  log.command("log-next", cx);
  assert.equal(looked, 1, `a command reads where the panel is once, not ${looked} times`);
  looked = 0;
  log.takes("vcs-ops");
  assert.equal(looked, 1, `the popup's question reads it once, not ${looked} times`);
}

// A cd below the repository drawn is no move: the panel follows the terminal's folder, and
// what it shows is still that repository's unless one nested there holds the folder. The
// first frame keeps the rows, the pick, the branch limit, the filter values and the strip,
// and refresh keeps them but sets the repository aside: nothing reads or writes it until the
// search says which repository holds the folder (what a filter, a tree setting or a pick
// asks to read waits for that). The same one is taken back with the strip, and what waited
// is read; a nested one takes over without the parent's strip. A folder beside the root, or
// the same path on another machine, is a move.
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
  log.error = "a's fetch failed";
  log.fixed = { folder: "/a/src", on: null };
  let seen = draw(log);
  assert.ok(seen.has("log-commit-0") && !seen.has("branch-tree-wait") && !seen.has("log-filters-wait"), "a cd below the root: the first frame keeps the rows, nothing waits");
  assert.ok(texts.includes("feature-a") && texts.includes("src") && seen.has("log-error"), "a cd below the root: the branch limit, the filter values and the strip stay");
  assert.ok(!pressable("log-cherry-pick") && !pressable("log-fetch") && pressable("log-refresh"), "a cd below the root, not looked up: Cherry-Pick and Fetch off, Refresh on");
  log.refresh(cx);
  assert.equal(log.context, log.contextKey(), "refresh takes the folder up");
  assert.deepEqual([log.repo, log.drawnRepo()?.root, log.picks.picked.size, log.branch], [null, "/a", 1, "feature-a"], "refresh sets the repository aside, and keeps the pick and the branch limit");
  seen = draw(log);
  assert.ok(seen.has("log-commit-0") && !seen.has("branch-tree-wait"), "and the rows");
  assert.deepEqual(["vcs-ops", "branches-checkout", "branches-next"].map((n) => log.takes(n)), [false, true, true], "not looked up: no VCS Operations popup; any other command runs, a write finding no repository");
  assert.ok(log.writeBlock(), "not looked up: the menus' write items say why they are off");
  log.setFilterArgs(["--author=b"], cx);
  log.branches.useSettings({ ...log.branches.settings, mine: true }, cx);
  log.select(null, cx); log.select(COMMIT.hash, cx);
  assert.ok(log.list.read && log.list.rows.length === 1 && log.branches.read, "not looked up: a filter or a tree setting leaves the rows and the tree up");
  assert.ok(log.details.commit === COMMIT && log.details.unread, "not looked up: the commit picked shows what the list knows, its read waits");
  // A Log tab has no widget of its own: this one draws it as the panel does.
  log.drawsWidget = () => true;
  widgetOn(log, log.context, "sub-branch");
  seen = draw(log);
  assert.ok(!seen.has("vcs-widget") && seen.has("log-vcs-widget-wait"), "not looked up: the widget waits, though it has read the folder");
  assert.ok(!seen.has("log-progress"), "not looked up: no progress strip, no write runs");
  answer(log, "/a");
  assert.ok(log.repo?.root === "/a" && log.repo === log.drawnRepo() && !log.details.unread, "the same repository found: taken back, and the pick that waited is read");
  seen = draw(log);
  assert.ok(seen.has("vcs-widget"), "the same repository found: the widget's face");
  assert.ok(pressable("log-cherry-pick") && pressable("log-fetch") && log.takes("vcs-ops") && !log.writeBlock(), "the same repository found: writes again");
  assert.ok(seen.has("log-error") && log.branch === "feature-a", "and the strip and the branch limit stay");
  // A cd into a repository nested there: the parent's rows until it is found, then it.
  log.writeError = log.error = "a's write failed";
  log.fixed = { folder: "/a/sub", on: null };
  log.refresh(cx);
  assert.ok(log.repo === null && log.drawnRepo()?.root === "/a" && log.takes("branches-next"), "a cd into a submodule: the parent's rows, set aside");
  answer(log, "/a/sub");
  assert.deepEqual([log.repo?.root, log.aside, log.error, log.writeError, log.branch, log.picks.picked.size, log.takes("log-fetch")], ["/a/sub", null, null, null, null, 0, true], "the submodule found: it takes over, without the parent's strip, branch limit or pick");
  // The widget still holding the parent's repository for this folder (one in the parent
  // when the widget was last there): no face, so no Continue or Abort, until its own read.
  widgetOn(log, log.context, "main", { kind: "merge", branch: "main", conflicts: [] }, "/a");
  seen = draw(log);
  assert.ok(WIDGET.every((id) => !seen.has(id)) && seen.has("log-vcs-widget-wait"), "the widget on the parent's repository: it waits, without Continue or Abort");
  widgetOn(log, log.context, "main", { kind: "merge", branch: "main", conflicts: [] }, "/a/sub");
  seen = draw(log);
  assert.deepEqual(has(seen, WIDGET), [], "the widget on the submodule: its face with Continue and Abort");
  for (const where of [{ folder: "/a/subx", on: null }, { folder: "/a/sub/x", on: "box" }]) {
    log.fixed = where;
    seen = draw(log);
    assert.ok(!seen.has("log-commit-0") && seen.has("log-filters-wait"), `a move to ${where.folder} on ${where.on ?? "this computer"} waits`);
  }
}

// While the panel checks the folder after a cd it has no repository to act on: nothing that
// writes starts, a dialog that would write included. Every item the panel runs (its menus,
// its toolbar), the commands that write or open such a dialog, the Branch tree's star and
// Deleted Branches, Restore, the VCS widget's write, and a write handed a new record of the
// same repository (a remote's pull). The same presses on the folder found start writes and
// open dialogs, so the check can fail. A dialog's own request runs where it says.
{
  const src = readFileSync(join(here, "view-log.js"), "utf8"), s = src.indexOf("const ACTIONS = {");
  const items = [...src.slice(s, src.indexOf("\n};", s)).matchAll(/^\s+"([\w.]+)":/gm)].map((m) => m[1]);
  const commands = ["branches-checkout", "branches-delete", "details-checkout-revision", "log-fetch", "branches-fetch", "log-restore-branch", "branches-new-from", "branches-new", "branches-deleted", "details-new-branch"];
  const B = { name: "feature-a", scope: "local", from: "refs/heads/feature-a", current: false };
  const REMOTE = { name: "origin/feature-a", scope: "remote", from: "refs/remotes/origin/feature-a" };
  const targetOf = (id) => (id.startsWith("branch") ? (id.includes("pull") ? REMOTE : B) : id.startsWith("remote.") ? { remote: "origin" } : id.startsWith("commit.") ? [COMMIT] : { path: "a.txt", item: { status: "M" } });
  // The panel on /a, then at `folder`: /a/sub is a cd not looked up yet.
  function at(folder) {
    const log = panel({ view: "log" });
    log.fixed = { folder: "/a", on: null };
    found(log, "/a");
    log.list.read = true;
    log.list.add({ commits: [COMMIT] }, true);
    log.branches.read = true;
    log.branches.took({ ok: true, head: { branch: "main", hash: COMMIT.hash }, local: [{ name: "main", hash: COMMIT.hash }, { name: "feature-a", hash: COMMIT.hash }], remote: [{ name: "origin/feature-a", hash: COMMIT.hash }], tags: [] });
    log.select(COMMIT.hash, cx);
    log.deleted = { repo: { root: "/a", on: null }, name: "gone", hash: "b".repeat(40) };
    log.widget.repo = { git: ANY, root: "/a", on: null };
    log.fixed = { folder, on: null };
    log.refresh(cx);
    return log;
  }
  // What a press started: a dialog opened, a write's lock taken, a favorite set.
  function started(folder, press) {
    const log = at(folder), prefs = JSON.stringify(log.branches.prefs);
    opened = [];
    try { press(log); } catch { /* a target this test makes up: what it started still counts */ }
    return [...opened.filter((o) => o.kind === "dialog").map((o) => o.view), ...(log.busy ? [log.busy.key] : []), ...(JSON.stringify(log.branches.prefs) !== prefs ? ["favorite"] : [])];
  }
  const presses = [
    ...items.map((id) => [id, (log) => log.run(id, targetOf(id), cx)]),
    ...commands.map((name) => [name, (log) => log.command(name, cx)]),
    ["the tree's star", (log) => log.branches.toggleFavorite(B, cx)],
    ["the tree's Deleted Branches", (log) => log.branches.deletedBranches(cx)],
    ["Restore", (log) => log.restoreDeleted(cx)],
    ["the widget's write", (log) => log.widget.write({ key: "ops.aborting" }, async () => ({ ok: true }), cx)],
    ["a new record of the repository", (log) => log.setBusy({ key: "remote.pulling" }, cx, { root: "/a", on: null })],
  ];
  const checking = presses.map(([name, press]) => [name, started("/a/sub", press)]).filter(([, what]) => what.length);
  assert.deepEqual(checking, [], "checking the folder: nothing that writes starts");
  const confirmed = new Map(presses.map(([name, press]) => [name, started("/a", press)]));
  const starts = ["branch.push", "branch.newWorktreeFrom", "branches.deleted", "branches-deleted", "branch.pullMerge", "commit.resetToHere", "log.fetch", "log-fetch", "the tree's star", "the tree's Deleted Branches", "Restore", "the widget's write", "a new record of the repository"];
  assert.deepEqual(starts.filter((name) => !confirmed.get(name)?.length), [], "found: each of these starts, so the check above can fail");
  const log = at("/a/sub");
  assert.ok(!log.widget.acts() && at("/a").widget.acts(), "a pick in the VCS widget's popup acts only once the folder is found");
  assert.ok(log.setBusy({ key: "push.pushing" }, cx, { root: "/a", on: null }, { asked: true }), "a dialog's request runs where it says");
}

// A folder left keeps what it showed only for the folder the repository was found for: a cd
// not looked up yet leaves it with the folder before, so a submodule never comes back with
// its parent's rows, and the folder before comes back at once.
{
  const log = panel({ view: "log" });
  const keyOf = (folder) => JSON.stringify([folder, null]);
  const go = (folder) => { log.fixed = { folder, on: null }; log.refresh(cx); };
  log.fixed = { folder: "/a", on: null };
  found(log, "/a");
  // What a part keeps is not the point here: only under which folder it goes.
  log.list.keep = () => ({ commits: [COMMIT] }); log.list.restore = () => {};
  go("/a/sub");
  go("/b");
  assert.deepEqual([...log.seen.keys()], [keyOf("/a")], "left before the search answered: kept for /a, not for /a/sub");
  go("/a/sub");
  assert.equal(log.repo, null, "back on /a/sub: nothing recalled, it waits for the search");
  go("/a");
  assert.ok(log.repo?.root === "/a" && log.takes("log-fetch"), "back on /a: shown at once, and it writes");
  // /a → /a/src (found the same) → /b → /a: /a comes back at once too.
  go("/a/src");
  answer(log, "/a");
  go("/b");
  assert.deepEqual([...log.seen.keys()].sort(), [keyOf("/a"), keyOf("/a/src")], "both folders kept, each for itself");
  go("/a");
  assert.equal(log.repo?.root, "/a", "the folder before the cd comes back at once");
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
  // A face the widget still holds for another folder is never drawn.
  widgetOn(log, JSON.stringify(["/elsewhere", null]), "other");
  seen = draw(log);
  assert.ok(!seen.has("vcs-widget"), "the widget still on another folder: no face");
  // Answered here with nothing to show (its read failed): no place, not a bar that never ends.
  widgetOn(log, log.context, "main"); log.widget.heads = { ok: false, err: "git failed" }; log.widget.read = true;
  seen = draw(log);
  assert.ok(seen.has("log-vcs-widget-none") && !seen.has("log-vcs-widget-wait"), "the widget's read failed: no waiting bar");
  // The face's size comes in window px: the bar is given layout px.
  SETTINGS = { zoom: 1.5 };
  widgetOn(log, log.context, "main");
  draw(log);
  sized.get("log-vcs-widget-face")({ width: 150 }, cx);
  log.widget.heads = null; log.widget.read = false;
  draw(log);
  assert.equal(widths.get("log-vcs-widget-wait"), 100, "at 150% zoom a face 150 window px wide holds 100px");
  SETTINGS = {};
}

// While waiting, only the commands that act on no row, pick or repository run, and the
// Branch tree's filter text, which no repository owns.
{
  const log = panel({ view: "log", folder: "/b" });
  const routed = [];
  log.branches.command = (name) => routed.push(name);
  log.refresh = () => routed.push("refresh");
  log.list.handle = { focus: () => routed.push("focus") };
  for (const name of ["branches-checkout", "branches-toggle", "branches-collapse-all", "branches-filter:feat", "refresh", "focus"]) log.route(name, cx);
  assert.deepEqual(routed, ["branches-collapse-all", "branches-filter:feat", "refresh", "focus"], "waiting: a row's command does nothing; the tree's filter text, Refresh and focus run");
  found(log, "/b");
  log.route("branches-toggle", cx);
  assert.equal(routed.at(-1), "branches-toggle", "found: it runs");
}
// The filter text sent while waiting is in the Branch tree's box, and stays once found.
{
  const log = panel({ view: "log", folder: "/b" });
  log.route("branches-filter:feat", cx);
  draw(log);
  found(log, "/b");
  draw(log);
  assert.equal(log.branches.input.value(), "feat", "waiting: the filter text set, kept once found");
}

// A command refused now is dropped before anything runs for it: a script's write reads no
// opt-in first, and main.js asks the same before it opens the VCS Operations popup.
{
  const log = panel({ view: "log", folder: "/b" });
  let asked = 0;
  log.whenScripted = () => { asked++; };
  log.command("log-fetch", cx);
  assert.ok(asked === 0 && !log.takes("vcs-ops"), "waiting: a script's Fetch reads no opt-in, and no VCS Operations popup");
  found(log, "/b");
  log.command("log-fetch", cx);
  assert.ok(asked === 1 && log.takes("vcs-ops"), "found: both");
  const main = readFileSync(join(MOD, "main.js"), "utf8");
  assert.ok(/name === "vcs-ops"\) \{ if \(this\.screen\.takes\?\.\(name\) !== false\) this\.say\(\(\) => vcsOpsCommand/.test(main), "main.js asks the screen before the popup");
}

// Cmd-Shift-V and the other commands are held back only while the search for the folder's
// repository goes: once it has ended without one (not a repository, git not reached) they
// run, and what needs a repository finds none.
{
  const log = panel({ view: "log", folder: "/b" });
  assert.ok(!log.takes("vcs-ops") && !log.takes("log-next"), "looking: neither");
  log.context = log.contextKey(); log.read = true; log.notRepo = true;
  assert.ok(log.takes("vcs-ops") && log.takes("log-next"), "not a repository: both run");
  log.notRepo = false; log.lost = true;
  assert.ok(log.takes("vcs-ops"), "git not reached: the same");
}

// git's answer in another case or with / for \ (Windows) is the repository drawn, not
// another one: after a cd the pick and the branch limit stay.
{
  const log = panel({ view: "log" });
  log.fixed = { folder: "C:\\Work\\Repo", on: null };
  found(log, "C:/Work/Repo");
  log.list.read = true;
  log.list.add({ commits: [COMMIT] }, true);
  log.select(COMMIT.hash, cx);
  log.branch = "feature-a";
  log.fixed = { folder: "C:\\Work\\Repo\\src", on: null };
  log.refresh(cx);
  answer(log, "c:/work/repo");
  assert.deepEqual([log.repo?.root, log.picks.picked.size, log.branch], ["C:/Work/Repo", 1, "feature-a"], "the same repository in git's words: taken back with the pick and the branch limit");
}

// A cd back into a submodule seen before: the parent's rows while the search looks, then
// what the submodule showed when it was left, once the search finds it there. Moved on
// before the answer, what it showed is kept.
{
  const log = panel({ view: "log" });
  const keyOf = (folder) => JSON.stringify([folder, null]);
  const go = (folder) => { log.fixed = { folder, on: null }; log.refresh(cx); };
  let restored = null;
  log.list.keep = () => ({ commits: [COMMIT] }); log.list.restore = () => {};
  log.branches.keep = () => ({ root: log.drawnRepo()?.root }); log.branches.restore = (was) => { restored = was; };
  log.fixed = { folder: "/a/sub", on: null };
  found(log, "/a/sub");
  go("/a");
  answer(log, "/a");
  go("/a/sub");
  assert.ok(log.drawnRepo()?.root === "/a" && !log.seen.has(keyOf("/a/sub")), "back in the submodule's folder: the parent's rows, what it showed taken out");
  go("/a/sub/x");
  assert.ok(log.seen.has(keyOf("/a/sub")), "a cd on before the answer: it is kept again");
  go("/a/sub");
  restored = null;
  answer(log, "/a/sub");
  assert.deepEqual([log.repo?.root, restored], ["/a/sub", { root: "/a/sub" }], "the submodule found: what it showed when left comes back");
}

// The panel's size comes in window px; its columns and toolbar are worked out in layout px.
{
  SETTINGS = { zoom: 1.5 };
  const log = panel({ view: "log" });
  draw(log);
  sized.get("log-root")({ width: 903 }, cx);
  assert.equal(log.width, 600, "at 150% zoom, 903 window px are a 600px card inside its border");
  SETTINGS = {};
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
// Collapse All pressed before the first read folds the branch folders that read brings too,
// with what was unfolded meanwhile (Local here) left open.
{
  const log = panel({ view: "log", folder: "/b" });
  log.context = log.contextKey();
  log.branches.reload(cx);
  log.branches.collapseAll(cx);
  log.branches.collapsed.delete("local");
  found(log, "/b");
  log.branches.reload(cx);
  log.branches.took({ ok: true, head: { branch: "main" }, local: [{ name: "feature/one" }, { name: "main" }], remote: [{ name: "origin/fix/two" }], tags: [] });
  assert.deepEqual([...log.branches.collapsed].sort(), ["local:feature/", "remote", "remote:origin/", "remote:origin/fix/", "tags"], "the folders of the first read fold too");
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
