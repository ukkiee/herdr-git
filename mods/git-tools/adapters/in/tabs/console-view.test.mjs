// bun console-view.test.mjs: the Git console screen (view-console.js) with Herdr's modules
// stood in, as log-wait.test.mjs does: what Clear All hides, which consoles a console-end
// (ui.js showConsole) brings to the whole log at its end, and Soft-Wrap: when a cut lands,
// what shows meanwhile, where the top stays, and how the setting is saved. Tasks run when a
// check awaits them (settle), timers when it runs them (turns); nothing is drawn.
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
let LOG = ""; // the console log file's text
let LOG_GATE = null; // a promise reading the log waits on, when a check holds the read
let SETTINGS_TEXT = "{}"; // the app's settings.json
let READ_GATE = null; // the next read of settings.json waits on it (it reads the text first)
let SAVES = []; // console.softWrap as each write of settings.json left it
let HELD = []; // writes of settings.json a check holds: their release functions
let HOLD = false;
let PANES = []; // what herdr's panes() gives
let SPACES = []; // what herdr's spaces() gives: the window's active space
let RUNS = []; // the app commands run: [name, args]
let LAYOUT = null; // what herdr's layout() gives
const FAKES = {
  herdr: {
    readTextFile: async (path) => {
      if (String(path).endsWith("settings.json")) {
        const text = SETTINGS_TEXT, gate = READ_GATE;
        READ_GATE = null;
        if (gate) await gate;
        return text;
      }
      if (LOG_GATE) await LOG_GATE;
      return LOG;
    },
    writeTextFile: async (path, text) => {
      if (HOLD) await new Promise((go) => HELD.push(go));
      SETTINGS_TEXT = text;
      SAVES.push(JSON.parse(text)["console.softWrap"]);
    },
    appHome: () => "/home", panes: () => PANES,
    settings: () => ({}), layout: () => LAYOUT, shared: () => null, spaces: () => SPACES, focused: () => null,
    run: (name, args) => { RUNS.push([name, args]); },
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

const { default: Console } = await import("./view-console.js");
const { CONSOLE_END, showConsole, askOwner, subscribe, LOG_PANEL } = await import("../shared/ui.js");
const { CONSOLE_EVENT } = await import("../../out/app-files.js");
const { wrapRows, rowOf } = await import("../logic/console-wrap.js");
const { translator } = await import("../../../core/i18n/i18n.js");

let tasks = [], timers = [];
const TIMER = { after: (_ms, fn) => { timers.push(fn); return ANY; }, every: () => ANY };
const cx = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(cx)); return ANY; } : k === "timer" ? TIMER : k === "notify" ? () => {} : k === "then" ? undefined : ANY) });
async function settle() { while (tasks.length) { const now = tasks; tasks = []; await Promise.all(now); } }
// Waits, without awaiting the tasks (one may be held), until ok().
async function until(ok) { for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 5)); }
// Runs the timers set, and those they set, up to `most` rounds → the rounds run.
async function turns(most = 10000) {
  let n = 0;
  for (; timers.length && n < most; n++) { const now = timers; timers = []; for (const fn of now) fn(cx); await settle(); }
  return n;
}
// The clock wrapTurn reads: STEP ms on at each look, so a turn holds TURN / STEP parts. 0:
// the real clock.
const realNow = Date.now;
let STEP = 0, CLOCK = 0;
Date.now = () => (STEP ? (CLOCK += STEP) : realNow());
async function open(props, tabPane = null) {
  const c = new Console();
  c.t = translator("en"); c.lang = "en"; c.tabPane = tabPane;
  c.init(props, cx);
  await settle();
  return c;
}
const record = (id, at, command, code = 0) => ({ id, at, root: "/r", on: null, command, code, output: code ? "rejected" : "" });
const logOf = (...es) => es.map((e) => JSON.stringify(e) + "\n").join("");
const commands = (c) => c.rows.filter((r) => r.kind === "command").map((r) => r.text);
const T = Date.UTC(2026, 0, 5, 12);

// Clear All hides what was read; a record added later shows even when its command started
// before the last one cleared (a long push on another repository).
{
  LOG = logOf(record("a", T, "git commit -m a"));
  const c = await open({ view: "console", panel: true });
  assert.deepEqual(commands(c), ["git commit -m a"]);
  c.clear(cx);
  assert.deepEqual(commands(c), []);
  LOG = logOf(record("a", T, "git commit -m a"), record("p", T - 5000, "git push", 1));
  c.event({ type: "console" }, cx);
  await settle();
  assert.deepEqual(commands(c), ["git push"], "the push added after Clear All shows");
}

