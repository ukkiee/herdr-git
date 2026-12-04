// bun mods/git-tools/adapters/in/logic/git-panel.test.mjs
import assert from "node:assert/strict";
import { gitPanel, logInFront, showSteps, pickSteps, panelTabs, consoleEndFor, PANEL_ID } from "./git-panel.js";

const block = (id, view, extra = {}) => ({ id, type: "block", content: { mod: "git-tools", props: { view, ...extra } } });
// The layout's sheet with `git` under it, as layout() gives it (hidden: false has no key).
const tree = (git) => ({ id: "root", type: "row", children: [{ id: "work", type: "column", children: [{ id: "work-body", type: "row", children: [{ id: "git-work", type: "column", children: [{ id: "sheet", type: "row", children: [] }, git] }] }] }] });
const stack = (extra = {}) => ({
  id: PANEL_ID, type: "stack", size: { px: 320 },
  header: { content: { mod: "git-tools", props: { view: "panel-tabs" } }, height: 28 },
  active: "git-log-panel",
  children: [block("git-log-panel", "log"), block("git-console", "console", { panel: true })],
  ...extra,
});

// The stack: both children found by the screen they show, the one in front as the tree says.
{
  assert.deepEqual(gitPanel(tree(stack())), { id: PANEL_ID, stack: true, hidden: false, log: "git-log-panel", console: "git-console", active: "git-log-panel" });
  assert.equal(gitPanel(tree(stack({ hidden: true }))).hidden, true);
  assert.equal(gitPanel(tree(stack({ active: "git-console" }))).active, "git-console");
  // No active in the tree: the first child is in front.
  const { active: _active, ...plain } = stack();
  assert.equal(gitPanel(tree(plain)).active, "git-log-panel");
  // Children found by their screen, not their ids or order.
  const moved = stack({ active: "b", children: [block("b", "console", { panel: true }), block("a", "log")] });
  assert.deepEqual(gitPanel(tree(moved)), { id: PANEL_ID, stack: true, hidden: false, log: "a", console: "b", active: "b" });
  // Another mod's child is no screen of ours.
  const foreign = stack({ children: [block("git-log-panel", "log"), { id: "git-console", type: "block", content: { mod: "other", props: { view: "console" } } }] });
  assert.equal(gitPanel(tree(foreign)).console, null);
}

// An older git-tools layout: the Log panel is the block itself. Other layouts: nothing.
{
  const old = { id: PANEL_ID, type: "block", hidden: true, size: { px: 320 }, content: { mod: "git-tools", props: { view: "log" } } };
  assert.deepEqual(gitPanel(tree(old)), { id: PANEL_ID, stack: false, hidden: true, log: PANEL_ID, console: null, active: null });
  assert.equal(gitPanel({ id: "root", type: "row", children: [] }), null);
  assert.equal(gitPanel(null), null);
  assert.equal(gitPanel(undefined), null);
}

// logInFront: the Log panel reads only while it shows. Behind the console it doesn't.
{
  assert.equal(logInFront(tree(stack())), true);
  assert.equal(logInFront(tree(stack({ active: "git-console" }))), false);
  assert.equal(logInFront(tree(stack({ hidden: true }))), false);
  assert.equal(logInFront(tree(stack({ hidden: true, active: "git-console" }))), false);
  const old = (hidden) => tree({ id: PANEL_ID, type: "block", ...(hidden ? { hidden } : {}), content: { mod: "git-tools", props: { view: "log" } } });
  assert.equal(logInFront(old(false)), true);
  assert.equal(logInFront(old(true)), false);
  assert.equal(logInFront({ id: "root", children: [] }), null, "no Log panel in this layout");
  // A stack without a Log child: no Log panel.
  assert.equal(logInFront(tree(stack({ children: [block("git-console", "console", { panel: true })], active: "git-console" }))), null);
}

