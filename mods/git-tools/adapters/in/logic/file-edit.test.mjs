// node file-edit.test.mjs: what the File popup and the File tab make of a file's text, and
// what saving does with the edits (no app, no files).
import assert from "node:assert/strict";
import { EDIT_CHARS, SHOW_LINES, NOTES, joinPath, touchesFile, readOf, readRefusal, readStep, headerMarks, keyboardOf, saveKey, codeLines, lineEnds, keepLineEnds, lineStart, reloadEdit, opened, dirty, diskRead, saveOf, overwriteOf, discard, savedAs } from "./file-edit.js";

// A file's absolute path, in its root's own spelling.
{
  assert.equal(joinPath("/w/repo", "src/a.js"), "/w/repo/src/a.js");
  assert.equal(joinPath("/w/repo/", "a.js"), "/w/repo/a.js");
  assert.equal(joinPath("C:\\work\\repo", "src/a.js"), "C:\\work\\repo\\src\\a.js");
  assert.equal(joinPath("C:\\work\\repo\\", "a.js"), "C:\\work\\repo\\a.js");
}

// Which watch batches can change the file: the file, a folder above it, something in its
// place, or a path the root doesn't spell (the root itself: anything). A sibling can't.
{
  const yes = (changed) => assert.equal(touchesFile(changed, "/w/repo", "src/a.js"), true, JSON.stringify(changed));
  const no = (changed) => assert.equal(touchesFile(changed, "/w/repo", "src/a.js"), false, JSON.stringify(changed));
  yes(["/w/repo/src/a.js"]);
  yes(["/w/repo/src"]);
  yes(["/w/repo/src/"]);
  yes(["/w/repo/src/a.js/inner"]);
  yes(["/w/repo"]);
  yes(["/private/w/repo/src/a.js"]);
  no(["/w/repo/src/b.js", "/w/repo/src/a.json", "/w/repo/.git/index"]);
  no([]);
  assert.equal(touchesFile(["C:\\w\\src\\a.js"], "C:\\w", "src/a.js"), true);
  // With the repository's root: what git keeps there too (its index, HEAD, refs), so a commit
  // or a stage changes the file's mark.
  const repo = { repo: "/w/repo" };
  assert.equal(touchesFile(["/w/repo/.git/index"], "/w/repo", "src/a.js", repo), true);
  assert.equal(touchesFile(["/w/repo/.git/refs/heads/main"], "/w/repo/src", "a.js", repo), true, "the Files root inside the repository");
  assert.equal(touchesFile(["/w/repo/.gitignore", "/w/repo/src/b.js"], "/w/repo", "src/a.js", repo), false);
}

// What a read holds. Only text read whole, without a NUL or U+FFFD and not too long, is
// editable: anything else would be written back as less than the file held.
{
  assert.deepEqual(readOf(null), { kind: "gone", lock: null });
  assert.deepEqual(readOf("a\0b"), { kind: "binary", lock: null });
  assert.deepEqual(readOf("caf\uFFFD"), { kind: "text", lock: "notUtf8" });
  assert.deepEqual(readOf("x".repeat(400000)), { kind: "text", lock: null });
  assert.deepEqual(readOf("x".repeat(400001)), { kind: "text", lock: "tooLong" });
  assert.equal(EDIT_CHARS, 400000);
  assert.deepEqual(readOf(""), { kind: "text", lock: null }, "an empty file is editable");
  assert.equal(readRefusal(new Error("`herdr.readTextFile`: Text file exceeds 1 MiB")), "tooLarge");
  assert.equal(readRefusal(new Error("`herdr.readTextFile`: Not a regular file")), "unreadable");
  assert.equal(readRefusal(undefined), "unreadable");
}

