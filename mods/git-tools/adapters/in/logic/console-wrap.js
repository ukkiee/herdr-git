// The Git console's soft wrap (view-console.js): its rows cut into rows that fit the
// list's width, since the list draws every row at one fixed height. Widths are counted
// in columns of the console's monospace font, never measured: a wide character (CJK,
// fullwidth, emoji) counts two, everything else one. That errs wide for the glyphs a
// fallback font draws, so a cut row ends a little early rather than past the edge, where
// the row's clipping would hide it.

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

// Whether a UTF-16 unit is an East Asian wide or fullwidth character: two columns. A
// character beyond U+FFFF (emoji, rarer CJK) is two units of one column each.
const wide = (c) => c >= 0x1100 && (c <= 0x115f || (c >= 0x2e80 && c <= 0xa4cf && c !== 0x303f) || (c >= 0xa960 && c <= 0xa97f)
  || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe10 && c <= 0xfe19)
  || (c >= 0xfe30 && c <= 0xfe6f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6));
const NON_ASCII = /[\u0080-\uffff]/;

// textColumns(text) → the columns `text` takes.
export function textColumns(text) {
  const s = String(text);
  if (!NON_ASCII.test(s)) return s.length;
  let n = s.length;
  for (let i = 0; i < s.length; i++) if (wide(s.charCodeAt(i))) n++;
  return n;
}

// wrapText(text, cols) → the pieces of `text` in order, each at most `cols` columns: a
// piece ends after the last space that fits, else where the columns run out. A space that
// lands just past a piece's end starts no piece. Always one piece at least ("" for "").
export function wrapText(text, cols) {
  const s = String(text);
  if (cols < 1 || s.length * 2 <= cols) return [s];
  const out = [];
  let at = 0;
  // Plain ASCII, most of what git prints: one column a character, no walk.
  if (!NON_ASCII.test(s)) {
    if (s.length <= cols) return [s];
    while (s.length - at > cols) {
      const space = s.lastIndexOf(" ", at + cols);
      if (space > at) { out.push(s.slice(at, Math.min(space + 1, at + cols))); at = space + 1; }
      else { out.push(s.slice(at, at + cols)); at += cols; }
    }
    if (at < s.length) out.push(s.slice(at));
    return out;
  }
  let used = 0, afterSpace = -1; // afterSpace: the index after the piece's last space
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i), w = c < 0x1100 || !wide(c) ? 1 : 2;
    while (used + w > cols && i > at) {
      if (c === 32) { out.push(s.slice(at, i)); at = i + 1; used = -w; afterSpace = -1; break; }
      let end = afterSpace > at ? afterSpace : i;
      if (end === i && c >= 0xdc00 && c <= 0xdfff && i - 1 > at) end = i - 1; // a pair stays whole
      out.push(s.slice(at, end));
      used = end < i ? textColumns(s.slice(end, i)) : 0;
      at = end; afterSpace = -1;
    }
    used += w;
    if (c === 32 && at <= i) afterSpace = i + 1;
  }
  if (at < s.length) out.push(s.slice(at));
  return out;
}

const fit = (px) => Math.max(NARROWEST, Math.floor(px / COLUMN) - SLACK);

// commandColumns(row, width) → the columns for a command's text in a list `width` px wide:
// what its time and place leave. Its next pieces start under its text.
export const commandColumns = (r, width) => fit(width - 2 * PAD - 2 * GAP - (CLOCK + textColumns(place(r))) * COLUMN);

// outputColumns(width) → the columns for an output line in a list `width` px wide.
export const outputColumns = (width) => fit(width - INDENT - PAD);

// wrapRows(rows, width) → { rows, from }: consoleRows' rows with each command and output
// cut into pieces that fit a list `width` layout px wide, and for each of them the index of
// the row it came from. A command's later pieces are command rows with `more: true`. A
// row that fits is the same object.
export function wrapRows(rows, width) {
  const out = [], from = [], cols = outputColumns(width), byPlace = new Map();
  const forCommand = (r) => {
    const key = `${r.root}\n${r.on}`;
    if (!byPlace.has(key)) byPlace.set(key, commandColumns(r, width));
    return byPlace.get(key);
  };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const pieces = r.kind === "output" ? wrapText(r.text, cols) : r.kind === "command" ? wrapText(r.text, forCommand(r)) : null;
    if (!pieces || pieces.length === 1) { out.push(r); from.push(i); continue; }
    for (let n = 0; n < pieces.length; n++) {
      out.push(r.kind === "output" ? { kind: "output", text: pieces[n] } : { ...r, text: pieces[n], more: n > 0 });
      from.push(i);
    }
  }
  return { rows: out, from };
}

// firstOf(from, row) → the index of the first piece of `row` (or of the first row after it
// that has one) in wrapRows' `from`, which never goes down.
export function firstOf(from, row) {
  let lo = 0, hi = from.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (from[mid] < row) lo = mid + 1; else hi = mid; }
  return lo;
}
