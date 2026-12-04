// node focus-repo.test.mjs: which folder the Log and Commit panels follow, from Herdr's
// live data (no app, no git).
import assert from "node:assert/strict";
import { whereFocused, peekOpen, layoutLoading, rememberTab, newPanes, noteOpened, registerTab, isTabScreen, paneRename, ownPaneRename } from "./focus-repo.js";

const space = { id: "s1", active: true, folder: "/home/me/practice", machine: null };
const term = (pane, cwd, extra = {}) => ({ pane, terminal: `t-${pane}`, tab: "tab1", cwd, ...extra });
const tab = (pane) => ({ pane, terminal: null, mod: "git-tools", tab: `tab-${pane}`, cwd: null });

// A terminal: its live folder. Nothing focused: the space's folder.
{
  const panes = [term("p1", "/work/other")];
  assert.deepEqual(whereFocused({ space, focused: { pane: "p1" }, panes, tabs: {} }), { folder: "/work/other", on: null, space: "s1" });
  assert.deepEqual(whereFocused({ space, focused: null, panes, tabs: {} }), { folder: "/home/me/practice", on: null, space: "s1" });
}

// A git-tools tab (Update Info, a Diff, a comparison): the repository it was opened on,
// not the space's folder; on another machine, that machine.
{
  const panes = [term("p1", "/work/other"), tab("p2"), tab("p3")];
  const tabs = { p2: { root: "/work/other", on: null }, p3: { root: "/srv/repo", on: "box" } };
  assert.deepEqual(whereFocused({ space, focused: { pane: "p2" }, panes, tabs }), { folder: "/work/other", on: null, space: "s1" });
  assert.deepEqual(whereFocused({ space, focused: { pane: "p3" }, panes, tabs }), { folder: "/srv/repo", on: "box", space: "s1" });
  // Back on a terminal in another repository: that terminal again.
  const back = whereFocused({ space, focused: { pane: "p1" }, panes: [term("p1", "/work/third"), tab("p2")], tabs });
  assert.deepEqual(back, { folder: "/work/third", on: null, space: "s1" });
}

// A git-tools tab nobody recorded (another mod's pane too): the space's folder, as before.
{
  const panes = [tab("p9"), { pane: "p8", terminal: null, mod: "files", tab: "t8", cwd: null }];
  assert.equal(whereFocused({ space, focused: { pane: "p9" }, panes, tabs: {} }).folder, "/home/me/practice");
  assert.equal(whereFocused({ space, focused: { pane: "p8" }, panes, tabs: { p8: { root: "/x", on: null } } }).folder, "/home/me/practice");
}

// A layout terminal block (no pane): its own folder and the machine in its address.
{
  assert.deepEqual(whereFocused({ space, focused: { pane: null, terminal: "box/t7", cwd: "/srv/b" }, panes: [], tabs: {} }), { folder: "/srv/b", on: "box", space: "s1" });
  assert.deepEqual(whereFocused({ space: { ...space, machine: "m2" }, focused: { pane: "p1" }, panes: [term("p1", "/w")], tabs: {} }), { folder: "/w", on: "m2", space: "s1" });
}

// A peek (Herdr's dialog for a sub-agent clicked in the sidebar) gives its terminal the
// keyboard, and focused() names it with no pane. So does a layout terminal block someone
// clicked into, a floating one too: no peek. Nor is a pane, a pane-less focus without a
// terminal, or no focus at all. The layout is read only for a terminal with no pane.
{
  const tree = { id: "root", type: "column", children: [
    { id: "term", type: "block", content: { terminal: "t7" }, floating: [{ id: "f", content: { terminal: "t8" } }] },
    { id: "git", type: "block", content: { mod: "git-tools", props: { view: "log" } } },
  ] };
  let read = 0;
  const layout = () => { read++; return tree; };
  const peek = { space: "s1", tab: "c1", pane: null, terminal: "t9", cwd: "/elsewhere" };
  assert.equal(peekOpen({ focused: peek, layout }), true, "a terminal over the layout");
  assert.equal(peekOpen({ focused: { ...peek, terminal: "box/t9" }, layout: () => null }), true, "one on another machine, with no layout");
  assert.equal(peekOpen({ focused: { ...peek, terminal: "t7" }, layout }), false, "a layout terminal block");
  assert.equal(peekOpen({ focused: { ...peek, terminal: "t8" }, layout }), false, "a floating one");
  assert.equal(read, 3);
  assert.equal(peekOpen({ focused: { ...peek, pane: "p1", terminal: "t-p1" }, layout }), false, "a pane");
  assert.equal(peekOpen({ focused: { ...peek, terminal: null }, layout }), false, "no terminal");
  assert.equal(peekOpen({ focused: null, layout }), false, "nothing focused");
  assert.equal(read, 3, "the layout is read only for a terminal with no pane");
}

