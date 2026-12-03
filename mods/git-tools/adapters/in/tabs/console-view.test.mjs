// bun console-view.test.mjs: the Git console screen (view-console.js) with Herdr's modules
// stood in, as log-wait.test.mjs does: what Clear All hides, and which consoles a
// console-end (ui.js showConsole) brings to the whole log at its end. Tasks run when a check
// awaits them (settle); nothing is drawn.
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
let PANES = []; // what herdr's panes() gives
let SPACES = []; // what herdr's spaces() gives: the window's active space
let RUNS = []; // the app commands run: [name, args]
let LAYOUT = null; // what herdr's layout() gives
const FAKES = {
  herdr: {
    readTextFile: async () => LOG, appHome: () => "/home", panes: () => PANES,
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
const { translator } = await import("../../../core/i18n/i18n.js");

let tasks = [];
const cx = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(cx)); return ANY; } : k === "notify" ? () => {} : k === "then" ? undefined : ANY) });
async function settle() { while (tasks.length) { const now = tasks; tasks = []; await Promise.all(now); } }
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
