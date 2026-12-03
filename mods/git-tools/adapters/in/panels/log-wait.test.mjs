// bun log-wait.test.mjs: the Log panel draws its columns while it looks for the repository
// (log-frame.js), and none of its parts throws while drawing without one. The panel imports
// Herdr's modules, which only the app has: here bun's module plugin puts stand-ins in their
// place, elements that take any call and note what they are given, and the panel is
// drawn as it is before its first search answers, after one that couldn't reach git, and
// outside a repository; at a zoom; in a narrow column. And which moves are drawn at once,
// what a folder left keeps, how Collapse All holds while the panel looks, how often a
// frame reads where it is, how a panel behind the Git console takes up what came
// meanwhile, and how it opens cmd-shift-v's popup handed to it there. Nothing is read but
// the one git answer a check gives: the timers and tasks it asks for run only when a check
// calls them.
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

// Each element keeps what the checks read: the ids it is given, its min_w and max_w, its
// size handler, whether it takes a click or a left press (a cover stopping presses takes
// one), its texts, the input state it draws as an Input, and the elements put in it.
const nodes = new WeakMap();
function element() {
  const node = { ids: [], min: undefined, max: undefined, size: null, click: false, press: false, texts: [], input: null, kids: [] };
  const put = (c) => { if (typeof c === "string") node.texts.push(c); else if (nodes.has(c)) node.kids.push(nodes.get(c)); };
  const self = new Proxy({}, {
    get(_t, k) {
      if (k === "then" || typeof k === "symbol") return undefined;
      if (k === "when") return (on, fn) => (on ? fn(self) : self);
      if (k === "id") return (id) => { node.ids.push(String(id)); return self; };
      if (k === "min_w") return (w) => { node.min = w; return self; };
      if (k === "max_w") return (w) => { node.max = w; return self; };
      if (k === "on_size_change") return (fn) => { node.size = fn; return self; };
      if (k === "on_click") return () => { node.click = true; return self; };
      if (k === "on_mouse_down") return (button) => { if (button === "left") node.press = true; return self; };
      if (k === "child") return (c) => { put(c); return self; };
      if (k === "children") return (list) => { for (const c of list ?? []) put(c); return self; };
      return () => self;
    },
  });
  nodes.set(self, node);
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
let LAYOUT = null; // what herdr's layout() gives: a check sets the Git panel
let SPACES = []; // what herdr's spaces() gives: a check sets the shown space's folder
let EXEC = never; // what herdr's exec does: a check answers git
const FAKES = {
  "gpui-kit": { div: element, svg: element, image: element, list: element, View: class {} },
  "gpui-base": { h_flex: element, v_flex: element, InputState: { new: inputState }, Input: { new: (state) => { const el = element(); nodes.get(el).input = state; return el; } } },
  herdr: {
    theme: () => new Proxy({}, { get: () => "#808080" }),
    props: () => ({ view: "log" }), settings: () => SETTINGS, shared: () => null,
    spaces: () => { looked++; return SPACES; }, panes: () => [], focused: () => null, layout: () => LAYOUT,
    exec: (...args) => EXEC(...args), run: never, readTextFile: never, writeTextFile: never, appHome: never, home: never,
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

// The host's context: timers and tasks are taken, and run only when a check calls them
// (afters, everies: [ms, fn]); anything else is ANY. notify counts the redraws asked for.
let afters = [], everies = [];
const handle = (fn) => new Proxy({ cancel: () => { everies = everies.filter((e) => e[1] !== fn); } }, { get: (t, k) => (k in t ? t[k] : k === "then" ? undefined : ANY) });
const TIMER = { after: (ms, fn) => { afters.push([ms, fn]); return ANY; }, every: (ms, fn) => { everies.push([ms, fn]); return handle(fn); } };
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
// Draws the panel and reads only the elements its render returns reaches, so a part built
// but left out of the tree counts as not drawn: the ids; the min_w, max_w and size handler by
// id; the ids that take a click or a left press, without the "~…" a tooltip adds (ui.js
// tip); the texts; the input states drawn as Inputs (the ones that take the keyboard).
let ids = [], mins = new Map(), maxes = new Map(), sized = new Map(), clicked = new Set(), pressed = new Set(), texts = [], inputs = [];
function draw(log) {
  const root = log.render(cx);
  assert.ok(nodes.has(root), "the panel's render returns an element");
  ids = []; mins = new Map(); maxes = new Map(); sized = new Map(); clicked = new Set(); pressed = new Set(); texts = []; inputs = [];
  const walk = (node) => {
    for (const id of node.ids) {
      ids.push(id);
      if (node.min !== undefined) mins.set(id, node.min);
      if (node.max !== undefined) maxes.set(id, node.max);
      if (node.size) sized.set(id, node.size);
      if (node.click) clicked.add(id.split("~")[0]);
      if (node.press) pressed.add(id.split("~")[0]);
    }
    texts.push(...node.texts);
    if (node.input) inputs.push(node.input);
    node.kids.forEach(walk);
  };
  walk(nodes.get(root));
  return new Set(ids);
}
// The panel on repository `root`, found for the folder shown, its folder taken up.
function found(log, root) {
  log.repo = { git: ANY, root, on: null, folder: root }; log.folder = root; log.read = true; log.notRepo = false;
  log.context = log.contextKey();
}
const has = (seen, list) => list.filter((id) => !seen.has(id));
const COMMIT = { hash: "a".repeat(40), parents: [], subject: "A change", author: "A", email: "a@example.com", date: 0, time: 0, refs: [] };
// The VCS widget on `key`'s folder, showing a branch.
function widgetOn(log, key, name) {
  log.widget.context = key;
  log.widget.repo = { git: ANY, root: JSON.parse(key)[0], on: null };
  log.widget.heads = { ok: true, head: { branch: name }, current: { name, ahead: 1, behind: 0 } };
  log.widget.op = null;
}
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

// One frame reads where the panel is at most once for the panel and once for the VCS widget
// (location() reads every space, tab and pane, and Herdr cuts a render off at about 50 ms),
// however often the parts ask through frame.
{
  const log = panel({ view: "log" });
  log.fixed = null;
  found(log, "/a");
  log.list.read = true;
  log.list.add({ commits: [COMMIT] }, true);
  log.branches.read = true;
  looked = 0;
  draw(log);
  assert.ok(looked <= 2, `one frame reads where the panel is at most twice (the VCS widget's own look included), not ${looked} times`);
}

// Every move leaves the panel with no repository until the search answers, so the panel
// writes nothing to the one left. A move to another repository, to none or to another machine is
// drawn at once: the folder left's commits would stay up through the DWELL ms the move
// waits, and the search after it. A cd inside the repository shown with nothing picked is
// drawn only when remembered: until the search answers the window keeps that repository's
// last frame (C:\work\repo\src is inside C:/work/repo).
for (const [from, to, on, drawn] of [
  ["/a", "/b", null, true], ["/a", "/ab", null, true], ["/a", "/a/src", "box", true],
  ["/a", "/a/src", null, false], ["/a", "/a", null, false], ["C:/work/repo", "C:\\work\\repo\\src", null, false],
]) {
  const log = panel({ view: "log" });
  log.fixed = { folder: from, on: null };
  found(log, from);
  log.fixed = { folder: to, on };
  if (to === from) log.context = JSON.stringify([`${from}/src`, null]);
  notified = 0;
  log.refresh(cx);
  assert.equal(log.repo, null, `${from} → ${to}${on ? ` on ${on}` : ""}: no repository to write to until the search answers`);
  assert.equal(notified > 0, drawn, `${from} → ${to}${on ? ` on ${on}` : ""}: ${drawn ? "drawn at once" : "the last frame kept"}`);
}

// Any move lets go of the picked commit, and Commit details redraws as it does: a cd inside
// the repository shown, to a folder not remembered, with a commit picked shows the columns'
// skeletons at once.
{
  const log = panel({ view: "log" });
  log.fixed = { folder: "/a", on: null };
  found(log, "/a");
  log.selected = COMMIT.hash;
  log.fixed = { folder: "/a/src", on: null };
  notified = 0;
  log.refresh(cx);
  assert.equal(log.repo, null, "/a → /a/src, a commit picked: no repository to write to until the search answers");
  assert.equal(log.selected, null, "/a → /a/src: the picked commit is let go of");
  assert.ok(notified > 0, "/a → /a/src, a commit picked: drawn at once");
  const seen = draw(log);
  assert.deepEqual(has(seen, ["branch-tree-wait", "commit-list-wait", "log-details-notice"]), [], "/a → /a/src, a commit picked: the columns' skeletons");
}

// Waiting, what would act on a repository takes no click: Fetch in both toolbars and Go to
// Hash are off, the search box's toggles inert. Both filter rows lie under a cover that
// stops the left press. Once the repository is found the same buttons take clicks.
{
  const ACTING = ["log-fetch", "log-branch-fetch", "log-go-to-hash", "log-search-regex", "log-search-case"];
  const log = panel({ view: "log", folder: "/a" });
  const seen = draw(log);
  assert.deepEqual(has(seen, ACTING), [], "waiting: the buttons are drawn");
  assert.deepEqual(ACTING.filter((id) => clicked.has(id)), [], "waiting: none of them takes a click");
  assert.deepEqual(["log-filters-wait", "log-branch-filter-wait"].filter((id) => !pressed.has(id)), [], "waiting: both filter rows are under a cover that stops the press");
  found(log, "/a");
  draw(log);
  assert.deepEqual(ACTING.filter((id) => !clicked.has(id)), [], "found: they take clicks");
}

// A folder left keeps what it showed under its own key: a cd not answered yet keeps nothing
// (there is no repository then), so a submodule never comes back with its parent's rows,
// and the folder before comes back at once, drawn, a cd inside or not.
{
  const log = panel({ view: "log" });
  const keyOf = (folder) => JSON.stringify([folder, null]);
  const go = (folder) => { log.fixed = { folder, on: null }; notified = 0; log.refresh(cx); };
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
  assert.ok(log.repo?.root === "/a" && notified > 0, "back on /a: shown at once");
  go("/a/src");
  found(log, "/a");
  go("/a");
  assert.ok(log.repo?.root === "/a" && notified > 0, "a cd back to a folder remembered inside the same repository: shown at once");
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

// A narrow column: the toolbar's buttons keep their room and the search box its least, the
// VCS widget takes at most what those leave, the filter row the rest. 600px inside the card
// with the Branch tree shown leaves the Commit list 375px. Found, the widget shows a long
// branch name.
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
  assert.ok(mins.get("log-filter-box") >= mins.get("log-search"), `narrow, ${state}: the filter row keeps the search box's least width, ${mins.get("log-search")}px, not ${mins.get("log-filter-box")}px`);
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

// The git-tools layout's Git panel with `active` in front.
const gitPanel = (active) => ({ id: "root", type: "column", children: [{ id: "git-log", type: "stack", active, children: [
  { id: "git-log-panel", type: "block", content: { mod: "git-tools", props: { view: "log" } } },
  { id: "git-console", type: "block", content: { mod: "git-tools", props: { view: "console", panel: true } } },
] }] });
const looks = () => everies.filter(([ms]) => ms === 1000);
// In front again: the look timer stops and sets the catch-up at 0, which is run.
function toFront() {
  LAYOUT = gitPanel("git-log-panel");
  afters = [];
  looks()[0]?.[1](cx);
  afters.find(([ms]) => ms === 0)?.[1](cx);
}
const spaceAt = (folder) => [{ id: "s1", active: true, folder, machine: null }];

// Behind the Git console a poll reads nothing and only marks the panel behind. One timer
// then looks at the layout each second, and once the Log tab is in front it takes up what
// came meanwhile at once, not at the next 10 s poll.
{
  LAYOUT = gitPanel("git-console");
  const log = panel({ view: "log" });
  found(log, "/b");
  afters = []; everies = [];
  let polled = 0;
  const poll = log.poll.bind(log);
  log.poll(cx);
  log.poll(cx);
  assert.ok(log.owed?.has("poll"), "behind the console a poll is owed");
  assert.equal(looks().length, 1, "and one timer looks for the front, however many polls");
  log.poll = (cx) => { polled++; poll(cx); };
  looks()[0][1](cx);
  assert.equal(looks().length, 1, "still behind: it keeps looking");
  assert.equal(polled, 0, "and reads nothing");
  LAYOUT = gitPanel("git-log-panel");
  afters = [];
  looks()[0][1](cx);
  assert.equal(looks().length, 0, "in front: the look stops");
  const took = afters.find(([ms]) => ms === 0);
  assert.ok(took, "and the catch-up is set at once");
  took[1](cx);
  assert.equal(polled, 1, "which reads once");
  LAYOUT = null;
}

// Every read starts at one gate. Behind the console the read a move held for DWELL ms reads
// nothing when its timer rings; in front again it starts.
{
  const { dwell } = await import("../logic/later.js");
  let clock = 0;
  LAYOUT = gitPanel("git-log-panel");
  SPACES = spaceAt("/b");
  const log = panel({ view: "log" });
  log.stay = dwell({ now: () => clock });
  found(log, "/b");
  SPACES = spaceAt("/c");
  afters = []; everies = [];
  log.refresh(cx);
  const held = afters.find(([ms]) => ms > 0);
  assert.ok(held, "a move holds its read");
  LAYOUT = gitPanel("git-console");
  clock = 1000;
  held[1](cx);
  assert.equal(log.finding.busy(), false, "behind the console the held read doesn't start");
  toFront();
  assert.equal(log.finding.busy(), true, "in front it starts");
  LAYOUT = null; SPACES = [];
}
// Behind the console the VCS widget in the Log toolbar reads nothing either, whether its
// watch wakes it or a "changed" comes; in front it reads once.
{
  LAYOUT = gitPanel("git-log-panel");
  SPACES = spaceAt("/b");
  const log = panel({ view: "log" });
  found(log, "/b");
  widgetOn(log, log.contextKey(), "main");
  LAYOUT = gitPanel("git-console");
  afters = []; everies = [];
  let spawned = 0;
  const spy = new Proxy({}, { get: (_t, k) => (k === "spawn" ? () => { spawned++; } : cx[k]) });
  log.widget.refresh(spy);
  log.event({ type: "changed", root: "/b" }, spy);
  assert.equal(spawned, 0, "behind the console the toolbar's widget reads nothing");
  assert.equal(looks().length, 1, "and one timer looks for the front");
  LAYOUT = gitPanel("git-log-panel");
  afters = [];
  looks()[0][1](spy);
  afters.find(([ms]) => ms === 0)?.[1](spy);
  assert.ok(spawned >= 1, "in front the widget and the refs are read");
  LAYOUT = null; SPACES = [];
}
// A poll behind the console while another copy writes on the repository still looks for the
// front: what it owes is read once the panel is in front and the write is over.
{
  LAYOUT = gitPanel("git-console");
  const log = panel({ view: "log" });
  found(log, "/b");
  log.locks = { holder: () => ({ key: "commit" }) };
  afters = []; everies = [];
  log.poll(cx);
  assert.equal(looks().length, 1, "under a write behind the console one timer looks for the front");
  LAYOUT = null;
}

// cmd-shift-v behind the console, handed on by the tab line (vcsOpsHanded): on the focused
// folder's repository the popup opens at once. After a move behind the console its items
// would run on the folder left, so the panel reads the new one first, the one read that
// passes the gate there, and opens only once that read answers. Without a folder it opens.
{
  const { dwell } = await import("../logic/later.js");
  let clock = 0, opened = 0;
  const open = () => { opened++; };
  LAYOUT = gitPanel("git-console");
  SPACES = spaceAt("/b");
  const log = panel({ view: "log" });
  log.stay = dwell({ now: () => clock });
  found(log, "/b");
  log.vcsOpsHanded(cx, open);
  assert.equal(opened, 1, "on the focused folder's repository: at once");
  assert.equal(log.handedOps, null);
  SPACES = spaceAt("/c");
  afters = []; everies = [];
  log.vcsOpsHanded(cx, open);
  assert.equal(opened, 1, "after a move: not on the folder left");
  assert.equal(log.repo, null, "whose repository is let go of");
  const held = afters.find(([ms]) => ms > 0);
  assert.ok(held, "the move's read is held as any is");
  clock = 1000;
  // The read runs here: git answers that /c is a repository.
  let answer = null;
  EXEC = (_cmd, args) => (args.includes("--show-toplevel") ? new Promise((go) => { answer = () => go({ code: 0, stdout: "/c\n", stderr: "" }); }) : never());
  const runs = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { fn(runs); } : cx[k]) });
  held[1](runs);
  assert.equal(log.finding.busy(), true, "then starts behind the console");
  assert.equal(log.handedOps, open, "and the popup waits for it");
  await new Promise((go) => setTimeout(go, 0));
  assert.equal(opened, 1, "not before git answers");
  answer();
  await new Promise((go) => setTimeout(go, 0));
  assert.equal(opened, 2, "once the read answers, the popup opens");
  assert.equal(log.repo?.root, "/c", "on the focused folder's repository");
  EXEC = never;
  SPACES = [{ id: "s1", active: true, folder: null, machine: null }];
  log.vcsOpsHanded(cx, open);
  assert.equal(opened, 3, "no folder: nothing to read, it opens");
  assert.equal(log.handedOps, null);
  log.poll(cx);
  assert.ok(log.owed.has("poll"), "and the gate holds again behind the console");
  LAYOUT = null; SPACES = [];
}

// A context whose tasks run: what a check needs to see a read answer.
const running = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { fn(running); } : cx[k]) });
const tick = () => new Promise((go) => setTimeout(go, 0));