// View in Console and Git Console bring the Git panel's console forward: it shows the whole
// log again, at its end, Clear All let go of. A console tab elsewhere stays as it was, and so
// does the Git panel's console in another window (another active space).
{
  LOG = logOf(record("a", T, "git push", 1));
  const panel = await open({ view: "console", panel: true });
  const far = await open({ view: "console", panel: true });
  const tab = await open({ view: "console" }, "pane-t");
  PANES = [{ pane: "pane-t", tab: "tab-t", mod: "git-tools" }];
  panel.clear(cx); far.clear(cx); tab.clear(cx);
  const sent = { type: CONSOLE_END, panel: true, space: "s1" };
  SPACES = [{ id: "s1", active: true }];
  panel.event(sent, cx);
  tab.event(sent, cx);
  SPACES = [{ id: "s1", active: false }, { id: "s2", active: true }];
  far.event(sent, cx);
  SPACES = [];
  await settle();
  assert.deepEqual(commands(panel), ["git push"], "the panel's console shows the failure again");
  assert.deepEqual(commands(far), [], "the Git panel's console in another window keeps its Clear All");
  assert.equal(far.toEndNext, false, "and isn't sent to the end");
  assert.deepEqual(commands(tab), [], "a console tab keeps its Clear All");
  assert.equal(tab.toEndNext, false, "and isn't sent to the end");
  // In another layout the console tab picked takes it; one in another tab doesn't.
  const other = await open({ view: "console" }, "pane-o");
  PANES.push({ pane: "pane-o", tab: "tab-o", mod: "git-tools" });
  other.clear(cx);
  for (const c of [tab, other]) c.event({ type: CONSOLE_END, tab: "tab-t" }, cx);
  await settle();
  assert.deepEqual(commands(tab), ["git push"], "the tab picked shows the whole log");
  assert.deepEqual(commands(other), [], "another tab's console stays cleared");
  // A console tab whose pane isn't known (so its tab) can't tell it was picked: Clear All is
  // off there (cleared, it would never show a failure again), and a tab's console-end takes it
  // to its end only, as it may be the one picked.
  const lost = await open({ view: "console" }, null);
  assert.equal(lost.clearable(), false, "Clear All is off in a console that doesn't know its tab");
  lost.clear(cx);
  assert.deepEqual(commands(lost), ["git push"], "and does nothing there");
  assert.ok(tab.clearable() && panel.clearable(), "a console tab that knows its tab, and the Git panel's, can clear");
  const up = (c) => { c.list.scrollTo(0, c.rows.length); assert.equal(c.atEnd(), false); };
  up(lost);
  lost.event({ type: CONSOLE_END, tab: "tab-t" }, cx);
  await settle();
  assert.equal(lost.atEnd(), true, "a tab's console-end takes it to its end");
  up(lost);
  lost.event({ type: CONSOLE_END, panel: true, space: null }, cx);
  await settle();
  assert.equal(lost.atEnd(), false, "the Git panel's leaves it");
  // One that knows its pane but finds no tab for it can clear, and such a console-end keeps
  // it cleared.
  const astray = await open({ view: "console" }, "pane-x");
  astray.clear(cx);
  astray.event({ type: CONSOLE_END, tab: "tab-t" }, cx);
  await settle();
  assert.deepEqual(commands(astray), [], "a console-end it can't tell is its own lets go of no Clear All");
  PANES = [];
}

// ---- Soft-Wrap

// A long log: records whose output lines are long enough to be cut at any width below.
const long = (n, from = 0) => Array.from({ length: n }, (_x, k) => ({ ...record(`r${from + k}`, T + (from + k) * 1000, `git push origin feature/${from + k}`), output: Array.from({ length: 30 }, (_y, j) => `${j} ${"remote: resolving deltas ".repeat(8)}`).join("\n") }));
// A console showing `log` (entries), list 10 rows high, `width` px wide, Soft-Wrap as saved.
async function shown(log, width, wrap) {
  LOG = logOf(...log);
  SETTINGS_TEXT = JSON.stringify({ "console.softWrap": wrap });
  const c = await open({ view: "console", panel: true });
  c.list.fit = 10;
  c.sized(width, cx);
  await turns();
  return c;
}
const cutNow = (c) => { const w = c.view(); return w.from !== null && w.rows === c.rows; };
// The pieces a wrap shows as [row, where in its text], as wrapRows gives them anew.
const placed = (w) => w.shown.map((_r, k) => [rowOf(w, k), w.at[k]]);

