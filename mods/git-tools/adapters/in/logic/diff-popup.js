// Diff popup: a Diff tab's screen shown above the window (openOverlay) instead of in a tab
// of its own. Its header moves it: Keep Beside into a pane right of the pane that had the
// focus when it opened (its anchor), Open in New Tab into a Diff tab; × and Esc close it.
// What it opens with and where its ways out go is worked out here; ui.js and view-diff.js
// give it Herdr. No `herdr` import: node tests it (diff-popup.test.mjs).
//
// A pane or a tab it moves to is another copy of the screen: it reads the diff again and
// starts at the top.

const MOD = "git-tools";

// The popup's width and height, as a share of the window's.
export const POPUP_SIZE = 0.8;

// What only the popup's props have: the overlay id Herdr adds, the anchor, and the opener's
// language. A pane's or a tab's props are saved with it, so none of these go there: a saved
// language would stay after the system's changed.
const POPUP_ONLY = new Set(["overlay", "anchor", "lang"]);

const str = (v) => (typeof v === "string" && v ? v : null);

// anchorPane({ focused, panes }) → the pane Keep Beside splits: the focused pane, as Herdr's
// panes() lists it (the pane the panels follow, focus-repo.js whereFocused), or null when
// the focus is on a layout block's terminal or on nothing. A remote pane keeps its machine
// prefix: the popup's props aren't saved, and pane.split takes the id as panes() gives it.
//   focused: Herdr's focused(). panes: Herdr's panes().
export function anchorPane({ focused, panes = [] } = {}) {
  const id = str(focused?.pane);
  return id && panes.some((p) => p.pane === id) ? id : null;
}

// popupOverlay(view, props, { anchor, lang }) → what openOverlay gets for the Diff popup of
// the screen `view` ("diff" or "compare-diff") with `props`: a dialog centered over the
// window, which it dims, POPUP_SIZE of its width and height. Not modal: a click beside it
// closes it, as Esc does.
export function popupOverlay(view, props, { anchor = null, lang } = {}) {
  return { mod: MOD, kind: "dialog", width: POPUP_SIZE, height: POPUP_SIZE, props: { ...props, view, anchor: str(anchor), lang } };
}

// movedProps(props) → the popup's props as a pane or a tab keeps them: without what only the
// popup has (POPUP_ONLY). `view` stays.
export function movedProps(props) {
  const out = {};
  for (const [key, value] of Object.entries(props ?? {})) if (!POPUP_ONLY.has(key)) out[key] = value;
  return out;
}

// besideSplit(props, panes) → the pane.split Keep Beside runs: the popup's screen as a mod
// pane right of its anchor, with `beside` naming the anchor, so the new pane's screen can
// find its own pane among the panes of that tab (focus-repo.js registerTab). Null without an
// anchor, or once the anchor is gone from `panes` (Herdr's panes()): a split of a missing
// pane would land somewhere else.
export function besideSplit(props, panes = []) {
  const anchor = str(props?.anchor);
  if (!anchor || !panes.some((p) => p.pane === anchor)) return null;
  return { pane: anchor, direction: "right", mod: MOD, props: { ...movedProps(props), beside: anchor } };
}

// diffName(props) → the name a Diff tab or a Diff kept beside goes by: the file's name, as
// openDiff names a tab ("" without a path).
export function diffName(props) {
  return String(props?.path ?? "").split("/").pop();
}

// newTabOf(props) → { view, props, name } for ui.js openTab: the Diff tab Open in New Tab
// opens, named after the file.
export function newTabOf(props) {
  const p = movedProps(props);
  return { view: p.view, props: p, name: diffName(p) };
}

// paneRename(added, name) → the pane.rename that names the pane a split added, or null.
// Without a name a mod pane shows the mod's id. `added`: the ids of this mod's panes the
// split added (focus-repo.js newPanes). Null unless there is exactly one: with none the
// pane isn't listed yet, and with several there is no telling which is ours, so the pane
// keeps the mod's id rather than another pane getting the name.
export function paneRename(added = [], name) {
  const pane = added.length === 1 ? str(added[0]) : null;
  return pane && str(name) ? { pane, name } : null;
}

// ownPaneRename(props, pane, panes) → the pane.rename a Diff kept beside runs on its own pane
// once its screen has found it (ui.js claimTab), or null. It covers a split whose pane
// splitPane couldn't name: panes() right after pane.split may not list the new pane yet.
// Only a screen Keep Beside split off (props.beside), only for a pane `panes` (Herdr's
// panes()) lists, and only while that pane has no name: a name it has, splitPane's or one
// someone gave it, stays.
export function ownPaneRename(props, pane, panes = []) {
  if (!str(props?.beside) || !str(pane)) return null;
  const info = panes.find((p) => p.pane === pane);
  if (!info || str(info.name)) return null;
  return paneRename([pane], diffName(props));
}

// popupExits(host) → { keepBeside(), toTab(), close() }: the popup's ways out. Each that
// moves the diff asks for the new pane or tab first and then closes the popup. Keep Beside
// with no anchor to split, or one Herdr refuses, leaves the popup open and says so in a
// notification.
//   host: { props: the popup's props(), panes() (Herdr's), split(args, name) (ui.js splitPane),
//   openTab(view, props, name) (ui.js), notify(n) (Herdr's), close() (closes the popup),
//   t: the popup's t(key, args) }
// keepBeside() returns whether it moved the diff.
export function popupExits(host) {
  const failed = (body) => host.notify({ title: host.t("dialogs.diff.besideFailed"), body, level: "warning" });
  return {
    keepBeside() {
      const split = besideSplit(host.props, host.panes());
      if (!split) { failed(host.t("dialogs.diff.anchorGone")); return false; }
      try {
        host.split(split, diffName(host.props));
      } catch (error) {
        failed(String(error?.message ?? error));
        return false;
      }
      host.close();
      return true;
    },
    toTab() {
      const tab = newTabOf(host.props);
      host.openTab(tab.view, tab.props, tab.name);
      host.close();
    },
    close() { host.close(); },
  };
}
