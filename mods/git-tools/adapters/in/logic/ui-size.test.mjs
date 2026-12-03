// node ui-size.test.mjs: how wide a popup menu is drawn for its labels, which Log filter
// buttons fold behind one, and where the VCS widget's popup and a branch row's menu go.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { textWidth, menuWidth, menuChecks, menuStates, MENU_CHECK, MENU_GAP, belowSpot, pressSpot, sideOf, dialogFills, dialogRoom, ERROR_BOX, ERROR_ROOM, widgetBlockWidth, chipWidth, foldFilters, CHIP, widgetWidth } from "./ui-size.js";

// ---- text: a Hangul syllable is as wide as the font size, Latin letters narrower
{
  assert.equal(textWidth("", 12), 0);
  assert.equal(textWidth("가나다", 10), 30);
  const latin = textWidth("checkout", 10);
  assert.ok(latin > 30 && latin < 80, `latin width ${latin}`);
  // Narrow letters take less than wide ones.
  assert.ok(textWidth("iiii", 10) < textWidth("mmmm", 10));
}

// ---- menus: as wide as the longest label needs, between a floor and a ceiling
{
  const short = [{ label: "Checkout" }, { label: "Delete" }];
  assert.equal(menuWidth(short), 220);
  assert.equal(menuWidth(short, { min: 300 }), 300);

  // A long branch name in the label: the whole label fits, the action word included.
  const name = "'fix/widget-stud…le-inputs-main'";
  const long = [{ label: "체크아웃" }, { label: `${name}에서 새 브랜치…` }, { label: `체크아웃하고 ${name}에 리베이스` }];
  const w = menuWidth(long);
  assert.ok(w > 220, `width ${w}`);
  assert.ok(w >= textWidth(`체크아웃하고 ${name}에 리베이스`, 12.8) + 26, `width ${w} holds the longest label and the row padding`);
  // Never wider than the ceiling: the menu stays inside the window and the label is cut.
  assert.equal(menuWidth([{ label: "가".repeat(200) }], { max: 560 }), 560);
  // A hint on the right (a key) takes room too.
  assert.ok(menuWidth([{ label: "가".repeat(20), hint: "⌥⌘N" }]) > menuWidth([{ label: "가".repeat(20) }]));
  // Whole pixels.
  assert.equal(w, Math.ceil(w));
}

// ---- menus with a check slot: a menu where any item says checked (true or false) keeps a
// slot before the labels of those items, and the width makes room for it
{
  const label = "가".repeat(20);
  assert.equal(menuChecks([{ label: "Checkout" }, { label: "Delete" }]), false);
  assert.equal(menuChecks([{ label: "Group", checked: false }]), true);
  assert.equal(menuChecks([{ label: "Sort", value: null, disabled: true }, { label: "Date", checked: true }]), true);

  const plain = menuWidth([{ label }]);
  assert.equal(menuWidth([{ label, checked: true }]), plain + MENU_CHECK + MENU_GAP);
  // An unchecked item keeps the same slot, so its label starts where a checked one's does.
  assert.equal(menuWidth([{ label, checked: false }]), plain + MENU_CHECK + MENU_GAP);
  // A group name in a check menu has no slot: it starts at the row's left edge.
  assert.equal(menuWidth([{ label, value: null, disabled: true }, { label: "Date", checked: true }]), plain);
  // A menu without checks keeps its width.
  assert.equal(menuWidth([{ label, hint: "⌥⌘N" }]), menuWidth([{ label, hint: "⌥⌘N", checked: undefined }]));
  // The slot is as wide as the commit panel's checkbox, and the gap is the row's.
  assert.equal(MENU_CHECK, 14);
  assert.equal(MENU_GAP, 9);
}

// ---- the widget's popup: right under the widget, its left edge on the widget's
{
  // pressed: the press's window position and its place inside the widget.
  const at = belowSpot({ position: { x: 900, y: 14 }, local: { x: 20, y: 9 }, height: 26 }, { width: 380 });
  assert.deepEqual(at, { x: 880, y: 5 + 26 + 2 });
  // Held left of a right limit (the widget's block ends there): the popup moves left.
  assert.deepEqual(belowSpot({ position: { x: 900, y: 14 }, local: { x: 20, y: 9 }, height: 26 }, { width: 380, right: 1100 }), { x: 720, y: 33 });
  // Never past the window's left edge.
  assert.deepEqual(belowSpot({ position: { x: 100, y: 14 }, local: { x: 20, y: 9 }, height: 26 }, { width: 380, right: 300 }), { x: 0, y: 33 });
  // Without the inside place (not measured yet): under the pointer.
  assert.deepEqual(belowSpot({ position: { x: 900, y: 14 }, height: 26 }, { width: 380 }), { x: 900, y: 14 + 26 + 2 });
}

