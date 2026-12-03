// The Git panel: the stack under the work area (layout.mjs) that holds the Log panel and the
// Git console as its two children, with a tab line in its header. An older git-tools
// layout has a Log panel block under the same id instead, and other layouts have neither:
// there the console opens as a space tab. Pure: each function takes the tree Herdr's
// layout() gives. A screen reads layout() each time it decides: a copy that starts right
// after the layout file was rewritten may get the tree from before in init.
// No `herdr` import: bun tests it (git-panel.test.mjs).

const MOD = "git-tools";
export const PANEL_ID = "git-log";

const findNode = (node, id) => {
  if (!node || typeof node !== "object") return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const hit = findNode(child, id);
    if (hit) return hit;
  }
  return null;
};

// The git-tools screen a node shows (its props.view), else undefined.
const viewOf = (node) => (node?.content?.mod === MOD ? node.content.props?.view : undefined);

// gitPanel(tree) → { id, stack, hidden, log, console, active }, or null when the tree has
// no node `git-log`.
//   stack: whether it is the stack; false for an older layout's Log panel block.
//   log, console: the ids of the children that show those screens (for the block, its own
//   id as log), or null.
//   active: the child Herdr shows in front: the stack's `active` while that child is there
//   and not hidden, else its first child not hidden (null when every one is); null for the
//   block.
export function gitPanel(tree) {
  const node = findNode(tree, PANEL_ID);
  if (!node) return null;
  const hidden = Boolean(node.hidden);
  if (node.type !== "stack") return { id: node.id, stack: false, hidden, log: viewOf(node) === "log" ? node.id : null, console: null, active: null };
  const kids = Array.isArray(node.children) ? node.children : [];
  const child = (view) => kids.find((c) => viewOf(c) === view)?.id ?? null;
  const shown = kids.filter((c) => !c.hidden);
  const active = shown.some((c) => c.id === node.active) ? node.active : shown[0]?.id ?? null;
  return { id: node.id, stack: true, hidden, log: child("log"), console: child("console"), active };
}

// logInFront(tree) → whether the layout's Log panel shows: true or false, or null when the
// layout has none. Behind the console it is false, and the panel reads nothing then.
export function logInFront(tree) {
  const p = gitPanel(tree);
  if (!p?.log) return null;
  return !p.hidden && (!p.stack || p.active === p.log);
}

// showSteps(tree, view) → the app commands that bring `view` ("log" | "console") to the
// front of the Git panel and show the panel, in order: [{ name, args }]. Null when the
// layout has no place for it: the console then opens as a space tab. For an older
// layout's Log panel block, only the show. The child is picked first: no single app
// command both picks a stack child and shows its hidden parent.
export function showSteps(tree, view) {
  const p = gitPanel(tree), child = p?.[view] ?? null;
  if (!child) return null;
  const pick = p.stack ? [{ name: "layout.select", args: { stack: p.id, child } }] : [];
  return [...pick, { name: "layout.show", args: { id: p.id } }];
}

// consoleEndFor(e, { panel, tab, space }) → whether a console-end (ui.js showConsole) is for
// this console: when it says `panel`, the Git panel's console in the window it was sent
// from, told by that window's active space (`e.space`); else the console in the space tab
// it picked (`tab`). panel: this console is the Git panel's block; tab: the id of the tab
// this console's pane is in, null while it isn't known. Such a console can't tell it was the
// one picked, so it takes none: a Clear All on another console is never let go of by it.
// space: the active space of this console's window.
export function consoleEndFor(e, { panel, tab, space = null }) {
  if (e?.panel) return Boolean(panel) && (e.space ?? null) === space;
  return !panel && tab != null && e?.tab === tab;
}

// panelTabs(tree) → { id, tabs: [{ id, view }], active } for the header's tab line: the
// Log panel's tab, then the console's. Null when the layout has no Git panel stack.
export function panelTabs(tree) {
  const p = gitPanel(tree);
  if (!p?.stack) return null;
  const tabs = [];
  if (p.log) tabs.push({ id: p.log, view: "log" });
  if (p.console) tabs.push({ id: p.console, view: "console" });
  return { id: p.id, tabs, active: p.active };
}
