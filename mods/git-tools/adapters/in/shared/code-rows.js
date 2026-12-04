// The read-only code of the File popup, and of a File tab whose file it can't edit: the
// file's lines as rows of plain elements, numbered and colored by its language
// (diff-syntax.js), only the rows in view drawn (ui.js WindowedList). No EditorState: what a
// released editor held may not come back to the heap every mod shares, and a popup opens and
// closes for each file pressed. The Diff screen (view-diff.js) draws its lines with the same
// parts: expandTabs, stacked, painted and the sizes.
//
// One per screen, made in init with the screen as its host, so a closed screen's rows go with
// the rest of its data (let-go.js empties an object whose host is the screen):
//   this.code = new CodeRows("file-rows", this);
//   this.code.show(text, path)   after each read: the lines (file-edit.js codeLines) and their
//                                paint, made again only when the text changed
//   this.code.render(t, cx)      the rows; their colors are worked out a part per timer turn
//   this.code.act(name)          a scroll by name (SCROLL_KEYS' values) → whether it moved
//   this.code.top()              the 1-based line at the top of the view
//   this.code.scrollToLine(line) the view starting at that line
//   this.code.cut                "lines" | "chars" | null: what show left out

import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { settings } from "herdr";
import { WindowedList } from "./ui.js";
import { oneTimer } from "../logic/later.js";
import { codeLines } from "../logic/file-edit.js";
import { diffSyntax, paintJob, paintSome, KINDS, pieceStart, pieceKind, layers } from "../logic/diff-syntax.js";

export const LINE = 20; // row height
export const SIZE = 12; // text size
// The width of one character in a monospace font at SIZE, near enough for JetBrains Mono
// and Geist Mono (0.6 em). Only the gutter width and sideways scrolling depend on it.
export const CHAR = SIZE * 0.6;
const TAB = 4;
export const STEP = 8; // columns per sideways step

// The keys that scroll a code view, by keystroke: the name act() takes.
export const SCROLL_KEYS = { up: "up", down: "down", pageup: "page-up", pagedown: "page-down", home: "top", end: "end", left: "left", right: "right", space: "page-down", "shift-space": "page-up" };

// The theme color of each kind of text (diff-syntax.js KINDS), as the editor's syntax colors
// are given (view-file.js).
export const SYNTAX = { plain: "foreground", keyword: "ansi5", string: "ansi2", comment: "dim", function: "ansi4", type: "ansi3", number: "ansi1", constant: "ansi6" };

// Tabs become spaces up to the next tab stop: a row is one text run and a raw tab
// character has no width of its own there.
export function expandTabs(text) {
  if (!text.includes("\t")) return text;
  let out = "";
  for (const ch of text) out += ch === "\t" ? " ".repeat(TAB - (out.length % TAB)) : ch;
  return out;
}

// A colored line as one text per color (diff-syntax.js layers), drawn over each other from
// the same place, so every column is where a one-color line has it. Pieces side by side
// don't line up: a line of 60 pieces ends 4 to 5 columns right of where it should (each text
// element's width seems to be rounded up to a whole pixel; not confirmed in the source).
export function stacked(parts, palette) {
  return div().relative().flex_1().min_w(0).whitespace_nowrap().overflow_hidden()
    .children(parts.map((p, n) => (n ? div().absolute().top_0().left_0() : div()).text_color(palette[p.kind]).child(p.text)));
}

// The colored pieces of a line that fall in the columns from..to, side by side, for a line
// layers can't draw: each later piece is a little right of its column (stacked).
export function painted(text, colors, from, to, palette) {
  const out = [];
  for (let k = 0; k < colors.length; k++) {
    const s = Math.max(pieceStart(colors[k]), from);
    if (s >= to) break;
    const e = Math.min(k + 1 < colors.length ? pieceStart(colors[k + 1]) : text.length, to);
    if (e > s) out.push(div().flex_none().text_color(palette[pieceKind(colors[k])]).child(text.slice(s, e)));
  }
  return out;
}

export class CodeRows {
  constructor(id, host) {
    this.id = id;
    this.host = host;
    this.list = new WindowedList(id, { rowHeight: LINE });
    this.text = null; // the text shown, to tell a read that changed nothing
    this.rows = []; this.digits = 1; this.widest = 0; this.cut = null;
    this.left = 0; // columns scrolled sideways
    this.width = 0; this.sideways = 0;
    this.paint = null; // the rows' colors, worked out a part at a time (diff-syntax.js paintJob)
    this.painter = oneTimer();
  }