// Only shown blocks are the layout's: a terminal a hidden node holds, or a stack child not
// shown, is peeked at when focused() names it. A stack shows its active child, else its
// first one not hidden.
{
  const t = (id, terminal, extra = {}) => ({ id, type: "block", content: { terminal }, ...extra });
  const tree = { id: "root", type: "row", children: [
    t("gone", "h1", { hidden: true }),
    { id: "side", type: "column", hidden: true, children: [t("in", "h2")], floating: [{ id: "f", content: { terminal: "h3" } }] },
    { id: "s", type: "stack", active: "b", children: [t("a", "s1"), t("b", "s2")] },
    { id: "s2", type: "stack", children: [t("c", "s3", { hidden: true }), t("d", "s4"), t("e", "s5")] },
    { id: "s3", type: "stack", active: "f2", children: [t("f2", "s6", { hidden: true }), t("g", "s7")] },
    t("main", "m1", { floating: [{ id: "f3", hidden: true, content: { terminal: "h4" } }, { id: "f4", content: { terminal: "m2" } }] }),
  ] };
  const peekAt = (terminal) => peekOpen({ focused: { pane: null, terminal }, layout: () => tree });
  assert.deepEqual(["h1", "h2", "h3", "h4"].map(peekAt), [true, true, true, true], "hidden nodes hold no shown block");
  assert.deepEqual(["m1", "m2"].map(peekAt), [false, false], "a shown block and one floating over it");
  assert.deepEqual(["s1", "s2"].map(peekAt), [true, false], "a stack shows its active child");
  assert.deepEqual(["s3", "s4", "s5"].map(peekAt), [true, false, true], "no active: its first child not hidden");
  assert.deepEqual(["s6", "s7"].map(peekAt), [true, false], "an active child hidden: the first one not hidden");
}

// When the app starts, spaces() is empty until this computer's layout is read: no folder
// then is Herdr still loading, not a place without one.
{
  const here = (layout) => ({ name: null, layout }), box = (layout) => ({ name: "box", layout });
  assert.equal(whereFocused({ space: undefined, focused: null, panes: [], tabs: {} }).folder, null);
  assert.equal(layoutLoading({ space: undefined, machines: [here("loading")] }), true);
  assert.equal(layoutLoading({ space: undefined, machines: [] }), true);
  assert.equal(layoutLoading({ space: undefined, machines: undefined }), true);
  // No space yet and another machine still loading: the window may land on its space.
  assert.equal(layoutLoading({ space: undefined, machines: [here("ready"), box("loading")] }), true);
  // Every layout read (or out of reach) and still no space: nothing is coming.
  assert.equal(layoutLoading({ space: undefined, machines: [here("ready"), box("unavailable")] }), false);
  // With an active space only its own machine counts.
  assert.equal(layoutLoading({ space, machines: [here("ready"), box("loading")] }), false);
  assert.equal(layoutLoading({ space: { ...space, machine: "box" }, machines: [here("ready"), box("loading")] }), true);
  assert.equal(layoutLoading({ space: { ...space, machine: "box" }, machines: [here("loading"), box("ready")] }), false);
  assert.equal(layoutLoading({ space: { ...space, machine: "box" }, machines: [here("ready")] }), false);
}

// The record: the panes a tab.new added, and the map kept to the panes still there.
{
  const before = [term("p1", "/a"), tab("p2")];
  const after = [...before, tab("p5"), term("p6", "/b")];
  assert.deepEqual(newPanes(before, after), ["p5"]);
  assert.deepEqual(newPanes(after, after), []);
  const kept = rememberTab({ p2: { root: "/r2", on: null }, gone: { root: "/old", on: null } }, ["p5"], { root: "/r5", on: "box" }, after);
  assert.deepEqual(kept, { p2: { root: "/r2", on: null }, p5: { root: "/r5", on: "box" } });
  // Nothing new (tab.new didn't apply yet): only the pruning.
  assert.deepEqual(rememberTab({ gone: { root: "/old", on: null } }, [], { root: "/r", on: null }, after), {});
  // A tab without a repository (root null) is noted as having none; no root given at
  // all notes nothing.
  assert.deepEqual(rememberTab({}, ["p5"], { root: null, on: "box" }, after), { p5: { root: null, on: null } });
  assert.deepEqual(rememberTab({}, ["p5"], {}, after), {});
  // Bad stored values are dropped, not trusted.
  assert.deepEqual(rememberTab("junk", [], {}, after), {});
  assert.deepEqual(rememberTab({ p2: { root: 3 } }, [], {}, after), {});
}

