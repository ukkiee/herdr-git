// node diff-popup.test.mjs: what the Diff popup opens with and where its ways out go (no
// app, no git).
import assert from "node:assert/strict";
import { POPUP_SIZE, anchorPane, popupOverlay, movedProps, besideSplit, diffName, newTabOf, paneRename, ownPaneRename, popupExits } from "./diff-popup.js";
import { isTabScreen, registerTab } from "./focus-repo.js";

const term = (pane, tab = "tab1") => ({ pane, terminal: `t-${pane}`, tab, cwd: "/w" });
const diff = { root: "/repo", on: null, path: "src/a.js", commit: null, status: "modified", oldPath: null };

// The anchor: the focused pane while panes() lists it; none for a layout block's terminal
// (focused().pane is null), nothing focused, or a pane not listed.
{
  const panes = [term("p1"), term("box/p2")];
  assert.equal(anchorPane({ focused: { pane: "p1" }, panes }), "p1");
  assert.equal(anchorPane({ focused: { pane: "box/p2" }, panes }), "box/p2");
  assert.equal(anchorPane({ focused: { pane: null, terminal: "t7" }, panes }), null);
  assert.equal(anchorPane({ focused: null, panes }), null);
  assert.equal(anchorPane({ focused: { pane: "p9" }, panes }), null);
  assert.equal(anchorPane(), null);
}

// The overlay: a dialog of 0.8 of the window each way, not modal, with the screen's view,
// its anchor and the opener's language in the props.
{
  const o = popupOverlay("diff", diff, { anchor: "p1", lang: "ko" });
  assert.equal(POPUP_SIZE, 0.8);
  assert.deepEqual(o, { mod: "git-tools", kind: "dialog", width: 0.8, height: 0.8, props: { ...diff, view: "diff", anchor: "p1", lang: "ko" } });
  assert.equal(o.modal, undefined);
  assert.equal(popupOverlay("compare-diff", { ...diff, from: "abc" }).props.anchor, null);
}

// The popup's copy is no tab's screen: Herdr adds its overlay id, so it records no pane
// and the panels keep following what they followed.
{
  const props = { ...popupOverlay("diff", diff, { anchor: "p1" }).props, overlay: "o1" };
  assert.equal(isTabScreen(props), false);
  const panes = [term("p1"), { pane: "p5", terminal: null, mod: "git-tools", tab: "tab1" }];
  assert.equal(registerTab({}, { props, focused: { pane: "p5" }, panes }), null);
}

// What moves: everything but the overlay id, the anchor and the language.
{
  const props = { ...diff, view: "diff", anchor: "p1", lang: "en", overlay: "o1" };
  assert.deepEqual(movedProps(props), { ...diff, view: "diff" });
  assert.deepEqual(movedProps(null), {});
}

// Keep Beside: right of the anchor, the screen's props plus the anchor as `beside`; null
// once the anchor is gone or when there is none.
{
  const props = { ...diff, view: "diff", anchor: "box/p2", lang: "en", overlay: "o1" };
  const panes = [term("p1"), term("box/p2")];
  assert.deepEqual(besideSplit(props, panes), { pane: "box/p2", direction: "right", mod: "git-tools", props: { ...diff, view: "diff", beside: "box/p2" } });
  assert.equal(besideSplit(props, [term("p1")]), null);
  assert.equal(besideSplit({ ...props, anchor: null }, panes), null);
  // The split pane's screen is a tab's screen like any (it records its pane).
  assert.equal(isTabScreen(besideSplit(props, panes).props), true);
}

// Open in New Tab: the same view and props, named after the file.
{
  const props = { ...diff, from: "abc", view: "compare-diff", anchor: "p1", lang: "en", overlay: "o1" };
  assert.deepEqual(newTabOf(props), { view: "compare-diff", props: { ...diff, from: "abc", view: "compare-diff" }, name: "a.js" });
}

