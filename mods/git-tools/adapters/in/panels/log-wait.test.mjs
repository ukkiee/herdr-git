// bun log-wait.test.mjs: the Log panel draws its columns while it looks for the repository
// (log-frame.js), and none of its parts throws while drawing without one. The panel imports
// Herdr's modules, which only the app has: here bun's module plugin puts stand-ins in their
// place, elements that take any call and note what they are given, and the panel is
// drawn as it is before its first search answers, after one that couldn't reach git, and
// outside a repository; at a zoom; in a narrow column. And which moves are drawn at once,
// what a folder left keeps, how Collapse All holds while the panel looks, how often a
// frame reads where it is, how a panel behind the Git console takes up what came
// meanwhile, how the four screens that follow the focus hold still under a peek (the
// Commit panel, the Files panel and the VCS widget block made here too), and where a write goes: a menu picked after the screen moved, a remembered
// folder before its repository is found again, a button drawn before the screen moved.
// Nothing is read: the timers and tasks it asks for run only when a check calls them.
// Branches… from the panel, the VCS widget's read of a remembered folder and the Commit
// list read again after refs moved are the scenes that run git, each in a repository of
// its own.
import "../../../../../tools/test-env.mjs";
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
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
// size handler, whether it takes a click (and its handler, which a check can call) or a left
// press (a cover stopping presses takes one), its press handlers by button, its texts, the input state it draws as an Input, and the elements put in it. A
// Popover's trigger is put in it; its content is kept apart, as the app draws it only open.
const nodes = new WeakMap();
function element() {
  const node = { ids: [], min: undefined, max: undefined, size: null, click: false, press: false, texts: [], input: null, kids: [], content: [] };
  const put = (c) => { if (typeof c === "string") node.texts.push(c); else if (nodes.has(c)) node.kids.push(nodes.get(c)); };
  const self = new Proxy({}, {
    get(_t, k) {
      if (k === "then" || typeof k === "symbol") return undefined;
      if (k === "when") return (on, fn) => (on ? fn(self) : self);
      if (k === "id") return (id) => { node.ids.push(String(id)); return self; };
      if (k === "min_w") return (w) => { node.min = w; return self; };
      if (k === "max_w") return (w) => { node.max = w; return self; };
      if (k === "on_size_change") return (fn) => { node.size = fn; return self; };
      if (k === "on_click") return (fn) => { node.click = true; node.onClick = fn; return self; };
      if (k === "on_mouse_down") return (button, fn) => { if (button === "left") node.press = true; (node.downs ??= {})[button] = fn; return self; };
      if (k === "child" || k === "trigger") return (c) => { put(c); return self; };
      if (k === "content") return (c) => { if (nodes.has(c)) node.content.push(nodes.get(c)); return self; };
      if (k === "open") return (on) => { node.open = on; return self; };
      if (k === "on_open_change") return (fn) => { node.onOpen = fn; return self; };
      if (k === "overlay_closable") return (on) => { node.overlay = on; return self; };
      if (k === "on_mouse_down_out") return (fn) => { node.out = fn; return self; };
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
let FOCUSED = null; // what herdr's focused() gives: a check opens a peek
// What herdr's exec, watchFolder and openOverlay do: a check that runs git sets them.
let EXEC = never, WATCH = never, OVERLAY = () => {};
const FAKES = {
  "gpui-kit": { div: element, svg: element, image: element, list: element, View: class {} },
  "gpui-base": {
    h_flex: element, v_flex: element, InputState: { new: inputState }, Input: { new: (state) => { const el = element(); nodes.get(el).input = state; return el; } },
    Popover: { new: (id) => { const el = element(); nodes.get(el).ids.push(String(id)); return el; } },
  },
  herdr: {
    theme: () => new Proxy({}, { get: () => "#808080" }),
    props: () => ({ view: "log" }), settings: () => SETTINGS, shared: () => null,
    spaces: () => { looked++; return SPACES; }, panes: () => [], focused: () => FOCUSED, layout: () => LAYOUT,
    exec: (...a) => EXEC(...a), run: never, readTextFile: never, writeTextFile: never, appHome: never, home: never,
    pickFolder: never, watchFolder: (...a) => WATCH(...a), notify: () => {}, setShared: () => {},
    openOverlay: (...a) => OVERLAY(...a), closeOverlay: () => {}, nextCommand: () => null,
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
const { chipWidth } = await import("../logic/ui-size.js");
const { grace, GRACE } = await import("../logic/later.js");
const { SEARCH_KEEP, SEARCH_BARE, SEARCH_TOGGLES, INPUT_LEAST } = await import("./log-filters.js");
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
// contents: by Popover id, the ids its content holds, popovers in it included, whose max_w
// goes in maxes too. popovers: by Popover id, in the row or in another's content, { open,
// onOpen, overlay } (its open state, the handler the app tells a press on its trigger,
// outside it or Escape, and whether a press outside it closes it). outs: by Popover id, the
// handler its content gives a press outside it (on_mouse_down_out).
let ids = [], mins = new Map(), maxes = new Map(), sized = new Map(), clicked = new Set(), pressed = new Set(), texts = [], inputs = [], contents = new Map(), popovers = new Map(), outs = new Map();
const popover = (node) => {
  if (node.onOpen) popovers.set(node.ids[0], { open: node.open, onOpen: node.onOpen, overlay: node.overlay ?? true });
  for (const c of node.content) if (c.out) outs.set(node.ids[0], c.out);
};
const idsIn = (node, out = new Set()) => {
  for (const id of node.ids) { out.add(id); if (node.max !== undefined) maxes.set(id, node.max); }
  popover(node);
  for (const kid of [...node.kids, ...node.content]) idsIn(kid, out);
  return out;
};
function draw(log) {
  const root = log.render(cx);
  assert.ok(nodes.has(root), "the panel's render returns an element");
  ids = []; mins = new Map(); maxes = new Map(); sized = new Map(); clicked = new Set(); pressed = new Set(); texts = []; inputs = []; contents = new Map(); popovers = new Map(); outs = new Map();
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
    popover(node);
    if (node.content.length) contents.set(node.ids[0], idsIn({ ids: [], kids: node.content, content: [] }));
    node.kids.forEach(walk);
  };
  walk(nodes.get(root));
  return new Set(ids);
}
// The panel on repository `root`, found for the folder shown, its folder taken up.
function found(log, root) {
  log.repo = { git: ANY, root, on: null, folder: root }; log.folder = root; log.read = true; log.notRepo = false; log.confirmed = true;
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

// A move to a folder the panel doesn't remember in the repository shown leaves it with no
// repository until the search answers, so the panel writes nothing to the one left. A move to another repository, to none or to another machine is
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

// Such a move lets go of the picked commit, and Commit details redraws as it does: a cd inside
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

// Commit details while picked commits are read (no read answers here: cx.spawn does nothing).
// A first pick leaves the tree blank under what the list knows, then shows the skeleton once
// GRACE is up. With a commit's files shown, the next pick keeps them, their rows taking no
// click, until GRACE after that pick: picking on meanwhile doesn't count again. A wait
// already showing the skeleton goes on showing it.
{
  let now = 0;
  const log = panel({ view: "log" });
  found(log, "/a");
  const d = log.details;
  d.grace = grace({ now: () => now });
  const tree = () => { const seen = draw(log); return { tree: seen.has("log-detail-tree"), skeleton: seen.has("log-detail-wait"), rows: seen.has("log-detail-file-0"), clicks: clicked.has("log-detail-file-0") }; };
  const pick = (c) => { afters = []; d.show(c, cx); return afters.filter(([ms]) => ms === GRACE).length; };
  const answer = (c) => {
    d.answered();
    d.info = { ok: true, hash: c.hash, message: c.subject, author: c.author, email: c.email, authorTime: 0, committer: c.author, committerEmail: c.email, commitTime: 0, files: [{ path: "a.txt", status: "modified" }] };
    d.build(); d.describe();
  };
  const [B, C] = ["b", "c"].map((x) => ({ ...COMMIT, hash: x.repeat(40), subject: x }));
  assert.equal(pick(COMMIT), 1, "a first pick: a timer for GRACE");
  assert.deepEqual(tree(), { tree: true, skeleton: false, rows: false, clicks: false }, "a first pick within GRACE: the tree blank");
  now += GRACE;
  assert.deepEqual(tree(), { tree: true, skeleton: true, rows: false, clicks: false }, "past GRACE: the skeleton");
  answer(COMMIT);
  assert.deepEqual(tree(), { tree: true, skeleton: false, rows: true, clicks: true }, "answered: its files");
  assert.equal(pick(B), 1, "the next pick: a timer for GRACE");
  assert.deepEqual(tree(), { tree: true, skeleton: false, rows: true, clicks: false }, "within GRACE: the last files kept, taking no click");
  now += GRACE - 1;
  assert.equal(pick(C), 0, "picking on: the same wait");
  assert.deepEqual(tree(), { tree: true, skeleton: false, rows: true, clicks: false }, "picked on within GRACE: still kept");
  now += 1;
  assert.deepEqual(tree(), { tree: true, skeleton: true, rows: false, clicks: false }, "GRACE after the first pick: the skeleton");
  assert.equal(pick(B), 0);
  assert.deepEqual(tree(), { tree: true, skeleton: true, rows: false, clicks: false }, "a wait past GRACE goes on showing the skeleton");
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
// and the folder before comes back at once: drawn from another place, kept as it is from
// a folder remembered in the same repository.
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
  const inside = log.repo;
  go("/a");
  assert.equal(log.repo, inside, "a cd back to a folder remembered inside the same repository: what is shown stays");
}

// Coming back to a folder left with a commit picked: it is picked again, and Commit details
// shows what the list knows of it at once and reads the rest once the folder has stayed
// (reload). Only commits of the list's first batch are kept, and they wait for the first
// list read when the list kept can't show (another repository's filter still set). A move to
// a folder the panel remembers in the repository shown keeps what is shown, picks and all,
// and the search after it only asks whether anything changed (poll); the Refresh button
// reads it all again. A folder not remembered inside it lets go of everything until the
// search answers; then a view kept of the repository found comes back with its picks (folds
// pressed meanwhile stay), and none of a repository of its own (a submodule) does. A view
// kept put over another repository's tree leaves none of that tree's cursor. What is kept
// doesn't change with the list shown afterwards.
{
  const C2 = { ...COMMIT, hash: "b".repeat(40), subject: "Two" }, C3 = { ...COMMIT, hash: "c".repeat(40), subject: "Three" }, C4 = { ...COMMIT, hash: "d".repeat(40), subject: "Four" };
  const TREE = { ok: true, head: { branch: "main" }, local: [{ name: "feature/new" }, { name: "main" }], remote: [{ name: "origin/feature/new" }], tags: [] };
  let spawned = 0;
  const spy = new Proxy({}, { get: (_t, k) => (k === "spawn" ? () => { spawned++; } : cx[k]) });
  const go = (log, folder) => { log.fixed = { folder, on: null }; log.refresh(spy); };
  const picked = (log) => [...log.picks.picked].join(" ");
  const keyOf = (folder) => JSON.stringify([folder, null]);
  // The panel on `root`, its Branch tree and list read, `hash` picked with its files read.
  const shown = (hash, commits = [COMMIT, C2, C3], root = "/a") => {
    const log = panel({ view: "log" });
    log.fixed = { folder: root, on: null };
    found(log, root);
    log.branches.reload(spy); log.branches.took(TREE); log.branches.read = true; log.branches.build();
    log.list.reload(spy);
    log.list.add({ commits }, true);
    log.list.read = true;
    log.pick(hash, spy);
    log.details.info = { ok: true, hash, message: "A change", files: [{ path: "a.txt", status: "modified" }] };
    log.details.build(); log.details.describe();
    return log;
  };

  let log = shown(C2.hash);
  log.branches.setFold("remote", true, spy);
  go(log, "/b");
  assert.equal(picked(log), "", "/a → /b: nothing picked there");
  const left = log.seen.get(keyOf("/a"));
  assert.ok(Object.keys(left).sort().join() === "branches,folder,list,me,picks,repo" && [...left.picks.picked].join() === C2.hash, "what /a keeps of the commit picked is its hash alone, nothing of Commit details");
  spawned = 0;
  go(log, "/a");
  assert.equal(picked(log), C2.hash, "back on /a: the commit picked there is picked again");
  assert.equal(log.selected?.hash, C2.hash, "back on /a: and selected");
  assert.ok(log.details.commit?.hash === C2.hash && log.details.text?.items[0].text === "Two", "back on /a: Commit details shows what the list knows of it at once");
  assert.equal(log.details.info, null, "back on /a: its files are read again, not taken from before");
  assert.ok(log.branches.collapsed.has("remote"), "back on /a: the Branch tree folded as left");
  assert.equal(spawned, 0, "back on /a: nothing read before the folder has stayed");
  const turn = log.details.turn;
  log.reload(spy);
  assert.ok(log.details.turn > turn, "/a stayed: Commit details reads the commit, apart from the list's read");

  const many = Array.from({ length: 1001 }, (_, i) => ({ ...COMMIT, hash: i.toString(16).padStart(40, "0"), subject: `c${i}` }));
  log = shown(many[5].hash, many);
  log.pickWith(many[2].hash, { cmd: true }, spy);
  log.pickWith(many[1000].hash, { cmd: true }, spy);
  go(log, "/b");
  const keptPicks = log.seen.get(keyOf("/a")).picks;
  assert.deepEqual([...keptPicks.picked].sort(), [many[2].hash, many[5].hash], "/a left with a commit past the list's first batch picked: only the ones in it are kept");
  assert.equal(keptPicks.lead, many[2].hash, "/a left with the lead past the first batch: the newest commit still picked leads");

  log = shown(C2.hash);
  go(log, "/b");
  found(log, "/b");
  log.filterArgs = ["--grep=x"];
  go(log, "/a");
  assert.ok(!log.list.read && log.selected === null, "back on /a with /b's filter still set: the list kept doesn't show");
  draw(log);
  assert.ok(!clicked.has("log-cherry-pick"), "back on /a with /b's filter still set: Cherry-Pick is off while the commits picked wait for the list");
  log.filterArgs = [];
  log.list.add({ commits: [COMMIT, C2, C3] }, true);
  log.list.read = true;
  log.keepPicks(spy);
  assert.equal(log.selected?.hash, C2.hash, "/b's filter gone and /a's list read: the commit picked on /a is picked again");
  draw(log);
  assert.ok(clicked.has("log-cherry-pick"), "/a's list read: Cherry-Pick takes clicks");

  log = shown(C2.hash);
  go(log, "/a/src");
  assert.ok(log.repo === null && picked(log) === "", "/a → /a/src, not remembered: nothing to write to or picked until the search answers");
  log.branches.collapseAll(spy);
  log.foundRepo({ git: ANY, root: "/a", on: null, folder: "/a/src" }, spy);
  log.read = true;
  assert.equal(picked(log), C2.hash, "/a/src found in /a: the view kept of /a comes back, its picked commit too");
  assert.equal(log.details.commit?.hash, C2.hash, "/a/src found in /a: Commit details shows it");
  assert.ok(["local", "remote", "local:feature/"].every((k) => log.branches.collapsed.has(k)), "Collapse All pressed while /a/src was looked for stays over the folding kept of /a");
  log.pick(C3.hash, spy);
  const now = log.repo, rows = log.list.rows;
  spawned = 0;
  go(log, "/a");
  assert.ok(log.repo === now && log.list.rows === rows, "/a/src → /a, remembered in /a: what is shown stays");
  assert.equal(picked(log), C3.hash, "/a/src → /a: the commit picked on /a/src stays picked");
  go(log, "/a/src");
  assert.ok(log.repo === now && picked(log) === C3.hash, "/a → /a/src, remembered in /a: the same");
  assert.equal(spawned, 0, "a move inside the repository to a folder remembered there reads nothing at once");
  const kept = log.seen.get(keyOf("/a"));
  log.list.add({ commits: [C4] }, false);
  assert.ok(kept.list.commits.length === 3 && !kept.list.commits.includes(C4), "a list read further after the move leaves the view kept of /a as it was");

  // The search after the stay: git says /a again. Its tasks run here, git's other reads never answer.
  EXEC = (_cmd, args) => (args.includes("--show-toplevel") ? Promise.resolve({ code: 0, stdout: "/a\n", stderr: "" }) : never());
  let reloads = 0, polls = 0;
  log.reload = () => { reloads++; }; log.poll = () => { polls++; };
  log.stay = { moved() {}, hold: () => false, late: () => false };
  log.refs = "refs";
  const tasks = [];
  const runs = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(runs)); } : cx[k]) });
  log.fixed = { folder: "/a", on: null };
  log.refresh(runs);
  await tasks.shift();
  assert.ok(polls === 1 && reloads === 0, `/a/src → /a, found in /a again: only whether anything changed is asked (poll ${polls}, reload ${reloads})`);
  log.run("log.refresh", null, runs);
  await tasks.shift();
  assert.equal(reloads, 1, "the Refresh button reads everything again");
  // The Refresh button pressed while the move waits out its stay: everything is read then too.
  let holding = true;
  log.stay = { moved() {}, hold: () => holding, late: () => false };
  tasks.length = 0;
  log.fixed = { folder: "/a/src", on: null };
  log.refresh(runs);
  log.route("refresh", runs);
  holding = false;
  log.refresh(runs);
  await tasks.shift();
  assert.equal(reloads, 2, "the Refresh button pressed while a move inside the repository waits: everything is read again");
  EXEC = never;

  log = shown(C2.hash);
  go(log, "/b");
  found(log, "/a/sub");
  log.branches.reload(spy); log.branches.took(TREE); log.branches.read = true; log.branches.build();
  log.branches.cursor = log.branches.picked = "local:feature/new";
  log.foundRepo({ git: ANY, root: "/a", on: null, folder: "/a/sub" }, spy);
  assert.ok(log.branches.cursor === null && log.branches.picked === null, "/a/sub's tree, then /a found there: no row of /a/sub's tree is the cursor or the limit in /a's");

  log = shown(C2.hash);
  go(log, "/a/sub");
  log.foundRepo({ git: ANY, root: "/a/sub", on: null, folder: "/a/sub" }, spy);
  assert.ok(picked(log) === "" && !log.list.read, "/a/sub found as a repository of its own: nothing of /a comes back, its skeleton shows");
}

// The panel's size comes in window px; its columns and toolbar are worked out in layout px.
{
  SETTINGS = { zoom: 1.5 };
  const log = panel({ view: "log" });
  draw(log);
  sized.get("log-root")({ width: 903 }, cx);
  assert.equal(log.width, 600, "at 150% zoom, 903 window px are a 600px card inside its border");
  // Bare in the Git panel's card: no border of its own.
  const bare = panel({ view: "log", bare: true });
  draw(bare);
  sized.get("log-root")({ width: 903 }, cx);
  assert.equal(bare.width, 602, "bare, the whole 602px");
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

// A column too narrow for the filter row folds the filter buttons behind ⋯ (log-filter-more),
// from the last, so none is cut: those left in the row fit beside the search box's kept width
// and ⋯, and the folded ones are drawn in ⋯'s popup. With all four folded, the search box's
// input keeps INPUT_LEAST px: in a narrower row its toggles move into ⋯'s popup, then Clear
// all filters; narrower still (260px), the input gets less, and nothing after the search box
// leaves the row. A wide column folds none and draws no ⋯. In English and Korean, whose names
// differ in width; a Log tab, so no VCS widget takes a share.
const TOGGLES = ["log-search-regex", "log-search-case"];
for (const [width, lang, kept, path] of [[2000, "en", 4], [820, "en", 4], [800, "en", 3], [800, "ko", 3], [780, "ko", 2], [700, "en", 1], [600, "en", 0], [300, "ko", 0], [300, "en", 0], [300, "en", 0, "src"], [280, "en", 0, "src"], [260, "ko", 0, "src"]]) {
  const what = `${width}px, ${lang}${path ? ", a Path filter set" : ""}`;
  const log = panel({ view: "log", folder: "/a" });
  log.lang = lang; log.t = translator(lang);
  found(log, "/a");
  if (path) log.filters.values.path = path;
  log.width = width;
  const seen = draw(log), c = log.columns(), tr = log.t;
  const FILTERS = [["branch", tr("log.branch")], ["user", tr("filters.user")], ["date", tr("log.date")], ["path", tr("log.path")]];
  const ID = FILTERS.map(([name]) => `log-filter-${name}`);
  const inRow = ID.filter((id) => seen.has(id)), folded = ID.filter((id) => !seen.has(id));
  assert.deepEqual(inRow, ID.slice(0, kept), `${what}: the first ${kept} stay in the row`);
  assert.equal(seen.has("log-filter-more"), kept < 4, `${what}: ⋯ is drawn only when some fold`);
  if (kept === 4) continue;
  const popup = contents.get("log-filter-more-popup") ?? new Set();
  assert.deepEqual(folded.filter((id) => !popup.has(id)), [], `${what}: the folded ones are in ⋯'s popup`);
  assert.deepEqual(inRow.filter((id) => popup.has(id)), [], `${what}: one in the row is not in ⋯'s popup too`);
  const buttons = ["log-graph-options", "log-refresh", "log-fetch", "log-cherry-pick", "log-display-options", "log-go-to-hash", "log-hide"].filter((id) => seen.has(id));
  const room = c.list - 6 * 2 - buttons.length * (24 + 2);
  const narrow = c.list < 760, toggles = TOGGLES.every((id) => seen.has(id));
  assert.equal(TOGGLES.every((id) => popup.has(id)), !toggles, `${what}: the toggles are in the search box or in ⋯'s popup`);
  if (path) assert.notEqual(seen.has("log-filter-clear"), popup.has("log-filter-clear"), `${what}: Clear all filters is in the row or in ⋯'s popup`);
  const clearing = seen.has("log-filter-clear") ? 4 + 24 : 0;
  const chips = FILTERS.slice(0, kept).reduce((sum, [name, label]) => sum + 4 + chipWidth(label, name === "path" ? path ?? "" : "", narrow), 0);
  if (kept) assert.ok(SEARCH_KEEP + chips + 4 + 24 + clearing <= room, `${what}: the search box's ${SEARCH_KEEP}px, ${kept} buttons and ⋯ fit in ${room}px`);
  assert.ok(mins.get("log-search") + chips + 4 + 24 + clearing <= room, `${what}: the search box's least width (${mins.get("log-search")}px) leaves ⋯ and what follows it in ${room}px`);
  // The search box takes what the row leaves it (flex_1): its input, what its other parts leave.
  const input = room - chips - 4 - 24 - clearing - SEARCH_BARE - (toggles ? SEARCH_TOGGLES : 0);
  if (c.list >= 280) assert.ok(input >= INPUT_LEAST, `${what}: the search box's input keeps ${INPUT_LEAST}px, not ${input}px`);
  else assert.ok(!toggles && !clearing, `${what}: the toggles and Clear all filters are in ⋯'s popup, ${input}px left for the input`);
}
assert.equal(INPUT_LEAST, 40, "the search box's input keeps about six Latin letters or three Hangul syllables (40px at 12px)");

// ⋯'s popup and the folded buttons' popups. ⋯ opens its popup; a folded button opens its own
// popup from there, and while that one is open a press outside ⋯'s popup doesn't close ⋯'s
// (the press may be in the button's popup, which the app counts as outside ⋯'s). Each popup
// tells a press outside it (outs): one told by both is outside both and closes both; one told
// by ⋯'s only is in the button's popup and closes nothing; one told by the button's only is
// elsewhere in ⋯'s popup (another button, the button's x), where the app closes the button's
// popup and ⋯'s stays. Escape closes the button's popup, then ⋯'s. A value picked closes both;
// a folded button's x clears it and leaves ⋯'s open.
{
  const log = panel({ view: "log", folder: "/a" });
  found(log, "/a");
  log.width = 600;
  const open = () => { draw(log); return ["log-filter-more-popup", "log-filter-date-popup"].map((id) => popovers.get(id)?.open); };
  const tell = (id, on) => popovers.get(id).onOpen(on, cx);
  const press = (at, ...told) => { const handlers = told.map((id) => outs.get(id)); for (const fn of handlers) fn({ position: at, button: "left", click_count: 1 }, cx); };
  const clock = () => { const due = afters; afters = []; for (const [, fn] of due) fn(cx); };
  assert.deepEqual(open(), [false, false], "600px: Date is folded, nothing open");
  assert.equal(popovers.get("log-filter-more-popup").overlay, true, "a press outside ⋯'s popup closes it while none of its buttons' is open");
  tell("log-filter-more-popup", true);
  assert.deepEqual(open(), [true, false], "⋯ opens its popup");
  tell("log-filter-date-popup", true);
  assert.deepEqual(open(), [true, true], "Date opens its popup inside ⋯'s");
  assert.equal(popovers.get("log-filter-more-popup").overlay, false, "while Date's popup is open, a press outside ⋯'s doesn't close it");
  assert.ok(outs.has("log-filter-more-popup") && outs.has("log-filter-date-popup"), "both popups listen for a press outside them");
  press({ x: 40, y: 300 }, "log-filter-more-popup");
  assert.deepEqual(open(), [true, true], "a press in Date's popup (outside ⋯'s only): both stay");
  clock();
  press({ x: 40, y: 300 }, "log-filter-date-popup");
  tell("log-filter-date-popup", false);
  assert.deepEqual(open(), [true, false], "a press elsewhere in ⋯'s popup, the same spot later: Date's closes, ⋯'s stays");
  assert.equal(popovers.get("log-filter-more-popup").overlay, true, "with Date's closed, a press outside ⋯'s closes it again");
  for (const order of [["log-filter-more-popup", "log-filter-date-popup"], ["log-filter-date-popup", "log-filter-more-popup"]]) {
    tell("log-filter-date-popup", true); open();
    press({ x: 900, y: 600 + order.length }, ...order);
    tell("log-filter-date-popup", false);
    assert.deepEqual(open(), [false, false], `a press outside both, ${order[0]} telling first: both close`);
    clock();
    tell("log-filter-more-popup", true); open();
  }
  tell("log-filter-date-popup", true); open();
  tell("log-filter-date-popup", false);
  assert.deepEqual(open(), [true, false], "Escape closes Date's popup first");
  tell("log-filter-more-popup", false);
  assert.deepEqual(open(), [false, false], "then ⋯'s");
  tell("log-filter-more-popup", true); open();
  tell("log-filter-date-popup", true); open();
  log.filters.set({ since: "2026-01-01", until: "", dateLabel: "" }, cx);
  assert.deepEqual(open(), [false, false], "a value picked closes both");
  tell("log-filter-more-popup", true); open();
  tell("log-filter-date-popup", true); open();
  press({ x: 120, y: 20 }, "log-filter-date-popup");
  tell("log-filter-date-popup", false);
  log.filters.clear("date", cx);
  assert.deepEqual(open(), [true, false], "a folded button's x closes its popup and leaves ⋯'s open");
  assert.equal(log.filters.values.since, "", "and clears it");
}

// A filter's popup is built only while it is open: closed, its content is an empty element, so
// a frame with every popup closed builds none of their rows and inputs. The first frame after
// it opens draws the input show() gave the keyboard, so typing lands there at once.
{
  const log = panel({ view: "log", folder: "/a" });
  found(log, "/a");
  log.width = 2000;
  const f = log.filters;
  const FIELDS = { branch: ["log-filter-branch-search", "branchInput"], user: ["log-filter-user-input", "userInput"], date: ["log-filter-date-since", "sinceInput"], path: ["log-filter-path-input", "pathInput"] };
  const find = (node, id) => (node.ids.includes(id) ? node : [...node.kids, ...node.content].map((k) => find(k, id)).find(Boolean));
  const inputsIn = (node, out = []) => { if (node.input) out.push(node.input); for (const k of [...node.kids, ...node.content]) inputsIn(k, out); return out; };
  draw(log);
  for (const name of Object.keys(FIELDS)) {
    assert.equal(popovers.get(`log-filter-${name}-popup`)?.open, false, `${name}: drawn closed`);
    assert.deepEqual([...(contents.get(`log-filter-${name}-popup`) ?? ["no content"])], [], `${name}: closed, its popup's content is empty`);
  }
  for (const [name, [id, key]] of Object.entries(FIELDS)) {
    let focused = null;
    for (const k of ["branchInput", "userInput", "sinceInput", "pathInput"]) { const state = f[k]; state.focus = () => { focused = state; }; }
    popovers.get(`log-filter-${name}-popup`).onOpen(true, cx);
    assert.equal(focused, f[key], `${name}: show() gives its input the keyboard`);
    const popup = find(nodes.get(log.render(cx)), `log-filter-${name}-popup`);
    assert.ok(popup && find({ ids: [], kids: popup.content, content: [] }, id), `${name}: the first frame open draws ${id}`);
    assert.ok(inputsIn({ ids: [], kids: popup.content, content: [] }).includes(focused), `${name}: the input drawn is the one with the keyboard`);
    for (const other of Object.keys(FIELDS).filter((n) => n !== name)) assert.deepEqual([...(contents.get(`log-filter-${other}-popup`) ?? [])], [], `${name} open: ${other}'s popup stays empty`);
    f.shut();
  }
}

// ⋯'s popup open when ⋯ goes (its last folded filter cleared) comes back closed with it. In
// English at 820px a Path set folds behind ⋯, as Clear all filters takes a share of the row.
{
  const log = panel({ view: "log", folder: "/a" });
  found(log, "/a");
  log.width = 820;
  log.filters.values.path = "src";
  assert.ok(draw(log).has("log-filter-more") && !contents.get("log-filter-more-popup")?.has("log-filter-branch"), "820px, a Path set: Path folds, alone");
  popovers.get("log-filter-more-popup").onOpen(true, cx);
  log.filters.clear("path", cx);
  assert.ok(!draw(log).has("log-filter-more"), "Path cleared: the four fit, no ⋯");
  log.filters.values.text = "fix";
  assert.ok(draw(log).has("log-filter-more"), "a search text: Clear all filters, and ⋯, come back");
  assert.equal(popovers.get("log-filter-more-popup").open, false, "⋯ comes back with its popup closed");
}

// ⋯'s popup is no wider than the window, less 8px each side: the app moves a popup into the
// window but doesn't narrow it, and the folded buttons wrap into rows instead. At a zoom the
// window's px are more than layout px.
{
  const log = panel({ view: "log", folder: "/a" });
  found(log, "/a");
  log.width = 300;
  draw(log);
  assert.equal(maxes.get("log-filter-more-row"), undefined, "with no window to read, ⋯'s popup has no bound");
  globalThis.window = { viewport_size: () => ({ width: 420, height: 800 }) };
  try {
    draw(log);
    assert.equal(maxes.get("log-filter-more-row"), 404, "a 420px window: ⋯'s popup takes at most 404px");
    SETTINGS = { zoom: 1.5 };
    draw(log);
    assert.equal(maxes.get("log-filter-more-row"), 264, "at 150%, 420 window px are 280px: at most 264px");
  } finally {
    SETTINGS = {};
    delete globalThis.window;
  }
}

// Beside the VCS widget, the filter row has what the widget's words need (ui-size.js
// widgetWidth), not the most the widget may take: beside `main` the four stay in a Commit list
// that would have folded three if the widget took its 260px; beside a long name they fold as
// they did. The widget shows in a Log panel, not in a Log tab.
for (const [name, kept] of [["main", 4], ["feature/a-branch-name-much-wider-than-the-column-has-room-for", 1]]) {
  const log = panel({ view: "log" });
  found(log, "/a");
  widgetOn(log, log.context, name);
  log.width = 1350;
  const seen = draw(log), c = log.columns();
  const inRow = ["branch", "user", "date", "path"].filter((n) => seen.has(`log-filter-${n}`)).length;
  assert.ok(seen.has("vcs-widget"), `${name}: the widget is drawn`);
  assert.equal(inRow, kept, `${c.list}px beside ${name}: ${kept} of the four stay in the row`);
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

// Behind the Git console a poll reads nothing and only marks the panel behind. One timer
// then looks at the layout each second, and once the Log tab is in front it takes up what
// came meanwhile at once, not at the next 10 s poll.
{
  const gitPanel = (active) => ({ id: "root", type: "column", children: [{ id: "git-log", type: "stack", active, children: [
    { id: "git-log-panel", type: "block", content: { mod: "git-tools", props: { view: "log" } } },
    { id: "git-console", type: "block", content: { mod: "git-tools", props: { view: "console", panel: true } } },
  ] }] });
  LAYOUT = gitPanel("git-console");
  const log = panel({ view: "log" });
  found(log, "/b");
  afters = []; everies = [];
  let polled = 0;
  const poll = log.poll.bind(log);
  log.poll(cx);
  log.poll(cx);
  assert.equal(log.stale, true, "behind the console a poll marks the panel behind");
  const looks = () => everies.filter(([ms]) => ms === 1000);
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

// Behind the console while another screen writes: the check waits for the lock and still
// sets the look for the front, so the panel catches up once in front, though the lock was
// let go of meanwhile and no "changed" came.
{
  const tree = (active) => ({ id: "root", type: "column", children: [{ id: "git-log", type: "stack", active, children: [
    { id: "git-log-panel", type: "block", content: { mod: "git-tools", props: { view: "log" } } },
    { id: "git-console", type: "block", content: { mod: "git-tools", props: { view: "console", panel: true } } },
  ] }] });
  LAYOUT = tree("git-console");
  const log = panel({ view: "log" });
  found(log, "/b");
  let held = true;
  log.locks = new Proxy({}, { get: (_t, k) => (k === "holder" ? () => (held ? "another" : null) : k === "then" ? undefined : ANY) });
  afters = []; everies = [];
  log.poll(cx);
  const looks = everies.filter(([ms]) => ms === 1000);
  assert.ok(log.stale && looks.length === 1, "a write and behind: marked behind, and the look for the front set");
  held = false;
  LAYOUT = tree("git-log-panel");
  let polled = 0;
  const poll = log.poll.bind(log);
  log.poll = (cx) => { polled++; poll(cx); };
  afters = [];
  looks[0][1](cx);
  afters.find(([ms]) => ms === 0)?.[1](cx);
  assert.equal(polled, 1, "in front, the lock let go of: one check");
  LAYOUT = null;
}

// A peek (a sub-agent clicked in the sidebar: Herdr's dialog over most of the window, its
// terminal holding the keyboard) moves none of the four screens that follow the focus to
// the folder of the terminal peeked at, and their polls read nothing under it. One look a
// second then reads once after it closes, and only on a screen whose read was put off.
{
  const { dwell } = await import("../logic/later.js");
  const { default: Commit } = await import("./view-commit.js");
  const { default: Files } = await import("./view-files.js");
  const { default: WidgetBlock } = await import("./view-vcs-widget.js");
  const PEEK = { space: "s1", tab: "c1", pane: null, terminal: "t9", cwd: "/elsewhere", shown: null, agent: null };
  const HERE = JSON.stringify(["/b", null]);
  let spawned = 0;
  const spy = new Proxy({}, { get: (_t, k) => (k === "spawn" ? () => { spawned++; } : cx[k]) });
  const screen = (S) => {
    const s = new S();
    s.bus = ANY; s.locks = new Proxy({}, { get: (_t, k) => (k === "holder" ? () => null : k === "then" ? undefined : ANY) });
    s.wait = () => () => {}; s.lang = "en"; s.t = translator("en");
    s.init({}, spy);
    return s;
  };
  // Each screen on /b, its folder taken up long ago (no DWELL wait). A poll here is its 10 s
  // timer's call, and for the panels another screen's "changed" too (on another worktree
  // for the Commit panel: its Stash tab reads that one).
  const screens = [
    ["the Log panel", () => { const log = panel({ view: "log" }); found(log, "/b"); log.stay = dwell(); return { s: log, poll: (cx) => { log.poll(cx); log.event({ type: "changed", root: "/b" }, cx); }, at: () => log.contextKey() }; }],
    ["the Commit panel", () => {
      const c = screen(Commit); c.context = c.contextKey(); c.stay = dwell(); c.repo = { git: ANY, root: "/b", on: null, folder: "/b" };
      return { s: c, poll: (cx) => { c.refresh(cx); c.event({ type: "changed", root: "/b-worktree" }, cx); }, at: () => c.contextKey() };
    }],
    ["the Files panel", () => { const f = screen(Files); f.stay = dwell(); return { s: f, poll: (cx) => f.refresh(cx), at: () => f.root }; }],
    ["the VCS widget block", () => { const b = screen(WidgetBlock); b.widget.context = b.widget.contextKey(); b.widget.stay = dwell(); return { s: b, poll: (cx) => b.widget.refresh(cx), at: () => b.widget.contextKey() }; }],
  ];
  for (const [what, make] of screens) {
    SPACES = [{ id: "s1", active: true, folder: "/b", machine: null }];
    FOCUSED = null;
    const { poll, at } = make();
    const before = at();
    assert.ok(before === HERE || before === "/b", `${what} follows /b`);
    FOCUSED = PEEK;
    assert.equal(at(), before, `${what}: the peek moves it nowhere`);
    afters = []; everies = []; spawned = 0;
    poll(spy);
    poll(spy);
    const looks = () => everies.filter(([ms]) => ms === 1000);
    assert.equal(spawned, 0, `${what}: a poll under the peek reads nothing`);
    assert.equal(looks().length, 1, `${what}: one look, however many polls`);
    looks()[0][1](spy);
    assert.equal(spawned, 0, `${what}: still open, still nothing`);
    FOCUSED = null;
    looks()[0][1](spy);
    assert.equal(looks().length, 0, `${what}: closed, the look stops`);
    assert.ok(spawned > 0, `${what}: and reads at once`);
    assert.equal(at(), before, `${what}: on the folder it showed`);
  }
  const looks = () => everies.filter(([ms]) => ms === 1000);
  const fresh = () => { afters = []; everies = []; spawned = 0; };
  const soon = () => { const due = afters.filter(([ms]) => ms === 0); afters = afters.filter(([ms]) => ms !== 0); for (const [, fn] of due) fn(spy); };
  // The Commit panel's read put off, the peek closed, and a "changed" on another worktree
  // before the look: the Stash tab's read of its list alone makes the panel's refresh, which
  // reads the list too. Its list read asked apart under a peek (one that waited for another
  // to end) reads nothing.
  {
    const c = screens[1][1]().s;
    FOCUSED = PEEK; fresh();
    c.refresh(spy);
    c.stashTab.refresh(spy);
    assert.deepEqual([spawned, looks().length], [0, 1], "the Stash tab's own read waits too");
    FOCUSED = null;
    c.event({ type: "changed", root: "/b-worktree" }, spy);
    assert.equal(spawned, 0, "not the list alone");
    soon();
    assert.equal(c.reads.busy(), true, "the panel's refresh runs");
    assert.deepEqual([spawned, looks().length], [1, 0]);
  }
  // A Log panel drawing the toolbar widget, its poll put off: a "changed" on its repository
  // after the peek, before the look, reaches the widget and the panel, and makes one poll,
  // the widget's read with it. A Refresh pressed then makes the search, and the widget's read
  // the poll would have made.
  {
    const log = panel({ view: "log" }); found(log, "/b"); log.stay = dwell();
    const widgetReads = () => log.widget.reads.busy();
    assert.equal(log.drawsWidget(), true);
    FOCUSED = PEEK; fresh();
    log.poll(spy);
    FOCUSED = null;
    log.event({ type: "changed", root: "/b" }, spy);
    assert.equal(spawned, 0);
    soon();
    assert.deepEqual([log.polls.busy(), Boolean(log.again), Boolean(log.widget.again), widgetReads()], [true, false, false, true], "one poll and the widget's read");
    const log2 = panel({ view: "log" }); found(log2, "/b"); log2.stay = dwell();
    FOCUSED = PEEK; fresh();
    log2.poll(spy);
    FOCUSED = null;
    log2.refresh(spy, true);
    soon();
    assert.deepEqual([log2.finding.busy(), log2.polls.busy(), log2.widget.reads.busy()], [true, false, true], "the search and the widget's read");
  }
  // A first look under the peek looks again once it closes, with its own checks: behind the
  // Git console by then, it reads nothing.
  {
    const log = panel({ view: "log" }); found(log, "/b"); log.stay = dwell(); log.list.read = false;
    FOCUSED = PEEK; fresh();
    log.firstLook(spy);
    assert.deepEqual([spawned, looks().length], [0, 1]);
    const shown = log.shown;
    log.shown = () => false;
    FOCUSED = null;
    looks()[0][1](spy);
    assert.deepEqual([spawned, looks().length], [0, 0], "hidden by then: no read");
    log.shown = shown;
  }
  // A Log panel still looking for its repository: a "changed" (a write anywhere) under the
  // peek starts no search; the look makes it once the peek is over.
  {
    const log = panel({ view: "log" });
    FOCUSED = PEEK; fresh();
    log.event({ type: "changed" }, spy);
    assert.deepEqual([spawned, looks().length], [0, 1], "no search under the peek");
    FOCUSED = null;
    looks()[0][1](spy);
    assert.equal(log.finding.busy(), true, "the search once it closes");
  }
  // A Log tab on a folder outside a repository has nothing to poll: no look under the peek.
  {
    const log = panel({ view: "log", folder: "/plain" });
    log.context = log.contextKey(); log.read = true; log.notRepo = true;
    FOCUSED = PEEK; fresh();
    log.poll(spy);
    assert.deepEqual([spawned, looks().length], [0, 0], "nothing to read: no look");
  }
  // A screen started under a peek in a space with no place kept for it (another space, a
  // copy started after a reload) waits with no folder rather than take the peek's, and the
  // look reads the folder once the peek is over.
  {
    SPACES = [{ id: "s2", active: true, folder: "/c", machine: null }];
    FOCUSED = { ...PEEK, space: "s2" }; fresh();
    const f = screen(Files);
    let now = 0;
    f.stay = dwell({ now: () => now });
    f.refresh(spy);
    assert.deepEqual([f.root, spawned, looks().length], [null, 0, 1], "no folder under the peek, and a look");
    FOCUSED = null;
    looks()[0][1](spy);
    assert.equal(f.root, "/c", "the space's folder once it closes");
    // A folder moved to is read once it has stayed DWELL ms.
    const stayed = afters.filter(([ms]) => ms === 500);
    assert.equal(stayed.length, 1, "the look takes the folder up");
    now += 500;
    stayed[0][1](spy);
    assert.ok(spawned > 0, "and reads it");
    SPACES = [{ id: "s1", active: true, folder: "/b", machine: null }];
  }
  // The Commit list's next batch waits under the peek.
  {
    const log = panel({ view: "log" }); found(log, "/b"); log.list.more = true;
    FOCUSED = PEEK; fresh();
    log.list.loadMore(spy);
    assert.deepEqual([spawned, Boolean(log.list.loading)], [0, false], "no next batch under the peek");
    FOCUSED = null;
    log.list.loadMore(spy);
    assert.equal(spawned, 1, "once it closes");
  }
  // Asked together under the peek: a first look that reads stands for the poll's list read
  // (the widget is still read), but not while the repository is lost: the poll looks for it
  // again. A search reads the widget too, also one that checks the repository kept.
  {
    const log = panel({ view: "log" }); found(log, "/b"); log.stay = dwell(); log.list.read = false;
    FOCUSED = PEEK; fresh();
    log.firstLook(spy); log.poll(spy);
    let reloads = 0;
    log.reload = () => { reloads++; };
    FOCUSED = null;
    looks()[0][1](spy);
    assert.deepEqual([reloads, log.polls.busy(), log.widget.reads.busy()], [1, false, true], "one list read, the widget's too");
    const kept = panel({ view: "log" }); found(kept, "/b"); kept.stay = dwell(); kept.checkOnly = true;
    FOCUSED = PEEK; fresh();
    kept.refresh(spy); kept.poll(spy);
    FOCUSED = null;
    looks()[0][1](spy);
    assert.deepEqual([kept.finding.busy(), kept.widget.reads.busy()], [true, true], "the search and the widget's read");
    const lost = panel({ view: "log" }); found(lost, "/b"); lost.stay = dwell(); lost.list.read = false;
    FOCUSED = PEEK; fresh();
    lost.firstLook(spy); lost.poll(spy);
    lost.reload = () => {};
    lost.lost = true;
    FOCUSED = null;
    looks()[0][1](spy);
    assert.equal(lost.finding.busy(), true, "lost: the poll looks for the repository");
  }
  // What the peek leaves alone: the Stash step of a Commit panel read already under way, and
  // a VCS widget made for one Branches… popup (the host's read once the peek closes reads
  // its own widget, not that one).
  {
    const c = screens[1][1]().s;
    FOCUSED = PEEK; fresh();
    c.stashTab.refresh(spy, true);
    assert.deepEqual([spawned, looks().length], [1, 0], "the Stash step goes on");
    const { VcsWidget } = await import("./view-vcs-widget.js");
    const log = panel({ view: "log" }); found(log, "/b");
    const once = new VcsWidget();
    once.init(log, { who: "test", once: true });
    fresh();
    once.refresh(spy);
    assert.deepEqual([once.reads.busy(), looks().length], [true, 0], "a popup's widget reads");
  }
  // Another screen's options under the peek are taken at once, and what they make read
  // waits: the list reads them once it closes, a repository only checked meanwhile too.
  {
    const log = panel({ view: "log" }); found(log, "/b"); log.checkOnly = true;
    let reloads = 0, restyles = 0;
    log.list.reload = () => { reloads++; };
    log.list.restyle = () => { restyles++; };
    const was = log.options, next = { ...was, firstParent: !was.firstParent };
    FOCUSED = PEEK; fresh();
    log.useOptions(next, spy);
    assert.deepEqual([log.options, reloads, restyles, looks().length], [next, 0, 0, 1], "taken, nothing read under the peek");
    FOCUSED = null;
    looks()[0][1](spy);
    assert.equal(reloads, 1, "read once it closes");
  }
  // The first look under the peek keeps the read going, which may still answer.
  {
    const c = screens[1][1]().s;
    c.read = false;
    FOCUSED = PEEK; fresh();
    const turn = c.reads.start();
    c.firstLook(spy);
    assert.deepEqual([spawned, c.reads.use(turn), looks().length], [0, true, 1], "kept, and a look");
  }
  // A move the look takes up in the Files panel is drawn at once.
  {
    SPACES = [{ id: "s3", active: true, folder: "/d", machine: null }];
    FOCUSED = { ...PEEK, space: "s3" }; fresh();
    const f = screen(Files);
    f.refresh(spy);
    let drawn = 0;
    const draws = new Proxy({}, { get: (_t, k) => (k === "notify" ? () => { drawn++; } : spy[k]) });
    FOCUSED = null;
    looks()[0][1](draws);
    assert.deepEqual([f.root, drawn > 0], ["/d", true], "the folder taken up, and drawn");
    SPACES = [{ id: "s1", active: true, folder: "/b", machine: null }];
  }
  // An option pressed after the peek closed, before what waits is read, is pressed on the
  // options taken under it, which the menu shows: both are kept.
  {
    const log = panel({ view: "log" }); found(log, "/b");
    log.list.reload = () => {}; log.list.restyle = () => {};
    const was = log.options;
    FOCUSED = PEEK; fresh();
    log.useOptions({ ...was, firstParent: !was.firstParent }, spy);
    FOCUSED = null;
    log.setOption("noMerges", spy);
    soon();
    assert.deepEqual([log.options.firstParent, log.options.noMerges], [!was.firstParent, !was.noMerges], "both options");
  }
  // With every host timer refused, the hold makes what waits at once: the newest options
  // are among them.
  {
    const log = panel({ view: "log" }); found(log, "/b");
    log.list.reload = () => {}; log.list.restyle = () => {};
    const refused = { after: () => { throw new Error("refused"); }, every: () => { throw new Error("refused"); } };
    const refusing = new Proxy({}, { get: (_t, k) => (k === "timer" ? refused : spy[k]) });
    const was = log.options, a = { ...was, firstParent: !was.firstParent }, b = { ...a, noMerges: !was.noMerges };
    FOCUSED = PEEK;
    log.useOptions(a, refusing);
    FOCUSED = null;
    log.useOptions(b, refusing);
    assert.deepEqual([log.options, log.optionsFrom], [b, null], "the newest taken, nothing left waiting");
  }
  // Options and a first look asked together, the list's first read not over: the list reads
  // once, with the new options, and the branches too.
  {
    const log = panel({ view: "log" }); found(log, "/b"); log.stay = dwell(); log.list.read = false;
    let lists = 0, branches = 0;
    log.list.reload = () => { lists++; };
    log.branches.reload = () => { branches++; };
    const next = { ...log.options, firstParent: !log.options.firstParent };
    FOCUSED = PEEK; fresh();
    log.useOptions(next, spy);
    log.firstLook(spy);
    FOCUSED = null;
    looks()[0][1](spy);
    assert.deepEqual([log.options, lists, branches], [next, 1, 1], "one list read, the branches' too");
  }
  // A first look under the peek finds the read it kept still unanswered once it closes: it
  // is given up and made again, once. One answered meanwhile is left as it is.
  {
    const c = screens[1][1]().s;
    c.read = false;
    FOCUSED = PEEK; fresh();
    const turn = c.reads.start();
    c.firstLook(spy);
    c.refresh(spy);
    FOCUSED = null;
    looks()[0][1](spy);
    assert.deepEqual([spawned, c.reads.use(turn)], [1, false], "made again once");
    const d = screens[1][1]().s;
    d.read = false;
    FOCUSED = PEEK; fresh();
    d.reads.start();
    d.firstLook(spy);
    d.read = true;
    FOCUSED = null;
    looks()[0][1](spy);
    assert.equal(spawned, 0, "answered: nothing");
  }
  // The same for the VCS widget block.
  {
    const b = screens[3][1]().s;
    FOCUSED = PEEK; fresh();
    const turn = b.widget.reads.start();
    b.widget.firstLook(spy);
    assert.deepEqual([spawned, looks().length], [0, 1], "the block's widget: kept");
    FOCUSED = null;
    looks()[0][1](spy);
    assert.deepEqual([spawned, b.widget.reads.use(turn), Boolean(b.widget.again)], [1, false, false], "made again once");
  }
  // Options and a search asked together: the search is a full one, and the list reads once,
  // after it. A list read the host refuses leaves the rest asked to be made.
  {
    const log = panel({ view: "log" }); found(log, "/b"); log.stay = dwell(); log.checkOnly = true;
    let lists = 0;
    log.list.reload = () => { lists++; };
    const searches = [], search = log.refresh.bind(log);
    log.refresh = (cx, asked) => { searches.push(Boolean(asked)); search(cx, asked); };
    FOCUSED = PEEK; fresh();
    log.useOptions({ ...log.options, firstParent: !log.options.firstParent }, spy);
    log.refresh(spy);
    FOCUSED = null;
    looks()[0][1](spy);
    assert.deepEqual([lists, searches.at(-1), log.finding.busy()], [0, true, true], "a full search, no list read beside it");
    const refused = panel({ view: "log" }); found(refused, "/b"); refused.stay = dwell();
    refused.list.reload = () => { throw new Error("outstanding host task limit reached"); };
    FOCUSED = PEEK; fresh();
    refused.useOptions({ ...refused.options, firstParent: !refused.options.firstParent }, spy);
    refused.poll(spy);
    FOCUSED = null;
    looks()[0][1](spy);
    assert.equal(refused.polls.busy(), true, "the poll still made");
  }
  // A Log tab on a folder, started under the peek with every host timer refused: its poll,
  // which has nothing of its own to read yet, makes the search put off.
  {
    const log = panel({ view: "log", folder: "/plain" });
    const refused = { after: () => { throw new Error("refused"); }, every: () => { throw new Error("refused"); } };
    const refusing = new Proxy({}, { get: (_t, k) => (k === "timer" ? refused : spy[k]) });
    FOCUSED = PEEK; fresh();
    log.refresh(refusing);
    assert.equal(log.finding.busy(), false, "nothing under the peek");
    FOCUSED = null;
    log.poll(refusing);
    assert.equal(log.finding.busy(), true, "the search once it closes");
  }
  // A widget read going when the peek closes, the panel's poll put off: a "changed" then is
  // the panel's to make, not one more read after the widget's own.
  {
    const log = panel({ view: "log" }); found(log, "/b"); log.stay = dwell();
    log.widget.context = log.widget.contextKey(); log.widget.stay = dwell();
    FOCUSED = PEEK; fresh();
    log.poll(spy);
    FOCUSED = null;
    const turn = log.widget.reads.start();
    log.widget.refresh(spy);
    assert.equal(Boolean(log.widget.again), false, "the panel takes it");
    log.widget.reads.end(turn);
    soon();
    assert.deepEqual([log.widget.reads.busy(), afters.filter(([ms]) => ms === 0).length], [true, 0], "one read, none after");
  }
  SPACES = []; FOCUSED = null; afters = []; everies = [];
}

// Behind the Git console the panel does what it does with the Git panel hidden, no more and
// no less: a move to another folder, held DWELL ms, is still read; a poll and another
// screen's "changed" only mark it behind. The same scene in both asks for the same tasks
// and timers and leaves the same repository, in the panel and in its toolbar's VCS widget.
{
  const { dwell } = await import("../logic/later.js");
  const tree = (active, hidden) => ({ id: "root", type: "column", children: [{ id: "git-log", type: "stack", active, hidden, children: [
    { id: "git-log-panel", type: "block", content: { mod: "git-tools", props: { view: "log" } } },
    { id: "git-console", type: "block", content: { mod: "git-tools", props: { view: "console", panel: true } } },
  ] }] });
  const spaceAt = (folder) => [{ id: "s1", active: true, folder, machine: null }];
  const scene = (behind) => {
    let clock = 0, spawned = 0;
    const timers = [];
    const timer = { after: (ms, fn) => { timers.push(ms); return TIMER.after(ms, fn); }, every: (ms, fn) => { timers.push(ms); return TIMER.every(ms, fn); } };
    const spy = new Proxy({}, { get: (_t, k) => (k === "spawn" ? () => { spawned++; } : k === "timer" ? timer : cx[k]) });
    LAYOUT = tree("git-log-panel", false);
    SPACES = spaceAt("/b");
    const log = panel({ view: "log" });
    log.stay = dwell({ now: () => clock });
    found(log, "/b");
    widgetOn(log, log.contextKey(), "main");
    afters = []; everies = [];
    LAYOUT = behind;
    SPACES = spaceAt("/c");
    log.refresh(spy);
    clock = 1000;
    afters.find(([ms]) => ms > 0)?.[1](spy);
    const searched = spawned;
    log.poll(spy);
    log.event({ type: "changed", root: "/b" }, spy);
    const seen = { searched, spawned, timers, context: log.context, repo: log.repo?.root ?? null, stale: log.stale, widget: log.widget.repo?.root ?? null };
    LAYOUT = null; SPACES = [];
    return seen;
  };
  const hidden = scene(tree("git-log-panel", true)), behind = scene(tree("git-console", false));
  assert.deepEqual(behind, hidden, "behind the console the panel does what it does hidden");
  assert.ok(hidden.searched >= 1, "a move held DWELL ms is read in both: the repository search starts");
  assert.equal(hidden.context, JSON.stringify(["/c", null]), "and the move is taken up");
}

// Branches… (VCS Operations popup) from a Log panel on /repo of this computer whose toolbar's
// VCS widget still follows /repo on another machine: a widget made for the pick opens the
// popup. The popup's in-progress items run on the operation the popup showed, though that
// widget's own read hasn't answered yet; and the widget reads once and never watches the
// repository, since nothing keeps it to stop a watch. git runs here, held until the popup's
// pick is in, in a repository stopped on a merge conflict.
// git for the scenes that run it, each in a repository of its own. The person's own git
// config stays out.
const gitEnv = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
const git = (cwd, ...args) => spawnSync("git", args, { cwd, env: gitEnv, encoding: "utf8" });
const realExec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd, env: gitEnv }, (err, stdout, stderr) => {
    if (err && typeof err.code !== "number") return reject(err);
    resolve({ code: err ? err.code : 0, stdout, stderr });
  });
});