// A tab's screen records itself: Herdr names its pane in props().pane, and the tab's
// repository is its own props.root and props.on.
{
  const panes = [term("p1", "/a"), tab("p2"), tab("p5")];
  const got = registerTab({ p2: { root: "/r2", on: null }, gone: { root: "/old", on: null } }, { props: { view: "diff", root: "/r5", on: "box", pane: "p5" }, focused: { pane: "p1" }, panes });
  assert.deepEqual(got, { pane: "p5", record: { p2: { root: "/r2", on: null }, p5: { root: "/r5", on: "box" } } });
  // Already recorded the same: its pane, nothing to store.
  assert.deepEqual(registerTab({ p5: { root: "/r5", on: "box" } }, { props: { view: "diff", root: "/r5", on: "box", pane: "p5" }, focused: null, panes }), { pane: "p5", record: null });
  // Herdr's word wins over a guess another copy stored.
  assert.deepEqual(registerTab({ p5: { root: "/x", on: null } }, { props: { view: "diff", root: "/r5", pane: "p5" }, focused: null, panes }).record, { p5: { root: "/r5", on: null } });
}

// Not a tab's screen: a dialog (overlay), a layout block (no root).
{
  const panes = [tab("p5")], focused = { pane: "p5" };
  assert.equal(registerTab({}, { props: { view: "push", root: "/r", overlay: "o1" }, focused, panes }), null);
  assert.equal(registerTab({}, { props: { view: "log" }, focused, panes }), null);
  assert.equal(isTabScreen({ view: "push", root: "/r", overlay: "o1" }), false);
  assert.equal(isTabScreen({ view: "console", overlay: "o1" }), false);
  assert.equal(isTabScreen({ view: "log" }), false);
  // The Git panel's console block (layout.mjs) is no tab: it never takes the focused pane.
  assert.equal(isTabScreen({ view: "console", panel: true }), false);
  assert.equal(registerTab({}, { props: { view: "console", panel: true }, focused, panes }), null);
  assert.equal(isTabScreen(undefined), false);
  assert.equal(isTabScreen({ view: "update-info", root: "/r", on: null }), true);
}

// A Commit panel or Log tab opened on a chosen folder (props.folder, props.on) is a tab
// of that repository too: while it has the focus the side panels follow its folder, not
// the space's. A dialog opened from one is not a tab.
{
  const panes = [term("p1", "/a"), tab("p5")];
  assert.equal(isTabScreen({ view: "commit", folder: "/work/hooks" }), true);
  assert.equal(isTabScreen({ view: "log", folder: "/work/hooks", on: "box" }), true);
  assert.equal(isTabScreen({ view: "rollback", folder: "/work/hooks", overlay: "o1" }), false);
  const got = registerTab({}, { props: { view: "commit", folder: "/work/hooks", on: "box" }, focused: { pane: "p5" }, panes });
  assert.deepEqual(got, { pane: "p5", record: { p5: { root: "/work/hooks", on: "box" } } });
  assert.deepEqual(whereFocused({ space, focused: { pane: "p5" }, panes, tabs: got.record }), { folder: "/work/hooks", on: "box", space: "s1" });
}