  show(text, path) {
    if (text === this.text) return;
    this.text = text;
    const { lines, cut } = codeLines(text);
    let widest = 0;
    this.rows = lines.map((line) => {
      const expanded = expandTabs(line);
      if (expanded.length > widest) widest = expanded.length;
      return { kind: "line", text: expanded };
    });
    this.widest = widest; this.cut = cut;
    this.digits = String(Math.max(1, this.rows.length)).length;
    this.left = Math.min(this.left, this.maxLeft());
    this.paint = paintJob(diffSyntax(path), this.rows);
  }

  top() { return this.list.top + 1; }
  scrollToLine(line) { return this.list.scrollTo(Math.max(0, line - 1), this.rows.length); }

  // One part of the paint, in a timer. The rows in view are drawn again once they have
  // their colors; the next part waits for the next turn, so the screen keeps drawing between.
  paintMore(cx) {
    const job = this.paint;
    if (!job || job.done) return;
    const from = job.next, done = paintSome(job);
    const top = this.list.top;
    if (done || (from <= top + this.list.fit + 1 && job.next > top)) cx.notify();
    if (!done) this.painter.after(cx, 0, (cx) => this.paintMore(cx));
  }

  gutter() { return this.digits * CHAR + 22; }
  // Columns of text that fit beside the number column.
  columns() { return Math.max(20, Math.floor((this.width - this.gutter() - 16) / CHAR)); }
  maxLeft() { return Math.max(0, this.widest - this.columns() + 4); }

  slide(columns) {
    const next = Math.max(0, Math.min(this.left + columns, this.maxLeft()));
    if (next === this.left) return false;
    this.left = next;
    return true;
  }

  act(name) {
    const n = this.rows.length, page = Math.max(1, this.list.fit - 1);
    if (name === "up") return this.list.scrollBy(-1, n);
    if (name === "down") return this.list.scrollBy(1, n);
    if (name === "page-up") return this.list.scrollBy(-page, n);
    if (name === "page-down") return this.list.scrollBy(page, n);
    if (name === "top") return this.list.scrollTo(0, n);
    if (name === "end") return this.list.scrollTo(n, n);
    if (name === "left") return this.slide(-STEP);
    if (name === "right") return this.slide(STEP);
    return false;
  }

  renderRow(i, t, look) {
    const text = this.rows[i].text;
    // Only the columns in view are handed over: a 100,000-character line costs the same
    // as a short one, and sideways scrolling is a different slice.
    const to = this.left + look.columns + 8;
    const colors = this.paint?.colors[i];
    const parts = colors ? layers(text, colors, this.left, to) : null;
    return h_flex().h(LINE).w_full().flex_none().items_center()
      .child(div().w(look.gutter).flex_none().pr(12).text_right().text_color(t.dim).child(String(i + 1)))
      .child(parts ? stacked(parts, look.palette)
        : colors ? h_flex().flex_1().min_w(0).whitespace_nowrap().overflow_hidden().children(painted(text, colors, this.left, to, look.palette))
        : div().flex_1().min_w(0).whitespace_nowrap().overflow_hidden().text_color(t.foreground).child(text.slice(this.left, to)));
  }

  render(t, cx) {
    // Nothing may start inside render but a timer: the next part of the paint is one.
    if (this.paint && !this.paint.done && !this.painter.busy()) this.painter.after(cx, 0, (cx) => this.paintMore(cx));
    const look = { gutter: this.gutter(), columns: this.columns(), palette: KINDS.map((kind) => t[SYNTAX[kind]]) };
    // Only the lines are in the terminal's font; notices stay in the interface's.
    return div().id(`${this.id}-body`).size_full().min_h(0).min_w(0).overflow_hidden()
      .font_family(settings().font_family ?? "JetBrains Mono").text_size(SIZE)
      .on_size_change((size, cx) => {
        if (size.width === this.width) return;
        this.width = size.width;
        this.left = Math.min(this.left, this.maxLeft());
        cx.notify();
      })
      // Up and down is the list's own; this takes what a touchpad or shift-wheel sends
      // sideways, and only when the gesture is mostly sideways.
      .on_scroll_wheel((e, cx) => {
        if (Math.abs(e.delta.x) <= Math.abs(e.delta.y)) return;
        this.sideways -= e.delta.x;
        const steps = Math.trunc(this.sideways / CHAR);
        if (!steps) return;
        this.sideways -= steps * CHAR;
        if (this.slide(steps)) cx.notify();
      })
      .child(this.list.render(this.rows.length, (i) => this.renderRow(i, t, look), t));
  }
}