{
  const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-log-branches-")));
  const repo = join(base, "repo");
  try {
    git(base, "init", "-q", "-b", "main", repo);
    git(repo, "config", "user.email", "t@t");
    git(repo, "config", "user.name", "Test Person");
    writeFileSync(join(repo, "a.txt"), "1\n");
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "-m", "first");
    git(repo, "checkout", "-q", "-b", "side");
    writeFileSync(join(repo, "a.txt"), "side\n");
    git(repo, "commit", "-q", "-am", "side");
    git(repo, "checkout", "-q", "main");
    writeFileSync(join(repo, "a.txt"), "main\n");
    git(repo, "commit", "-q", "-am", "main");
    assert.notEqual(git(repo, "merge", "-q", "side").status, 0, "the merge stops on a conflict");

    let release;
    const gate = new Promise((go) => { release = go; });
    let ran = 0;
    EXEC = async (cmd, args, options) => { await gate; ran++; return realExec(cmd, args, options); };
    const watched = [], opened = [];
    WATCH = (dir) => { watched.push(dir); return never(); };
    OVERLAY = (o) => { opened.push(o); };
    const waits = new Map();
    const bus = { id: "log-1", wait: (key) => new Promise((go) => waits.set(key, go)), answer: (key, value) => waits.get(key)?.(value) };
    let tasks = [];
    const run = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(run)); return ANY; } : k === "timer" ? TIMER : k === "notify" ? () => {} : k === "then" ? undefined : ANY) });
    // A watch's task never ends (WATCH never answers): each round waits for the tasks a while.
    const settle = async () => {
      for (let round = 0; round < 20 && tasks.length; round++) {
        const now = tasks;
        tasks = [];
        await Promise.race([Promise.all(now), new Promise((go) => setTimeout(go, 500))]);
      }
    };

    const { makeGit } = await import("../../out/git.js");
    const { VCS_ACTIONS } = await import("../dialogs/view-vcs-ops.js");
    const { default: Popup } = await import("../dialogs/view-vcs-popup.js");
    const log = panel({ view: "log", folder: repo });
    log.bus = bus;
    log.repo = { git: makeGit((...a) => EXEC(...a), null), root: repo, on: null, folder: repo }; log.confirmed = true;
    log.context = log.contextKey();
    log.widget.repo = { root: repo, on: "vps" };
    VCS_ACTIONS.branches.run(log, run, { kind: "log", shown: log.repo });
    const shown = opened.find((o) => o.props?.view === "vcs-popup")?.props;
    assert.deepEqual([shown?.root, shown?.on], [repo, null], "the popup is on this computer's repository");

    // The popup's own read answered first: a merge, a.txt in conflict. Abort is picked.
    const popup = new Popup();
    popup.bus = bus; popup.wait = () => () => {}; popup.lang = "en"; popup.t = translator("en");
    popup.init({ ...shown, overlay: "o" }, run);
    popup.op = { ok: true, kind: "merge", canSkip: false, conflicts: ["a.txt"] };
    const rows = popup.rows();
    const abort = Array.from({ length: rows.length }, (_, i) => rows.row(i)).find((r) => r.id === "ops.abort");
    assert.ok(abort, "the popup shows Abort for the merge");
    popup.activate(abort, run);
    await new Promise((go) => setTimeout(go, 0));
    const asked = opened.find((o) => o.props?.mode === "abort")?.props;
    assert.equal(asked?.kind, "merge", "Abort asks about the merge the popup showed, before the widget's own read answers");
    assert.equal(ran, 0, "the widget's read was still held");
    bus.answer(asked.key, null); // Cancel: nothing is aborted

    release();
    await settle();
    assert.ok(ran > 0, "the widget's read ran");
    assert.deepEqual(watched, [], "the widget made for the pick reads once and watches nothing");
    assert.notEqual(git(repo, "rev-parse", "-q", "--verify", "MERGE_HEAD").status, 1, "the merge is still in progress");
  } finally {
    EXEC = never; WATCH = never; OVERLAY = () => {};
    rmSync(base, { recursive: true, force: true });
  }
}

