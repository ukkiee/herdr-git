// node diff-popup.test.mjs: what the Diff popup and the File popup open with and where their
// ways out go (no app, no git).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { POPUP_SIZE, anchorPane, popupOverlay, movedProps, besideSplit, fileName, newTabOf, popupExits, strayPress } from "./diff-popup.js";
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
assert.equal(fileName(diff), "a.js");
assert.equal(fileName({ ...diff, path: "top.txt" }), "top.txt");
assert.equal(fileName({}), "");

// The File popup moves into the File tab ("compare-file"), with the line it showed at its
// top and without its Show Diff: the tab edits the file and has no Show Diff of its own.
{
  const file = { root: "/w/sub", on: null, path: "src/a.js", line: 120 };
  const props = { ...file, view: "file-popup", repo: { root: "/w", prefix: "sub/" }, diff: { root: "/w", on: null, path: "sub/src/a.js", status: "modified" }, anchor: "p1", lang: "ko", overlay: "o1" };
  assert.deepEqual(movedProps(props), { ...file, view: "compare-file" });
  assert.deepEqual(newTabOf(props), { view: "compare-file", props: { ...file, view: "compare-file" }, name: "a.js" });
  assert.deepEqual(besideSplit(props, [term("p1")]), { pane: "p1", direction: "right", mod: "git-tools", props: { ...file, view: "compare-file", beside: "p1" } });
  // The Diff popup's screens stay what they are.
  assert.equal(movedProps({ view: "diff" }).view, "diff");
  assert.equal(movedProps({ view: "compare-diff" }).view, "compare-diff");
}

// A press is stray when it is the second (or later) of a double-click; a key or a lone
// click is not.
assert.equal(strayPress({ click_count: 2 }), true);
assert.equal(strayPress({ click_count: 3 }), true);
assert.equal(strayPress({ click_count: 1 }), false);
assert.equal(strayPress(undefined), false);