// A tab with no repository (the Git console, the icon sheet) records itself as having
// none, so a tab opened next never takes its pane for its own; the panels follow the
// folder there as before.
{
  const panes = [term("p1", "/a"), tab("p4"), tab("p5")];
  assert.equal(isTabScreen({ view: "console" }), true);
  assert.equal(isTabScreen({ view: "icon-sheet" }), true);
  const own = registerTab({}, { props: { view: "console" }, focused: { pane: "p4" }, panes });
  assert.deepEqual(own, { pane: "p4", record: { p4: { root: null, on: null } } });
  // Kept by the next record, and skipped by a guess.
  const props = { view: "diff", root: "/r5", on: null };
  assert.equal(registerTab(own.record, { props, focused: { pane: "p4" }, panes }), null);
  assert.deepEqual(rememberTab(own.record, ["p5"], { root: "/r5", on: null }, panes), { p4: { root: null, on: null }, p5: { root: "/r5", on: null } });
  assert.deepEqual(whereFocused({ space, focused: { pane: "p4" }, panes, tabs: own.record }), { folder: "/home/me/practice", on: null, space: "s1" });
  // Recorded already: nothing to store.
  assert.equal(registerTab(own.record, { props: { view: "console" }, focused: { pane: "p4" }, panes }), null);
}

// No pane id from Herdr: the focused pane, when it is the only screen of this mod in its
// tab and nobody recorded it yet (a tab just opened takes the focus).
{
  const panes = [term("p1", "/a"), tab("p2"), tab("p5")];
  const props = { view: "diff", root: "/r5", on: null };
  assert.deepEqual(registerTab({ p2: { root: "/r2", on: null } }, { props, focused: { pane: "p5" }, panes }),
    { pane: "p5", record: { p2: { root: "/r2", on: null }, p5: { root: "/r5", on: null } } });
  // The focus is still on another tab's recorded screen, or on a terminal: no guess.
  assert.equal(registerTab({ p2: { root: "/r2", on: null } }, { props, focused: { pane: "p2" }, panes }), null);
  assert.equal(registerTab({}, { props, focused: { pane: "p1" }, panes }), null);
  assert.equal(registerTab({}, { props, focused: null, panes }), null);
  // Two screens of this mod in the focused tab: which one is this copy is not known.
  const split = [tab("p5"), { ...tab("p6"), tab: "tab-p5" }];
  assert.equal(registerTab({}, { props, focused: { pane: "p5" }, panes: split }), null);
  // A tab that holds a terminal too was split by hand: no tab this mod opens looks so.
  const mixed = [tab("p5"), term("p7", "/a", { tab: "tab-p5" })];
  assert.equal(registerTab({}, { props, focused: { pane: "p5" }, panes: mixed }), null);
}

// Tabs opened one right after another (Show Changes to Parents on a merge commit: one tab
// per parent): the focus is on the last one while each screen records itself, so a
// screen opened by newTab finds its pane by its tab's name (props.tabName), never takes
// the focused pane of another tab, and the earlier tab is recorded too.
{
  const named = (pane, tabId) => ({ pane, terminal: null, mod: "git-tools", tab: tabId, cwd: null });
  const panes = [term("p1", "/a"), named("p5", "t5"), named("p6", "t6")];
  const tabs = [{ id: "tab1", name: "1" }, { id: "t5", name: "8ea89cf → f4d7f02" }, { id: "t6", name: "15adeb4 → f4d7f02" }];
  const first = { view: "diff", root: "/r38", on: null, tabName: "8ea89cf → f4d7f02" };
  const second = { view: "diff", root: "/r38", on: null, tabName: "15adeb4 → f4d7f02" };
  const focused = { pane: "p6" };
  const a = registerTab({}, { props: first, focused, panes, tabs });
  assert.equal(a.pane, "p5");
  const b = registerTab(a.record, { props: second, focused, panes, tabs });
  assert.deepEqual(b, { pane: "p6", record: { p5: { root: "/r38", on: null }, p6: { root: "/r38", on: null } } });
  // The first tab's pane isn't listed yet: no guess at all, not the focused second tab.
  assert.equal(registerTab({}, { props: first, focused, panes: [term("p1", "/a"), named("p6", "t6")], tabs }), null);
  // Two unrecorded tabs of the same name: the focused one, else none.
  const twins = [named("p5", "t5"), named("p6", "t6")], same = [{ id: "t5", name: "x" }, { id: "t6", name: "x" }];
  assert.equal(registerTab({}, { props: { ...first, tabName: "x" }, focused: { pane: "p6" }, panes: twins, tabs: same }).pane, "p6");
  assert.equal(registerTab({}, { props: { ...first, tabName: "x" }, focused: { pane: "p1" }, panes: [term("p1", "/a"), ...twins], tabs: same }), null);
}