// A folder left keeps none of its Branch tree's tags (a repository can have tens of
// thousands). Back there the branches show at once, and the read once the folder has stayed
// brings the tags back: with Tags open (as it starts) and the tree left scrolled into them,
// the list is scrolled where it was left, unless its rows changed meanwhile. git runs here,
// in a repository of its own with more tags than the list shows at once.
{
  const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-log-tags-")));
  const repo = join(base, "repo");
  try {
    git(base, "init", "-q", "-b", "main", repo);
    git(repo, "config", "user.email", "t@t");
    git(repo, "config", "user.name", "Test Person");
    writeFileSync(join(repo, "a.txt"), "1\n");
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "-m", "first");
    git(repo, "branch", "side");
    const head = git(repo, "rev-parse", "HEAD").stdout.trim();
    spawnSync("git", ["update-ref", "--stdin"], { cwd: repo, env: gitEnv, input: Array.from({ length: 40 }, (_, i) => `create refs/tags/v${String(i).padStart(2, "0")} ${head}\n`).join("") });
    const TAGS = git(repo, "for-each-ref", "--format=%(refname:lstrip=2)", "refs/tags/").stdout.split("\n").filter(Boolean);
    assert.equal(TAGS.length, 40, "the repository has its tags");

    EXEC = realExec;
    let tasks = [];
    const run = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(run)); return ANY; } : k === "timer" ? TIMER : k === "notify" ? () => {} : k === "then" ? undefined : ANY) });
    const settle = async () => { while (tasks.length) { const now = tasks; tasks = []; await Promise.all(now); } };
    // A move reads nothing until the folder has stayed: what it would start is dropped.
    const still = new Proxy({}, { get: (_t, k) => (k === "spawn" ? () => ANY : cx[k]) });
    const { makeGit } = await import("../../out/git.js");
    const log = panel({ view: "log" });
    const go = (folder) => { log.fixed = { folder, on: null }; log.refresh(still); };
    // Each string a kept value holds, in its objects, arrays, Sets and Maps.
    const strings = (v, out = new Set(), met = new Set()) => {
      if (typeof v === "string") out.add(v);
      if (!v || typeof v !== "object" || met.has(v)) return out;
      met.add(v);
      for (const x of v instanceof Map ? [...v.keys(), ...v.values()] : v instanceof Set ? [...v] : Object.values(v)) strings(x, out, met);
      return out;
    };
    log.fixed = { folder: repo, on: null };
    found(log, repo);
    log.repo = { ...log.repo, git: makeGit((...a) => EXEC(...a), null) };
    const tree = log.branches, inTree = () => TAGS.filter((name) => tree.rows.index(`tags:${name}`) >= 0).length;
    tree.reload(run);
    await settle();
    assert.equal(inTree(), 40, "read: Tags is open with every tag");
    tree.list.fit = 5;
    const top = tree.rows.length - 5;
    tree.list.top = top;

    go("/elsewhere");
    const kept = log.seen.get(JSON.stringify([repo, null]))?.branches;
    assert.ok(kept, "the folder left keeps its Branch tree");
    assert.deepEqual(TAGS.filter((name) => strings(kept).has(name)), [], "what the folder left keeps of its Branch tree holds none of its tag names");

    go(repo);
    assert.ok(tree.read && ["local:main", "local:side"].every((k) => tree.rows.index(k) >= 0), "back: the branches show at once");
    tree.reload(run);
    await settle();
    assert.equal(inTree(), 40, "back, the folder stayed: the read brings every tag back");
    assert.equal(tree.list.top, top, "back with Tags open, scrolled into them: the read that brings them back scrolls the list where it was left");

    // Left again while the read that brings the tags back is on the way, nothing scrolled or
    // changed since the return: the folder keeps where it was left before.
    go("/elsewhere");
    go(repo);
    tree.reload(run);
    go("/elsewhere");
    assert.equal(log.seen.get(JSON.stringify([repo, null]))?.branches?.top, top, "left again before the tags came back: the folder keeps where the list was left before");
    go(repo);
    tree.reload(run);
    await settle();
    assert.equal(tree.list.top, top, "back again: the read that brings the tags back scrolls the list where it was left before");

    go("/elsewhere");
    go(repo);
    tree.setFold("local", true, run);
    const folded = tree.list.top;
    tree.reload(run);
    await settle();
    assert.ok(folded < top && tree.list.top === folded, "back, a group folded before the tags came: the list stays where it is");

    // Left again before the tags came back, the list scrolled or a group folded since the
    // return: the folder keeps where the list is.
    tree.list.fit = 1; // the tree without its tags, Local folded, scrolls a row or more
    for (const moved of ["scrolled", "folded"]) {
      const deep = tree.rows.length - 5;
      tree.list.top = deep;
      go("/elsewhere");
      go(repo);
      const shown = tree.list.top;
      assert.ok(shown > 0 && shown < deep, `back with the tags still to come: the list stops short of where it was left (${shown} of ${deep})`);
      if (moved === "scrolled") tree.list.top = shown - 1;
      else tree.setFold("local", false, run);
      const now = tree.list.top;
      go("/elsewhere");
      assert.equal(log.seen.get(JSON.stringify([repo, null]))?.branches?.top, now, `left again, ${moved} since the return: the folder keeps where the list is`);
      go(repo);
      tree.reload(run);
      await settle();
    }

    // Scrolled a row and back before the tags came: the place restore left short of goes at
    // the first move, and a list back where restore left it does not bring it back.
    for (const after of ["left", "read"]) {
      const deep = tree.rows.length - 5;
      tree.list.top = deep;
      go("/elsewhere");
      go(repo);
      const shown = tree.list.top;
      assert.ok(shown > 0 && shown < deep, `back with the tags still to come: the list stops short of where it was left (${shown} of ${deep})`);
      assert.ok(tree.list.scrollBy(-1, tree.rows.length) && tree.list.scrollBy(1, tree.rows.length) && tree.list.top === shown, "scrolled a row up and back down");
      if (after === "left") {
        go("/elsewhere");
        assert.equal(log.seen.get(JSON.stringify([repo, null]))?.branches?.top, shown, "left again, scrolled there and back since the return: the folder keeps where the list is");
        go(repo);
        assert.equal(tree.list.top, shown, "back once more: the list is where it was left, not where it was before");
      }
      tree.reload(run);
      await settle();
      assert.equal(inTree(), 40, `${after}: the read brings every tag back`);
      assert.equal(tree.list.top, shown, `${after}, scrolled there and back: the read that brings the tags back leaves the list where it is`);
    }
  } finally {
    EXEC = never;
    rmSync(base, { recursive: true, force: true });
  }
}

