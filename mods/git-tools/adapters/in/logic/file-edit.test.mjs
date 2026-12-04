// node file-edit.test.mjs: what the File popup and the File tab make of a file's text, and
// what saving does with the edits (no app, no files).
import assert from "node:assert/strict";
import { EDIT_CHARS, SHOW_LINES, joinPath, touchesFile, readOf, readRefusal, codeLines, lineEnds, keepLineEnds, lineStart, opened, dirty, diskRead, saveOf, overwriteOf, discard, savedAs } from "./file-edit.js";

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

console.log("ok");