// A move behind the console lets go of the repository left at once, though the read of the
// folder moved to waits for the front: nothing the panel writes can land on the repository
// left. So a refresh that rings behind the console (the read a move held) lets go of it; with
// none, a write before the first frame in front's timer takes it up is refused.
{
  LAYOUT = gitPanel("git-console");
  SPACES = spaceAt("/b");
  const log = panel({ view: "log" });
  found(log, "/b");
  SPACES = spaceAt("/c");
  afters = []; everies = [];
  log.refresh(cx);
  assert.equal(log.repo, null, "a refresh behind the console lets go of the repository left");
  assert.equal(log.context, log.contextKey(), "and takes up the folder moved to");
  assert.equal(log.finding.busy(), false, "reading nothing");
  assert.ok(log.owed.has("refresh"), "till the front");
  LAYOUT = null; SPACES = [];
}
{
  LAYOUT = gitPanel("git-console");
  SPACES = spaceAt("/b");
  const log = panel({ view: "log" });
  found(log, "/b");
  SPACES = spaceAt("/c");
  LAYOUT = gitPanel("git-log-panel");
  afters = []; everies = [];
  draw(log);
  // render can't stop the watch or ask for a redraw: the move is taken up from a timer, and
  // till then a write on the repository left is refused.
  let spawned = 0;
  const spy = new Proxy({}, { get: (_t, k) => (k === "spawn" ? () => { spawned++; } : cx[k]) });
  log.fetch(spy);
  assert.equal(spawned, 0, "no refresh behind it: Fetch in the first frame in front runs nowhere");
  assert.ok(!log.busy, "and takes no lock");
  const took = afters.find(([ms]) => ms === 0);
  assert.ok(took, "the folder moved to is taken up from a timer");
  took[1](cx);
  assert.equal(log.repo, null, "which lets go of the repository left");
  LAYOUT = null; SPACES = [];
}

