// The popups over the window: the Diff popup (a Diff tab's screen shown above the window)
// and the File popup (a file read only, view-file-popup.js). Their headers move them: Keep
// Beside into a pane right of the pane that had the focus when the popup opened (its
// anchor), Open in New Tab into a tab; × and Esc close them. What a popup opens with and
// where its ways out go is worked out here; ui.js and the screens give it Herdr. No `herdr`
// import: node tests it (diff-popup.test.mjs).
//
// A pane or a tab a popup moves to is another copy of the screen: it reads the file again.
// A Diff starts at the top; a file starts at the line the popup showed at its top (`line`).

import { MOD } from "../../out/mod-name.js";

// The popup's width and height, as a share of the window's.
export const POPUP_SIZE = 0.8;

// What only the popup's props have: the overlay id Herdr adds, the anchor, the opener's
// language, and the File popup's repository and Show Diff. A pane's or a tab's props are
// saved with it, so none of these go there: a saved language would stay after the system's
// changed.
const POPUP_ONLY = new Set(["overlay", "anchor", "lang", "repo", "diff"]);

// The screen a popup's copy becomes when it moves to a pane or a tab: the File popup's rows
// become the File tab's editor (view-file.js); a Diff popup's screen stays what it is.
const MOVES_TO = { "file-popup": "compare-file" };

const str = (v) => (typeof v === "string" && v ? v : null);

// strayPress(press) → whether a press is the tail of a double-click: its click_count is past
// 1. The press before it acted already (a Files panel row opens a File popup with one
// press), so a way out takes no such press, and the popup is kept from the click beside it
// that would close it.
//   press: a click's or a mouse down's event (click_count), or nothing (a key: one press).
export const strayPress = (press) => (press?.click_count ?? 1) > 1;

// anchorPane({ focused, panes }) → the pane Keep Beside splits: the focused pane, as Herdr's
// panes() lists it (the pane the panels follow, focus-repo.js whereFocused), or null when
// the focus is on a layout block's terminal or on nothing. A remote pane keeps its machine
// prefix: the popup's props aren't saved, and pane.split takes the id as panes() gives it.
//   focused: Herdr's focused(). panes: Herdr's panes().
export function anchorPane({ focused, panes = [] } = {}) {
  const id = str(focused?.pane);
  return id && panes.some((p) => p.pane === id) ? id : null;
}

// popupOverlay(view, props, { anchor, lang }) → what openOverlay gets for the popup of the
// screen `view` ("diff", "compare-diff" or "file-popup") with `props`: a dialog centered over
// the window, which it dims, POPUP_SIZE of its width and height. Not modal: a click beside
// it closes it, as Esc does.
export function popupOverlay(view, props, { anchor = null, lang } = {}) {
  return { mod: MOD, kind: "dialog", width: POPUP_SIZE, height: POPUP_SIZE, props: { ...props, view, anchor: str(anchor), lang } };
}

// movedProps(props) → the popup's props as a pane or a tab keeps them: without what only the
// popup has (POPUP_ONLY), and with the view of the screen it moves to (MOVES_TO).
export function movedProps(props) {
  const out = {};
  for (const [key, value] of Object.entries(props ?? {})) if (!POPUP_ONLY.has(key)) out[key] = value;
  if (typeof out.view === "string" && MOVES_TO[out.view]) out.view = MOVES_TO[out.view];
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

// fileName(props) → the name a tab or a pane a popup moved to goes by: the file's name, as
// openDiff names a tab ("" without a path).
export function fileName(props) {
  return String(props?.path ?? "").split("/").pop();
}

// newTabOf(props) → { view, props, name } for ui.js openTab: the tab Open in New Tab opens,
// named after the file.
export function newTabOf(props) {
  const p = movedProps(props);
  return { view: p.view, props: p, name: fileName(p) };
}

// The words of a Keep Beside that can't split, in a popup's notification: the Diff popup's
// unless the host gives its own ({ besideFailed, anchorGone }: message keys).
const DIFF_WORDS = { besideFailed: "dialogs.diff.besideFailed", anchorGone: "dialogs.diff.anchorGone" };

// popupExits(host) → { keepBeside(press), toTab(press), showDiff(press), close(press) }: the
// popup's ways out. Each that moves the popup asks for the new pane or tab (or the Diff
// popup) first and then closes the popup. Keep Beside with no anchor to split, or one Herdr
// refuses, leaves the popup open and says so in a notification. One set serves a popup for
// as long as it is open: once a way out has moved it or closed it, none does anything more.
// The popup is still there for the second click of a double-click, which would otherwise
// open a second tab; and a press that is that second click (strayPress) does nothing at all,
// as the one before it already acted (or opened the popup).
//   host: { props: the props it moves with (read at each press), panes() (Herdr's),
//   split(args, name) (ui.js splitPane), openTab(view, props, name) (ui.js),
//   openDiff() (the File popup's Show Diff: opens the Diff popup), notify(n) (ui.js notify,
//   in the popup's language), close() (closes the popup), t: the popup's t(key, args),
//   words?: the notification's keys (DIFF_WORDS) }
// Each returns whether it did anything.
export function popupExits(host) {
  const words = host.words ?? DIFF_WORDS;
  const failed = (body) => host.notify({ title: host.t(words.besideFailed), body, level: "warning" });
  let gone = false;
  const leave = () => { gone = true; host.close(); return true; };
  const shut = (press) => gone || strayPress(press);
  return {
    keepBeside(press) {
      if (shut(press)) return false;
      const props = host.props;
      const split = besideSplit(props, host.panes());
      if (!split) { failed(host.t(words.anchorGone)); return false; }
      try {
        host.split(split, fileName(props));
      } catch (error) {
        failed(String(error?.message ?? error));
        return false;
      }
      return leave();
    },
    toTab(press) {
      if (shut(press)) return false;
      const tab = newTabOf(host.props);
      host.openTab(tab.view, tab.props, tab.name);
      return leave();
    },
    showDiff(press) {
      if (shut(press) || !host.openDiff) return false;
      host.openDiff();
      return leave();
    },
    close(press) { return shut(press) ? false : leave(); },
  };
}
