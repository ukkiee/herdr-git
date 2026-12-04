// Which folder the Log and Commit panels follow: the focused terminal's, or, when the
// focus is on a tab this mod opened (Update Info, a Diff, a comparison) or on a Diff pane
// Keep Beside split off (diff-popup.js), the repository it was opened on. No `herdr`
// import: node tests it (focus-repo.test.mjs).
//
// Herdr tells a mod which pane has the focus but not a mod pane's props, so the tabs and
// panes are recorded in a shared value, { pane: { root, on, claim } }: newTab and splitPane
// (ui.js) note which pane tab.new or pane.split added (noteOpened), and each such screen
// finds and records its own pane (registerTab, from main.js). The opener puts a key no other
// screen has in the props (claim) and notes the pane under it, so the screen takes that pane
// rather than guessing: a guess never takes a recorded pane, and could take another's.
// No screen takes its entry out when it closes: Herdr closes every copy when the app quits
// too, and the copy that starts again finds its pane by that entry. A closed pane's entry
// goes at the next write (rememberTab keeps the panes panes() lists).
// Without the record a tab has no folder of its own, and the panels would follow the
// space's folder: the wrong repository once the terminals have moved to another one.
//
// The same two ways name such a pane (paneRename, ownPaneRename): a mod pane with no name
// shows the mod's id in its header.

import { diffName } from "./diff-popup.js";
import { MOD, SHIPPED } from "../../out/mod-name.js";

const str = (v) => (typeof v === "string" && v ? v : null);

// whereFocused({ space, focused, panes, tabs }) → { folder, on, space }
//   space: the active space ({ id, folder, machine }). focused: Herdr's focused(). panes:
//   Herdr's panes(). tabs: the record ({ pane: { root, on } }).
//   folder: the recorded repository for a git-tools tab or pane, of this installed copy or
//   another (the record is theirs together, ui.js, and an entry names its mod: entryOf),
//   else the focused pane's live folder, else the focused layout block's, else the space's.
//   on: the machine git runs on (null: this computer): a recorded tab's own, a layout
//   terminal block's from its address, else the space's.
export function whereFocused({ space, focused, panes = [], tabs = {} } = {}) {
  const f = focused ?? null;
  const pane = f?.pane ? panes.find((p) => p.pane === f.pane) ?? null : null;
  const at = { space: space?.id ?? null };
  const tab = pane?.mod ? tabs?.[pane.pane] : null;
  const ours = tab && (pane.mod === MOD || pane.mod === (str(tab.mod) ?? SHIPPED));
  if (ours && str(tab.root)) return { folder: tab.root, on: str(tab.on), ...at };
  const on = f && f.pane === null ? (f.terminal?.includes("/") ? f.terminal.split("/")[0] : null) : space?.machine ?? null;
  return { folder: pane?.cwd || f?.cwd || space?.folder || null, on, ...at };
}

// peekOpen({ focused, layout }) → whether the keyboard is in a terminal over the layout:
// Herdr's peek (terminal.peek, for a sub-agent clicked in the sidebar or a terminal address
// Cmd-clicked), a dialog over most of the window that gives its terminal the keyboard
// (docs/herdr-mod-platform.md). focused() names that terminal with no pane, as it names a
// layout terminal block someone clicked into, so a terminal a shown block of the layout
// holds is no peek: the panels follow that block (whereFocused). A terminal in a window
// another mod opened with a layout is named the same way, and counts as a peek too: Herdr
// gives a mod no list of its overlays to tell them apart.
//   focused: Herdr's focused(). layout: Herdr's layout, a function, called only when no
//   pane has the focus.
export function peekOpen({ focused, layout = () => null } = {}) {
  const f = focused ?? null;
  if (!f || f.pane !== null || !str(f.terminal)) return false;
  return !shownTerminals(layout()).has(f.terminal);
}