// Where a write goes. A pick from a menu or a popup, a click on a toolbar button and a command
// act only while the screen still follows the repository the menu or popup was opened on, the
// button drawn on, the command sent to: the VCS widget's branch menu picked after the widget
// moved to /b (the focus moved without a click) does nothing there. Nor while the focus has
// moved and the screen hasn't taken the move up yet. And what a screen recalls of a folder
// writes nothing until the screen has found that folder's repository again: the folder may
// hold a repository of its own by now (git init, a submodule). The write locks the screens ask
// for (setBusy) and the dialogs they open are what counts; none is given a lock, so nothing
// runs past it.
{
  const waits = new Map();
  const bus = { id: "log-1", wait: (key) => new Promise((go) => waits.set(key, go)), answer: (key, value) => waits.get(key)?.(value) };
  let tasks = [];
  const run = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(run)); return ANY; } : k === "timer" ? TIMER : k === "notify" ? () => {} : k === "then" ? undefined : ANY) });
  const settle = async () => { while (tasks.length) { const now = tasks; tasks = []; await Promise.all(now); } };
  const opened = [];
  OVERLAY = (o) => { opened.push(o); };
  const menuOf = () => opened.findLast((o) => o.props?.view === "menu")?.props;
  const dialogsOf = (view) => opened.filter((o) => o.props?.view === view && o.props.root).map((o) => o.props.root);
  // The roots a screen asks the write lock for.
  const locks = (log) => {
    const roots = [];
    log.setBusy = (work, _cx, repo = log.repo) => { if (work) roots.push(repo?.root ?? null); return false; };
    return roots;
  };
  const panelOn = () => { const log = panel({ view: "log" }); log.bus = bus; return log; };

  try {
    // The VCS widget's branch menu (its popup's branch row), opened on /a.
    const B = { name: "feature", scope: "local", current: false, from: "refs/heads/feature", upstream: null, gone: false };
    for (const [id, what] of [["branch.checkout", "lock"], ["branch.delete", "lock"], ["branch.newFrom", "branch-new"], ["branch.push", "push"]]) {
      for (const moved of [false, true]) {
        const log = panelOn(), roots = locks(log);
        log.fixed = { folder: "/a", on: null };
        widgetOn(log, log.contextKey(), "main");
        opened.length = 0;
        log.widget.branchMenu(B, run);
        const menu = menuOf();
        assert.ok(menu?.items.some((it) => it.value === id && !it.disabled), `${id} is in the widget's branch menu`);
        if (moved) { log.fixed = { folder: "/b", on: null }; widgetOn(log, log.contextKey(), "main"); }
        opened.length = 0;
        bus.answer(menu.key, id);
        await settle();
        const acted = what === "lock" ? roots : dialogsOf(what);
        assert.deepEqual(acted, moved ? [] : ["/a"], `the widget's ${id} ${moved ? "picked once it follows /b: nothing, on /b or /a" : "picked on /a: on /a"}`);
      }
    }

    // The Log panel back on /repo/sub, remembered in /repo: from another repository (/b) it
    // recalls /repo's view, from /repo it keeps what it shows. Until the search after the stay
    // answers, a checkout from the Branch tree's menu, Fetch and the VCS Operations popup's
    // items write nothing and open nothing. The search then finds /repo again (the same picks
    // write there), or /repo/sub on its own (the menu opened on /repo does nothing; Fetch,
    // pressed after, fetches /repo/sub).
    const { VCS_ACTIONS } = await import("../dialogs/view-vcs-ops.js");
    // Picked from the popup opened on the panel's repository (shown).
    const vcsOps = (log) => { for (const id of ["fetch", "push", "newBranch", "branches", "resetHead", "merge"]) VCS_ACTIONS[id].run(log, run, { kind: "log", shown: log.repo }); };
    const TREE = { ok: true, head: { branch: "main" }, local: [{ name: "feature/new" }, { name: "main" }], remote: [], tags: [] };
    const backOn = (from) => {
      const log = panelOn(), roots = locks(log);
      log.list.keep = () => ({ commits: [COMMIT] }); log.list.restore = () => {};
      const go = (folder) => { log.fixed = { folder, on: null }; log.refresh(cx); };
      // The panel on `root` with its Branch tree read, as after a search and its reads.
      const shows = (root) => { found(log, root); log.branches.reload(cx); log.branches.took(TREE); log.branches.read = true; log.branches.build(); };
      log.fixed = { folder: "/repo/sub", on: null };
      shows("/repo");
      go(from);
      shows(from);
      go("/repo/sub");
      assert.equal(log.repo?.root, "/repo", `${from} → /repo/sub: /repo's view shows at once`);
      return { log, roots };
    };
    // The commands a script or a key sends that write, as their menu items do.
    const COMMANDS = ["log-fetch", "branches-fetch", "branches-checkout", "branches-delete", "branches-new", "branches-new-from", "details-checkout-revision", "details-new-branch"];
    const commands = (log) => {
      // The Branch tree read (a search's own reload clears it), its cursor on feature/new.
      log.branches.reload(cx); log.branches.took(TREE); log.branches.read = true; log.branches.build();
      log.branches.cursor = "local:feature/new"; log.selected = COMMIT;
      for (const name of COMMANDS) log.command(name, run);
      tasks = []; // New Branch waits for an answer that never comes
    };
    const branchMenu = (log) => {
      opened.length = 0;
      log.branches.menu(log.branches.rows.row(log.branches.at("local:feature/new")), run);
      return menuOf();
    };
    for (const from of ["/b", "/repo"]) {
      const { log, roots } = backOn(from);
      const menu = branchMenu(log);
      bus.answer(menu.key, "branch.checkout");
      await settle();
      log.run("log.fetch", null, run);
      opened.length = 0;
      vcsOps(log);
      tasks = []; // Branches…'s popup waits for a pick that never comes
      commands(log);
      assert.deepEqual(roots, [], `${from} → /repo/sub, the search not answered yet: a checkout from the Branch tree's menu, Fetch, the VCS Operations popup's and the commands write nothing`);
      assert.deepEqual(opened.map((o) => o.props?.view), [], `${from} → /repo/sub, the search not answered yet: the VCS Operations popup's items and the commands open nothing`);
    }
    for (const from of ["/b", "/repo"]) {
      for (const root of ["/repo", "/repo/sub"]) {
        const { log, roots } = backOn(from);
        const menu = branchMenu(log);
        // The search after the stay: git says `root`. The panel's other reads never answer.
        EXEC = (_cmd, args) => (args.includes("--show-toplevel") ? Promise.resolve({ code: 0, stdout: `${root}\n`, stderr: "" }) : never());
        log.stay = { moved() {}, hold: () => false, late: () => false };
        const searching = [];
        const search = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { searching.push(fn(search)); } : cx[k]) });
        log.refresh(search);
        await searching[0];
        EXEC = never;
        assert.equal(log.repo?.root, root, `${from} → /repo/sub: the search finds ${root}`);
        bus.answer(menu.key, "branch.checkout");
        await settle();
        log.run("log.fetch", null, run);
        if (from === "/b") {
          opened.length = 0;
          const before = roots.length;
          vcsOps(log);
          tasks = []; // Branches…'s popup waits for a pick that never comes
          assert.deepEqual(opened.map((o) => `${o.props?.view} ${o.props?.root}`).sort(), ["branch-new", "push", "reset-head", "merge", "vcs-popup"].map((v) => `${v} ${root}`).sort(), `found in ${root}: the VCS Operations popup's items open on it`);
          assert.deepEqual(roots.splice(before), [root], `found in ${root}: the VCS Operations popup's Fetch fetches it`);
          opened.length = 0;
          commands(log);
          assert.deepEqual(roots.splice(before), [root, root, root, root, root], `found in ${root}: Fetch (two), checkout, delete and the commit's checkout commands write to it`);
          assert.deepEqual(dialogsOf("branch-new"), [root, root, root], `found in ${root}: the New Branch commands open on it`);
        }
        assert.deepEqual(roots, root === "/repo" ? ["/repo", "/repo"] : ["/repo/sub"], `${from} → /repo/sub found in ${root}: ${root === "/repo" ? "the checkout picked and Fetch write to /repo" : "the checkout picked from the menu opened on /repo does nothing; Fetch fetches /repo/sub"}`);
      }
    }

    // The focus moved from /a to /b and the panel hasn't taken the move up yet (it does in a
    // timer): Fetch, its command and the VCS widget's ≫, Skip and ■ do nothing, on /a or /b.
    {
      const OP = { ok: true, kind: "rebase", canSkip: true, conflicts: [] };
      const log = panelOn(), roots = locks(log), w = log.widget;
      log.fixed = { folder: "/a", on: null };
      found(log, "/a");
      widgetOn(log, log.contextKey(), "main");
      w.read = true; w.recalled = false; w.op = OP;
      log.fixed = { folder: "/b", on: null };
      opened.length = 0;
      log.run("log.fetch", null, run);
      log.command("log-fetch", run);
      w.goOn(run, OP);
      w.skip(run, OP);
      w.abort(run, OP);
      tasks = []; // a question asked would wait here for an answer
      assert.deepEqual(roots, [], "the focus on /b, the move not taken up: Fetch, its command, ≫, Skip and ■ write nothing");
      assert.deepEqual(opened.map((o) => o.props?.mode), [], "the focus on /b, the move not taken up: ■ asks nothing");
      log.fixed = { folder: "/a", on: null };
      log.run("log.fetch", null, run);
      w.skip(run, OP);
      assert.deepEqual(roots, ["/a", "/a"], "back on /a before the move was taken up: Fetch and Skip write there");
    }

    // The VCS widget's ≫ and ■ drawn on /a, pressed once the widget has moved to /b and read a
    // rebase there, before the next frame: ≫ writes nothing and opens no Conflicts dialog, ■
    // asks nothing. Drawn and pressed on /a, they act there.
    {
      const OP = { ok: true, kind: "rebase", canSkip: true, conflicts: [] };
      for (const op of [OP, { ...OP, conflicts: ["a.txt"] }]) {
        for (const moved of [true, false]) {
          const log = panelOn(), roots = locks(log), w = log.widget;
          const on = (folder) => { log.fixed = { folder, on: null }; widgetOn(log, log.contextKey(), "main"); w.read = true; w.recalled = false; w.op = op; };
          on("/a");
          const clicks = new Map();
          const walk = (node) => { if (node.onClick) for (const id of node.ids) clicks.set(id.split("~")[0], node.onClick); node.kids.forEach(walk); node.content.forEach(walk); };
          walk(nodes.get(w.render(cx)));
          assert.ok(clicks.has("vcs-widget-next") && clicks.has("vcs-widget-stop"), `the widget draws ≫ and ■ (${[...clicks.keys()].join(" ")})`);
          if (moved) on("/b");
          opened.length = 0;
          clicks.get("vcs-widget-next")({}, run);
          clicks.get("vcs-widget-stop")({}, run);
          tasks = []; // a question asked would wait here for an answer
          const acted = [...roots, ...opened.map((o) => `${o.props?.view ?? ""} ${o.props?.root ?? o.props?.mode ?? ""}`.trim())];
          const what = `≫ ${op.conflicts.length ? "(a file in conflict) " : ""}and ■ drawn on /a`;
          if (moved) assert.deepEqual(acted, [], `${what}, pressed once the widget follows /b: nothing, on /b or /a`);
          else assert.ok(acted.length === 2 && !acted.some((a) => a.includes("/b")), `${what}, pressed there: they act on /a (${acted.join(", ")})`);
        }
      }
    }

    // The search back on /repo/sub answers while the focus is away on /b for a moment, and the
    // focus comes back before the panel takes the move up: the answer is dropped and the view
    // stays unconfirmed. The next poll looks for the repository again: Fetch then fetches.
    {
      const { log, roots } = backOn("/b");
      log.stay = { moved() {}, hold: () => false, late: () => false };
      const root = (args) => args.includes("--show-toplevel");
      let answer = null;
      EXEC = (_cmd, args) => (root(args) ? new Promise((go) => { answer = () => go({ code: 0, stdout: "/repo\n", stderr: "" }); }) : never());
      const searching = [];
      const search = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { searching.push(fn(search)); } : cx[k]) });
      log.refresh(search);
      for (let i = 0; i < 100 && !answer; i++) await new Promise((go) => setTimeout(go, 0));
      log.fixed = { folder: "/b", on: null };
      answer();
      await searching.shift();
      log.fixed = { folder: "/repo/sub", on: null };
      assert.equal(log.writeRepo(), null, "the answer that came while the focus was on /b is dropped: nothing confirmed yet");
      EXEC = (_cmd, args) => (root(args) ? Promise.resolve({ code: 0, stdout: "/repo\n", stderr: "" }) : never());
      log.poll(search);
      await Promise.race([Promise.allSettled(searching), new Promise((go) => setTimeout(go, 300))]);
      EXEC = never;
      assert.equal(log.writeRepo()?.root, "/repo", "the next poll looks for the repository again: the panel writes to it");
      log.run("log.fetch", null, run);
      tasks = [];
      assert.deepEqual(roots, ["/repo"], "found again by the poll: Fetch fetches /repo");
    }

    // The toolbars drawn on /repo, a button clicked once the search has found /repo/sub on its
    // own: the Branch tree's New Branch, Delete, Fetch and Favorite, the Log's Fetch and the
    // commit details' Revert Selected Changes do nothing, on /repo/sub or /repo. The same click
    // on /repo writes there.
    {
      const BUTTONS = ["log-branch-new", "log-branch-delete", "log-branch-fetch", "log-branch-favorite", "log-fetch", "log-detail-revert"];
      const drawnOnRepo = () => {
        const log = panelOn(), roots = locks(log);
        log.fixed = { folder: "/repo/sub", on: null };
        found(log, "/repo");
        log.branches.reload(cx); log.branches.took(TREE); log.branches.read = true; log.branches.build();
        log.branches.cursor = "local:feature/new";
        // The commit's details read, the cursor on its one file.
        log.selected = COMMIT;
        log.details.commit = COMMIT;
        log.details.info = { ok: true, hash: COMMIT.hash, message: COMMIT.subject, files: [{ path: "a.txt", status: "M" }] }; log.details.build(); log.details.describe();
        log.details.cursor = log.details.rows[0]?.key ?? null;
        const clicks = new Map();
        const walk = (node) => { if (node.onClick) for (const id of node.ids) clicks.set(id, node.onClick); node.kids.forEach(walk); node.content.forEach(walk); };
        walk(nodes.get(log.render(cx)));
        walk(nodes.get(log.details.render(cx)));
        assert.deepEqual(BUTTONS.filter((id) => !clicks.has(id)), [], `the toolbars drawn on /repo take clicks (${[...clicks.keys()].join(" ")})`);
        return { log, roots, clicks };
      };
      for (const moved of [true, false]) {
        const { log, roots, clicks } = drawnOnRepo();
        if (moved) found(log, "/repo/sub");
        const prefs = log.branches.prefs;
        opened.length = 0;
        for (const id of BUTTONS) clicks.get(id)({}, run);
        const spawned = tasks.length;
        tasks = []; // what a click waits on (a question, a read) never answers
        const acted = [...roots, ...opened.map((o) => `${o.props?.view} ${o.props?.root ?? ""}`.trim())];
        if (moved) {
          assert.deepEqual(acted, [], "drawn on /repo, clicked once /repo/sub is found on its own: the toolbars' buttons write nothing and open nothing");
          assert.ok(log.branches.prefs === prefs && spawned === 0, "drawn on /repo, clicked once /repo/sub is found on its own: Favorite marks nothing");
        } else {
          assert.ok(acted.length && roots.every((r) => r === "/repo"), `drawn and clicked on /repo: the buttons act there (${acted.join(", ")})`);
          assert.notEqual(log.branches.prefs, prefs, "drawn and clicked on /repo: Favorite marks the branch");
        }
      }
    }

    // The VCS Operations popup opened on /a, its pick made once the panel has moved to /b and
    // found it: Fetch, and Patch ▸ (picked on /a) then Apply Patch…, do nothing, on /b or /a.
    // The same picks on /a act there.
    {
      const { vcsOpsCommand } = await import("../dialogs/view-vcs-ops.js");
      LAYOUT = { id: "git-log", children: [] };
      EXEC = () => Promise.resolve({ code: 0, stdout: "", stderr: "" }); // no stash: Unstash is off
      const popup = async () => {
        for (let i = 0; i < 100 && !opened.some((o) => o.props?.view === "vcs-ops"); i++) await new Promise((go) => setTimeout(go, 0));
        const o = opened.findLast((o) => o.props?.view === "vcs-ops");
        opened.length = 0;
        return o?.props;
      };
      try {
        for (const moved of [true, false]) {
          const log = panelOn(), roots = locks(log);
          log.fixed = { folder: "/a", on: null };
          found(log, "/a");
          opened.length = 0;
          vcsOpsCommand(log, "log", run);
          let top = await popup();
          assert.ok(top?.items.some((it) => it.id === "fetch"), "the VCS Operations popup opens on /a");
          if (moved) { log.fixed = { folder: "/b", on: null }; found(log, "/b"); }
          bus.answer(top.key, { id: "fetch" });
          await settle();
          if (moved) { log.fixed = { folder: "/a", on: null }; found(log, "/a"); }
          vcsOpsCommand(log, "log", run);
          top = await popup();
          bus.answer(top.key, { id: "patch" });
          const group = await popup();
          assert.equal(group?.group, "patch", "Patch ▸ opens its list");
          if (moved) { log.fixed = { folder: "/b", on: null }; found(log, "/b"); }
          bus.answer(group.key, { id: "applyPatch" });
          await settle();
          const acted = [...roots, ...opened.map((o) => `${o.props?.view} ${o.props?.root}`)];
          assert.deepEqual(acted, moved ? [] : ["/a", "apply-patch /a"], moved ? "opened on /a, picked once the panel has found /b: Fetch and Apply Patch… do nothing" : "opened and picked on /a: Fetch and Apply Patch… act on /a");
        }
      } finally {
        LAYOUT = null; EXEC = never;
      }
    }

    // The VCS Operations popup opened on the Commit panel's /a, Rollback picked once the panel
    // shows /b: no Rollback dialog opens. Picked on /a, it opens there.
    for (const moved of [true, false]) {
      const asked = [];
      const commit = { repo: { root: moved ? "/b" : "/a", on: null }, writeBlock: () => null, rollback: (files) => asked.push(files ?? "all") };
      VCS_ACTIONS.rollback.run(commit, run, { kind: "commit", shown: { root: "/a", on: null } });
      assert.deepEqual(asked, moved ? [] : ["all"], moved ? "Rollback picked from the popup opened on /a once the Commit panel shows /b: no dialog" : "Rollback picked on /a: its dialog opens");
    }

    // A command that writes, sent while the panel shows a remembered folder (the panel that
    // follows the focus reads first whether the repository takes scripts): the search finds
    // the same repository before that read answers. Nothing, as an item picked when the command
    // came would do. Sent after, it fetches.
    {
      const { log, roots } = backOn("/b");
      const at = log.fixed;
      log.fixed = null; log.where = () => at;
      let allow = null;
      log.repo.git = { read: () => new Promise((go) => { allow = go; }) };
      log.command("log-fetch", run);
      log.confirmed = true;
      allow?.({ ok: true, out: "true\n" });
      await settle();
      assert.deepEqual(roots, [], "a command sent on the remembered view, the same repository found before the script setting is read: nothing");
      allow = null;
      log.command("log-fetch", run);
      allow?.({ ok: true, out: "true\n" });
      await settle();
      assert.deepEqual(roots, ["/repo"], "the command sent once the search answered: it fetches");
    }

    // The Branch tree's star on a remembered folder's view, or drawn on /repo and clicked once
    // /repo/sub is found on its own: the branch is marked nowhere (the mark is the repository's
    // setting), neither in the tree nor in git.
    {
      const star = (log, shown) => {
        log.branches.reload(cx); log.branches.took(TREE); log.branches.read = true; log.branches.build();
        log.branches.cursor = "local:feature/new";
        const prefs = log.branches.prefs;
        log.branches.toggleFavorite(log.branches.target(log.branches.cursorRow()), run, shown);
        const spawned = tasks.length;
        tasks = [];
        return log.branches.prefs === prefs && spawned === 0;
      };
      const { log } = backOn("/b");
      assert.ok(star(log), "the star on /repo's view remembered on /repo/sub: nothing marked");
      found(log, "/repo");
      const drawnOn = log.repo;
      found(log, "/repo/sub");
      assert.ok(star(log, drawnOn), "the star drawn on /repo, clicked once /repo/sub is found on its own: nothing marked");
      assert.ok(!star(log), "the star on /repo/sub, found: the branch is marked");
    }

    // A Branch tree row drawn on /repo, right-clicked or its star clicked once /repo/sub is found
    // on its own and its tree read, with a branch of the same name: no menu opens and nothing is
    // marked. Drawn and pressed on /repo, the menu opens and the branch is marked.
    {
      const T = new Proxy({}, { get: () => "#808080" });
      const find = (node, test) => (test(node) ? node : [...node.kids, ...node.content].map((k) => find(k, test)).find(Boolean));
      for (const moved of [true, false]) {
        const log = panelOn();
        const shows = (root) => { log.fixed = { folder: root, on: null }; found(log, root); log.branches.reload(cx); log.branches.took(TREE); log.branches.read = true; log.branches.build(); };
        shows("/repo");
        const drawn = nodes.get(log.branches.treeRow(log.branches.at("local:feature/new"), T, null));
        const right = find(drawn, (n) => n.downs?.right)?.downs.right;
        const star = find(drawn, (n) => n.ids.some((id) => id.startsWith("log-branch-star-")))?.onClick;
        assert.ok(right && star, "the row takes a right press and its star a click");
        if (moved) shows("/repo/sub");
        const prefs = log.branches.prefs;
        opened.length = 0;
        right({}, run);
        const menu = menuOf();
        star({}, run);
        const spawned = tasks.length;
        tasks = []; // a menu opened waits for its pick
        if (moved) assert.deepEqual([menu, log.branches.prefs === prefs, spawned], [undefined, true, 0], "drawn on /repo, pressed once /repo/sub is found on its own: no menu, nothing marked");
        else assert.ok(menu && log.branches.prefs !== prefs, "drawn and pressed on /repo: the menu opens and the branch is marked");
      }
    }

    // The Branch tree's menu on /a's current branch, Tracked Branch ▸ picked once the panel has
    // moved to /b and found it: the tracked branch's menu doesn't open on /b, and nothing is
    // written there.
    {
      const TRACKED = { ok: true, head: { branch: "main" }, local: [{ name: "main", current: true, upstream: "origin/main" }, { name: "other" }], remote: [{ name: "origin/main" }], tags: [] };
      const log = panelOn(), roots = locks(log);
      const showsOn = (root) => { log.fixed = { folder: root, on: null }; found(log, root); log.branches.reload(cx); log.branches.took(TRACKED); log.branches.read = true; log.branches.build(); };
      showsOn("/a");
      opened.length = 0;
      log.branches.menu(log.branches.rows.row(log.branches.at("local:main")), run);
      const menu = menuOf();
      assert.ok(menu?.items.some((it) => it.value === "branch.trackedBranch" && !it.disabled), "Tracked Branch ▸ is in the current branch's menu");
      showsOn("/b");
      opened.length = 0;
      bus.answer(menu.key, "branch.trackedBranch");
      const picking = tasks;
      tasks = [];
      await Promise.race([Promise.all(picking), new Promise((go) => setTimeout(go, 200))]); // a menu opened waits for its pick
      tasks = [];
      assert.deepEqual([menuOf()?.items.length ?? 0, roots], [0, []], "Tracked Branch ▸ picked from the menu opened on /a once /b is found: no menu opens, nothing is written");
    }

    // The VCS widget back on sub, which it remembers in the repository around it, stopped on a
    // rebase. Until its read answers, ≫ (Continue) and Skip write nothing and ■ (Abort) asks
    // nothing, also once git has named that repository again but the rest of the read hasn't
    // answered. Its read finds the repository around it again: they write there. A merge is in
    // progress there while ■ asks about the rebase a popup showed: the yes leaves the merge, and
    // ≫ and Skip passing that rebase leave it too, its conflict resolved. sub
    // has become a repository of its own while ■ asks: the yes that comes after the read does
    // nothing.
    const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-write-target-")));
    const repo = join(base, "repo"), sub = join(repo, "sub");
    try {
      git(base, "init", "-q", "-b", "main", repo);
      git(repo, "config", "user.email", "t@t");
      git(repo, "config", "user.name", "Test Person");
      mkdirSync(sub);
      writeFileSync(join(sub, "a.txt"), "1\n");
      git(repo, "add", "-A");
      git(repo, "commit", "-q", "-m", "first");
      EXEC = realExec;
      const { makeGit } = await import("../../out/git.js");
      const REBASE = { ok: true, kind: "rebase", canSkip: true, conflicts: [] };
      const widgetBack = () => {
        const log = panelOn(), roots = locks(log), w = log.widget;
        w.watch = () => {}; // the git folder's watch is not the point here
        log.fixed = { folder: sub, on: null };
        w.context = w.contextKey(); w.read = true;
        w.repo = { git: makeGit((...a) => EXEC(...a), null), root: repo, on: null };
        w.heads = { ok: true, head: { branch: "main" }, current: { name: "main", ahead: 0, behind: 0 } };
        w.op = REBASE;
        log.fixed = { folder: "/b", on: null }; w.refresh(cx);
        log.fixed = { folder: sub, on: null }; w.refresh(cx);
        assert.ok(w.recalled && w.repo?.root === repo && w.op?.kind === "rebase", "back on sub: the rebase it remembers shows at once");
        return { w, roots };
      };
      const ask = () => opened.findLast((o) => o.props?.mode === "abort")?.props;
      const readNow = async (w) => { w.stay = { moved() {}, hold: () => false, late: () => false }; w.refresh(run); await settle(); };
      {
        const { w, roots } = widgetBack();
        w.goOn(run);
        w.skip(run);
        opened.length = 0;
        w.abort(run);
        assert.equal(ask(), undefined, "back on sub, before the widget's read answers: ■ asks nothing");
        await settle();
        assert.deepEqual(roots, [], "back on sub, before the widget's read answers: ≫ and Skip write nothing");
      }
      {
        const { w, roots } = widgetBack();
        await readNow(w);
        assert.ok(!w.recalled && w.repo?.root === repo, "the widget's read finds the repository around sub");
        // That repository is in no rebase: the popup's items pass the operation it showed.
        w.goOn(run, REBASE);
        w.skip(run, REBASE);
        opened.length = 0;
        w.abort(run, REBASE);
        bus.answer(ask().key, "abort");
        await settle();
        assert.deepEqual(roots, [repo, repo, repo], "found around sub again: ≫, Skip and ■ write there");
      }
      {
        // The widget's read back on sub: git names the repository around it again, but the rest
        // of the read (the status, with the operation in progress) hasn't answered. What shows is
        // still the operation remembered: ≫ and Skip write nothing and ■ asks nothing.
        const { w, roots } = widgetBack();
        let named = 0;
        EXEC = (cmd, args, options) => (args.includes("--show-toplevel") ? realExec(cmd, args, options).then((r) => { named++; return r; }) : never());
        w.stay = { moved() {}, hold: () => false, late: () => false };
        w.refresh(run);
        for (let i = 0; i < 200 && !named; i++) await new Promise((go) => setTimeout(go, 5));
        await new Promise((go) => setTimeout(go, 5));
        tasks = []; // the rest of the read never answers
        EXEC = realExec;
        assert.ok(named, "git answered for the repository around sub");
        w.goOn(run, REBASE);
        w.skip(run, REBASE);
        opened.length = 0;
        w.abort(run, REBASE);
        tasks = [];
        assert.deepEqual([roots, ask()?.kind], [[], undefined], "git names the repository around sub again, the rest of the read not answered: ≫ and Skip write nothing, ■ asks nothing");
      }
      {
        // A merge stopped on a conflict in the repository around sub; the popup's ■ passes the
        // rebase it showed. The write runs (its lock is given).
        writeFileSync(join(repo, "b.txt"), "1\n");
        git(repo, "add", "-A"); git(repo, "commit", "-q", "-m", "b");
        git(repo, "checkout", "-q", "-b", "other");
        writeFileSync(join(repo, "b.txt"), "2\n");
        git(repo, "commit", "-q", "-am", "other");
        git(repo, "checkout", "-q", "main");
        writeFileSync(join(repo, "b.txt"), "3\n");
        git(repo, "commit", "-q", "-am", "main");
        git(repo, "merge", "-q", "other");
        const merging = () => git(repo, "rev-parse", "-q", "--verify", "MERGE_HEAD").status === 0;
        assert.ok(merging(), "the merge stopped on a conflict");
        const { w } = widgetBack();
        await readNow(w);
        w.host.setBusy = () => true;
        opened.length = 0;
        w.abort(run, REBASE);
        assert.equal(ask()?.kind, "rebase", "■ asks about the rebase the popup showed");
        bus.answer(ask().key, "abort");
        await settle();
        assert.ok(merging(), "■ asked about a rebase and answered yes in a merge: the merge is left");
        // The conflict resolved and staged: ≫ and Skip passing the rebase shown leave the merge
        // as it is (no merge commit).
        writeFileSync(join(repo, "b.txt"), "4\n");
        git(repo, "add", "b.txt");
        w.goOn(run, REBASE);
        w.skip(run, REBASE);
        await settle();
        assert.ok(merging(), "≫ and Skip on the rebase shown, in a merge ready to commit: the merge is left");
        git(repo, "merge", "--abort");
      }
      {
        const { w, roots } = widgetBack();
        await readNow(w);
        opened.length = 0;
        w.abort(run, REBASE);
        assert.equal(ask()?.kind, "rebase", "■ asks about the rebase the popup showed");
        const asking = tasks;
        tasks = [];
        git(sub, "init", "-q");
        // Away and back: the read after it finds sub on its own.
        w.host.fixed = { folder: "/b", on: null }; w.refresh(cx);
        w.host.fixed = { folder: sub, on: null };
        await readNow(w);
        assert.equal(w.repo?.root, sub, "the widget's read finds sub on its own");
        bus.answer(ask().key, "abort");
        await Promise.all(asking);
        await settle();
        assert.deepEqual(roots, [], "■ asked on the rebase shown and answered after sub was found on its own: nothing written");
      }
      {
        // sub, a repository of its own now: git names it, not the one recalled. ≫ and Skip
        // write nothing until the rest of the read answers.
        const { w, roots } = widgetBack();
        let named = 0;
        EXEC = (cmd, args, options) => (args.includes("--show-toplevel") ? realExec(cmd, args, options).then((r) => { named++; return r; }) : never());
        w.stay = { moved() {}, hold: () => false, late: () => false };
        w.refresh(run);
        for (let i = 0; i < 200 && !named; i++) await new Promise((go) => setTimeout(go, 5));
        await new Promise((go) => setTimeout(go, 5));
        tasks = []; // the rest of the read never answers
        EXEC = realExec;
        assert.ok(named, "git answered for sub's repository");
        w.goOn(run, REBASE);
        w.skip(run, REBASE);
        assert.deepEqual(roots, [], "git names sub on its own, the rest of the read not answered: ≫ and Skip write nothing");
      }
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  } finally {
    EXEC = never; OVERLAY = () => {};
  }
}