// A read begun in front whose answer comes behind the console starts no read of its own: what
// it found is owed, read once the panel is in front. A poll's answer, and the search's.
{
  LAYOUT = gitPanel("git-log-panel");
  SPACES = spaceAt("/b");
  const log = panel({ view: "log" });
  found(log, "/b");
  log.drawsWidget = () => false;
  let open;
  const gate = new Promise((go) => { open = go; });
  log.repo.git = { read: async () => { await gate; return { ok: true, out: "moved", err: "" }; } };
  log.refs = "before";
  let reloads = 0;
  log.reload = () => { reloads++; };
  afters = []; everies = [];
  log.poll(running);
  LAYOUT = gitPanel("git-console");
  open();
  await tick();
  assert.equal(reloads, 0, "a poll's answer behind the console reads nothing more");
  assert.ok(log.owed.has("poll"), "it is owed");
  assert.equal(looks().length, 1, "and one timer looks for the front");
  LAYOUT = null; SPACES = [];
}
{
  LAYOUT = gitPanel("git-log-panel");
  SPACES = spaceAt("/b");
  const log = panel({ view: "log" });
  let answer = null;
  EXEC = (_cmd, args) => (args.includes("--show-toplevel") ? new Promise((go) => { answer = () => go({ code: 0, stdout: "/b\n", stderr: "" }); }) : never());
  let reloads = 0;
  log.reload = () => { reloads++; };
  afters = []; everies = [];
  log.refresh(running);
  assert.equal(log.finding.busy(), true);
  LAYOUT = gitPanel("git-console");
  await tick();
  answer();
  await tick();
  assert.equal(log.repo?.root, "/b", "the search behind the console still lands");
  assert.equal(reloads, 0, "but the reads it would start wait for the front");
  assert.ok(log.owed.has("poll"), "owed");
  EXEC = never;
  LAYOUT = null; SPACES = [];
}

// A poll made in front pays the one owed: the look timer then reads nothing again. One a
// write kept from reading stays owed.
{
  LAYOUT = gitPanel("git-console");
  SPACES = spaceAt("/b");
  const log = panel({ view: "log" });
  found(log, "/b");
  log.drawsWidget = () => false;
  afters = []; everies = [];
  log.poll(cx);
  assert.ok(log.owed.has("poll"));
  LAYOUT = gitPanel("git-log-panel");
  log.locks = { holder: () => ({ key: "commit" }) };
  log.poll(running);
  assert.ok(log.owed.has("poll"), "a write kept it from reading: still owed");
  log.locks = { holder: () => null };
  log.repo.git = { read: async () => ({ ok: true, out: "", err: "" }) };
  log.poll(running);
  assert.equal(log.owed.has("poll"), false, "a poll that reads pays it");
  LAYOUT = null; SPACES = [];
}

console.log("log-wait: ok");