// The name: the file's, for a tab and a kept pane alike.
assert.equal(diffName(diff), "a.js");
assert.equal(diffName({ ...diff, path: "top.txt" }), "top.txt");
assert.equal(diffName({}), "");

// Naming the pane a split added: only when there is exactly one, and a name.
assert.deepEqual(paneRename(["p9"], "a.js"), { pane: "p9", name: "a.js" });
assert.deepEqual(paneRename(["box/p9"], "a.js"), { pane: "box/p9", name: "a.js" });
assert.equal(paneRename([], "a.js"), null, "not listed yet: left unnamed");
assert.equal(paneRename(["p9", "p8"], "a.js"), null, "no telling which is ours");
assert.equal(paneRename(["p9"], ""), null);
assert.equal(paneRename(["p9"], null), null);
assert.equal(paneRename(undefined, "a.js"), null);

// A Diff kept beside names its own pane once its screen finds it, unless the pane has a
// name already (splitPane's, or one someone gave it).
{
  const kept = { ...diff, view: "diff", beside: "p1" };
  const mod = (pane, name = null) => ({ pane, terminal: null, mod: "git-tools", tab: "tab1", title: "git-tools", name });
  assert.deepEqual(ownPaneRename(kept, "p9", [term("p1"), mod("p9")]), { pane: "p9", name: "a.js" });
  assert.deepEqual(ownPaneRename(kept, "box/p9", [mod("box/p9", "")]), { pane: "box/p9", name: "a.js" });
  assert.equal(ownPaneRename(kept, "p9", [mod("p9", "a.js")]), null, "splitPane named it");
  assert.equal(ownPaneRename(kept, "p9", [mod("p9", "mine")]), null, "someone named it");
  assert.equal(ownPaneRename(kept, "p9", [term("p1")]), null, "not listed: no telling its name");
  assert.equal(ownPaneRename(kept, null, [mod("p9")]), null, "its pane not found yet");
  assert.equal(ownPaneRename({ ...diff, view: "diff" }, "p9", [mod("p9")]), null, "a Diff tab: tab.new named it");
  assert.equal(ownPaneRename({ ...kept, path: "" }, "p9", [mod("p9")]), null, "no file name");
}

// The ways out, on a fake host that writes down what it was asked.
function host(props, { panes = [term("p1")], refuse = null } = {}) {
  const did = [];
  return {
    did,
    props,
    panes: () => panes,
    split: (args, name) => { if (refuse) throw new Error(refuse); did.push(["split", args.pane, name]); },
    openTab: (view, p, name) => did.push(["tab", view, name, p.anchor ?? null]),
    notify: (n) => did.push(["notify", n.title, n.body, n.level]),
    close: () => did.push(["close"]),
    t: (key) => key,
  };
}
{
  const props = { ...diff, view: "diff", anchor: "p1", overlay: "o1" };
  // Keep Beside splits, naming the pane after the file, then closes.
  let h = host(props);
  assert.equal(popupExits(h).keepBeside(), true);
  assert.deepEqual(h.did, [["split", "p1", "a.js"], ["close"]]);
  // The anchor is gone: a notification, and the popup stays.
  h = host(props, { panes: [term("p7")] });
  assert.equal(popupExits(h).keepBeside(), false);
  assert.deepEqual(h.did, [["notify", "dialogs.diff.besideFailed", "dialogs.diff.anchorGone", "warning"]]);
  // Herdr refuses the split: its words, and the popup stays.
  h = host(props, { refuse: "no such pane" });
  assert.equal(popupExits(h).keepBeside(), false);
  assert.deepEqual(h.did, [["notify", "dialogs.diff.besideFailed", "no such pane", "warning"]]);
  // Open in New Tab opens the tab, then closes; no anchor goes with it.
  h = host(props);
  popupExits(h).toTab();
  assert.deepEqual(h.did, [["tab", "diff", "a.js", null], ["close"]]);
  // × only closes.
  h = host(props);
  popupExits(h).close();
  assert.deepEqual(h.did, [["close"]]);
}

console.log("ok");