// A Diff pane Keep Beside split off (diff-popup.js besideSplit): never alone in its tab, so
// it finds its pane by the pane it was split beside (props.beside), among the unrecorded
// panes of this mod in that pane's tab, whether or not the focus moved to it yet.
{
  const split = (pane, tabId = "tab1") => ({ pane, terminal: null, mod: "git-tools", tab: tabId, cwd: null });
  const props = { view: "diff", root: "/r5", on: "box", beside: "p1" };
  const panes = [term("p1", "/a"), split("p5"), term("p8", "/b", { tab: "tab2" }), split("p9", "tab2")];
  // The focus still on the terminal it was split beside, or already on the new pane.
  assert.deepEqual(registerTab({}, { props, focused: { pane: "p1" }, panes }), { pane: "p5", record: { p5: { root: "/r5", on: "box" } } });
  assert.equal(registerTab({}, { props, focused: { pane: "p5" }, panes }).pane, "p5");
  // The focus on another tab's unrecorded pane of this mod: never that one.
  assert.equal(registerTab({}, { props, focused: { pane: "p9" }, panes }).pane, "p5");
  // A remote anchor keeps its machine prefix.
  const remote = [term("box/p1", "/a"), split("box/p5")];
  assert.equal(registerTab({}, { props: { ...props, beside: "box/p1" }, focused: { pane: "box/p1" }, panes: remote }).pane, "box/p5");
  // The new pane isn't listed yet: no guess, not another pane of the tab.
  assert.equal(registerTab({}, { props, focused: { pane: "p1" }, panes: [term("p1", "/a")] }), null);
  // Two split off the same terminal, both unrecorded: none, wherever the focus is (the
  // focus says which is newest, not which screen asks); once one is recorded, the other is
  // the only one left.
  const two = [term("p1", "/a"), split("p5"), split("p6")];
  assert.equal(registerTab({}, { props, focused: { pane: "p6" }, panes: two }), null);
  assert.equal(registerTab({}, { props, focused: { pane: "p1" }, panes: two }), null);
  assert.equal(registerTab({ p6: { root: "/r5", on: "box" } }, { props, focused: { pane: "p1" }, panes: two }).pane, "p5");
  // A recorded screen of this mod in the same tab (a compare tab it was split beside) is
  // never taken.
  assert.equal(registerTab({ p5: { root: "/x", on: null } }, { props: { ...props, beside: "p5" }, focused: { pane: "p5" }, panes: [split("p5"), split("p6")] }).pane, "p6");
  // The terminal it was split beside is closed: the pane is alone now, and the lone guess
  // takes it while it has the focus.
  assert.equal(registerTab({}, { props, focused: { pane: "p5" }, panes: [split("p5")] }).pane, "p5");
  assert.equal(registerTab({}, { props, focused: { pane: "p7" }, panes: [split("p5")] }), null);
  // While it has the focus, the panels follow its repository.
  const got = registerTab({}, { props, focused: { pane: "p5" }, panes });
  assert.deepEqual(whereFocused({ space, focused: { pane: "p5" }, panes, tabs: got.record }), { folder: "/r5", on: "box", space: "s1" });
  // It closes: its entry stays until the next write, which drops it, as a tab's.
  assert.deepEqual(rememberTab(got.record, [], {}, panes.filter((p) => p.pane !== "p5")), {});
}

// What the opener notes (ui.js newTab, splitPane: noteOpened): the one pane tab.new or
// pane.split added, under the claim the opener put in the screen's props. With several
// added, none is noted (no telling which is ours); with none, only the pruning.
{
  const modp = (pane, tab = "tab1") => ({ pane, terminal: null, mod: "git-tools", tab, title: "git-tools", name: null });
  const props = { view: "diff", root: "/r", on: null, path: "src/a.js", beside: "p1", claim: "c1" };
  const before = [term("p1", "/w")];
  assert.deepEqual(noteOpened({ gone: { root: "/old", on: null } }, { before, after: [...before, modp("p5")], props }),
    { added: ["p5"], record: { p5: { root: "/r", on: null, claim: "c1" } } });
  assert.deepEqual(noteOpened({}, { before, after: [...before, modp("p5"), modp("p6")], props }), { added: ["p5", "p6"], record: {} });
  assert.deepEqual(noteOpened({ gone: { root: "/old", on: null } }, { before, after: before, props }), { added: [], record: {} });
  // No claim in the props (an opener that gives none): noted as before, without one.
  assert.deepEqual(noteOpened({}, { before, after: [...before, modp("p5")], props: { root: "/r" } }).record, { p5: { root: "/r", on: null } });
}

