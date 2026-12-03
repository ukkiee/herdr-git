// The Git console's soft wrap (view-console.js): its rows cut into rows that fit the
// list's width, since the list draws every row at one fixed height. Widths are counted
// in columns of the console's monospace font, never measured: a wide character (CJK,
// fullwidth, an emoji drawn as a picture) counts two, everything else one. That errs wide
// for the CJK glyphs a fallback font draws, so a cut row ends a little early rather than
// past the edge, where the row's clipping would hide it. The macOS emoji font draws an emoji
// about 2.2 columns wide, so a row of many can still lose its end. A combining mark or a
// joined emoji counts a column of its own though it draws none: errs wide too.

// The layout of a console row, in layout px, shared with view-console.js's drawRow.
export const TEXT_SIZE = 12;
// One column of a monospace font at TEXT_SIZE: 0.6 em, as the default font and most others have.
export const COLUMN = TEXT_SIZE * 0.6;
export const PAD = 10; // a row's padding, left and right
export const INDENT = 26; // where an output row's text starts
export const GAP = 6; // between a command's time, place and text
const CLOCK = 8; // columns of a command's time, hh:mm:ss
const SLACK = 1; // columns left free at a row's end for fonts a little wider than 0.6 em
const NARROWEST = 8; // columns a row keeps however narrow the list

const repoName = (root) => String(root ?? "").replace(/[\\/]+$/, "").split(/[\\/]/).pop() || String(root ?? "");

// place(row) → a command row's "[repository (machine)]".
export const place = (r) => `[${repoName(r.root)}${r.on ? ` (${r.on})` : ""}]`;