// The program the held-answer check runs (bun held.mjs <mod> <repo>): the Commit list on a
// repository of 3,100 commits on main, with git-log.js readLog keeping a WeakRef to each
// answer, to its commits array and to its first commit. Prints, for each case, the
// --max-count of each git log of the read again and whether its first answer, its commits
// array or its commits alone were still held when git was asked for the second try.
const HELD = `
import { execFile, spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const [MOD, repo] = process.argv.slice(2);
const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
const ANY = new Proxy(function () {}, { get: (_t, k) => (k === "then" ? undefined : k === Symbol.iterator ? function* () {} : ANY), apply: () => ANY, construct: () => ANY });
const imported = {};
for (const path of readdirSync(MOD, { recursive: true }).filter((p) => p.endsWith(".js") && !p.startsWith("icons/"))) {
  for (const m of readFileSync(join(MOD, path), "utf8").matchAll(/import \\{([^}]+)\\} from "(gpui-kit|gpui-base|herdr)"/g)) {
    for (const name of m[1].split(",").map((s) => s.trim().split(/\\s+as\\s+/)[0]).filter(Boolean)) (imported[m[2]] ??= new Set()).add(name);
  }
}
const answers = [];
globalThis.heldAnswers = answers;
// git-log.js as every other module imports it: the module itself, its readLog keeping a
// WeakRef to each answer, to its commits (a copy of the answer may hold the array alone)
// and to its first commit (a copy of the array holds the commits alone, most of the
// answer's bytes). Only this stand-in's own import reaches the module.
const realLog = join(MOD, "core/app/git-log.js"), heldLog = join(import.meta.dir, "held-git-log.mjs");
writeFileSync(heldLog, "export * from " + JSON.stringify(realLog) + ";\\nimport { readLog as answer } from " + JSON.stringify(realLog) + ";\\n"
  + "export async function readLog(...a) { const r = await answer(...a); globalThis.heldAnswers.push([r, r.commits, r.commits?.[0]].filter(Boolean).map((o) => new WeakRef(o))); return r; }\\n");
Bun.plugin({
  setup(build) {
    for (const [spec, names] of Object.entries(imported)) build.module(spec, () => ({ loader: "object", exports: Object.fromEntries([...names].map((n) => [n, ANY])) }));
    build.onResolve({ filter: /(^|\\/)git-log\\.js$/ }, (args) => (args.importer === heldLog ? undefined : { path: heldLog }));
  },
});
const { default: LogList } = await import(join(MOD, "adapters/in/panels/log-list.js"));
const { readOptions } = await import(join(MOD, "adapters/in/logic/log-options.js"));
const { makeGit } = await import(join(MOD, "adapters/out/git.js"));
const exec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd, env, maxBuffer: 1 << 30 }, (err, stdout, stderr) => {
    if (err && typeof err.code !== "number") return reject(err);
    resolve({ code: err ? err.code : 0, stdout, stderr });
  });
});
const real = makeGit(exec, null);
let tops = 0;
const onTop = (n) => {
  let text = "";
  for (let k = 0; k < n; k++) {
    const at = 1700000000 + (4000 + ++tops) * 60;
    text += "commit refs/heads/main\\nmark :" + (k + 1) + "\\nauthor T <t@t> " + at + " +0000\\ncommitter T <t@t> " + at + " +0000\\ndata 3\\ntop\\n" + (k ? "from :" + k : "from refs/heads/main^0") + "\\n\\n";
  }
  const r = spawnSync("git", ["fast-import", "--quiet"], { cwd: repo, env, input: text, encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
};
const threeBatches = async () => {
  const l = new LogList();
  l.init({ repo: { git: real, root: repo, on: null, folder: repo }, branch: null, filterArgs: [], options: readOptions({}), picks: { picked: new Set(), anchor: null, lead: null } }, ANY);
  await l.fetch(true);
  while (l.more && l.rows.length < 3000) await l.fetch(false);
  if (l.rows.length !== 3000) throw new Error("three batches: " + l.rows.length);
  l.list.top = 0;
  return l;
};
// Reads again; when git is asked for the second try, from a stack of its own after a full
// collection: whether the first answer of this read is still held.
const readAgain = async (l, meanwhile) => {
  const asked = [], from = answers.length;
  let held = null;
  l.host.repo = { ...l.host.repo, git: { ...real, read: async (root, args) => {
    if (args[0] === "log") {
      asked.push(Number(args.find((a) => a.startsWith("--max-count=")).slice(12)));
      if (asked.length === 2) {
        await new Promise((r) => setTimeout(r, 0));
        Bun.gc(true);
        held = answers[from].some((ref) => ref.deref() !== undefined);
      }
    }
    return real.read(root, args);
  } } };
  const work = l.fetch(true);
  meanwhile(l);
  await work;
  return { asked, held };
};
const out = {};
{
  const l = await threeBatches();
  const picked = l.rows[999].commit.hash;
  l.host.picks = { picked: new Set([picked]), anchor: picked, lead: picked };
  onTop(1);
  out.pushed = await readAgain(l, () => {});
}
{
  const l = await threeBatches();
  onTop(2500);
  out.scrolled = await readAgain(l, (l) => { l.list.top = l.rows.length - 1; });
}
console.log(JSON.stringify(out));
`;