// The screen of a pane its opener noted finds it by its claim, so it knows its pane, takes
// it out of the record when it closes, and never guesses (review probe: probe-focus 1).
{
  const modp = (pane, tab = "tab1", name = null) => ({ pane, terminal: null, mod: "git-tools", tab, title: "git-tools", name });
  const props = { view: "diff", root: "/r", on: null, path: "src/a.js", beside: "p1", claim: "c1" };
  const before = [term("p1", "/w")], after = [term("p1", "/w"), modp("p5")];
  const { added, record } = noteOpened({}, { before, after, props });
  assert.deepEqual(paneRename(added, "a.js"), { pane: "p5", name: "a.js" });
  const got = registerTab(record, { props, focused: { pane: "p5" }, panes: after, tabs: [] });
  assert.deepEqual(got, { pane: "p5", record: null }, "its pane, already recorded so");
  assert.deepEqual(rememberTab(record, [], {}, before), {}, "closed: the next write drops its entry");
  // The focus elsewhere, or the pane renamed since: the same pane.
  assert.equal(registerTab(record, { props, focused: { pane: "p1" }, panes: [term("p1", "/w"), modp("p5", "tab1", "a.js")] }).pane, "p5");
  // A copy started again with the same props (the app restarted, or a layout switch) finds it
// again: close leaves the entry.
  assert.deepEqual(registerTab(record, { props: { ...props }, focused: null, panes: after }), { pane: "p5", record: null });
  // Another screen's claim: not this pane.
  assert.equal(registerTab(record, { props: { ...props, claim: "c2" }, focused: { pane: "p5" }, panes: after }), null);
}

// A pane noted under its screen's claim is never another screen's guess: a screen whose
// pane its opener didn't see takes the one pane left (review probe: probe-steal).
{
  const modp = (pane, tab = "tab1", name = null) => ({ pane, terminal: null, mod: "git-tools", tab, title: "git-tools", name });
  const tabs = [{ id: "tab1", name: "zsh", named: false }];
  const record = { p5: { root: "/x", on: null, claim: "cA" } };
  const A = { view: "diff", root: "/x", on: null, path: "a.js", beside: "p1", claim: "cA" };
  const B = { view: "diff", root: "/y", on: null, path: "b.js", beside: "p1", claim: "cB" };
  const panes = [term("p1", "/w"), modp("p5", "tab1", "a.js"), modp("p6")];
  for (const focus of ["p1", "p6"]) {
    const got = registerTab(record, { props: A, focused: { pane: focus }, panes, tabs });
    assert.deepEqual(got, { pane: "p5", record: null }, `A with the focus on ${focus}`);
    assert.equal(ownPaneRename(A, got.pane, panes, tabs), null, "named already");
  }
  const b = registerTab(record, { props: B, focused: { pane: "p1" }, panes, tabs });
  assert.deepEqual(b, { pane: "p6", record: { p5: { root: "/x", on: null, claim: "cA" }, p6: { root: "/y", on: null, claim: "cB" } } });
  assert.deepEqual(ownPaneRename(B, b.pane, panes, tabs), { pane: "p6", name: "b.js" });
  // While p6 has the focus the panels follow /y, its own repository.
  assert.equal(whereFocused({ space, focused: { pane: "p6" }, panes, tabs: b.record }).folder, "/y");
  // A pane of this mod that never records itself (a layout's Log pane in that tab): A
  // never takes it; B, unnoted, finds two candidates and takes neither.
  const withLog = [...panes, modp("p7")];
  assert.equal(registerTab(record, { props: A, focused: { pane: "p7" }, panes: withLog, tabs }).pane, "p5");
  assert.equal(registerTab(record, { props: B, focused: { pane: "p6" }, panes: withLog, tabs }), null);
}

// Two Keep Beside panes off one terminal that neither opener saw: neither screen takes the
// focused one, so neither records or names the other's (review probe: probe-focus 2).
{
  const modp = (pane, tab = "tab1", name = null) => ({ pane, terminal: null, mod: "git-tools", tab, title: "git-tools", name });
  const A = { view: "diff", root: "/r", on: null, path: "src/a.js", beside: "p1", claim: "cA" };
  const B = { view: "diff", root: "/r", on: null, path: "lib/b.js", beside: "p1", claim: "cB" };
  const panes = [term("p1", "/w"), modp("p5"), modp("p6")];
  const tabs = [{ id: "tab1", name: "zsh", named: false }];
  for (const focus of ["p1", "p5", "p6"]) {
    assert.equal(registerTab({}, { props: A, focused: { pane: focus }, panes, tabs }), null, `A, focus on ${focus}`);
    assert.equal(registerTab({}, { props: B, focused: { pane: focus }, panes, tabs }), null, `B, focus on ${focus}`);
  }
}