// The rows' lines: no line ends (CRLF ones included), nothing after a final line end, a lone
// CR inside a line kept; cut at the line or character limit.
{
  assert.deepEqual(codeLines("a\r\nb\r\n"), { lines: ["a", "b"], cut: null });
  assert.deepEqual(codeLines("a\nb"), { lines: ["a", "b"], cut: null });
  assert.deepEqual(codeLines("a\rb\n\n"), { lines: ["a\rb", ""], cut: null });
  assert.deepEqual(codeLines("x\r"), { lines: ["x\r"], cut: null }, "a CR with no LF after it is no line end");
  assert.deepEqual(codeLines(""), { lines: [], cut: null });
  assert.deepEqual(codeLines("1\n2\n3\n4\n", { lines: 3 }), { lines: ["1", "2", "3"], cut: "lines" });
  assert.deepEqual(codeLines("1\n2\n3\n", { lines: 3 }), { lines: ["1", "2", "3"], cut: null }, "exactly the limit");
  assert.deepEqual(codeLines("abc\ndef\n", { chars: 5 }), { lines: ["abc", "de"], cut: "chars" });
  assert.equal(codeLines("\n".repeat(SHOW_LINES + 5)).lines.length, SHOW_LINES);
}

// Line ends: a save keeps the file's own, whatever the editor put in.
{
  assert.equal(lineEnds("a\r\nb\r\n"), "crlf");
  assert.equal(lineEnds("a\nb\n"), "lf");
  assert.equal(lineEnds("a\r\nb\n"), "mixed");
  assert.equal(lineEnds("one line"), "none");
  assert.equal(keepLineEnds("a\r\nb\r\n", "a\r\nnew\nb\r\n"), "a\r\nnew\r\nb\r\n");
  assert.equal(keepLineEnds("a\r\nb", "a\r\nb\nc"), "a\r\nb\r\nc", "no final line end stays none");
  assert.equal(keepLineEnds("a\nb\n", "a\npasted\r\nb\n"), "a\npasted\nb\n");
  assert.equal(keepLineEnds("a\r\nb\n", "a\r\nb\nc\n"), "a\r\nb\nc\n", "a mixed file is written as edited");
  assert.equal(keepLineEnds("one", "one\r\ntwo"), "one\r\ntwo");
  assert.equal(keepLineEnds(null, "a\r\n"), "a\r\n");
  assert.equal(keepLineEnds("a\r\n", "a\r\n"), "a\r\n", "already right: the same text");
}

// Where a line starts, for the editor's cursor: never past the end (the editor throws there).
{
  const text = "ab\r\ncd\r\nef";
  assert.equal(lineStart(text, 1), 0);
  assert.equal(lineStart(text, 2), 4);
  assert.equal(lineStart(text, 3), 8);
  assert.equal(lineStart(text, 9), 8, "past the last line: the last line");
  assert.equal(lineStart("ab\n", 2), 3, "the empty line after a final line end");
  assert.equal(lineStart("ab\n", 5), 3);
  assert.equal(lineStart("", 4), 0);
  assert.equal(lineStart(text, 0), 0);
}