// The Commit list read again after refs moved shows what a list read from scratch shows,
// over more than one batch: a commit on top, a branch of old commits that lands deep in
// the list, a commit only a tag reaches, a branch deleted. git's own order is the
// reference for which commits and where; the rows (graph, labels, long edge cuts) must be
// those a new list builds. And a row holds each of its graph lines once.
{
  const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-log-reread-")));
  const repo = join(base, "repo");
  try {
    git(base, "init", "-q", "-b", "main", repo);
    const T = 1700000000;
    // Commits through git fast-import into repository `dir`: { ref, from, merge, at } each,
    // marks in order.
    const fastAt = (dir, list) => {
      let text = "";
      list.forEach((c, i) => {
        text += `commit ${c.ref}\nmark :${i + 1}\nauthor ${c.who ?? "T"} <t@t> ${c.at} +0000\ncommitter T <t@t> ${c.at} +0000\ndata ${c.msg.length}\n${c.msg}\n`;
        if (c.from) text += `from ${c.from}\n`;
        if (c.merge) text += `merge ${c.merge}\n`;
        text += "\n";
      });
      const r = spawnSync("git", ["fast-import", "--quiet"], { cwd: dir, env: gitEnv, input: text, encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
    };
    const fast = (list) => fastAt(repo, list);
    // main: 2,600 commits a minute apart; side forks at main's 700th and is merged at its 400th.
    const start = [];
    for (let i = 0; i < 2600; i++) start.push({ ref: "refs/heads/main", msg: `m${i}`, at: T + i * 60, from: i ? `:${i}` : null });
    for (let j = 0; j < 500; j++) start.push({ ref: "refs/heads/side", msg: `s${j}`, at: T + (700 + j) * 60 + 30, from: j ? `:${2600 + j}` : ":700" });
    fast(start);
    const at = (rev) => git(repo, "rev-parse", rev).stdout.trim();
    const mergeAt = at("main~1099"), sideAt = at("side~100");
    git(repo, "update-ref", "refs/heads/merged", mergeAt);
    // The merge sits on main's history: main is rebuilt above it with the merge in place.
    fast([{ ref: "refs/heads/rebuilt", msg: "merge side", at: T + 1501 * 60 + 15, from: mergeAt, merge: sideAt }]);
    const above = [];
    for (let i = 1501; i < 2600; i++) above.push({ ref: "refs/heads/rebuilt", msg: `m${i}'`, at: T + i * 60 + 20, from: i === 1501 ? "refs/heads/rebuilt^0" : `:${i - 1501}` });
    fast(above);
    git(repo, "update-ref", "refs/heads/main", at("rebuilt"));
    git(repo, "update-ref", "-d", "refs/heads/rebuilt");
    git(repo, "update-ref", "-d", "refs/heads/merged");
    git(repo, "symbolic-ref", "HEAD", "refs/heads/main");

    const { default: LogList } = await import("./log-list.js");
    const { readOptions } = await import("../logic/log-options.js");
    const { makeGit } = await import("../../out/git.js");
    const repoOf = { git: makeGit(realExec, null), root: repo, on: null, folder: repo };
    const make = (on = repoOf) => {
      const list = new LogList();
      list.init({ repo: on, branch: null, filterArgs: [], options: readOptions({}), picks: { picked: new Set(), anchor: null, lead: null } }, cx);
      return list;
    };
    // What a list needs of its panel to be read again by reload and drawn by render.
    const drawable = (l) => Object.assign(l.host, {
      frame: { empty: false }, listWidth: 800, t: translator("en"), lang: "en", me: null, isPicked: () => false,
      redraw() {}, fail() {}, keepPicks() {}, errorMark: 0,
    });
    // A context whose tasks (cx.spawn) start at once; settle() awaits them and the tasks they
    // start. Timers still go to afters.
    const tasks = [];
    const runs = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(runs)); } : cx[k]) });
    const settle = async () => { while (tasks.length) await Promise.all(tasks.splice(0)); };
    // Draws the list (draw); its rows' graph lines paint through the app's window, a stand-in here.
    const drawList = (l) => {
      globalThis.window = ANY;
      try { return draw(l); } finally { delete globalThis.window; }
    };
    // Runs the timers set so far (render's next batch) and awaits the read they start.
    const ring = async (l) => { for (const [, fn] of afters.splice(0)) fn(cx); await l.pending; };
    // What a row is drawn from, as plain values.
    const look = (m) => ({ hash: m.commit.hash, labels: m.labels, lane: m.lane, color: m.color, width: m.width, merge: m.merge, head: m.head, lines: m.graph.lines, hide: [...m.hide], arrows: m.arrows });
    const order = (n) => git(repo, "log", "--date-order", "--format=%H", `--max-count=${n}`, "--branches", "--remotes", "--tags", "HEAD").stdout.trim().split("\n");
    // Objects a row holds besides its commit and labels: its graph lines and its cut's
    // arrows once each, and no more than four others (the graph, its lines array, the cut's
    // two arrays).
    const held = (m) => {
      const seen = new Set();
      const walk = (v) => {
        if (v === null || typeof v !== "object" || seen.has(v)) return;
        seen.add(v);
        for (const k of Object.keys(v)) if (!(v === m && (k === "commit" || k === "labels" || k === "fit"))) walk(v[k]);
      };
      walk(m);
      return seen.size - 1 - m.graph.lines.length - m.arrows.length;
    };

    const list = make();
    await list.fetch(true);
    while (list.more && list.rows.length < 2500) await list.fetch(false);
    assert.equal(list.rows.length, 3000, "three batches read");
    const wide = list.rows.find((m) => m.graph.lines.length >= 3);
    assert.ok(wide, "a row with three lines or more");
    for (const m of list.rows) assert.ok(held(m) <= 4, `row ${m.commit.hash} holds ${held(m)} objects besides its lines`);
    assert.ok(list.rows.some((m) => m.hide.length > 0), "a long edge is cut");
    // Scrolled to the last rows: the read again reaches every batch read.
    list.list.top = list.rows.length - 1;

    const moves = [
      ["a commit on top", () => fast([{ ref: "refs/heads/main", msg: "top", at: T + 3000 * 60, from: "refs/heads/main^0" }])],
      ["a branch of old commits", () => fast(Array.from({ length: 40 }, (_, k) => ({ ref: "refs/heads/old", msg: `o${k}`, at: T + 200 * 60 + 5 + k, from: k ? `:${k}` : at("main~2399") })))],
      ["a commit only a tag reaches", () => fast([{ ref: "refs/tags/lonely", msg: "lonely", at: T + 900 * 60 + 10, from: at("main~1700") }])],
      ["a branch deleted", () => git(repo, "update-ref", "-d", "refs/heads/side")],
    ];
    for (const [name, move] of moves) {
      move();
      await list.fetch(true);
      const fresh = make();
      await fresh.fetch(true);
      while (fresh.more && fresh.rows.length < list.rows.length) await fresh.fetch(false);
      assert.deepEqual(list.rows.map((m) => m.commit.hash), order(list.rows.length), `${name}: git's commits, in git's order`);
      assert.equal(fresh.rows.length, list.rows.length, `${name}: as many rows`);
      assert.deepEqual(list.rows.map(look), fresh.rows.map(look), `${name}: the rows a new list builds`);
      assert.deepEqual([...list.current].sort(), [...fresh.current].sort(), `${name}: the current branch's commits`);
      assert.equal(list.more, fresh.more, `${name}: more to read`);
    }
    const hashes = list.rows.map((m) => m.commit.hash);
    assert.ok(hashes.indexOf(at("old")) >= 1000, "the old branch's tip lands past the first batch");
    assert.ok(hashes.indexOf(at("lonely")) >= 1000, "the tagged commit lands past the first batch");

    // Read again over the same view, with No Merges and Collapse Linear Branches off, the
    // list reads as far as the person can see or has picked, in whole batches of 1,000 (down
    // to 60 rows below the last one drawn, where the next batch starts reading), not as far
    // as it was once scrolled: the rows past that are let go and read again as next batches.
    // Each case first reads three batches, then commits land on top.
    const { pickCommit, keepPicked } = await import("../logic/log-select.js");
    let tops = 0;
    // n commits on main, one after the other, through one fast-import; main's tip checked.
    const onTop = (n = 1) => {
      const list = Array.from({ length: n }, (_, k) => ({ ref: "refs/heads/main", msg: `top${tops + k + 1}`, at: T + (3000 + tops + k + 1) * 60, from: k ? `:${k}` : "refs/heads/main^0" }));
      tops += n;
      fast(list);
      assert.equal(git(repo, "log", "-1", "--format=%s", "main").stdout.trim(), `top${tops}`, "the commits on top are in main");
    };
    const threeBatches = async () => {
      const l = make();
      await l.fetch(true);
      while (l.more && l.rows.length < 3000) await l.fetch(false);
      assert.equal(l.rows.length, 3000, "three batches read first");
      l.list.top = 0;
      return l;
    };
    // The rows a list read from scratch has at the same length.
    const freshTo = async (n) => {
      const f = make();
      await f.fetch(true);
      while (f.more && f.rows.length < n) await f.fetch(false);
      return f;
    };
    const same = async (l, what) => {
      assert.deepEqual(l.rows.map((m) => m.commit.hash), order(l.rows.length), `${what}: git's commits, in git's order`);
      const f = await freshTo(l.rows.length);
      assert.deepEqual(l.rows.map(look), f.rows.map(look), `${what}: the rows a new list builds`);
      assert.equal(l.more, f.more, `${what}: more to read`);
    };
    // The --max-count of each git log a list asks for, in order; after(n) runs once git's
    // nth answer is in, before the list sees it (to move refs or options between two).
    const asking = (l, after = () => {}) => {
      const asked = [];
      const { git: real } = l.host.repo;
      l.host.repo = { ...l.host.repo, git: { ...real, read: async (root, args) => {
        if (args[0] !== "log") return real.read(root, args);
        asked.push(Number(args.find((a) => a.startsWith("--max-count=")).slice(12)));
        const answer = await real.read(root, args);
        after(asked.length);
        return answer;
      } } };
      return asked;
    };
    const pick = (l, hash) => { l.host.picks = { picked: new Set([hash]), anchor: hash, lead: hash }; };
    // Three batches read under the view a first reload set, at the top: the next reload, after
    // refs moved, reads the same view again.
    const reloadedThree = async () => {
      const l = make();
      drawable(l);
      l.reload(runs);
      await settle();
      while (l.more && l.rows.length < 3000) await l.fetch(false);
      assert.deepEqual([l.rows.length, l.list.top], [3000, 0], "reloaded once, then three batches read, at the top");
      return l;
    };
    {
      const l = await reloadedThree();
      onTop();
      const asked = asking(l);
      l.reload(runs);
      await settle();
      assert.deepEqual(asked, [1000], "the top in view: one git log of one batch");
      assert.deepEqual([l.rows.length, l.seen, l.more], [1000, 1000, true], "the top in view: one batch read again, the two below it let go, more to read");
      l.host.repo = repoOf;
      await same(l, "the top in view");
      await l.fetch(false);
      assert.equal(l.rows.length, 2000, "scrolled down after: the next batch read on");
      await same(l, "scrolled down after");
    }
    {
      const l = await threeBatches();
      const deep = l.rows[1500].commit.hash;
      pick(l, deep);
      onTop();
      const asked = asking(l);
      await l.fetch(true);
      assert.deepEqual(asked, [2000], "a commit picked in the second batch: two batches read again");
      assert.ok(l.index.has(deep), "the commit picked is still a row");
      l.host.repo = repoOf;
      await same(l, "a commit picked in the second batch");
    }
    // Read again twice, a commit landing on top each time: the commit picked at row 999 sits
    // at 1,000 after the first (one batch holds it) and at 1,001 after the second, where it is
    // looked for as deep as the list was ever read in this view, three batches.
    {
      const l = await reloadedThree();
      const picked = l.rows[998].commit.hash;
      pick(l, picked);
      const asked = asking(l);
      onTop();
      l.reload(runs);
      await settle();
      assert.ok(l.index.has(picked), "one commit on top: the commit picked is still a row");
      onTop();
      l.reload(runs);
      await settle();
      assert.equal(order(1001)[1000], picked, "two commits on top: git puts the commit picked at 1,001");
      assert.deepEqual(asked, [1000, 1000, 3000], "two commits on top: one batch, then as deep as the list was read in this view");
      assert.ok(l.index.has(picked), "two commits on top: the commit picked is still a row");
      l.host.repo = repoOf;
      await same(l, "a commit picked pushed past a batch over two reads again");
    }
    // Go to Hash reads on without scrolling until the commit is a row. Refs moved while it
    // reads (a reload on every third next batch, as a terminal's commit would) keep the
    // batches it read: the commit, past the third batch, is found by the fourth.
    {
      const l = make();
      drawable(l);
      l.reload(runs);
      await settle();
      assert.deepEqual([l.rows.length, l.list.top], [1000, 0], "one batch at the top before the search");
      // Older than every other commit, so it goes under them in git's order.
      fast(Array.from({ length: 1200 }, (_, k) => ({ ref: "refs/heads/deep", msg: `d${k}`, at: T - (1200 - k) * 60, from: k ? `:${k}` : null })));
      const target = order(3101)[3100];
      assert.ok(target, "a commit 3,101st in git's order");
      const asks = [];
      let batches = 0, moves = 0, selected = null;
      l.host.select = (hash) => { selected = hash; };
      const { git: was } = l.host.repo;
      l.host.repo = { ...l.host.repo, git: { ...was, read: async (root, args) => {
        if (args[0] !== "log") return was.read(root, args);
        const arg = (name) => Number(args.find((a) => a.startsWith(name)).slice(name.length));
        const skip = arg("--skip="), count = arg("--max-count=");
        asks.push([skip, count]);
        const answer = await was.read(root, args);
        if (skip > 0 && ++batches % 3 === 0 && moves < 3) { moves++; onTop(); l.reload(runs); }
        return answer;
      } } };
      const found = await l.goTo(target, runs);
      await settle();
      assert.equal(found, true, "refs moved during Go to Hash: the commit is found");
      assert.equal(selected, target, "refs moved during Go to Hash: the commit is selected");
      assert.deepEqual(asks, [[1000, 1000], [2000, 1000], [3000, 1000], [0, 3000], [3000, 1000]], "refs moved during Go to Hash: read again as deep as it read, then on from there");
      assert.equal(git(repo, "update-ref", "-d", "refs/heads/deep").status, 0, "the old commits' branch deleted");
    }
    // A next batch read after a commit landed on top, before the refs were looked at again:
    // --skip counts rows of the history before, so the batch starts inside the rows held. The
    // list then reads from the top as deep as the batch would have taken it, so each commit is
    // a row once and the new one is on top. A Go to Hash search that meets it reads on from there.
    {
      const l = await reloadedThree();
      onTop();
      l.reload(runs);
      await settle();
      assert.deepEqual([l.rows.length, l.list.top], [1000, 0], "read again at the top: one batch");
      onTop();
      const asked = asking(l);
      l.loadMore(runs);
      await settle();
      const hashes = l.rows.map((m) => m.commit.hash);
      assert.equal(new Set(hashes).size, hashes.length, `the next batch after a commit on top: each commit once (${new Set(hashes).size} hashes in ${hashes.length} rows)`);
      assert.equal(hashes[0], at("main"), "the next batch after a commit on top: the new commit on top");
      assert.deepEqual(hashes, order(2000), "the next batch after a commit on top: git's first 2,000 commits, in git's order");
      assert.deepEqual(asked, [1000, 2000], "the next batch, then from the top as deep as it would have read");
      l.host.repo = repoOf;
      await same(l, "the next batch after a commit on top");

      onTop();
      l.reload(runs);
      await settle();
      assert.equal(l.rows.length, 1000, "read again at the top once more: one batch");
      onTop();
      const target = order(2501)[2500];
      let selected = null;
      l.host.select = (hash) => { selected = hash; };
      const asks = asking(l);
      assert.equal(await l.goTo(target, runs), true, "Go to Hash after a commit on top: the commit is found");
      assert.equal(selected, target, "Go to Hash after a commit on top: the commit is selected");
      const seen = l.rows.map((m) => m.commit.hash);
      assert.equal(new Set(seen).size, seen.length, "Go to Hash after a commit on top: each commit once");
      assert.deepEqual(seen, order(seen.length), "Go to Hash after a commit on top: git's commits, in git's order");
      assert.deepEqual(asks, [1000, 2000, 1000], "Go to Hash after a commit on top: the next batch, from the top to 2,000, then on");
      l.host.repo = repoOf;
    }
    // The Shift range starts at the anchor, picked or not: a Cmd-click that takes the anchor
    // out leaves it where the next Shift-click starts. Read again, the same Shift-click picks
    // the same commits.
    {
      const l = await threeBatches();
      const listOf = () => ({ at: (h) => l.index.get(h), hashAt: (i) => l.rows[i].commit.hash });
      const top = l.rows[0].commit.hash, anchor = l.rows[2490].commit.hash, to = l.rows[5].commit.hash;
      let sel = pickCommit({ picked: new Set(), anchor: null, lead: null }, top, {}, listOf());
      sel = pickCommit(sel, anchor, { cmd: true }, listOf());
      sel = pickCommit(sel, anchor, { cmd: true }, listOf());
      assert.deepEqual([[...sel.picked], sel.anchor], [[top], anchor], "Cmd-clicked twice: the top picked, the anchor deep and not picked");
      const before = pickCommit(sel, to, { shift: true }, listOf()).picked;
      onTop();
      const want = order(3000);
      assert.equal(want.indexOf(anchor) - want.indexOf(to) + 1, 2486, "git puts 2,486 commits from the clicked row to the anchor");
      l.host.picks = sel;
      const asked = asking(l);
      await l.fetch(true);
      assert.deepEqual(asked, [3000], "the anchor in the third batch: three batches read again");
      sel = keepPicked(sel, (h) => l.index.has(h), (h) => l.index.get(h));
      assert.equal(sel.anchor, anchor, "the anchor is still a row");
      const after = pickCommit(sel, to, { shift: true }, listOf()).picked;
      assert.deepEqual([before.size, after.size], [2486, 2486], "the same Shift-click picks as many commits, read again or not");
    }
    // Scrolled further down while git answered: once more, as deep as the list was read.
    for (const [what, row] of [["row 1,500", 1500], ["the last row", 2999]]) {
      const l = await threeBatches();
      onTop();
      const asked = asking(l);
      const work = l.fetch(true);
      l.list.top = row;
      await work;
      assert.deepEqual(asked, [1000, 3000], `scrolled to ${what} while git answered: one batch, then as deep as the list was read`);
      l.host.repo = repoOf;
      await same(l, `scrolled to ${what} while the read ran`);
    }
    // Commits added on top push a commit kept (picked, in view) past what the first answer
    // holds: once more, as deep as the list was read, from the top again.
    {
      const l = await threeBatches();
      const picked = l.rows[999].commit.hash;
      pick(l, picked);
      onTop();
      const asked = asking(l);
      await l.fetch(true);
      assert.deepEqual(asked, [1000, 3000], "the 1,000th commit picked, one commit on top: then as deep as the list was read");
      assert.ok(l.index.has(picked), "the commit picked is still a row");
      l.host.repo = repoOf;
      await same(l, "a commit picked pushed past a batch");
    }
    {
      const l = await threeBatches();
      // 30 rows at row 900, 31 drawn: with the 60 below, the old places all sit in the first batch.
      l.list.fit = 30;
      l.list.top = 900;
      const drawn = l.rows.slice(900, 931).map((m) => m.commit.hash);
      onTop(70);
      const asked = asking(l);
      await l.fetch(true);
      assert.deepEqual(asked, [1000, 3000], "70 commits on top push the row drawn in part to 1,001: then as deep as the list was read");
      for (const hash of drawn) assert.ok(l.index.has(hash), "70 commits added on top: the rows drawn are still rows");
      l.host.repo = repoOf;
      await same(l, "rows drawn pushed past a batch");
    }
    {
      const l = await threeBatches();
      const first = l.rows[0].commit.hash;
      onTop(2500);
      const asked = asking(l);
      await l.fetch(true);
      assert.ok(l.index.has(first), "the row on top, 2,500 below the new top: still a row");
      assert.deepEqual(asked, [1000, 3000], "one batch, then from the top as deep as the list was read");
      l.host.repo = repoOf;
      await same(l, "a commit pushed down read from the top again");
    }
    // The read again and render's next batch go by one count (WindowedList want): 30 rows
    // drawn 31 at row 909 need 909 + 31 + 60 = 1,000 commits, at row 910 one more. The list
    // drawn once they land reads no next batch until it is scrolled one row further.
    for (const height of [30, 30.5]) {
      for (const [row, count] of [[909, 1000], [910, 2000]]) {
        const what = `row ${row} of ${height} rows`;
        const l = await threeBatches();
        drawable(l);
        l.list.fit = 30;
        l.list.height = height * l.list.rowHeight;
        l.list.top = row;
        onTop();
        const asked = asking(l);
        await l.fetch(true);
        assert.deepEqual(asked, [count], `${what}: read again to ${count}`);
        afters = [];
        drawList(l);
        await ring(l);
        assert.deepEqual(asked, [count], `${what}, drawn after the read again: no next batch`);
        l.list.top = count - 90;
        drawList(l);
        await ring(l);
        assert.deepEqual(asked, [count, 1000], `${what}, one row further down: the next batch`);
        l.host.repo = repoOf;
        await same(l, `the next batch after a read again, ${what}`);
      }
    }
    // As deep as the list was read, as a list read again always does: under No Merges (git
    // gives more than it shows), Collapse Linear Branches (a row is no commit of the same
    // number), another view, and rows on screen of another view still on its way.
    {
      const l = make();
      l.host.options = readOptions({ noMerges: true });
      await l.fetch(true);
      while (l.more && l.seen < 3000) await l.fetch(false);
      onTop();
      const asked = asking(l);
      await l.fetch(true);
      assert.deepEqual(asked, [3000], "No Merges at the top: as deep as the list was read");
    }
    {
      const l = await threeBatches();
      l.setCollapsed(true, cx);
      assert.ok(l.rows.length < l.commits.length, "Collapse Linear Branches folds rows");
      l.list.top = 0;
      onTop();
      const asked = asking(l);
      await l.fetch(true);
      assert.deepEqual(asked, [3000], "Collapse Linear Branches at the top: as deep as the list was read");
    }
    {
      const l = await threeBatches();
      onTop();
      const asked = asking(l, (n) => { if (n === 1) l.collapsed = true; });
      await l.fetch(true);
      assert.deepEqual(asked, [1000, 3000], "Collapse Linear Branches turned on while git answered: once more, as deep as the list was read");
    }
    {
      const l = await threeBatches();
      drawable(l);
      l.reload(runs);
      await settle();
      while (l.more && l.rows.length < 3000) await l.fetch(false);
      assert.deepEqual([l.rows.length, l.list.top], [3000, 0], "reloaded once, then three batches read, at the top");
      onTop();
      const asked = asking(l);
      l.host.branch = "main";
      l.reload(runs);
      l.reload(runs);
      await settle();
      asked.sort((a, b) => a - b);
      assert.deepEqual(asked, [1000, 3000, 3000], "another view, reloaded again before it landed: its preview of one batch, both full reads as deep as the list was read");
    }
    // Everything kept in the first answer: the read again walks neither the old commits
    // (they may be tens of thousands) nor more than the rows drawn.
    {
      const l = await threeBatches();
      onTop();
      let walked = 0;
      const walks = new Set(["map", "forEach", "find", "findIndex", "filter", "reduce", "slice", "indexOf"]);
      l.commits = new Proxy(l.commits, {
        get(t, k, self) {
          if (typeof k === "symbol" || /^\d+$/.test(k) || walks.has(k)) walked++;
          return Reflect.get(t, k, self);
        },
      });
      await l.fetch(true);
      assert.equal(walked, 0, "everything kept is in the first answer: the old list is not walked");
      await same(l, "the top read again over a deep list");
    }
    // A commit lands on top between two tries (a remote folder's refs change unseen until
    // the next 10 s check): the answer is one state of history, every commit once, the new
    // one on top.
    {
      const l = await threeBatches();
      l.list.top = 0;
      const picked = l.rows[999].commit.hash;
      l.host.picks = { picked: new Set([picked]), anchor: picked, lead: picked };
      onTop();
      const asked = asking(l, (n) => { if (n === 1) onTop(); });
      await l.fetch(true);
      const hashes = l.rows.map((m) => m.commit.hash);
      assert.equal(asked.length, 2, "the 1,000th commit picked pushed down: two tries");
      assert.equal(new Set(hashes).size, hashes.length, "a commit between two tries: no commit twice");
      assert.equal(hashes[0], at("main"), "a commit between two tries: the newest is on top");
      assert.ok(l.index.has(picked), "the commit picked is still a row");
      l.host.repo = repoOf;
      await same(l, "a commit between two tries");
    }
    // No Merges turned on between two tries (a peek takes options at once): every try reads
    // the options the read began with, and the read ends. A merge of old commits sits in the
    // second batch, where a read under No Merges would leave it out.
    {
      const l = await threeBatches();
      l.list.top = 0;
      const picked = l.rows[999].commit.hash;
      l.host.picks = { picked: new Set([picked]), anchor: picked, lead: picked };
      fast([{ ref: "refs/heads/joined", msg: "joined", at: l.rows[1200].commit.time - 1, from: l.rows[1400].commit.hash, merge: l.rows[1300].commit.hash }]);
      onTop();
      const asked = asking(l, (n) => { if (n === 1) l.host.options = readOptions({ noMerges: true }); });
      const r = await l.fetch(true);
      assert.ok(r?.ok, "No Merges turned on between two tries: the read ends");
      assert.equal(l.loading, false, "No Merges turned on between two tries: not left loading");
      assert.equal(asked.length, 2, "the 1,000th commit picked pushed down: two tries");
      const joined = at("joined");
      assert.ok(l.rows.some((m) => m.commit.hash === joined), "the merge read with the options the read began with");
      assert.ok(l.index.has(picked), "the commit picked is still a row");
      l.host.repo = repoOf;
      l.host.options = readOptions({});
      await same(l, "No Merges turned on between two tries");
    }
    // A commit picked that is gone from history (amended) is looked for once as deep as the
    // list was read, then let go: nothing in a one-batch answer tells it from one pushed down.
    {
      const l = await threeBatches();
      const picked = at("main");
      assert.equal(l.rows[0].commit.hash, picked, "main's tip on top");
      pick(l, picked);
      fast([{ ref: "refs/heads/amended", msg: "amended", at: l.rows[0].commit.time, from: `${picked}^` }]);
      const amended = at("amended");
      assert.equal(git(repo, "update-ref", "refs/heads/main", amended).status, 0, "main moved to the amended commit");
      assert.equal(git(repo, "update-ref", "-d", "refs/heads/amended").status, 0, "the amended branch deleted");
      assert.equal(at("main"), amended, "main is the amended commit");
      const asked = asking(l);
      await l.fetch(true);
      assert.deepEqual(asked, [1000, 3000], "the commit picked amended: one batch, then as deep as the list was read");
      assert.ok(!l.index.has(picked), "the commit picked amended: let go");
      l.host.repo = repoOf;
      await same(l, "a commit picked amended");
    }
    // --topo-order shows each line of history whole, so one commit on a branch can move a
    // whole other branch past it: two branches of 1,200 commits on one root, read to the end,
    // the first row picked; a commit on the other branch puts that row past the first batch.
    {
      const dir = join(base, "two");
      git(base, "init", "-q", "-b", "a", dir);
      const list = [{ ref: "refs/heads/a", msg: "root", at: T, from: null }];
      for (let i = 1; i <= 1200; i++) list.push({ ref: "refs/heads/a", msg: `a${i}`, at: T + i * 60 + 30, from: `:${i}` });
      for (let i = 1; i <= 1200; i++) list.push({ ref: "refs/heads/b", msg: `b${i}`, at: T + i * 60, from: `:${i === 1 ? 1 : 1200 + i}` });
      fastAt(dir, list);
      git(dir, "symbolic-ref", "HEAD", "refs/heads/a");
      const on = { git: makeGit(realExec, null), root: dir, on: null, folder: dir };
      const topo = (n, ...revs) => git(dir, "log", "--topo-order", "--format=%H", `--max-count=${n}`, ...(revs.length ? revs : ["--branches", "--remotes", "--tags", "HEAD"])).stdout.trim().split("\n");
      const l = make(on);
      drawable(l);
      l.host.options = readOptions({ sort: "topo" });
      l.reload(runs);
      await settle();
      while (l.more) await l.fetch(false);
      assert.equal(l.rows.length, 2401, "two branches of 1,200 and their root, read to the end");
      const picked = l.rows[0].commit.hash;
      l.host.picks = { picked: new Set([picked]), anchor: picked, lead: picked };
      fastAt(dir, [{ ref: "refs/heads/b", msg: "b1201", at: T + 1300 * 60, from: "refs/heads/b^0" }]);
      const place = topo(3000).indexOf(picked);
      assert.ok(place >= 1000 && place < 3000, `topological order: the commit picked lands at ${place + 1}, past one batch`);
      const asked = asking(l);
      await l.fetch(true);
      assert.deepEqual(asked, [1000, 3000], "topological order, the commit picked moved past one batch: then as deep as the list was read");
      assert.ok(l.index.has(picked), "topological order: the commit picked is still a row");
      assert.deepEqual(l.rows.map((m) => m.commit.hash), topo(l.rows.length), "topological order: git's commits, in git's order");

    }
    // A view whose read again kept fewer rows than were read takes the next view from as deep
    // as the one before was read: limited to main and read three batches deep, main's tip
    // picked, a commit on top read again (one batch), then the limit cleared while a branch
    // of 1,500 newer commits puts the pick past the first batch. The pick is still a row.
    {
      const l = make();
      drawable(l);
      l.host.branch = "main";
      l.reload(runs);
      await settle();
      while (l.more && l.rows.length < 3000) await l.fetch(false);
      assert.deepEqual([l.rows.length, l.list.top], [3000, 0], "limited to main: three batches read, at the top");
      const picked = at("main");
      assert.equal(l.rows[0].commit.hash, picked, "limited to main: main's tip on top");
      pick(l, picked);
      onTop();
      const asked = asking(l);
      l.reload(runs);
      await settle();
      assert.deepEqual([asked, l.seen], [[1000], 1000], "limited to main, a commit on top: one batch read again");
      fast(Array.from({ length: 1500 }, (_, k) => ({ ref: "refs/heads/newer", msg: `n${k}`, at: T + (20000 + k) * 60, from: k ? `:${k}` : "refs/heads/main^0" })));
      const place = order(3000).indexOf(picked);
      assert.ok(place >= 1000 && place < 3000, `every branch: git puts the pick at ${place + 1}, past one batch, within three`);
      asked.length = 0;
      l.host.branch = null;
      l.reload(runs);
      await settle();
      assert.deepEqual(asked.sort((a, b) => a - b), [1000, 3000], "the limit cleared: its preview of one batch, the full read as deep as main was read");
      assert.ok(l.index.has(picked), "the limit cleared: the pick is still a row");
      l.host.repo = repoOf;
      await same(l, "the limit cleared after a read again kept one batch");
      assert.equal(git(repo, "update-ref", "-d", "refs/heads/newer").status, 0, "the newer branch deleted");
    }
    // A list read three batches deep, then one batch again: rows 950 to 980 drawn need 950 +
    // 31 + 60 = 1,041 rows, two batches, within the three read before. A read again then
    // reads two at once, so the list drawn once they land reads no next batch.
    {
      const l = await reloadedThree();
      onTop();
      const first = asking(l);
      l.reload(runs);
      await settle();
      assert.deepEqual([first, l.rows.length], [[1000], 1000], "the top in view: one batch read again");
      l.list.fit = 30;
      l.list.height = 30 * l.list.rowHeight;
      l.list.top = 950;
      onTop();
      const asked = asking(l);
      l.reload(runs);
      await settle();
      assert.deepEqual(asked, [2000], "rows 950 to 980 of 1,000 held, three batches read before: two batches at once");
      afters = [];
      drawList(l);
      await ring(l);
      assert.deepEqual(asked, [2000], "drawn after the read again: no next batch");
      l.host.repo = repoOf;
      await same(l, "a read again past the rows held, within the deepest read");
    }
    // A Go to Hash search taken over (another commit clicked) while git reads its next batch
    // keeps no depth: refs moving meanwhile read one batch again at the top, as with no search.
    {
      const l = await reloadedThree();
      let open, started;
      const gate = new Promise((r) => { open = r; }), waiting = new Promise((r) => { started = r; });
      const asked = [];
      const { git: was } = l.host.repo;
      l.host.repo = { ...l.host.repo, git: { ...was, read: async (root, args) => {
        if (args[0] !== "log") return was.read(root, args);
        const skip = Number(args.find((a) => a.startsWith("--skip=")).slice(7));
        if (skip > 0) { started(); await gate; }
        else asked.push(Number(args.find((a) => a.startsWith("--max-count=")).slice(12)));
        return was.read(root, args);
      } } };
      let live = true;
      const search = l.goTo("0".repeat(40), runs, () => live);
      await waiting;
      live = false;
      onTop();
      l.reload(runs);
      await settle();
      assert.deepEqual(asked, [1000], "a search taken over while git reads its next batch: one batch read again");
      open();
      assert.equal(await search, null, "the search taken over: dropped");
      l.host.repo = repoOf;
      await same(l, "a read again beside a search taken over");
    }
    // Each try past the first lets go of the answer before it ahead of asking git: the read
    // again of a list three batches deep, with a commit picked pushed down (the second try
    // looks for it) and scrolled down while git answered (the second try reads that far).
    // Whether the answer, its commits array or its commits alone are still held is seen in a
    // program of its own, whose git-log.js readLog keeps a WeakRef to each answer, to its
    // commits and to its first commit, under a full garbage collection when git is asked for
    // the second try.
    // bun's collector scans the stack conservatively, so an answer let go may still be seen
    // held now and then: up to three runs, each on a repository of its own (the program adds
    // commits). The two cases are separate lists and reads, so each passes on the first run
    // that sees its answer let go; an answer the read still holds is held in every run. The
    // git logs each case asks for are checked in every run.
    {
      const probe = join(base, "held.mjs");
      writeFileSync(probe, HELD);
      const cases = {
        pushed: "a commit picked pushed down: the first answer and its commits let go before the second try",
        scrolled: "scrolled down while git answered: the first answer and its commits let go before the second try",
      };
      const letGo = new Set();
      for (let run = 0; run < 3 && letGo.size < Object.keys(cases).length; run++) {
        const dir = join(base, `held${run}`);
        git(base, "init", "-q", "-b", "main", dir);
        fastAt(dir, Array.from({ length: 3100 }, (_, i) => ({ ref: "refs/heads/main", msg: `h${i}`, at: T + i * 60, from: i ? `:${i}` : null })));
        git(dir, "symbolic-ref", "HEAD", "refs/heads/main");
        const child = spawnSync(process.execPath, [probe, MOD, dir], { env: gitEnv, encoding: "utf8" });
        assert.equal(child.status, 0, child.stderr);
        const out = JSON.parse(child.stdout);
        for (const [name, what] of Object.entries(cases)) {
          assert.deepEqual(out[name].asked, [1000, 3000], `${what} (run ${run + 1}: the git logs asked)`);
          assert.equal(typeof out[name].held, "boolean", `${what} (run ${run + 1}: looked at when git was asked again)`);
          if (!out[name].held) letGo.add(name);
        }
      }
      for (const [name, what] of Object.entries(cases)) assert.ok(letGo.has(name), `${what} (held in each of three runs)`);
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

// The commit menus' facts are kept for the refs' present state only (facts-cache.js), since a
// big repository's state is megabytes: a ref moved in a terminal (the poll) lets go of every
// set read before, and a read ahead begun before the move keeps nothing when it ends after it.
// Facts read at the present state still open the menu at once.
{
  const { factsKey } = await import("../logic/facts-cache.js");
  const log = panel({ view: "log", folder: "/a" });
  found(log, "/a");
  let head = "1".repeat(40);
  log.repo.git = { read: async (_root, args) => ({ ok: true, err: "", out: args[0] === "for-each-ref" ? `${head} refs/heads/main *\n` : `${head}\n` }) };
  const tasks = [];
  const runs = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(runs)); } : cx[k]) });
  log.stay = { moved() {}, hold: () => false, late: () => false };
  log.reload = () => {}; log.shown = () => true; log.readBlocked = () => false;
  log.note(runs);
  await Promise.all(tasks.splice(0));
  const first = log.refs, key = (hash) => factsKey(log.repo, [hash]);
  const read = { ok: true, head, branch: "main", operation: null, commits: [] };
  assert.ok(first, "the refs' state is read");
  log.facts.put(key("a"), log.refs, read); // as the read ahead does (log-details.js warm)
  assert.equal(log.facts.get(key("a"), log.refs), read, "read at the present state: the menu opens with it");
  head = "2".repeat(40);
  log.poll(runs);
  await Promise.all(tasks.splice(0));
  assert.notEqual(log.refs, first, "the poll takes the moved ref up");
  assert.equal(log.facts.size(), 0, "a ref moved: no facts read at the older state stay");
  log.facts.put(key("b"), first, read);
  assert.equal(log.facts.size(), 0, "a read begun before the move, ending after it: dropped");
  log.facts.put(key("b"), log.refs, read);
  assert.equal(log.facts.get(key("b"), log.refs), read, "read at the moved state: kept");
}

