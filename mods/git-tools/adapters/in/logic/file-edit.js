// What the File popup and the File tab make of a file's text, and what saving does with the
// File tab's edits. Pure: no herdr import (file-edit.test.mjs).
//
// A file is read with readTextFile: the whole file as UTF-8 text, or a refusal (over 1 MiB,
// not a regular file, no permission), or null when there is no file. The File tab edits only
// a file read whole that is text it can write back unchanged: no NUL byte (binary), no
// U+FFFD (bytes that weren't UTF-8 read as that mark, or a file holding the mark itself: one
// can't be told from the other), and at most EDIT_CHARS characters. Anything else it shows
// read only, as the File popup does, so no save can write back less than the file held.
//
//   joinPath(root, path), touchesFile(changed, root, path, { repo })
//   readOf(text) → { kind: "gone" | "binary" | "text", lock }
//   readRefusal(error) → "tooLarge" | "unreadable"
//   readStep(state, answer), headerMarks(marks), keyboardOf(body), saveKey(platform)
//   codeLines(text, { lines, chars }) → { lines, cut }
//   lineEnds(text), keepLineEnds(original, edited), lineStart(text, line)
//   opened(text), dirty(doc, value), diskRead(doc, disk, value), saveOf(doc, value),
//   overwriteOf(doc, value), discard(doc), savedAs(doc, save, outcome)

// The longest file the File tab edits, in characters: the editor holds the whole text, and
// what a released editor held may not come back to the heap all mods share.
export const EDIT_CHARS = 400000;
// What the rows of the File popup (and of a File tab that can't edit its file) show at most:
// one row object per line, and a file of empty lines is a million of them under 1 MiB.
export const SHOW_LINES = 20000;
export const SHOW_CHARS = 400000;

// What the File popup and the File tab say in place of the text (message keys), by what the
// read found: readOf's kind ("gone", "binary") or readRefusal's answer.
export const NOTES = { gone: "files.read.gone", binary: "files.read.binary", tooLarge: "files.read.tooLarge", unreadable: "files.read.unreadable" };

// joinPath(root, path) → the absolute path of `path` (from `root`, with "/"), joined with the
// root's own separator, so a Windows folder gives a Windows path.
export function joinPath(root, path) {
  if (/\\/.test(root) && !root.includes("/")) return `${root.replace(/\\+$/, "")}\\${path.replaceAll("/", "\\")}`;
  return `${root.replace(/\/+$/, "")}/${path}`;
}

// touchesFile(changed, root, path, { repo }) → whether a batch of changes a folder watch on
// `root` reported (absolute paths) can change the file `path` (from root), or its git mark:
// the file, a folder above it, anything under its name (a folder took its place), what git
// keeps in `.git` of the repository's root `repo` (a commit, a stage), and any path not
// under `root` as written: the root itself stands for "anything may have changed", and a
// path spelled another way can't be judged.
export function touchesFile(changed, root, path, { repo = null } = {}) {
  const slashed = (text) => String(text ?? "").replace(/\\/g, "/");
  const base = slashed(root).replace(/\/+$/, ""), file = `${base}/${path}`;
  const git = repo ? `${slashed(repo).replace(/\/+$/, "")}/.git/` : null;
  return (changed ?? []).some((entry) => {
    const at = slashed(entry).replace(/\/+$/, "");
    if (git && `${at}/`.startsWith(git)) return true;
    if (!at.startsWith(`${base}/`)) return true;
    return at === file || file.startsWith(`${at}/`) || at.startsWith(`${file}/`);
  });
}

// readOf(text) → what readTextFile's answer holds.
//   kind: "gone" (null: no file there), "binary" (a NUL byte) or "text".
//   lock: for text, why the File tab can't edit it: "notUtf8" (U+FFFD in it), "tooLong"
//   (over EDIT_CHARS characters), or null.
export function readOf(text) {
  if (text === null || text === undefined) return { kind: "gone", lock: null };
  if (text.includes("\0")) return { kind: "binary", lock: null };
  if (text.includes("\uFFFD")) return { kind: "text", lock: "notUtf8" };
  return { kind: "text", lock: text.length > EDIT_CHARS ? "tooLong" : null };
}

// readRefusal(error) → what a refused readTextFile means for the screen: "tooLarge" (over
// 1 MiB: Herdr's "Text file exceeds 1 MiB"), else "unreadable" (not a regular file, no
// permission, the machine out of reach).
export function readRefusal(error) {
  return /exceeds 1 MiB/.test(String(error?.message ?? error ?? "")) ? "tooLarge" : "unreadable";
}