// The terminals the shown blocks of a layout tree hold (content.terminal), the floating ones
// included, as Herdr picks them: a hidden node shows nothing, a stack only its active child
// (else its first child not hidden), a row or a column all of its children.
function shownTerminals(tree) {
  const out = new Set();
  const walk = (node) => {
    if (!node || typeof node !== "object" || node.hidden === true) return;
    const kids = Array.isArray(node.children) ? node.children.filter((c) => c && c.hidden !== true) : [];
    if (node.type === "stack") walk(kids.find((c) => c.id === node.active) ?? kids[0]);
    else if (node.type === "row" || node.type === "column") kids.forEach(walk);
    else { const t = str(node.content?.terminal); if (t) out.add(t); }
    if (Array.isArray(node.floating)) node.floating.forEach(walk);
  };
  walk(tree);
  return out;
}

// layoutLoading({ space, machines }) → whether Herdr is still reading the layout a folder
// would come from, so that whereFocused finding none says nothing yet. When the app
// starts, spaces() is empty until this computer's layout is read, and another machine's
// spaces come with its own layout.
//   space: the active space, or none. machines: Herdr's machines() ({ name, layout }, name
//   null for this computer; layout "loading" until its first read ends, failed or not).
//   With an active space only its machine counts. Without one, any machine still loading
//   counts, and so does an empty list: the window may yet land on any of them.
export function layoutLoading({ space, machines } = {}) {
  const list = Array.isArray(machines) ? machines : [];
  const loading = (m) => m?.layout === "loading";
  if (space) return list.some((m) => loading(m) && (m.name ?? null) === (space.machine ?? null));
  return list.length === 0 || list.some(loading);
}

// newPanes(before, after) → the ids of this mod's panes in `after` and not in `before`.
export function newPanes(before = [], after = []) {
  const had = new Set(before.map((p) => p.pane));
  return after.filter((p) => p.mod === MOD && !had.has(p.pane)).map((p) => p.pane);
}

// paneRename(added, name) → the pane.rename that names the pane tab.new or pane.split added
// (ui.js newTab, splitPane), or null. `added`: what newPanes found. Null unless there is
// exactly one and a name: with none the pane isn't listed yet (its screen names it then,
// ownPaneRename), and with several there is no telling which is ours, so none is named
// rather than another pane getting the name.
export function paneRename(added = [], name) {
  const pane = added.length === 1 ? str(added[0]) : null;
  return pane && str(name) ? { pane, name } : null;
}

// ownPaneRename(props, pane, panes, tabs) → the pane.rename a tab's or pane's screen runs on
// its own pane once it has found it (registerTab, from ui.js claimTab), or null. It covers
// a pane newTab or splitPane didn't name: panes() right after tab.new or pane.split may
// not list it yet, or Herdr refused the name then. A Diff kept beside (props.beside) goes by its file's name, any other by
// its tab's name when someone named the tab (tab.new { name } does; an unnamed tab's name
// is its position). Only for a pane `panes` lists, and only while it has no name: a name
// it has, the opener's or one someone gave it, stays.
//   panes: Herdr's panes(). tabs: [{ id, name, named }] of spaces().
export function ownPaneRename(props, pane, panes = [], tabs = []) {
  if (!str(pane)) return null;
  const info = panes.find((p) => p.pane === pane);
  if (!info || str(info.name)) return null;
  const tab = tabs.find((t) => t?.id === info.tab);
  return paneRename([pane], str(props?.beside) ? diffName(props) : tab?.named ? tab.name : null);
}