// A closed Log panel holds no facts and no Branch tree rows: both live in closures, which
// letGo can't empty (main.js close calls the screen's close, then letGo).
{
  const { letGo } = await import("../logic/let-go.js");
  const { factsKey } = await import("../logic/facts-cache.js");
  const log = panel({ view: "log", folder: "/a" });
  found(log, "/a");
  log.branches.reload(cx);
  log.branches.took({ ok: true, head: { branch: "main" }, local: [{ name: "feature/new" }, { name: "main" }], remote: [{ name: "origin/feature/new" }], tags: [] });
  log.branches.read = true;
  log.branches.build();
  assert.ok(log.branches.rows.length >= 3, "the tree has its rows");
  log.repo.git = { read: async (_root, args) => ({ ok: true, err: "", out: args[0] === "for-each-ref" ? "1 refs/heads/main *\n" : "1\n" }) };
  const tasks = [];
  log.note(new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(cx)); } : cx[k]) }));
  await Promise.all(tasks);
  log.facts.put(factsKey(log.repo, ["a"]), log.refs, { ok: true, commits: [] });
  assert.equal(log.facts.size(), 1);
  log.close?.(cx);
  letGo(log);
  assert.equal(log.facts.size(), 0, "closed: no facts kept");
  assert.ok(log.branches.rows.length === 0 && !log.branches.rows.row(0), "closed: no Branch tree rows");
}

console.log("log-wait: ok");