// A new text from disk into the editor as one stretch replaced, and where the cursor goes.
{
  assert.equal(reloadEdit("a\nb\n", "a\nb\n", 2), null, "the same text: nothing to do");
  // Changed below the cursor: the stretch starts at the cursor, which stays.
  assert.deepEqual(reloadEdit("a\nb\nc\n", "a\nb\nC\n", 0), { start: 0, end: 6, text: "a\nb\nC\n", cursor: 0 });
  assert.deepEqual(reloadEdit("x\nhello\ny\n", "x\nhello world\ny\n", 5), { start: 5, end: 8, text: "lo world\n", cursor: 5 });
  // Changed above the cursor: the changed lines only; the cursor moves with the text after them.
  assert.deepEqual(reloadEdit("a\nb\nc\n", "A\nb\nc\n", 5), { start: 0, end: 2, text: "A\n", cursor: 5 });
  assert.deepEqual(reloadEdit("a\nb\nc\n", "a\nnew\nb\nc\n", 4), { start: 2, end: 2, text: "new\n", cursor: 8 });
  // The cursor in a changed line: the same line and column, cut to the line's length.
  assert.deepEqual(reloadEdit("a\nbcdef\ng\n", "a\nXY\ng\n", 4), { start: 2, end: 8, text: "XY\n", cursor: 4 });
  // Its line went: the stretch's end, the line after.
  assert.deepEqual(reloadEdit("a\nb\nc\n", "a\nc\n", 3), { start: 2, end: 4, text: "", cursor: 2 });
  // Shorter text, the cursor past its end: the end.
  assert.deepEqual(reloadEdit("abc\ndef\n", "abc\n", 7), { start: 4, end: 8, text: "", cursor: 4 });
  // "\r\n" kept whole at both edges and under the cursor.
  assert.deepEqual(reloadEdit("one\r\ntwo\r\n", "one\r\nt\r\n", 8), { start: 5, end: 10, text: "t\r\n", cursor: 6 });
  assert.deepEqual(reloadEdit("a\r\nb", "a\nb", 4), { start: 0, end: 3, text: "a\n", cursor: 3 });
  // Put in at the very start, the cursor after it.
  assert.deepEqual(reloadEdit("\nx", "y\nx", 2), { start: 0, end: 0, text: "y", cursor: 3 });
  // A cursor outside the text counts as its end.
  assert.equal(reloadEdit("ab", "abc", 99).cursor, 2);
  // Long texts (compared a chunk at a time): one line changed in the middle.
  const top = "top line\n".repeat(3000), bottom = "bottom line\n".repeat(3000);
  const long = reloadEdit(`${top}old\n${bottom}`, `${top}new one\n${bottom}`, top.length + bottom.length);
  assert.deepEqual({ ...long }, { start: top.length, end: top.length + 4, text: "new one\n", cursor: top.length + bottom.length + 4 });
}

// Changed above and below the cursor at once (a formatter, a checkout): the cursor stays on
// its line's text, wherever that line went.
{
  const rows = (n, end = "\n") => Array.from({ length: n }, (_, i) => `row ${i + 1} abcdef${end}`).join("");
  for (const end of ["\n", "\r\n"]) {
    const old = rows(8, end);
    const next = `new top${end}` + old.replace("row 6 abcdef", "row 6 CHANGED");
    const at = old.indexOf("row 4 abcdef") + 9;
    assert.equal(reloadEdit(old, next, at).cursor, next.indexOf("row 4 abcdef") + 9, JSON.stringify(end));
  }
  // A line taken out above and one put in below.
  const old = "a1\na2\nmid line\nb1\nb2\n", next = "a2\nmid line\nb1\nnew\nb2\n";
  assert.equal(reloadEdit(old, next, old.indexOf("mid line") + 3).cursor, next.indexOf("mid line") + 3);
  // A line written more than once (a closing brace): the line diff tells which one.
  const braces = "f() {\n  x\n}\ng() {\n  y\n}\n";
  const moved = "// top\nf() {\n  x\n}\ng() {\n  Y\n}\n";
  assert.equal(reloadEdit(braces, moved, braces.indexOf("}\ng")).cursor, moved.indexOf("}\ng"));
  // The cursor's line itself changed: the same column in the line it became, after the lines
  // put in above it.
  const changed = "top\nkeep\nold line here\nend\n", into = "new\ntop\nkeep\nNEW LINE\nend!\n";
  assert.equal(reloadEdit(changed, into, changed.indexOf("old line") + 5).cursor, into.indexOf("NEW LINE") + 5);
  // The cursor's line went, with the lines around it changed too: the line after.
  const gone = "x\ny\ncursor here\nz\nw\n", without = "X\ny\nz\nW\n";
  assert.equal(reloadEdit(gone, without, gone.indexOf("cursor") + 2).cursor, without.indexOf("z\n"));
}

// rand(n): a whole number below n, the same ones every run (mulberry32; a plain linear
// congruential one repeats in its low bits, so `% n` of it walks a short cycle).
function seeded(seed) {
  let s = seed >>> 0;
  return (n) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}