// Two columns below U+10000: East Asian wide and fullwidth characters, and the emoji drawn
// as pictures there (East Asian Width W: ⌚ ✅ ❌ ⭐ ⚡ ✨ ☕ and the like; a commit subject's
// gitmoji are often these). A character beyond U+FFFF (most emoji, rarer CJK) is two UTF-16
// units, so the length already counts it two.
const WIDE = /[\u1100-\u115f\u231a\u231b\u23e9-\u23ec\u23f0\u23f3\u25fd\u25fe\u2614\u2615\u2648-\u2653\u267f\u2693\u26a1\u26aa\u26ab\u26bd\u26be\u26c4\u26c5\u26ce\u26d4\u26ea\u26f2\u26f3\u26f5\u26fa\u26fd\u2705\u270a\u270b\u2728\u274c\u274e\u2753-\u2755\u2757\u2795-\u2797\u27b0\u27bf\u2b1b\u2b1c\u2b50\u2b55\u2e80-\u303e\u3040-\ua4cf\ua960-\ua97f\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/g;
const NON_ASCII = /[\u0080-\uffff]/;

// textColumns(text) → the columns `text` takes. The wide characters are counted by what
// replace() leaves: in QuickJS that is about ten times faster than a loop over the
// characters, and match() is slower still (it makes a string per match).
export function textColumns(text) {
  const s = String(text);
  return NON_ASCII.test(s) ? 2 * s.length - s.replace(WIDE, "").length : s.length;
}

// What draws as one with the character before it, so a cut never falls before it: a mark
// (Unicode category M: combining marks, a kana's voiced mark, an Indic vowel sign, variation
// selectors), a Hangul vowel or final consonant written apart from its syllable (NFD, as
// macOS may name files), a zero width joiner or non-joiner (and the character after a
// joiner), emoji skin tones, tag characters, and the second of two regional indicators (a
// flag). Each piece is a text of its own: a mark cut off draws alone. Grapheme rules in full
// need Intl.Segmenter, which QuickJS lacks.
const JOINS = /\p{M}|[\u1160-\u11ff\ud7b0-\ud7ff]|\u200c|\u200d|[\u{1f3fb}-\u{1f3ff}]|[\u{e0020}-\u{e007f}]/uy;
const FLAG = /\ud83c[\udde6-\uddff]/y;
const at = (re, s, i) => { re.lastIndex = i; return re.test(s); };
// Whether a drawn character starts at i of s (0 and the end always do).
function starts(s, i) {
  if (i <= 0 || i >= s.length) return true;
  const c = s.charCodeAt(i);
  if (c >= 0xdc00 && c <= 0xdfff) return false; // the second half of a pair
  if (s.charCodeAt(i - 1) === 0x200d || at(JOINS, s, i)) return false;
  if (!at(FLAG, s, i)) return true;
  // Regional indicators pair up from the first of a run: an odd count before this one makes it a second.
  let before = 0;
  for (let j = i - 2; j >= 0 && at(FLAG, s, j); j -= 2) before++;
  return before % 2 === 0;
}
// cut moved back to where a drawn character starts, after from; with none there (a character
// longer than the piece), on past that character's end.
function boundary(s, from, cut) {
  let back = cut;
  while (back > from && !starts(s, back)) back--;
  if (back > from) return back;
  let on = cut;
  while (!starts(s, on)) on++;
  return on;
}

// lastSpace(s, from, end) → the index of the last space in [from, end), or -1. Only that
// stretch is searched: lastIndexOf alone would read back to the line's start for every piece
// of a long line without spaces.
export function lastSpace(s, from, end) {
  const i = s.slice(from, end).lastIndexOf(" ");
  return i < 0 ? -1 : from + i;
}

// cutText(text, cols) → where each piece of `text` starts and ends ({ starts, ends }), each
// at most `cols` columns, or null when the whole fits in one. A piece ends after the last
// space that fits, else where the columns run out, never inside a drawn character (a pair, a
// mark on its letter, a joined emoji), so a piece holds one character at least. A space that
// lands just past a piece's end starts no piece.
export function cutText(text, cols) {
  const s = String(text);
  if (cols < 1 || s.length * 2 <= cols) return null;
  const plain = !NON_ASCII.test(s);
  let rest = plain ? s.length : textColumns(s);
  if (rest <= cols) return null;
  const begins = [], ends = [];
  let from = 0;
  while (rest > cols) {
    // The most characters from `from` that fit: cols of them, fewer for each wide one. Each
    // try drops at least half the excess, so a few tries find it.
    let end = Math.min(s.length, from + cols);
    if (!plain) {
      let over = textColumns(s.slice(from, end)) - cols;
      while (over > 0) { end -= Math.ceil(over / 2); over = textColumns(s.slice(from, end)) - cols; }
      if (end <= from) end = from + 1;
      end = boundary(s, from, end);
    }
    let next;
    if (s.charCodeAt(end) === 32 && (plain || starts(s, end + 1))) { begins.push(from); ends.push(end); next = end + 1; }
    else {
      const space = lastSpace(s, from + 1, end);
      next = space > from ? space + 1 : end;
      if (!plain && next !== end) next = boundary(s, from, next);
      begins.push(from); ends.push(next);
    }
    rest -= plain ? next - from : textColumns(s.slice(from, next));
    from = next;
  }
  if (from < s.length) { begins.push(from); ends.push(s.length); }
  return { starts: begins, ends };
}

// wrapText(text, cols) → cutText's pieces of `text` in order. Always one piece at least ("" for "").
export function wrapText(text, cols) {
  const s = String(text), cut = cutText(s, cols);
  return cut ? cut.starts.map((from, k) => s.slice(from, cut.ends[k])) : [s];
}

const fit = (px) => Math.max(NARROWEST, Math.floor(px / COLUMN) - SLACK);

// commandColumns(row, width) → the columns for a command's text in a list `width` px wide:
// what its time and place leave. Its next pieces start under its text. null when they leave
// fewer than NARROWEST (a long repository name and machine in a narrow list): the time and
// place then take a row of their own, and the text goes under them on rows cut to
// outputColumns(width).
export function commandColumns(r, width) {
  const cols = Math.floor((width - 2 * PAD - 2 * GAP - (CLOCK + textColumns(place(r))) * COLUMN) / COLUMN) - SLACK;
  return cols >= NARROWEST ? cols : null;
}

// outputColumns(width) → the columns for an output line in a list `width` px wide.
export const outputColumns = (width) => fit(width - INDENT - PAD);

// What one part of a wrap costs at most (wrapSome): about SLICE characters cut, each row
// shown counting ROW_COST more.
export const SLICE = 16000;
export const ROW_COST = 16;

// wrapJob(rows, width, ...earlier) → a wrap of consoleRows' rows for a list `width` layout px
// wide, cut a part at a time by wrapSome. earlier: wraps made before, done or under way. The
// first of the same width that holds rows these have too (the log read again) gives the
// pieces it cut of them (carry), so only the others are cut. Every field is a plain value,
// an array or a Map, so let-go.js empties a closed screen's wrap.
//   shown: the rows cut so far. from[k] - shift: the index in `rows` of the row shown[k] came
//   from (rowOf), which never goes down; a wrap given pieces moved up keeps their from and
//   a larger shift, so they are copied whole. at[k]: where in that row's text shown[k]
//   starts (-1: a command's own row of time and place). next: the first row not cut yet.
//   done: every row is cut. spent: what the last part cost. cutChars: the characters this
//   wrap cut, not given.
export function wrapJob(rows, width, ...earlier) {
  const job = { rows, width, cols: outputColumns(width), byPlace: new Map(), next: 0, shown: [], from: [], at: [], shift: 0, spent: 0, cutChars: 0, done: false };
  for (const w of earlier) if (w && w.width === width && carry(job, w)) break;
  job.done = job.next >= rows.length;
  return job;
}

// Gives a new job the pieces w cut of the rows both have → whether it gave any. A log read
// again only grew at its end, or lost its oldest records (it keeps at most 512 KiB), whole:
// so the first record of the job's rows is found in w by its id, and every row w cut from
// there must read the same where it moved to. Each is compared: a log edited by hand (a token
// taken out of a line) keeps its records' ids, and a piece of the old text would show on. The rows before that record (the day row a trimmed log
// starts with) are cut here. Shown whole again after a Clear All, the log starts with a
// record w never had, and nothing is given.
function carry(job, w) {
  const { rows } = job, first = rows.findIndex((r) => r.id !== undefined);
  if (first < 0 || !w.next) return false;
  let was = -1;
  for (let k = 0; k < w.next; k++) if (w.rows[k].id === rows[first].id) { was = k; break; }
  const moved = was - first, last = w.next - 1;
  if (was < 0 || last - moved >= rows.length) return false;
  for (let k = was; k <= last; k++) if (!sameRow(w.rows[k], rows[k - moved])) return false;
  job.shift = w.shift + moved;
  for (let i = 0; i < first; i++) cutRow(job, i);
  const k = firstOf(w, was);
  job.shown = job.shown.concat(w.shown.slice(k)); job.from = job.from.concat(w.from.slice(k)); job.at = job.at.concat(w.at.slice(k));
  job.next = w.next - moved;
  return true;
}
const sameRow = (a, b) => a === b || (a?.kind === b?.kind && a.id === b.id && a.at === b.at && a.text === b.text && a.code === b.code && a.chars === b.chars);

function put(job, row, i, k) { job.shown.push(row); job.from.push(i + job.shift); job.at.push(k); job.spent += ROW_COST; }

// Cuts row i into the pieces that fit: a command's later pieces are command rows with
// `more: true` (and `alone: true` under a time and place on a row of their own). A row that
// fits is the same object.
function cutRow(job, i) {
  const r = job.rows[i];
  let cols;
  if (r.kind === "output") cols = job.cols;
  else if (r.kind === "command") {
    const key = `${r.root}\n${r.on}`;
    if (!job.byPlace.has(key)) job.byPlace.set(key, commandColumns(r, job.width));
    cols = job.byPlace.get(key);
  }
  if (cols === undefined) { put(job, r, i, 0); return; }
  const alone = cols === null;
  if (alone) put(job, { ...r, text: "" }, i, -1);
  const text = String(r.text), cut = cutText(text, alone ? job.cols : cols);
  job.cutChars += text.length;
  job.spent += text.length;
  if (!cut) { put(job, alone ? { ...r, more: true, alone } : r, i, 0); return; }
  for (let n = 0; n < cut.starts.length; n++) {
    const piece = text.slice(cut.starts[n], cut.ends[n]);
    put(job, r.kind === "output" ? { kind: "output", text: piece } : { ...r, text: piece, more: alone || n > 0, alone }, i, cut.starts[n]);
  }
}

// wrapSome(job, budget) → true once every row is cut. Cuts the next rows in order until about
// budget was spent (whole rows): the characters cut, and ROW_COST for each row shown.
export function wrapSome(job, budget = SLICE) {
  if (job.done) return true;
  job.spent = 0;
  while (job.next < job.rows.length && job.spent < budget) cutRow(job, job.next++);
  if (job.next >= job.rows.length) job.done = true;
  return job.done;
}

// A timer turn of the app draws nothing meanwhile: a wrap is cut a turn at a time, parts
// until TURN ms have passed (one part at least). Each part is SLICE at most, so a turn ends
// within TURN and a part.
export const TURN = 8;

// wrapTurn(job, now?) → true once every row is cut: one turn of parts.
export function wrapTurn(job, now = Date.now) {
  const began = now();
  while (!wrapSome(job)) if (now() - began >= TURN) return false;
  return true;
}

// wrapRows(rows, width) → { rows, from, at, shift: 0 }: a whole wrap at once (wrapJob's).
export function wrapRows(rows, width) {
  const job = wrapJob(rows, width);
  wrapSome(job, Infinity);
  return { rows: job.shown, from: job.from, at: job.at, shift: 0 };
}

// recordAt(rows, i) → where row i of consoleRows' rows is: [the id of the command at or before
// it, how many rows after that command it is], or [null, i] before the first command. A
// record's rows are the same in every read, whatever came and went before it.
export function recordAt(rows, i) {
  for (let j = Math.min(i, rows.length - 1); j >= 0; j--) if (rows[j].kind === "command") return [rows[j].id, i - j];
  return [null, i];
}

// rowAtRecord(rows, [id, n]) → the index in `rows` of that place (recordAt), or -1 when its
// record isn't among them.
export function rowAtRecord(rows, [id, n]) {
  if (id === null) return n < rows.length ? n : -1;
  const j = rows.findIndex((r) => r.kind === "command" && r.id === id);
  return j < 0 || j + n >= rows.length ? -1 : j + n;
}

// rowOf(wrap, k) → the index in the wrap's rows of the row its piece k came from.
export const rowOf = (w, k) => w.from[k] - w.shift;

// firstOf(wrap, row) → the index of the first piece of `row` (or of the first row after it
// that has one).
export function firstOf(w, row) {
  const { from } = w, at = row + w.shift;
  let lo = 0, hi = from.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (from[mid] < at) lo = mid + 1; else hi = mid; }
  return lo;
}

// pieceAt(wrap, row, offset) → the index of the piece of `row` holding the character at
// `offset` of its text (else of the first row after it): a row read part way down stays at
// the top when the wrap changes. offset -1: a command's own row of time and place.
export function pieceAt(w, row, offset) {
  const own = row + w.shift;
  let k = firstOf(w, row);
  while (k + 1 < w.from.length && w.from[k + 1] === own && w.at[k + 1] <= offset) k++;
  return k;
}