// readStep(state, answer) → what a read of the file changes on screen.
//   state: { read, shown, note, unread, dirty }. read: an answer was taken before (until
//   then nothing is shown, so any answer shows). shown: the text last shown (null: there was
//   no file). note: the NOTES key shown in place of the text, or null. unread: why the last
//   read of a file with edits was refused, or null. dirty: there are unsaved edits.
//   answer: { text } (readTextFile's: a string, or null for no file) or { refused }
//   (readRefusal's).
//   → "same" (nothing changes), "text" (take answer.text: show it, or follow it with the
//   edits, diskRead), { note } (say that in place of what was shown: a refused read with no
//   edits) or { unread } (keep the text and its edits, and mark why the disk can't be read).
export function readStep(state, answer) {
  if (answer && "refused" in answer) {
    if (state.dirty) return state.unread === answer.refused ? "same" : { unread: answer.refused };
    const note = NOTES[answer.refused] ?? NOTES.unreadable;
    return state.note === note ? "same" : { note };
  }
  if (state.read && !state.note && !state.unread && answer?.text === state.shown) return "same";
  return "text";
}

// headerMarks({ rev, lock, gone, conflict, unread, unsaved }) → the marks after the File
// tab's file name, in order: "rev" (a commit's file: its short hash) or "lock" (why it is read
// only), alone; else each that holds of "gone" (deleted on disk: the conflict's band says so
// when there is one), "unread" (the disk can't be read now) and "unsaved".
export function headerMarks({ rev = false, lock = false, gone = false, conflict = false, unread = false, unsaved = false } = {}) {
  if (rev) return ["rev"];
  if (lock) return ["lock"];
  return [gone && !conflict && "gone", unread && "unread", unsaved && "unsaved"].filter(Boolean);
}

// keyboardOf({ first, fresh, had }) → whether a body the File tab just made (an editor, the
// rows) takes the keyboard: the copy's first one only when the copy was opened just now
// (`fresh`: not one Herdr made again on a restart), a later one only when the body it
// replaces had the keyboard (`had`), so a reload never takes it from where the person is.
export function keyboardOf({ first, fresh, had }) {
  return Boolean(first ? fresh : had);
}

// saveKey(platform) → { keystroke, label }: the File tab's save key in the window's platform
// (window().platform). Cmd+S on macOS (and a platform not known), Ctrl+S on Windows and Linux:
// the keystroke's "cmd" is the Windows or Super key there.
export function saveKey(platform) {
  return platform === "windows" || platform === "linux" ? { keystroke: "ctrl-s", label: "Ctrl+S" } : { keystroke: "cmd-s", label: "⌘S" };
}

// codeLines(text, { lines, chars }) → { lines: [string], cut }: the text's lines for the rows,
// without their line ends ("\n", or "\r\n": a CRLF file shows no stray mark), and none after
// a final line end. At most `lines` lines (SHOW_LINES) and `chars` characters of text
// (SHOW_CHARS); cut: "lines" or "chars" when the rest is left out, else null.
export function codeLines(text, { lines = SHOW_LINES, chars = SHOW_CHARS } = {}) {
  const out = [];
  let at = 0, used = 0, cut = null;
  while (at < text.length) {
    if (out.length >= lines) { cut = "lines"; break; }
    let end = text.indexOf("\n", at);
    const next = end < 0 ? text.length : end + 1;
    if (end < 0) end = text.length;
    let line = text.slice(at, end > at && text.charCodeAt(end - 1) === 13 && end < text.length ? end - 1 : end);
    if (used + line.length > chars) { line = line.slice(0, Math.max(0, chars - used)); out.push(line); cut = "chars"; break; }
    used += line.length;
    out.push(line);
    at = next;
  }
  return { lines: out, cut };
}

// lineEnds(text) → "crlf" (every line ends in "\r\n"), "lf" (every one in "\n" alone),
// "mixed", or "none" (one line).
export function lineEnds(text) {
  let crlf = false, lf = false;
  for (let at = text.indexOf("\n"); at >= 0; at = text.indexOf("\n", at + 1)) {
    if (at > 0 && text.charCodeAt(at - 1) === 13) crlf = true;
    else lf = true;
    if (crlf && lf) return "mixed";
  }
  return crlf ? "crlf" : lf ? "lf" : "none";
}