// Over many texts: a cursor line whose text stays, with lines above and below it changed,
// put in or taken out, keeps the cursor on that text at the same column.
{
  const rand = seeded(11);
  const lineOf = () => ["", "a", "b", "a b", "}", "x = 1"][rand(6)];
  // One to three lines put in, taken out or rewritten; at least one changed.
  const mutate = (lines) => {
    const out = [...lines];
    for (let n = 1 + rand(3); n > 0; n--) {
      const i = rand(out.length + 1), what = rand(3);
      if (what === 0) out.splice(i, 0, lineOf());
      else if (what === 1 && i < out.length) out.splice(i, 1);
      else if (i < out.length) out[i] = lineOf();
    }
    if (out.join("\n") === lines.join("\n") && out.length === lines.length) out.splice(rand(out.length + 1), 0, "new");
    return out;
  };
  for (let n = 0; n < 2000; n++) {
    const end = rand(2) ? "\n" : "\r\n";
    const cursorLine = `C${"xyz".slice(0, rand(4))}`;
    const above = Array.from({ length: rand(6) }, lineOf), below = Array.from({ length: rand(6) }, lineOf);
    const join = (lines) => lines.map((l) => l + end).join("");
    const old = join([...above, cursorLine, ...below]), next = join([...mutate(above), cursorLine, ...mutate(below)]);
    const column = rand(cursorLine.length + 1);
    const at = join(above).length + column;
    const r = reloadEdit(old, next, at);
    const want = next.indexOf(`${end === "\n" ? "\n" : "\r\n"}${cursorLine}${end}`);
    const expected = (next.startsWith(`${cursorLine}${end}`) ? 0 : want + end.length) + column;
    assert.equal(r ? r.cursor : at, expected, JSON.stringify({ old, next, at }));
  }
}

// The same, over many texts: the stretch makes the new text, its edges and the cursor never
// fall inside "\r\n" or a surrogate pair, and a cursor whose whole line comes before the first
// difference stays.
{
  const rand = seeded(7);
  const parts = ["a", "b", "\n", "\r\n", "😀", "é"];
  const make = () => Array.from({ length: rand(9) }, () => parts[rand(parts.length)]).join("");
  const inside = (s, i) => i > 0 && i < s.length && ((s[i - 1] === "\r" && s[i] === "\n") || (s.charCodeAt(i - 1) >= 0xd800 && s.charCodeAt(i - 1) <= 0xdbff));
  for (let n = 0; n < 3000; n++) {
    const old = make(), next = rand(4) === 0 ? old : make();
    let at = rand(old.length + 1);
    while (inside(old, at)) at -= 1;
    const r = reloadEdit(old, next, at);
    if (old === next) { assert.equal(r, null); continue; }
    const where = JSON.stringify({ old, next, at, r });
    assert.equal(old.slice(0, r.start) + r.text + old.slice(r.end), next, where);
    assert.ok(0 <= r.start && r.start <= r.end && r.end <= old.length, where);
    assert.ok(!inside(old, r.start) && !inside(old, r.end), where);
    assert.ok(0 <= r.cursor && r.cursor <= next.length && !inside(next, r.cursor), where);
    if (old.slice(0, at) === next.slice(0, at)) assert.equal(r.start, at, where);
    let p = 0;
    while (p < old.length && p < next.length && old[p] === next[p]) p += 1;
    const lineEnd = old.indexOf("\n", at);
    if (lineEnd >= 0 && lineEnd < p) assert.equal(r.cursor, at, where);
  }
}