// ---- the VCS widget's popup from a press, or from no press (opened by a menu item):
// no spot then, and the popup takes the middle of the window
{
  const press = { position: { x: 900, y: 14 }, local_position: { x: 20, y: 9 }, bounds: { height: 26 } };
  const seen = [];
  const right = (origin) => { seen.push(origin); return 1100; };
  assert.deepEqual(pressSpot(press, { width: 380, right }), { x: 720, y: 33 });
  assert.deepEqual(seen, [{ x: 880, y: 5 }]);
  assert.deepEqual(pressSpot({ position: { x: 900, y: 14 } }, { width: 380 }), { x: 900, y: 14 + 26 + 2 });
  assert.equal(pressSpot(null, { width: 380, right }), undefined);
  assert.equal(pressSpot(undefined, { width: 380 }), undefined);
}

// ---- a branch row's menu: on the right of the popup, or on the left when the popup
// sits at the window's right edge
{
  assert.equal(sideOf("right"), "right");
  assert.equal(sideOf("left"), "left");
  assert.equal(sideOf(undefined), "right");
  assert.equal(sideOf("up"), "right");
}

// ---- dialogs: a form is as tall as what it holds; a dialog built around a list or panes
// fills the room it was opened with, as do the questions drawn inside one of those
{
  for (const id of ["update-project", "branch-new", "rename-branch", "tag", "remote", "stash", "unstash", "reset", "reset-head",
    "reword", "squash", "drop-commits", "extract", "extract-initial", "merge", "rebase", "pull", "worktree", "patch",
    "vcs-abort", "conflicts-overwrite", "ir-cancel", "ir-noop", "reword-initial"]) {
    assert.equal(dialogFills(id), false, id);
  }
  for (const id of ["conflicts", "deleted-branches", "interactive-rebase", "merge-revisions", "restore", "push", "rollback", "smart",
    "create-patch", "apply-patch", "remotes", "mr-overwrite", "mr-unresolved"]) {
    assert.equal(dialogFills(id), true, id);
  }
}

// ---- a form dialog's room: what it was opened with plus room for its error text, so an
// error under the rows grows the card instead of squeezing it or cutting the buttons
{
  assert.equal(dialogRoom("reset", 390), 390 + ERROR_ROOM);
  assert.equal(dialogRoom("pull", 230), 230 + ERROR_ROOM);
  assert.ok(ERROR_ROOM >= ERROR_BOX + 16, "the box, the gap above it and its padding");
  // A dialog that fills its room keeps it: its list gives way to the error.
  assert.equal(dialogRoom("conflicts", 460), 460);
  assert.equal(dialogRoom("smart", 440), 440);
  // A share of the window (up to 1) is left as it is.
  assert.equal(dialogRoom("reset", 0.8), 0.8);
  assert.equal(dialogRoom("reset", undefined), undefined);
}