// keepLineEnds(original, edited) → the edited text with the line ends of the file it came
// from: a file of "\r\n" lines keeps them (a line typed or pasted in gets one too), a file
// of "\n" lines keeps those. A file that mixes them, or has one line, is written as edited.
// The editor keeps the line ends it was given; what Enter puts in a CRLF file is not known
// (docs/herdr-mod-platform.md), so a save puts the file's own back.
export function keepLineEnds(original, edited) {
  const style = typeof original === "string" ? lineEnds(original) : "none";
  if (style === "crlf") return edited.replace(/\r?\n/g, "\r\n");
  if (style === "lf") return edited.replace(/\r\n/g, "\n");
  return edited;
}

// lineStart(text, line) → where 1-based line `line` starts in `text`, in UTF-16 code units
// (the editor's set_selected_range): its last line's start past the end, 0 before the first.
// Never past text.length: a range outside the text makes the editor throw.
export function lineStart(text, line) {
  let at = 0;
  for (let n = 1; n < line; n++) {
    const end = text.indexOf("\n", at);
    if (end < 0) break;
    at = end + 1;
  }
  return at;
}

// reloadEdit(old, next, cursor) → how the editor takes a new text from disk as one stretch
// replaced, or null when the texts are the same: { start, end } (UTF-16 offsets in `old`) to
// select, the text to put there, and where the cursor goes after. Herdr's editor puts the
// cursor at the start and the view at the top on set_value; a selection moves the view only
// as far as shows its start, so the stretch starts at the cursor when the texts first differ
// at or after it, else at the start of the line where they first differ. It ends after the
// line where they last differ. No edge falls inside a "\r\n" or a surrogate pair, which the
// editor would widen.
//   cursor: it follows its line through a line diff of the two texts (carried): where that
//   line's text is still there, to the same text and column; where the line changed, to the
//   line it became, at the same column cut to that line's length; with the line gone, to the
//   start of the line after. A cursor past the text counts as its end. Past the diff's
//   limits it goes by characters instead: before the first difference it stays, after the
//   last one it moves with the text, and between them it keeps its line and column in the
//   stretch. (Characters alone can't tell lines apart: a line put in below the cursor's line
//   can end with the same characters as that line.)
export function reloadEdit(old, next, cursor) {
  if (old === next) return null;
  const p = commonStart(old, next);
  const s = commonEnd(old, next, Math.min(old.length, next.length) - p);
  const at = Math.max(0, Math.min(cursor, old.length));
  const start = p >= at && !splits(old, at) ? at : p === 0 ? 0 : old.lastIndexOf("\n", p - 1) + 1;
  let end = old.length - s;
  if (end > 0 && old[end - 1] !== "\n") {
    const nl = old.indexOf("\n", end);
    end = nl < 0 ? old.length : nl + 1;
  }
  const text = next.slice(start, next.length - (old.length - end));
  let to = carried(old, next, at, p, s);
  if (to === null) {
    if (at <= p) to = at;
    else if (at >= old.length - s) to = at + next.length - old.length;
    else to = start + sameLine(old.slice(start, at), text);
  }
  if (splits(next, to)) to -= 1;
  return { start, end, text, cursor: to };
}

// Whether offset `i` falls between the two halves of a "\r\n" or of a surrogate pair.
function splits(text, i) {
  if (i <= 0 || i >= text.length) return false;
  const before = text.charCodeAt(i - 1), after = text.charCodeAt(i);
  return (before === 13 && after === 10) || (before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff);
}

// Where the cursor `at` in `old` goes in `next`, following its line, or null when lineWent
// has no answer. p and s: the characters both texts start and end with. The lines before p's
// line, and those that start after old.length - s, are the same in both, so only the lines
// between are read; there the lines both start and end with stay as they are, and lineWent
// looks among the rest. The cursor goes to the same column on the line it went to (cut to
// that line's length, without its line end), or that line's start when its line went.
function carried(old, next, at, p, s) {
  const from = p === 0 ? 0 : old.lastIndexOf("\n", p - 1) + 1;
  const nl = old.indexOf("\n", old.length - s);
  const to = nl < 0 ? old.length : nl + 1, shift = next.length - old.length;
  if (at < from) return at;
  if (nl >= 0 && at >= to) return at + shift;
  const a = old.slice(from, to).split("\n"), b = next.slice(from, to + shift).split("\n");
  let line = 0;
  for (let i = old.indexOf("\n", from); i >= 0 && i < at; i = old.indexOf("\n", i + 1)) line += 1;
  const column = at === 0 ? 0 : at - (old.lastIndexOf("\n", at - 1) + 1);
  let top = 0;
  while (top < a.length && top < b.length && a[top] === b[top]) top += 1;
  let bottom = 0;
  while (bottom < a.length - top && bottom < b.length - top && a[a.length - 1 - bottom] === b[b.length - 1 - bottom]) bottom += 1;
  let went;
  if (line < top) went = { line };
  else if (line >= a.length - bottom) went = { line: line + b.length - a.length };
  else {
    const between = lineWent(a.slice(top, a.length - bottom), b.slice(top, b.length - bottom), line - top);
    if (!between) return null;
    went = { ...between, line: between.line + top };
  }
  if (went.line >= b.length) return to + shift;
  let pos = from;
  for (let i = 0; i < went.line; i++) pos += b[i].length + 1;
  if (went.gone) return pos;
  const target = b[went.line];
  return pos + Math.min(column, target.endsWith("\r") ? target.length - 1 : target.length);
}