// Turned on: the log is cut for the list's width; on a long log a turn at a time, the rows
// shown uncut until the cut lands. Saved, and the other consoles told.
{
  SAVES = [];
  const c = await shown(long(60), 400, false);
  STEP = 5;
  c.turnWrap(cx);
  await settle();
  assert.deepEqual(SAVES, [true], "saved on");
  assert.equal(c.wrap, true);
  assert.ok(c.cutting && !cutNow(c), "a long log isn't cut in one turn");
  assert.equal(c.view().shown, c.rows, "meanwhile its rows show uncut");
  const n = await turns();
  assert.ok(n > 1 && cutNow(c), `landed after ${n} turns`);
  assert.deepEqual(placed(c.view()), placed({ ...wrapRows(c.rows, 400), shown: wrapRows(c.rows, 400).rows }), "as cut at once");
  STEP = 0;
}

// The size handler may come before the first read (a copy started again by a layout switch):
// nothing is cut until the log is read, so the list never shows a cut of no rows.
{
  LOG = logOf(...long(60));
  SETTINGS_TEXT = JSON.stringify({ "console.softWrap": true });
  let go;
  LOG_GATE = new Promise((r) => { go = r; });
  const c = new Console();
  c.t = translator("en"); c.lang = "en"; c.tabPane = null;
  c.init({ view: "console", panel: true }, cx);
  c.list.fit = 10;
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(c.wrap, true, "Soft-Wrap read first");
  c.sized(400, cx);
  assert.ok(c.cutting === null && c.wrapped === null, "no cut before the first read");
  STEP = 5;
  LOG_GATE = null; go();
  await settle();
  assert.ok(c.rows.length > 0 && c.view().shown.length >= c.rows.length, "read: its rows show, uncut, while the cut goes on");
  await turns();
  assert.ok(cutNow(c), "then cut");
  STEP = 0;
}

// Clear All on a cut log, then View in Console: the whole log shows again, uncut while its
// cut goes on, never the cut of the cleared console's no rows.
{
  const c = await shown(long(60), 400, true);
  c.clear(cx);
  await turns();
  STEP = 5;
  c.event({ type: CONSOLE_END, panel: true, space: null }, cx);
  await settle();
  assert.ok(c.rows.length > 0 && !cutNow(c), "read again, its cut not landed yet");
  assert.equal(c.view().shown, c.rows, "the whole log shows meanwhile");
  await turns();
  assert.ok(cutNow(c), "then cut");
  STEP = 0;
}

// A new record on a cut log: the pieces before are given, only the new one is cut, and it
// lands in the turn that read it, also with the oldest record gone (a full log). The end
// stays in view.
{
  const log = long(60);
  const c = await shown(log, 400, true);
  assert.ok(cutNow(c));
  c.list.scrollTo(c.view().shown.length, c.view().shown.length);
  STEP = 5;
  LOG = logOf(...log.slice(1), ...long(1, 60));
  c.event({ type: CONSOLE_EVENT }, cx);
  await settle();
  assert.ok(cutNow(c), "landed with the read, no turn after");
  const fresh = c.rows.slice(c.rows.findIndex((r) => r.id === "r60"));
  assert.equal(c.view().cutChars, fresh.reduce((n, r) => n + (r.text === undefined ? 0 : String(r.text).length), 0), "only the new record cut");
  assert.ok(c.atEnd(), "the end in view");
  STEP = 0;
}

// Records that keep coming while a long cut goes on: each read is given what the cut under
// way reached, and the last one lands.
{
  const log = long(60);
  const c = await shown(log, 400, false);
  STEP = 5;
  c.turnWrap(cx);
  await settle();
  for (let k = 0; k < 3; k++) {
    await turns(1);
    const reached = c.cutting?.next ?? 0;
    LOG = logOf(...log, ...long(k + 1, 60));
    c.event({ type: CONSOLE_EVENT }, cx);
    await settle();
    assert.ok(reached > 0 && c.cutting && c.cutting.next >= reached, `read ${k}: went on from ${c.cutting?.next}, the cut under way had reached ${reached}`);
  }
  await turns();
  assert.ok(cutNow(c) && c.rows.at(-1) && c.view().rows === c.rows, "the last read's cut landed");
  const anew = wrapRows(c.rows, 400);
  assert.deepEqual(placed(c.view()), placed({ ...anew, shown: anew.rows }), "as cut at once");
  STEP = 0;
}