// A file opened, edited and saved.
{
  let doc = opened("a\r\nb\r\n");
  assert.equal(dirty(doc, "a\r\nb\r\n"), false);
  assert.equal(saveOf(doc, "a\r\nb\r\n"), null, "nothing to save");
  const value = "a\r\nb\r\nc\n";
  assert.equal(dirty(doc, value), true);
  const save = saveOf(doc, value);
  assert.deepEqual(save, { text: "a\r\nb\r\nc\r\n", expected: "a\r\nb\r\n", value });
  doc = savedAs(doc, save, { saved: true });
  assert.deepEqual(doc, { base: "a\r\nb\r\nc\r\n", raw: value, gone: false, conflict: null, failure: null });
  assert.equal(dirty(doc, value), false, "the editor's text was saved, line ends put right on disk");
  // The next read finds what was saved: nothing changes, nothing loads.
  assert.deepEqual(diskRead(doc, "a\r\nb\r\nc\r\n", value), { doc, load: undefined });
}

// The disk changes with no edits: the new text loads. With edits: a conflict, and nothing of
// them is lost until a choice is made.
{
  const doc = opened("one\n");
  assert.deepEqual(diskRead(doc, "two\n", "one\n"), { doc: opened("two\n"), load: "two\n" });
  assert.deepEqual(diskRead(doc, "two\n", null), { doc: opened("two\n"), load: "two\n" }, "no editor yet");
  const mine = "one\nmine\n";
  const met = diskRead(doc, "two\n", mine);
  assert.equal(met.load, undefined);
  assert.deepEqual(met.doc.conflict, { disk: "two\n" });
  assert.equal(saveOf(met.doc, mine), null, "a plain save waits for the choice");
  assert.deepEqual(overwriteOf(met.doc, mine), { text: mine, expected: "two\n", value: mine });
  assert.deepEqual(discard(met.doc), { doc: opened("two\n"), load: "two\n" });
  assert.equal(overwriteOf(doc, mine), null, "no conflict, no overwrite");
  assert.equal(discard(doc), null);
  // The disk goes back to what the edits started from: the conflict is over.
  assert.equal(diskRead(met.doc, "one\n", mine).doc.conflict, null);
  // The disk now holds the editor's text: nothing unsaved.
  assert.deepEqual(diskRead(met.doc, mine, mine), { doc: opened(mine), load: undefined });
}

// A deleted file: without edits it stays shown, marked gone, and a save makes it again;
// with edits it is a conflict whose only way on is to make it again.
{
  const doc = opened("x\n");
  const gone = diskRead(doc, null, "x\n");
  assert.deepEqual(gone, { doc: { ...doc, gone: true }, load: undefined });
  assert.deepEqual(saveOf(gone.doc, "x\ny\n"), { text: "x\ny\n", expected: null, value: "x\ny\n" });
  assert.deepEqual(diskRead(gone.doc, null, "x\n").doc, gone.doc, "still gone");
  assert.deepEqual(diskRead(gone.doc, "back\n", "x\n"), { doc: opened("back\n"), load: "back\n" });
  const edited = diskRead(doc, null, "x\nmine\n");
  assert.deepEqual(edited.doc.conflict, { disk: null });
  assert.equal(edited.load, undefined);
  assert.equal(discard(edited.doc), null);
  assert.deepEqual(overwriteOf(edited.doc, "x\nmine\n"), { text: "x\nmine\n", expected: null, value: "x\nmine\n" });
}

// What a write's outcome leaves.
{
  const doc = opened("a\n");
  const save = saveOf(doc, "b\n");
  assert.deepEqual(savedAs(doc, save, { saved: false, disk: "c\n" }), { ...doc, conflict: { disk: "c\n" } });
  assert.deepEqual(savedAs(doc, save, { saved: false, disk: null }), { ...doc, conflict: { disk: null } });
  assert.deepEqual(savedAs(doc, save, { saved: false, disk: "b\n" }), { base: "b\n", raw: "b\n", gone: false, conflict: null, failure: null }, "the disk already holds the save");
  assert.deepEqual(savedAs(doc, save, { saved: false, failure: { reason: "permission" } }), { ...doc, failure: { reason: "permission" } });
  assert.equal(dirty(savedAs(doc, save, { saved: false, failure: { reason: "permission" } }), "b\n"), true, "a failed save keeps the edits");
}