// A guessed pane is recorded under the screen's claim, and found by it from then on.
{
  const props = { view: "diff", root: "/r5", on: null, claim: "c5" };
  const panes = [term("p1", "/a"), tab("p5")];
  const got = registerTab({}, { props, focused: { pane: "p5" }, panes });
  assert.deepEqual(got, { pane: "p5", record: { p5: { root: "/r5", on: null, claim: "c5" } } });
  assert.deepEqual(registerTab(got.record, { props, focused: { pane: "p1" }, panes }), { pane: "p5", record: null });
  // An entry under its claim for a pane panes() no longer lists (gone, the next write drops
  // it): the guess, and the write drops the old entry.
  const stale = { p4: { root: "/r5", on: null, claim: "c5" } };
  assert.deepEqual(registerTab(stale, { props, focused: { pane: "p5" }, panes }), { pane: "p5", record: { p5: { root: "/r5", on: null, claim: "c5" } } });
}

// A record without claims (written before them, or by a screen with none) reads as before:
// the panels follow it, it is kept and pruned, and no screen's claim takes its panes.
{
  const panes = [term("p1", "/a"), tab("p2"), tab("p5")];
  const old = { p2: { root: "/r2", on: null }, p5: { root: "/r5", on: "box" } };
  assert.deepEqual(whereFocused({ space, focused: { pane: "p5" }, panes, tabs: old }), { folder: "/r5", on: "box", space: "s1" });
  assert.deepEqual(rememberTab(old, [], {}, panes), old);
  assert.equal(registerTab(old, { props: { view: "diff", root: "/r5", on: "box", claim: "c5" }, focused: { pane: "p5" }, panes }), null);
  // Herdr's pane id over an old entry of the same repository: written again with the claim.
  assert.deepEqual(registerTab(old, { props: { view: "diff", root: "/r5", on: "box", claim: "c5", pane: "p5" }, focused: null, panes }).record.p5, { root: "/r5", on: "box", claim: "c5" });
  // A malformed claim is left out.
  assert.deepEqual(rememberTab({ p5: { root: "/r5", on: null, claim: 7 } }, [], {}, panes), { p5: { root: "/r5", on: null } });
}

// No screen takes its entry out when it closes (main.js close): Herdr closes every copy when
// the app quits too. A closed pane's entry goes at the next write, which keeps only the
// panes panes() lists; one still listed stays, whatever closed.
{
  const record = { p2: { root: "/r2", on: null }, p5: { root: "/r5", on: "box", claim: "c5" } };
  assert.deepEqual(rememberTab(record, [], {}, [tab("p2")]), { p2: { root: "/r2", on: null } });
  assert.deepEqual(rememberTab(record, [], {}, [tab("p2"), tab("p5")]), record);
}