// Every form dialog's error text stays within the room openDialog keeps for it.
{
  const here = dirname(fileURLToPath(import.meta.url));
  // Every .js of the mod by file name, from all its folders but icons/: a name is unique in the mod.
  const mod = join(here, "../../..");
  const modPaths = readdirSync(mod, { recursive: true }).filter((p) => p.endsWith(".js") && !p.startsWith("icons/"));
  const modFiles = new Map(modPaths.map((p) => [basename(p), join(mod, p)]));
  assert.ok(modFiles.size > 0 && modFiles.size === modPaths.length, `${modPaths.length} files, ${modFiles.size} names`);
  const tall = [];
  for (const name of [...modFiles.keys()].filter((n) => /^view-.*\.js$/.test(n))) {
    const text = readFileSync(modFiles.get(name), "utf8");
    for (const m of text.matchAll(/scrollText\("([\w-]+-error)"[^\n]*?maxHeight:\s*(\d+)/g)) {
      if (Number(m[2]) > ERROR_BOX) tall.push(`${name} ${m[1]} ${m[2]}`);
    }
  }
  assert.deepEqual(tall, [], `error text taller than ERROR_BOX (${ERROR_BOX})`);
}

// ---- the VCS widget's block: as wide as the widget plus its padding, whole pixels,
// never 0; null when it already is (no layout.resize then)
{
  // 2px of padding each side.
  assert.equal(widgetBlockWidth(151.3, 0, 2), 156);
  assert.equal(widgetBlockWidth(151.3, 156, 2), null);
  assert.equal(widgetBlockWidth(0, 240, 2), 4, "no widget (not a repository): the padding only");
  assert.equal(widgetBlockWidth(NaN, 240, 2), null, "not measured: left alone");
  assert.equal(widgetBlockWidth(80, 240, 2), 84);
}

// menuStates: rows that settle once the menu is open keep their place, and the keyboard
// leaves a row that went off.
{
  const items = [{ label: "a", value: 1, disabled: true }, { label: "b", value: 2 }, { label: "c", value: 3, disabled: true, title: "wait" }];
  const states = [{ disabled: false, title: null }, { disabled: true, title: "no" }, { disabled: false, title: null }];
  const next = menuStates(items, states, 1);
  assert.deepEqual(next.items.map((it) => [it.label, it.value, it.disabled, it.title]), [["a", 1, false, undefined], ["b", 2, true, "no"], ["c", 3, false, undefined]]);
  assert.equal(next.at, 0, "the keyboard moves to the first row that is on");
  assert.equal(menuStates(items, states, 2).at, 2, "a row still on keeps the keyboard");
  assert.equal(menuStates(items.map((it) => ({ ...it, disabled: true })), states.map(() => ({ disabled: true })), -1).at, -1);
  assert.equal(menuStates(items, [{ disabled: false }], 1).items, items, "another number of rows changes nothing");
  assert.equal(menuStates(items, [{ disabled: false }], 1).at, 1);
}

// ---- the Log filter row: the filter buttons that fit stay, the rest fold behind one button
{
  // A button unset is its name and the arrow; set, the value (after "Label:" in a wide list)
  // and the x beside it. The value is cut where the button cuts it.
  const name = textWidth("Branch", 12);
  assert.equal(chipWidth("Branch", "", false), 7 + name + 3 + 16 + 5);
  assert.equal(chipWidth("Branch", "", true), chipWidth("Branch", "", false), "an unset button is the same in a narrow list");
  assert.equal(chipWidth("Date", "Last 7 days", false), 7 + textWidth("Date:", 12) + 3 + textWidth("Last 7 days", 12) + 4 + 18);
  assert.equal(chipWidth("Date", "Last 7 days", true), 7 + textWidth("Last 7 days", 12) + 4 + 18, "narrow: the value only");
  const long = `feature/${"x".repeat(80)}`;
  assert.equal(chipWidth("Branch", long, false), 7 + textWidth("Branch:", 12) + 3 + CHIP.cut + 4 + 18);
  assert.equal(chipWidth("Branch", long, true), 7 + CHIP.cutNarrow + 4 + 18);

  // The search box's other parts take 30px, its toggles 48px, and its input keeps 40px.
  const row = { keep: 160, least: 96, chips: [75, 61, 58, 58], gap: 4, more: 24, box: { bare: 30, toggles: 48, input: 40 } };
  const all = 160 + 4 * 4 + 75 + 61 + 58 + 58;
  const fold = (shown, least, toggles = true, tail = false) => ({ shown, least, toggles, tail });
  // All fit beside the search box's kept width: none folds.
  assert.deepEqual(foldFilters(1000, row), fold(4, 96));
  assert.deepEqual(foldFilters(all, row), fold(4, 96), "to the px");
  // One px short: the last folds, and the button takes its place.
  assert.deepEqual(foldFilters(all - 1, row), fold(3, 96));
  // They fold from the last; a later small one never stays past a folded one.
  assert.deepEqual(foldFilters(300, row), fold(1, 96));
  assert.deepEqual(foldFilters(300, { ...row, chips: [200, 20, 20, 20] }), fold(0, 96));
  // What follows them (Clear all filters) keeps its room too.
  assert.deepEqual(foldFilters(all, { ...row, tail: 28 }), fold(3, 96, true, true));
  // All folded: the search box has the row but the button (28px with its gap). Its input keeps
  // 40px beside its toggles while it can (146px), then without them (98px); less, it gets less.
  assert.deepEqual(foldFilters(200, row), fold(0, 96));
  assert.deepEqual(foldFilters(146, row), fold(0, 96));
  assert.deepEqual(foldFilters(145, row), fold(0, 96, false));
  assert.deepEqual(foldFilters(98, row), fold(0, 70, false));
  assert.deepEqual(foldFilters(97, row), fold(0, 69, false));
  assert.deepEqual(foldFilters(20, row), fold(0, 0, false));
  // Clear all filters goes after the toggles: in a row too narrow for the input beside it.
  const clearing = { ...row, tail: 28 };
  assert.deepEqual(foldFilters(174, clearing), fold(0, 96, true, true));
  assert.deepEqual(foldFilters(126, clearing), fold(0, 70, false, true));
  assert.deepEqual(foldFilters(125, clearing), fold(0, 96, false, false));
  assert.deepEqual(foldFilters(90, clearing), fold(0, 62, false, false));
}

// ---- the VCS widget's width beside the Log filter row: its name, the counts, the buttons
{
  const bare = 8 * 2 + 16 + 5 + 5 + 16;
  assert.equal(widgetWidth({ name: "main" }), Math.ceil(bare + textWidth("main", 12)));
  assert.equal(widgetWidth({ name: "main", behind: 2, ahead: 1 }), Math.ceil(bare + textWidth("main", 12) + 5 + textWidth("↓2", 11) + 5 + textWidth("↑1", 11)));
  assert.equal(widgetWidth({ name: "main", behind: 0, ahead: 0 }), widgetWidth({ name: "main" }), "no count with nothing to pull or push");
  assert.equal(widgetWidth({ name: "Rebasing main", progress: true }), Math.ceil(bare + textWidth("Rebasing main", 12) + 2 * (2 + 24)), "Continue and Abort beside an operation");
}

console.log("ok");