// What a read changes on screen. A first answer always shows, a missing file too; later the
// same text changes nothing. A refused read with no edits shows why in place of what was read
// before; with edits it keeps them and marks that the disk can't be read; the next good read
// clears that.
{
  const before = { read: false, shown: null, note: null, unread: null, dirty: false };
  assert.equal(readStep(before, { text: null }), "text", "a file missing at the first read shows so");
  assert.equal(readStep(before, { text: "a\n" }), "text");
  const showing = { read: true, shown: "a\n", note: null, unread: null, dirty: false };
  assert.equal(readStep(showing, { text: "a\n" }), "same");
  assert.equal(readStep(showing, { text: "b\n" }), "text");
  assert.equal(readStep(showing, { text: null }), "text");
  assert.equal(readStep({ ...showing, shown: null }, { text: null }), "same");
  assert.deepEqual(readStep(showing, { refused: "tooLarge" }), { note: NOTES.tooLarge });
  assert.deepEqual(readStep(showing, { refused: "unreadable" }), { note: NOTES.unreadable });
  assert.equal(readStep({ ...showing, note: NOTES.unreadable }, { refused: "unreadable" }), "same");
  assert.equal(readStep({ ...showing, note: NOTES.unreadable }, { text: "a\n" }), "text", "readable again");
  const editing = { ...showing, dirty: true };
  assert.deepEqual(readStep(editing, { refused: "unreadable" }), { unread: "unreadable" });
  assert.equal(readStep({ ...editing, unread: "unreadable" }, { refused: "unreadable" }), "same");
  assert.deepEqual(readStep({ ...editing, unread: "unreadable" }, { refused: "tooLarge" }), { unread: "tooLarge" });
  assert.equal(readStep({ ...editing, unread: "unreadable" }, { text: "a\n" }), "text", "readable again clears the mark");
  assert.deepEqual(Object.keys(NOTES).sort(), ["binary", "gone", "tooLarge", "unreadable"]);
}

// The File tab's header marks after the file's name: a commit's hash or why it is read only,
// alone; else each that holds, a deleted file with edits showing both.
{
  assert.deepEqual(headerMarks({ rev: true, unsaved: true }), ["rev"]);
  assert.deepEqual(headerMarks({ lock: true, gone: true }), ["lock"]);
  assert.deepEqual(headerMarks({ gone: true, unsaved: true }), ["gone", "unsaved"]);
  assert.deepEqual(headerMarks({ gone: true, conflict: true, unsaved: true }), ["unsaved"], "the conflict's band says it was deleted");
  assert.deepEqual(headerMarks({ unread: true, unsaved: true }), ["unread", "unsaved"]);
  assert.deepEqual(headerMarks({}), []);
}

// Who takes the keyboard when a File tab shows a body: the first one in a copy opened just
// now, a later one only where the one before it had the keyboard.
{
  assert.equal(keyboardOf({ first: true, fresh: true, had: false }), true);
  assert.equal(keyboardOf({ first: true, fresh: false, had: false }), false, "a tab Herdr made again");
  assert.equal(keyboardOf({ first: false, fresh: true, had: false }), false, "opened just now, but the person has moved on");
  assert.equal(keyboardOf({ first: false, fresh: false, had: true }), true);
}

// The save key: Cmd+S on macOS, Ctrl+S on Windows and Linux (Cmd there is the Windows or
// Super key, spelled "cmd" in a keystroke on every platform).
{
  assert.deepEqual(saveKey("macos"), { keystroke: "cmd-s", label: "⌘S" });
  assert.deepEqual(saveKey("windows"), { keystroke: "ctrl-s", label: "Ctrl+S" });
  assert.deepEqual(saveKey("linux"), { keystroke: "ctrl-s", label: "Ctrl+S" });
  assert.deepEqual(saveKey(null), saveKey("macos"), "an unknown platform is taken for macOS");
}

console.log("ok");