// lineWent(a, b, line) → where line `line` of `a` is in `b` (lines without their "\n"):
// { line } where its text is (the only line so written on both sides, else the line diff's
// match), { line, changed: true } for the line it became (the same place among the lines
// that replaced its block), { line, gone: true } for the line after when its block lost it,
// or null when the diff would cost more than its limits.
function lineWent(a, b, line) {
  const text = a[line];
  if (a.indexOf(text) === line && a.lastIndexOf(text) === line) {
    const there = b.indexOf(text);
    if (there >= 0 && b.lastIndexOf(text) === there) return { line: there };
  }
  const runs = sameRuns(a, b);
  if (!runs) return null;
  let x0 = 0, y0 = 0;
  for (const [x, y, length] of [...runs, [a.length, b.length, 0]]) {
    if (line < x) {
      const into = y0 + (line - x0);
      return into < y ? { line: into, changed: true } : { line: y, gone: true };
    }
    if (line < x + length) return { line: y + (line - x) };
    x0 = x + length; y0 = y + length;
  }
  return { line: b.length, gone: true };
}

// The lines `a` and `b` share, as runs [x, y, length] in order (Myers' diff: the fewest lines
// put in and taken out), or null past DIFF_STEPS: the lines read and compared, about 0.5 µs a
// step in the app's engine, so the diff stops within about 40 ms (a text can be 400,000
// characters). The cursor then goes by characters.
const DIFF_STEPS = 80000;
function sameRuns(a, b) {
  if (a.length + b.length > DIFF_STEPS) return null;
  const ids = new Map(), id = (s) => { let v = ids.get(s); if (v === undefined) ids.set(s, v = ids.size); return v; };
  const A = Int32Array.from(a, id), B = Int32Array.from(b, id);
  const n = A.length, m = B.length, off = n + m + 1;
  const v = new Int32Array(2 * off + 2);
  // trace[d]: v for the diagonals -d..d as it was when round d began.
  const trace = [];
  let steps = n + m, end = -1;
  for (let d = 0; d <= n + m && end < 0; d++) {
    trace.push(v.slice(off - d, off + d + 1));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && A[x] === B[y]) { x += 1; y += 1; steps += 1; }
      steps += 1;
      if (steps > DIFF_STEPS) return null;
      v[off + k] = x;
      if (x >= n && y >= m) { end = d; break; }
    }
  }
  if (end < 0) return null;
  const runs = [];
  let x = n, y = m;
  for (let d = end; d > 0; d--) {
    const t = trace[d], at = (k) => t[k + d];
    const k = x - y;
    const down = k === -d || (k !== d && at(k - 1) < at(k + 1));
    const px = at(down ? k + 1 : k - 1), py = px - (down ? k + 1 : k - 1);
    const sx = down ? px : px + 1;
    if (x > sx) runs.push([sx, sx - k, x - sx]);
    x = px; y = py;
  }
  if (x > 0) runs.push([0, 0, x]);
  return runs.reverse();
}

// Where, in `text`, the line and column at the end of `before` are (cut to that line's
// length, without its line end), or text's end when it has fewer lines.
function sameLine(before, text) {
  const line = before.split("\n").length - 1, column = before.length - (before.lastIndexOf("\n") + 1);
  let from = 0;
  for (let n = 0; n < line; n++) {
    const nl = text.indexOf("\n", from);
    if (nl < 0) return text.length;
    from = nl + 1;
  }
  const nl = text.indexOf("\n", from);
  const stop = nl < 0 ? text.length : nl > from && text[nl - 1] === "\r" ? nl - 1 : nl;
  return from + Math.min(column, stop - from);
}