// An entry: { root, on } for a tab of a repository, { root: null, on: null } for a tab of
// this mod with none (it is recorded only so no other tab takes its pane for its own), and
// the claim of the screen it is when known. An entry without one (a screen opened without a
// claim, or a record written before claims) reads the same and is never claimed.
// mod: the installed name of the mod whose pane it is, when that isn't "git-tools". Every
// installed copy of git-tools writes the one record (ui.js), and an entry counts only for a
// pane of the mod it names: one that names none, for a pane of "git-tools".
const entryOf = (root, on, claim, mod) => {
  const entry = str(root) ? { root, on: str(on) } : root === null ? { root: null, on: null } : null;
  if (!entry) return null;
  return { ...entry, ...(str(claim) ? { claim } : {}), ...(str(mod) ? { mod } : {}) };
};
// What this installed copy's entries carry as mod: nothing under "git-tools", so the record
// is what it always was there.
const OWNER = MOD === SHIPPED ? null : MOD;

// rememberTab(record, added, { root, on, claim }, panes) → the record to store: entries for
// panes that are gone dropped, malformed ones too, and each added pane noted with the tab's
// repository (root null: a tab with none; undefined: not noted), claim and this installed
// copy's name (entryOf).
export function rememberTab(record, added, { root, on, claim } = {}, panes = []) {
  const live = new Set(panes.map((p) => p.pane)), out = {};
  for (const [pane, v] of Object.entries(record && typeof record === "object" ? record : {})) {
    const kept = live.has(pane) && v && typeof v === "object" ? entryOf(v.root, v.on, v.claim, v.mod) : null;
    if (kept) out[pane] = kept;
  }
  const noted = entryOf(root, on, claim, OWNER);
  if (noted) for (const pane of added) out[pane] = { ...noted };
  return out;
}

// noteOpened(record, { before, after, props }) → { added, record } for what tab.new or
// pane.split just did (ui.js newTab, splitPane). added: this mod's panes in `after` and not
// in `before` (newPanes). record: the record to store, panes that are gone dropped, and the
// added pane noted with props' repository and claim when there is exactly one. With several
// there is no telling which is ours: noted under this screen's claim, another screen's pane
// would be taken by this one, and that screen, finding its pane recorded, never takes it.
// With none, panes() doesn't list it yet. Either way each screen records its own pane.
export function noteOpened(record, { before = [], after = [], props = {} } = {}) {
  const added = newPanes(before, after);
  const noted = added.length === 1 ? added : [];
  return { added, record: rememberTab(record, noted, { root: props?.root, on: props?.on ?? null, claim: props?.claim }, after) };
}

// The screens opened as a tab of their own that have no repository. The Git console is also
// a layout block, the Git panel's (layout.mjs): its props say so (props.panel).
const TAB_ONLY = new Set(["console", "icon-sheet"]);

// The repository a tab's screen stands for: props.root, or the folder a Commit panel or
// Log tab was opened on (props.folder), which the panels follow like any folder.
const tabRoot = (p) => str(p?.root) ?? str(p?.folder);

// isTabScreen(props) → whether a copy with these props is a tab's screen (or a pane's, as a
// tab's screen split beside a terminal): no dialog, menu or Diff popup (props.overlay), no
// layout block (props.panel), and either of a repository (a root or a chosen folder) or a
// tab-only screen. The other layout blocks (the panels) have none of these. A block taken
// for a tab would look for its pane on every draw, and could record a lone git-tools pane
// that has the focus as its own.
export function isTabScreen(p) {
  return Boolean(p && !p.overlay && !p.panel && (tabRoot(p) || TAB_ONLY.has(p.view)));
}