// The ways out, on a fake host that writes down what it was asked.
function host(props, { panes = [term("p1")], refuse = null } = {}) {
  const did = [];
  return {
    did,
    props,
    openDiff: () => did.push(["diff"]),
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
  assert.equal(popupExits(h).close(), true);
  assert.deepEqual(h.did, [["close"]]);
}

// One set for a popup's life: once a way out has moved the diff or closed the popup, a
// second click (a double-click) does nothing; one that failed and left the popup open can
// be pressed again.
{
  const props = { ...diff, view: "diff", anchor: "p1", overlay: "o1" };
  let h = host(props);
  let exits = popupExits(h);
  assert.equal(exits.toTab(), true);
  assert.equal(exits.toTab(), false, "a double-click opens one tab");
  assert.equal(exits.keepBeside(), false);
  assert.equal(exits.close(), false);
  assert.deepEqual(h.did, [["tab", "diff", "a.js", null], ["close"]]);

  h = host(props);
  exits = popupExits(h);
  assert.equal(exits.keepBeside(), true);
  assert.equal(exits.keepBeside(), false, "a double-click splits once");
  assert.equal(exits.toTab(), false);
  assert.deepEqual(h.did, [["split", "p1", "a.js"], ["close"]]);

  h = host(props);
  exits = popupExits(h);
  assert.equal(exits.close(), true);
  assert.equal(exits.close(), false);
  assert.equal(exits.toTab(), false, "nothing opens from a closed popup");
  assert.deepEqual(h.did, [["close"]]);

  // The anchor is gone: each press says so and the popup stays; Open in New Tab still works.
  h = host(props, { panes: [term("p7")] });
  exits = popupExits(h);
  assert.equal(exits.keepBeside(), false);
  assert.equal(exits.keepBeside(), false);
  assert.equal(exits.toTab(), true);
  assert.deepEqual(h.did.map((d) => d[0]), ["notify", "notify", "tab", "close"]);

  // Herdr refused the split once: the next press splits.
  let refuse = "busy";
  h = host(props);
  h.split = (args, name) => { if (refuse) { const e = new Error(refuse); refuse = null; throw e; } h.did.push(["split", args.pane, name]); };
  exits = popupExits(h);
  assert.equal(exits.keepBeside(), false);
  assert.equal(exits.keepBeside(), true);
  assert.deepEqual(h.did, [["notify", "dialogs.diff.besideFailed", "busy", "warning"], ["split", "p1", "a.js"], ["close"]]);
}

// The second press of a double-click moves and closes nothing: the press before it opened the
// popup (a Files panel row) or already acted. A press of its own (count 1) and a key act.
{
  const props = { ...diff, view: "diff", anchor: "p1", overlay: "o1" };
  for (const way of ["keepBeside", "toTab", "showDiff", "close"]) {
    const h = host(props);
    const exits = popupExits(h);
    assert.equal(exits[way]({ click_count: 2 }), false, `${way}: a double-click's second press`);
    assert.deepEqual(h.did, [], `${way}: nothing happened`);
    assert.equal(exits[way]({ click_count: 1 }), true, `${way}: a press of its own`);
  }
  const h = host(props);
  assert.equal(popupExits(h).close(), true, "Esc and the keys come with no press");
}

// Show Diff (the File popup's) opens the Diff popup, then closes; a popup without it does
// nothing.
{
  const props = { root: "/w", on: null, path: "a.js", view: "file-popup", anchor: "p1", overlay: "o1" };
  let h = host(props);
  assert.equal(popupExits(h).showDiff(), true);
  assert.deepEqual(h.did, [["diff"], ["close"]]);
  h = host(props);
  delete h.openDiff;
  assert.equal(popupExits(h).showDiff(), false);
  assert.deepEqual(h.did, []);
}

// The props are read at each press: the File popup moves with the line at its top then. Its
// own words name the file, not a diff.
{
  let line = 1;
  const did = [];
  const h = {
    get props() { return { root: "/w", on: null, path: "a.js", view: "file-popup", anchor: "p1", overlay: "o1", line }; },
    panes: () => [term("p1")],
    split: (args) => did.push(["split", args.props.view, args.props.line]),
    openTab: (view, p) => did.push(["tab", view, p.line]),
    notify: (n) => did.push(["notify", n.title, n.body]),
    close: () => did.push(["close"]),
    t: (key) => key,
    words: { besideFailed: "files.popup.besideFailed", anchorGone: "files.popup.anchorGone" },
  };
  line = 40;
  assert.equal(popupExits(h).keepBeside(), true);
  assert.deepEqual(did, [["split", "compare-file", 40], ["close"]]);
  did.length = 0;
  line = 7;
  assert.equal(popupExits(h).toTab(), true);
  assert.deepEqual(did, [["tab", "compare-file", 7], ["close"]]);
  did.length = 0;
  const gone = { ...h, props: { ...h.props, anchor: null } };
  assert.equal(popupExits(gone).keepBeside(), false);
  assert.deepEqual(did, [["notify", "files.popup.besideFailed", "files.popup.anchorGone"]]);
}

// A closed popup copy reads nothing and keeps nothing: main.js close empties it once
// (letGo), and the popup closes while its first read may still run (Esc, ×, or a way out
// that opens the new copy). So the load(cx) of each screen a Diff popup shows ("diff":
// DiffView, "compare-diff": FileDiff, which overrides it) returns at once on a closed copy,
// and again right after each await. Read from the source: the screens need the app.
const here = dirname(fileURLToPath(import.meta.url));
// The text of `class <name>` in a file, up to the first `}` at the start of a line.
const classText = (text, name) => {
  const start = text.search(new RegExp(`^(?:export )?(?:default )?class ${name}\\b`, "m"));
  if (start < 0) return "";
  const end = text.indexOf("\n}", start);
  return text.slice(start, end < 0 ? text.length : end + 2);
};
// The lines of a class's load(cx), comments left out.
const loadLines = (text) => {
  const m = text.match(/\n {2}load\(cx\) \{\n([\s\S]*?)\n {2}\}\n/);
  return m ? m[1].split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//")) : [];
};
// What a load lacks: the check first, and one right after each line that awaits.
const closedGaps = (lines) => {
  const out = [];
  const check = "if (this.closed) return;";
  if (lines[0] !== check) out.push("first line");
  lines.forEach((l, i) => { if (/\bawait\b/.test(l) && lines[i + 1] !== check) out.push(`after: ${l.slice(0, 60)}`); });
  return out;
};
{
  // The checks themselves.
  const good = "class A {\n  load(cx) {\n    if (this.closed) return;\n    go(async () => {\n      const r = await read();\n      if (this.closed) return;\n      use(r);\n    });\n  }\n}\n";
  assert.deepEqual(closedGaps(loadLines(classText(good, "A"))), []);
  const bad = good.replace("    if (this.closed) return;\n", "").replace("      if (this.closed) return;\n", "");
  assert.deepEqual(closedGaps(loadLines(classText(bad, "A"))), ["first line", "after: const r = await read();"]);
  assert.deepEqual(closedGaps(loadLines(classText(good, "B"))), ["first line"], "no such class: it fails");
}
for (const [file, name] of [["../tabs/view-diff.js", "DiffView"], ["../tabs/view-compare-files.js", "FileDiff"]]) {
  const lines = loadLines(classText(readFileSync(join(here, file), "utf8"), name));
  assert.ok(lines.length > 0, `${name} has its own load(cx)`);
  assert.deepEqual(closedGaps(lines), [], `${name}.load on a closed copy`);
}

console.log("ok");