// The length the two texts share at their start, and at their end (at most `room`). Whole
// chunks are compared first: a native comparison is far quicker than one character at a time.
const CHUNK = 4096;
function commonStart(a, b) {
  const n = Math.min(a.length, b.length);
  let i = 0;
  while (i + CHUNK <= n && a.slice(i, i + CHUNK) === b.slice(i, i + CHUNK)) i += CHUNK;
  while (i < n && a.charCodeAt(i) === b.charCodeAt(i)) i += 1;
  return i;
}
function commonEnd(a, b, room) {
  let i = 0;
  while (i + CHUNK <= room && a.slice(a.length - i - CHUNK, a.length - i) === b.slice(b.length - i - CHUNK, b.length - i)) i += CHUNK;
  while (i < room && a.charCodeAt(a.length - 1 - i) === b.charCodeAt(b.length - 1 - i)) i += 1;
  return i;
}

// ---- the File tab's file
//
// doc: { base, raw, gone, conflict, failure }
//   base: the disk's text the edits start from: what a save expects to find there.
//   raw: the editor's text `base` was saved from (a save may change its line ends:
//   keepLineEnds); after a read it is `base` itself.
//   gone: the last read found no file there, and there were no edits.
//   conflict: { disk }: the file on disk changed while there were edits, or a save found it
//   changed (disk: its text now, null when it was deleted). Saving waits for a choice:
//   overwriteOf or discard.
//   failure: { reason, detail? }: why the last save wrote nothing (file-write.js refusalOf).

// opened(text) → the doc of a file just read.
export function opened(text) {
  return { base: text, raw: text, gone: false, conflict: null, failure: null };
}

// dirty(doc, value) → whether the editor's text `value` holds edits not on disk.
export function dirty(doc, value) {
  return typeof value === "string" && value !== doc.base && value !== doc.raw;
}

// diskRead(doc, disk, value) → { doc, load }: a new read of the file (disk: its text, or null
// when it is gone) beside the editor's text `value` (null: no editor yet). load is the text to
// put in the editor, or undefined to leave it.
//   With no edits the file is followed: its new text loads; a deleted file stays shown,
//   marked gone. With edits nothing of them is lost: a disk that changed from `base` is a
//   conflict, and a disk that holds the editor's text leaves nothing unsaved.
export function diskRead(doc, disk, value) {
  if (disk !== null && disk === value) return { doc: opened(disk), load: undefined };
  const same = disk === null ? doc.gone : !doc.gone && disk === doc.base;
  if (same) return { doc: doc.conflict ? { ...doc, conflict: null } : doc, load: undefined };
  if (!dirty(doc, value)) {
    if (disk === null) return { doc: { ...doc, gone: true, conflict: null }, load: undefined };
    return { doc: opened(disk), load: disk };
  }
  return { doc: { ...doc, conflict: { disk } }, load: undefined };
}

// saveOf(doc, value) → { text, expected, value } to write, or null: no edits, or a conflict
// waiting for overwriteOf or discard. text: `value` with the file's line ends; expected: what
// the disk must still hold (null: no file, so the save makes it again).
export function saveOf(doc, value) {
  if (doc.conflict || !dirty(doc, value)) return null;
  return { text: keepLineEnds(doc.base, value), expected: doc.gone ? null : doc.base, value };
}

// overwriteOf(doc, value) → the save that puts the edits over what the conflict found on
// disk (or makes the deleted file again), or null without a conflict. Should the disk have
// changed once more since, that save finds it so: another conflict.
export function overwriteOf(doc, value) {
  if (!doc.conflict) return null;
  return { text: keepLineEnds(doc.base, value), expected: doc.conflict.disk, value };
}

// discard(doc) → { doc, load }: the edits dropped for what the conflict found on disk, or
// null without a conflict or when the file was deleted (nothing to load: overwriteOf makes
// it again).
export function discard(doc) {
  const disk = doc.conflict?.disk;
  if (typeof disk !== "string") return null;
  return { doc: opened(disk), load: disk };
}

// savedAs(doc, save, outcome) → the doc after a write of `save` (saveOf, overwriteOf).
//   outcome: { saved: true }, { saved: false, disk } (the disk didn't hold save.expected:
//   disk is its text now, null when gone) or { saved: false, failure }.
//   Saved, the disk holds save.text. A refused write whose disk already holds save.text is
//   the same. A changed disk is a conflict; a failure keeps every edit and says why.
export function savedAs(doc, save, outcome) {
  if (outcome?.saved || (outcome && "disk" in outcome && outcome.disk === save.text)) {
    return { base: save.text, raw: save.value, gone: false, conflict: null, failure: null };
  }
  if (outcome && "disk" in outcome) return { ...doc, conflict: { disk: outcome.disk }, failure: null };
  return { ...doc, failure: outcome?.failure ?? { reason: "other", detail: "" } };
}