// The app quits with two Diffs kept beside one terminal, each found by its claim, and
// starts again with the same props and panes (review probe: probe-claim restartNew): the
// record still holds both, so each screen finds its own, wherever the focus is, and the
// panels follow each one's repository.
{
  const modp = (pane, tab = "tab1", name = null) => ({ pane, terminal: null, mod: "git-tools", tab, title: "git-tools", name });
  const tabs = [{ id: "tab1", name: "zsh", named: false }];
  const A = { view: "diff", root: "/x", path: "a.js", beside: "p1", claim: "cA" };
  const B = { view: "diff", root: "/y", path: "b.js", beside: "p1", claim: "cB" };
  const panes = [term("p1", "/w"), modp("p5", "tab1", "a.js"), modp("p6", "tab1", "b.js")];
  const rec = { p5: { root: "/x", on: null, claim: "cA" }, p6: { root: "/y", on: null, claim: "cB" } };
  assert.equal(registerTab(rec, { props: A, focused: { pane: "p6" }, panes, tabs }).pane, "p5");
  assert.equal(registerTab(rec, { props: B, focused: { pane: "p6" }, panes, tabs }).pane, "p6");
  // Quit: close writes nothing. Started again:
  for (const focus of ["p1", "p5", "p6"]) {
    assert.deepEqual(registerTab(rec, { props: A, focused: { pane: focus }, panes, tabs }), { pane: "p5", record: null }, `A, focus on ${focus}`);
    assert.deepEqual(registerTab(rec, { props: B, focused: { pane: focus }, panes, tabs }), { pane: "p6", record: null }, `B, focus on ${focus}`);
  }
  assert.equal(whereFocused({ space, focused: { pane: "p6" }, panes, tabs: rec }).folder, "/y");
  assert.equal(whereFocused({ space, focused: { pane: "p5" }, panes, tabs: rec }).folder, "/x");
  // One Diff beside with no entry left (restartOne): the guess finds it again.
  assert.deepEqual(registerTab({}, { props: A, focused: { pane: "p1" }, panes: [term("p1", "/w"), modp("p5", "tab1", "a.js")], tabs }),
    { pane: "p5", record: { p5: { root: "/x", on: null, claim: "cA" } } });
  // Should the panes come back under other ids, the entries name panes gone: A guesses, and
  // its write drops them.
  const moved = [term("p1", "/w"), modp("q5", "tab1", "a.js")];
  assert.deepEqual(registerTab(rec, { props: A, focused: { pane: "p1" }, panes: moved, tabs }), { pane: "q5", record: { q5: { root: "/x", on: null, claim: "cA" } } });
}

// Naming the pane tab.new or pane.split added: only when there is exactly one, and a name.
{
  assert.deepEqual(paneRename(["p9"], "a.js"), { pane: "p9", name: "a.js" });
  assert.deepEqual(paneRename(["box/p9"], "a.js"), { pane: "box/p9", name: "a.js" });
  assert.equal(paneRename([], "a.js"), null, "not listed yet: left unnamed");
  assert.equal(paneRename(["p9", "p8"], "a.js"), null, "no telling which is ours");
  assert.equal(paneRename(["p9"], ""), null);
  assert.equal(paneRename(["p9"], null), null);
  assert.equal(paneRename(undefined, "a.js"), null);
}

// A screen that found its own pane names it when it has no name yet: a Diff kept beside
// after its file, any other after its tab when the tab was named. A name the pane has
// (the opener's, or one someone gave it) stays.
{
  const diff = { root: "/r", on: null, path: "src/a.js", view: "diff" };
  const kept = { ...diff, beside: "p1" };
  const mod = (pane, name = null, at = "tab1") => ({ pane, terminal: null, mod: "git-tools", tab: at, title: "git-tools", name });
  const tabs = [{ id: "tab1", name: "zsh", named: false }, { id: "tab2", name: "a.js", named: true }, { id: "tab3", name: "3", named: false }];
  // Kept beside: the file's name, not the terminal's tab's.
  assert.deepEqual(ownPaneRename(kept, "p9", [term("p1", "/w"), mod("p9")], tabs), { pane: "p9", name: "a.js" });
  assert.deepEqual(ownPaneRename(kept, "box/p9", [mod("box/p9", "")], tabs), { pane: "box/p9", name: "a.js" });
  assert.equal(ownPaneRename({ ...kept, path: "" }, "p9", [mod("p9")], tabs), null, "no file name");
  // A tab: its tab's name, only when someone named the tab.
  assert.deepEqual(ownPaneRename(diff, "p5", [mod("p5", null, "tab2")], tabs), { pane: "p5", name: "a.js" });
  assert.deepEqual(ownPaneRename({ view: "console" }, "p5", [mod("p5", null, "tab2")], tabs), { pane: "p5", name: "a.js" });
  assert.equal(ownPaneRename(diff, "p5", [mod("p5", null, "tab3")], tabs), null, "an unnamed tab's name is its position");
  assert.equal(ownPaneRename(diff, "p5", [mod("p5", null, "tab9")], tabs), null, "its tab not listed");
  // A name it has stays.
  assert.equal(ownPaneRename(kept, "p9", [mod("p9", "a.js")], tabs), null, "the opener named it");
  assert.equal(ownPaneRename(diff, "p5", [mod("p5", "mine", "tab2")], tabs), null, "someone named it");
  // Its pane not found, or not listed: nothing.
  assert.equal(ownPaneRename(kept, null, [mod("p9")], tabs), null);
  assert.equal(ownPaneRename(kept, "p9", [term("p1", "/w")], tabs), null);
}

console.log("ok");