// showSteps: pick the child, then show the stack. Old block: show only. No place: null.
{
  assert.deepEqual(showSteps(tree(stack({ hidden: true })), "console"), [
    { name: "layout.select", args: { stack: PANEL_ID, child: "git-console" } },
    { name: "layout.show", args: { id: PANEL_ID } },
  ]);
  assert.deepEqual(showSteps(tree(stack({ active: "git-console" })), "log"), [
    { name: "layout.select", args: { stack: PANEL_ID, child: "git-log-panel" } },
    { name: "layout.show", args: { id: PANEL_ID } },
  ]);
  const old = tree({ id: PANEL_ID, type: "block", hidden: true, content: { mod: "git-tools", props: { view: "log" } } });
  assert.equal(showSteps(old, "console"), null, "an older layout: the console opens as a space tab");
  assert.deepEqual(showSteps(old, "log"), [{ name: "layout.show", args: { id: PANEL_ID } }]);
  assert.equal(showSteps({ id: "root", children: [] }, "console"), null, "another layout");
  assert.equal(showSteps({ id: "root", children: [] }, "log"), null);
  assert.equal(showSteps(tree(stack({ children: [block("git-log-panel", "log")] })), "console"), null, "a stack without a console");
  // A child hidden itself is shown too: select only moves the stack's active. The tab line
  // picks with pickSteps, the same steps without the panel's show.
  const hid = tree(stack({ active: "git-log-panel", children: [block("git-log-panel", "log"), { ...block("git-console", "console", { panel: true }), hidden: true }] }));
  assert.deepEqual(showSteps(hid, "console"), [
    { name: "layout.select", args: { stack: PANEL_ID, child: "git-console" } },
    { name: "layout.show", args: { id: "git-console" } },
    { name: "layout.show", args: { id: PANEL_ID } },
  ]);
  assert.deepEqual(pickSteps(hid, "console"), showSteps(hid, "console").slice(0, 2));
  assert.deepEqual(pickSteps(hid, "log"), [{ name: "layout.select", args: { stack: PANEL_ID, child: "git-log-panel" } }]);
  assert.deepEqual(pickSteps(old, "log"), [], "an older layout's block: nothing to pick");
  assert.equal(pickSteps({ id: "root", children: [] }, "log"), null);
}

// panelTabs: the Log tab, then the console's, and which is in front.
{
  assert.deepEqual(panelTabs(tree(stack({ active: "git-console" }))), {
    id: PANEL_ID, tabs: [{ id: "git-log-panel", view: "log" }, { id: "git-console", view: "console" }], active: "git-console",
  });
  const moved = stack({ active: "a", children: [block("b", "console", { panel: true }), block("a", "log")] });
  assert.deepEqual(panelTabs(tree(moved)).tabs.map((t) => t.view), ["log", "console"]);
  assert.equal(panelTabs(tree({ id: PANEL_ID, type: "block", content: { mod: "git-tools", props: { view: "log" } } })), null);
  assert.equal(panelTabs(null), null);
}

// A console-end reaches the console it brought forward only: the Git panel's in the window it
// was sent from (that window's active space), or the one in the space tab it picked. A
// console tab that doesn't know its tab may be the one picked: a tab's console-end takes it
// to its end ("end"), never letting go of a Clear All.
{
  const panel = { panel: true, tab: null, space: "s1" }, elsewhere = { panel: true, tab: null, space: "s2" };
  const tabA = { panel: false, tab: "tA" }, tabB = { panel: false, tab: "tB" }, unknown = { panel: false, tab: null };
  const toPanel = { type: "console-end", panel: true, space: "s1" }, toA = { type: "console-end", tab: "tA" };
  assert.deepEqual([panel, elsewhere, tabA, tabB, unknown].map((c) => consoleEndFor(toPanel, c)), ["own", null, null, null, null], "the panel's console in another window: none");
  assert.deepEqual([panel, tabA, tabB, unknown].map((c) => consoleEndFor(toA, c)), [null, "own", null, "end"]);
  assert.deepEqual([panel, tabA, unknown].map((c) => consoleEndFor({ type: "console-end" }, c)), [null, null, null], "one that names neither: none");
}

// The child in front is the one Herdr shows: the stack's active while that child is there and
// not hidden, else its first child not hidden. The tab line underlines it, and the Log panel
// checks while it is that one.
{
  const kids = (hide) => [block("git-log-panel", "log"), block("git-console", "console", { panel: true })].map((c) => (hide.includes(c.id) ? { ...c, hidden: true } : c));
  const at = (active, hide = []) => tree(stack({ active, children: kids(hide) }));
  assert.equal(gitPanel(at("git-console", ["git-console"])).active, "git-log-panel", "the console hidden: the Log panel shows");
  assert.equal(logInFront(at("git-console", ["git-console"])), true);
  assert.equal(panelTabs(at("git-console", ["git-console"])).active, "git-log-panel");
  assert.equal(gitPanel(at("gone")).active, "git-log-panel", "a child that isn't there: the first");
  assert.equal(gitPanel(at(undefined)).active, "git-log-panel");
  assert.equal(gitPanel(at("git-log-panel", ["git-log-panel"])).active, "git-console", "the Log panel hidden: the console shows");
  assert.equal(logInFront(at("git-log-panel", ["git-log-panel"])), false);
  assert.equal(gitPanel(at("git-console", ["git-log-panel", "git-console"])).active, null, "none shows");
}

console.log("git-panel ok");
