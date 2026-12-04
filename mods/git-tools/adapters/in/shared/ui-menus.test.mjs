// bun ui-menus.test.mjs: a copy that closes while its popup menu or its request to the
// panel waits (no app, no git; Herdr's modules are stood in, as push-shown.test.mjs does).
// Its menu's mark goes, so the other copies draw tooltips again, and a dialog's request ends
// without its done running on the closed screen. Another copy's menu and request are not
// touched.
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
// Herdr's shared state, one value per key, and the popups opened (their props).
const store = new Map(), opened = [];
const FAKES = {
  herdr: {
    shared: (key) => store.get(key), setShared: (key, value) => { store.set(key, value); },
    openOverlay: (o) => { opened.push(o.props); return "overlay"; }, layout: () => null,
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

const { subscribe, openMenu, answerMenu, askOwner, tip, UNKNOWN } = await import("./ui.js");
const { translator } = await import("../../../core/i18n/i18n.js");

// A copy's timers, run by hand (the bus delivers in its copy's timer).
const fakeCx = () => {
  const due = [];
  return { timer: { after: (_ms, fn) => { due.push(fn); } }, async run() { while (due.length) due.shift()(this); await new Promise((r) => setImmediate(r)); } };
};
const settled = async (promise) => {
  let state = "pending";
  promise.then((v) => { state = { value: v }; });
  await new Promise((r) => setImmediate(r));
  return state;
};
// The tooltip tip() puts on an element, or null when it puts none (a menu is open).
const tooltip = () => {
  let got = null;
  const el = { id: () => el, tooltip: (text) => { got = text; return el; } };
  tip(el, "Commit");
  return got;
};
const items = [{ label: "Checkout", value: "checkout" }];

// Two copies each open a menu, then one closes: its menu ends with null and its mark goes,
// while the other's menu keeps tooltips off until it is answered.
{
  const dialog = subscribe(), panel = subscribe(), popup = subscribe(), panelCx = fakeCx();
  assert.equal(tooltip(), "Commit");
  const dialogMenu = openMenu(dialog, items), panelMenu = openMenu(panel, items);
  const panelKey = opened.at(-1).key;
  assert.equal(tooltip(), null, "a menu is open");
  dialog.stop(UNKNOWN);
  assert.deepEqual(await settled(dialogMenu), { value: null });
  assert.equal(await settled(panelMenu), "pending", "the panel's menu is its own");
  assert.equal(tooltip(), null, "the panel's menu is still open");
  answerMenu(popup, panelKey, "checkout");
  panel.pump(panelCx); await panelCx.run();
  assert.deepEqual(await settled(panelMenu), { value: "checkout" });
  assert.equal(tooltip(), "Commit", "no menu is open");
  for (const copy of [panel, popup]) copy.stop(UNKNOWN);
}

// A dialog's request to its panel: closed while it waits, the dialog's task ends without
// calling done or redrawing. One that stays open gets the panel's answer in done.
{
  const panel = subscribe(), panelCx = fakeCx();
  const ask = (bus) => {
    const tasks = [], calls = { done: [], notify: 0 };
    // Its timers never run here: the give-up timer is not what this is about.
    const cx = { timer: { after: () => {} }, notify: () => { calls.notify++; }, spawn: (fn) => { tasks.push(fn(cx)); } };
    askOwner({ owner: panel.id, bus, t: translator("en") }, "push", { root: "/repo" }, "Commit panel", cx, (r) => calls.done.push(r));
    return { task: tasks[0], calls };
  };
  const closed = subscribe(), open = subscribe(), openCx = fakeCx();
  const gone = ask(closed), stays = ask(open);
  closed.stop(UNKNOWN);
  assert.deepEqual(await settled(gone.task), { value: undefined }, "the closed dialog's task ends");
  assert.deepEqual(gone.calls, { done: [], notify: 0 });
  // The panel takes both requests; the open dialog's answer reaches its done.
  const requests = [];
  const next = async () => { for (let s; (s = await settled(panel.next())) !== "pending";) requests.push(s.value); };
  panel.pump(panelCx); await panelCx.run(); await next();
  const asked = requests.filter((e) => e?.type === "request");
  assert.equal(asked.length, 2);
  for (const e of asked) panel.answer(e.key, { ok: true });
  open.pump(openCx); await openCx.run();
  assert.deepEqual(await settled(stays.task), { value: undefined });
  assert.deepEqual(stays.calls, { done: [{ ok: true }], notify: 1 });
  for (const copy of [panel, open]) copy.stop(UNKNOWN);
}

console.log("ok");