// The width changes during a cut: the cut goes on for the new width only. Turned off during
// a cut: the cut stops and the rows show uncut.
{
  const c = await shown(long(60), 400, false);
  STEP = 5;
  c.turnWrap(cx);
  await settle();
  await turns(1);
  c.sized(300, cx);
  assert.equal(c.cutting.width, 300);
  await turns();
  assert.ok(cutNow(c) && c.view().width === 300, "cut for 300 px");
  c.sized(500, cx);
  c.turnWrap(cx);
  await settle();
  assert.equal(c.cutting, null, "off: no cut goes on");
  assert.equal(c.view().from, null, "the rows uncut");
  await turns();
  assert.equal(c.view().from, null, "and nothing lands after");
  STEP = 0;
}

// The top stays on the character it showed: scrolled to a line's third piece, a new record
// read leaves that piece at the top, not the line's first.
{
  const c = await shown(long(20), 300, true);
  const w = c.view(), row = c.rows.findIndex((r) => r.kind === "output" && r.text.length > 100);
  let k = 0;
  while (rowOf(w, k) !== row) k++;
  c.list.scrollTo(k + 2, w.shown.length);
  const at = [rowOf(w, c.list.top), w.at[c.list.top]];
  LOG = logOf(...long(21));
  c.event({ type: CONSOLE_EVENT }, cx);
  await settle();
  const v = c.view();
  assert.deepEqual([rowOf(v, c.list.top), v.at[c.list.top]], at, "the same piece at the top");
  assert.ok(at[1] > 0, "part way down its line");
}

// A read that lost the oldest record (a full log) leaves the same line at the top: it is
// found by its record, not by its index. Cut or not.
for (const wrap of [true, false]) {
  const log = long(20);
  const c = await shown(log, 400, wrap);
  const w = c.view(), row = c.rows.findIndex((r) => r.id === "r8");
  let k = 0;
  while ((w.from ? rowOf(w, k) : k) !== row) k++;
  c.list.scrollTo(k, w.shown.length);
  LOG = logOf(...log.slice(1));
  c.event({ type: CONSOLE_EVENT }, cx);
  await settle();
  await turns();
  const v = c.view(), top = v.from ? rowOf(v, c.list.top) : c.list.top;
  assert.equal(c.rows[top].id, "r8", `Soft-Wrap ${wrap ? "on" : "off"}: r8's command at the top`);
}

// The width changes and the log is read again before the new width's cut lands: once it
// lands, the top holds the character it showed, not its row's start.
{
  const c = await shown(long(20), 300, true);
  const w = c.view(), row = c.rows.findIndex((r) => r.kind === "output" && r.text.length > 100);
  let k = 0;
  while (rowOf(w, k) !== row) k++;
  c.list.scrollTo(k + 2, w.shown.length);
  const off = w.at[c.list.top];
  STEP = 5;
  c.sized(400, cx);
  LOG = logOf(...long(20));
  c.event({ type: CONSOLE_EVENT }, cx);
  await settle();
  assert.ok(!cutNow(c), "the new width's cut not landed yet");
  await turns();
  const v = c.view(), top = c.list.top, next = top + 1 < v.shown.length && rowOf(v, top + 1) === row ? v.at[top + 1] : Infinity;
  assert.ok(cutNow(c) && v.width === 400);
  assert.equal(rowOf(v, top), row, "the same line");
  assert.ok(v.at[top] > 0 && v.at[top] <= off && off < next, `the piece holding ${off}, not the line's first (${v.at[top]})`);
  STEP = 0;
}

// A token taken out of the log by hand: once the log is read again, no piece shows it.
{
  const log = long(5);
  log[2] = { ...log[2], output: `remote: token secret-token-123 ${"x".repeat(400)}\n${log[2].output}` };
  const c = await shown(log, 400, true);
  const has = () => c.view().shown.some((r) => String(r.text ?? "").includes("secret-token"));
  assert.ok(cutNow(c) && has());
  log[2] = { ...log[2], output: log[2].output.replace("secret-token-123", "***") };
  LOG = logOf(...log, ...long(1, 5));
  c.event({ type: CONSOLE_EVENT }, cx);
  await settle();
  await turns();
  assert.ok(cutNow(c) && !has(), "the token is gone from the cut too");
}

