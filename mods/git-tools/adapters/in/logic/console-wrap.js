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

// East Asian wide and fullwidth characters below U+10000: two columns. A character beyond
// U+FFFF (emoji, rarer CJK) is two UTF-16 units, so the length already counts it two.
const WIDE = /[\u1100-\u115f\u2e80-\u303e\u3040-\ua4cf\ua960-\ua97f\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/g;
const NON_ASCII = /[\u0080-\uffff]/;

// textColumns(text) → the columns `text` takes. The wide characters are counted by what
// replace() leaves: in QuickJS that is about ten times faster than a loop over the
// characters, and match() is slower still (it makes a string per match).
export function textColumns(text) {
  const s = String(text);
  return NON_ASCII.test(s) ? 2 * s.length - s.replace(WIDE, "").length : s.length;
}

// wrapText(text, cols) → the pieces of `text` in order, each at most `cols` columns: a
// piece ends after the last space that fits, else where the columns run out. A space that
// lands just past a piece's end starts no piece. Always one piece at least ("" for "").
export function wrapText(text, cols) {
  const s = String(text);
  if (cols < 1 || s.length * 2 <= cols) return [s];
  const plain = !NON_ASCII.test(s);
  let rest = plain ? s.length : textColumns(s);
  if (rest <= cols) return [s];
  const out = [];
  let at = 0;
  while (rest > cols) {
    // The most characters from `at` that fit: cols of them, fewer for each wide one. Each
    // try drops at least half the excess, so a few tries find it.
    let end = Math.min(s.length, at + cols);
    if (!plain) {
      let over = textColumns(s.slice(at, end)) - cols;
      while (over > 0) { end -= Math.ceil(over / 2); over = textColumns(s.slice(at, end)) - cols; }
      if (end <= at) end = at + 1;
      const high = s.charCodeAt(end - 1);
      if (high >= 0xd800 && high <= 0xdbff) end += end - 1 > at ? -1 : 1; // a pair stays whole
    }
    let next;
    if (s.charCodeAt(end) === 32) { out.push(s.slice(at, end)); next = end + 1; }
    else {
      const space = s.lastIndexOf(" ", end - 1);
      next = space > at ? space + 1 : end;
      out.push(s.slice(at, next));
    }
    rest -= plain ? next - at : textColumns(s.slice(at, next));
    at = next;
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

// Characters cut in one part of a wrap (wrapSome): a part runs in one timer turn of the app,
// which draws nothing meanwhile. Each row also counts ROW_COST.
export const SLICE = 16000;
const ROW_COST = 16;

// wrapJob(rows, width) → a wrap of consoleRows' rows for a list `width` layout px wide, cut a
// part at a time by wrapSome. Every field is a plain value, an array or a Map, so let-go.js
// empties a closed screen's wrap. shown: the rows cut so far; from[k]: the index in `rows` of
// the row shown[k] came from, which never goes down. done: every row is cut.
export function wrapJob(rows, width) {
  return { rows, width, cols: outputColumns(width), byPlace: new Map(), next: 0, shown: [], from: [], done: rows.length === 0 };
}

// wrapSome(job, budget) → true once every row is cut. Cuts the next rows in order until about
// budget characters were read (whole rows). Each command and output becomes pieces that fit;
// a command's later pieces are command rows with `more: true`. A row that fits is the same
// object.
export function wrapSome(job, budget = SLICE) {
  if (job.done) return true;
  const { rows, shown, from, byPlace } = job;
  let i = job.next, spent = 0;
  while (i < rows.length && spent < budget) {
    const r = rows[i];
    let pieces = null;
    if (r.kind === "output") pieces = wrapText(r.text, job.cols);
    else if (r.kind === "command") {
      const key = `${r.root}\n${r.on}`;
      if (!byPlace.has(key)) byPlace.set(key, commandColumns(r, job.width));
      pieces = wrapText(r.text, byPlace.get(key));
    }
    spent += (pieces ? r.text.length : 0) + ROW_COST;
    if (!pieces || pieces.length === 1) { shown.push(r); from.push(i); }
    else {
      for (let n = 0; n < pieces.length; n++) {
        shown.push(r.kind === "output" ? { kind: "output", text: pieces[n] } : { ...r, text: pieces[n], more: n > 0 });
        from.push(i);
      }
    }
    i++;
  }
  job.next = i;
  if (i >= rows.length) job.done = true;
  return job.done;
}

// wrapRows(rows, width) → { rows, from }: a whole wrap at once (wrapJob's shown and from).
export function wrapRows(rows, width) {
  const job = wrapJob(rows, width);
  wrapSome(job, Infinity);
  return { rows: job.shown, from: job.from };
}

// firstOf(from, row) → the index of the first piece of `row` (or of the first row after it
// that has one) in wrapRows' `from`, which never goes down.
export function firstOf(from, row) {
  let lo = 0, hi = from.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (from[mid] < row) lo = mid + 1; else hi = mid; }
  return lo;
}