// registerTab(record, { props, focused, panes }) → { pane, record } for a copy that is a
// tab's screen and found its pane: record is the record to store, or null when it holds
// that pane so already. Null when it is no tab's screen or its pane isn't known yet.
//   props: the copy's props(); its repository is props.root (or props.folder) and
//   props.on. A dialog or a menu (props.overlay) and a screen without either (a layout
//   block, the console) are no tab of a repository.
//   The copy's pane: props.pane when Herdr gives one, and that replaces whatever is
//   recorded for it. Else the pane recorded under props.claim (the opener noted it, or this
//   screen did in a copy before: after the app quits, or a layout switch, copies start
//   again with the same props, and the entry is still there while the pane keeps its id).
//   Without either, a guess, and the pane guessed is recorded under props.claim: the
//   focused pane, when it is the only pane of its tab, this mod's, and nothing is recorded
//   for it (a tab just opened has the focus).
//   Never a recorded pane: right after tab.new the focus may still be on the tab before,
//   which is why the tabs with no repository record themselves too.
//   A screen newTab opened knows its tab's name (props.tabName), and the guess is then
//   among the panes of tabs of that name: tabs opened one after another all record
//   themselves while the focus sits on the last one. tabList: the tabs, [{ id, name }].
//   A screen Keep Beside split off knows the pane it was split beside (props.beside), and
//   the guess is then among the panes of that pane's tab: a split pane is never alone in
//   its tab, and the focus may still be on the pane it was split beside.
export function registerTab(record, { props: p, focused, panes = [], tabs: tabList = [] } = {}) {
  if (!isTabScreen(p)) return null;
  const repo = entryOf(tabRoot(p), p.on, p.claim, OWNER);
  const tabs = record && typeof record === "object" ? record : {};
  const pane = str(p.pane) ?? claimed(tabs, panes, p.claim)
    ?? (str(p.tabName) ? paneNamed(tabs, focused, panes, tabList, p.tabName)
      : str(p.beside) ? paneBeside(tabs, focused, panes, p.beside)
        : guessPane(tabs, focused, panes));
  if (!pane) return null;
  const had = tabs[pane];
  const same = had && had.root === repo.root && (had.on ?? null) === repo.on && (had.claim ?? null) === (repo.claim ?? null) && (had.mod ?? null) === (repo.mod ?? null);
  return { pane, record: same ? null : rememberTab(tabs, [pane], repo, panes) };
}

// The one pane recorded under `claim` that panes() lists as this mod's. One not listed is
// an entry of a pane gone (the next write drops it): the screen then guesses.
function claimed(tabs, panes, claim) {
  if (!str(claim)) return null;
  const hits = Object.keys(tabs).filter((pane) => tabs[pane]?.claim === claim && panes.some((p) => p.pane === pane && p.mod === MOD));
  return hits.length === 1 ? hits[0] : null;
}

// This mod's unrecorded panes that are alone in their tab.
const unrecordedAlone = (tabs, panes) => panes.filter((p) => p.mod === MOD && !tabs[p.pane] && panes.filter((q) => q.tab === p.tab).length === 1);

function guessPane(tabs, focused, panes) {
  const f = focused?.pane ? unrecordedAlone(tabs, panes).find((p) => p.pane === focused.pane) : null;
  return f ? f.pane : null;
}

// The one unrecorded pane alone in a tab called `name`; with several, the focused one of
// them. A pane of another tab is never taken, even when it has the focus.
function paneNamed(tabs, focused, panes, tabList, name) {
  const ids = new Set(tabList.filter((tab) => tab?.name === name).map((tab) => tab.id));
  const hits = unrecordedAlone(tabs, panes).filter((p) => ids.has(p.tab));
  if (hits.length === 1) return hits[0].pane;
  return hits.find((p) => p.pane === focused?.pane)?.pane ?? null;
}

// The one unrecorded pane of this mod in the tab that holds `beside`, whichever has the
// focus; with several, none. The focus tells which pane is newest, not which screen is
// asking: each screen of two such panes would take the focused one, and the one asking
// first would record and name the other's pane as its own. A pane of another tab is never
// taken, even when it has the focus. Once `beside` is gone (closed since, or its id written
// for another screen), the pane split off may be alone in its tab: the guess for a lone
// pane.
function paneBeside(tabs, focused, panes, beside) {
  const tab = panes.find((p) => p.pane === beside)?.tab;
  if (!tab) return guessPane(tabs, focused, panes);
  const hits = panes.filter((p) => p.mod === MOD && p.tab === tab && p.pane !== beside && !tabs[p.pane]);
  return hits.length === 1 ? hits[0].pane : null;
}