// A read while a cut goes on is given what that cut reached, though a shorter cut of the same
// width landed before it: the cut goes on from where it was.
{
  const c = await shown(long(2), 400, true);
  assert.ok(cutNow(c));
  STEP = 5;
  LOG = logOf(...long(40));
  c.event({ type: CONSOLE_EVENT }, cx);
  await settle();
  for (let n = 0; n < 4; n++) await turns(1);
  const reached = c.cutting.next;
  LOG = logOf(...long(41));
  c.event({ type: CONSOLE_EVENT }, cx);
  await settle();
  assert.ok(c.cutting && c.cutting.next >= reached, `went on from ${c.cutting?.next}, the cut under way had reached ${reached}`);
  await turns();
  const anew = wrapRows(c.rows, 400);
  assert.deepEqual(placed(c.view()), placed({ ...anew, shown: anew.rows }), "as cut at once");
  STEP = 0;
}

// Pressed again while a save goes on: one save at a time, and the last press's value is the
// one left saved, whichever write would have ended first. Another console's word meanwhile
// doesn't turn it back.
{
  SAVES = [];
  const c = await shown(long(2), 400, false);
  HOLD = true;
  c.turnWrap(cx);
  await until(() => HELD.length > 0);
  c.event({ type: "console-wrap" }, cx);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(c.wrap, true, "as pressed, not as the file still says");
  c.turnWrap(cx);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(c.wrap, false, "as pressed last");
  assert.equal(HELD.length, 1, "one save at a time");
  HOLD = false;
  HELD.pop()();
  await until(() => SAVES.length === 2);
  await settle();
  assert.deepEqual(SAVES, [true, false], "the last press saved last");
  assert.equal(JSON.parse(SETTINGS_TEXT)["console.softWrap"], c.wrap);
}

// A read of the setting that ends after a press here, its save done, is dropped: it read the
// value before the press and would turn the button back.
{
  SAVES = [];
  const c = await shown(long(2), 400, false);
  let go;
  READ_GATE = new Promise((r) => { go = r; });
  c.event({ type: "console-wrap" }, cx);
  await until(() => READ_GATE === null);
  c.turnWrap(cx);
  await until(() => SAVES.length === 1 && !c.wrapSaving);
  go();
  await settle();
  assert.equal(c.wrap, true, "as pressed");
  assert.equal(JSON.parse(SETTINGS_TEXT)["console.softWrap"], true, "and as saved");
}

// A dialog the Git panel's Log panel opened asks it to run its write. Behind the Git console
// that copy isn't drawn and takes no request, so the dialog brings it forward first. A
// dialog another copy opened leaves the panel as it is.
{
  const kid = (id, view, extra = {}) => ({ id, type: "block", content: { mod: "git-tools", props: { view, ...extra } } });
  const panelWith = (active) => ({ id: "root", type: "column", children: [{ id: "git-log", type: "stack", active, children: [kid("git-log-panel", "log"), kid("git-console", "console", { panel: true })] }] });
  const asked = [];
  const dialog = (owner) => ({ t: translator("en"), owner, bus: { request: (to, action) => { asked.push([to, action, RUNS.length]); return { key: "k", reply: Promise.resolve({ ok: true }) }; }, acked: () => true, drop: () => {} } });
  const { id } = subscribe(true);
  assert.ok(id.startsWith(LOG_PANEL) && !subscribe(false).id.startsWith(LOG_PANEL), "the Log panel's copy is told by its id");
  LAYOUT = panelWith("git-console"); RUNS = [];
  askOwner(dialog(id), "push", {}, "ui.logPanel", cx, () => {});
  assert.deepEqual(RUNS, [["layout.select", { stack: "git-log", child: "git-log-panel" }], ["layout.show", { id: "git-log" }]], "the Log panel brought forward");
  assert.deepEqual(asked.at(-1), [id, "push", 2], "before the request is posted");
  RUNS = [];
  askOwner(dialog("another-copy"), "push", {}, "ui.commitPanel", cx, () => {});
  assert.deepEqual(RUNS, [], "another copy's dialog: the panel stays");
  LAYOUT = panelWith("git-log-panel");
  askOwner(dialog(id), "push", {}, "ui.logPanel", cx, () => {});
  assert.deepEqual(RUNS, [], "the Log panel in front: nothing to do");
  await settle();
  LAYOUT = null; RUNS = [];
}

// In a layout without the Git panel, Git Console and View in Console open the space's console
// tab as every tab is opened (ui.js newTab): with a claim, by which its screen finds its pane,
// and so its tab, again after a restart.
{
  RUNS = [];
  showConsole(translator("en"));
  const opened = RUNS.find(([name]) => name === "tab.new");
  assert.equal(opened?.[1].props.view, "console", "a console tab is opened");
  assert.ok(opened[1].props.claim, "with a claim");
  assert.equal(opened[1].props.tabName, "Console", "and its tab's name");
  RUNS = [];
}

console.log("console-view: ok");
