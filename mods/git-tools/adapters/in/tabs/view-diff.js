// Diff: one file's unified diff, drawn line by line, in a Diff popup, a pane or a Diff tab.
// The platform has no diff viewer and its Editor can't color a line's background, so each
// line is a row of plain elements (no side-by-side view). A line's text is colored by the
// file's language (diff-syntax.js): the colors are worked out after each read, a part per
// timer turn, and a line not worked out yet is drawn in one color.
//
// openDiff shows it in a Diff popup over the window (diff-popup.js). The popup's header
// moves it: Keep Beside into a pane right of the pane that had the focus, Open in New Tab
// into a tab of its own. Each is a copy of its own that reads the diff again. A dialog
// opens a tab directly.
//
// props: { view: "diff", root, on, path, commit, status, oldPath } (see openDiff), and the
// popup's anchor and lang (diff-popup.js), a split pane's beside (focus-repo.js), a tab's
// tabName (ui.js newTab). A pane's and a tab's are saved with it, so it reads its diff again
// after a restart.
//
// A working file's diff follows the file: it is read again when a folder watch reports a
// change that can touch it (this computer only), every POLL, and after a git write
// another copy announced. A commit's diff never changes and is read once.
//
// Commands (`git-tools.<name>`, for keys and scripts; the same as the keys while the tab
// has the keyboard): refresh, diff-up, diff-down, diff-page-up, diff-page-down, diff-top,
// diff-end, diff-left, diff-right.

import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, theme, settings, panes } from "herdr";
import { openTab, openDiffPopup, splitPane, close, watchSettled, notice, skeleton, skeletonSize, iconButton, errorStrip, spacer, fileGlyph, darkLook, WindowedList, notify, readFailure, shownOnce, reworded } from "../shared/ui.js";
import { oneTimer, spawnOrUndo } from "../logic/later.js";
import { popupExits } from "../logic/diff-popup.js";
import { makeGit } from "../../out/git.js";
import { readDiff, touchesDiff, MAX_ROWS, MAX_CHARS } from "../../../core/app/git-diff.js";
import { rowColor } from "../logic/diff-colors.js";
import { diffSyntax, paintJob, paintSome, KINDS, pieceStart, pieceKind, layers } from "../logic/diff-syntax.js";

// openDiff({ root, on, path, commit?, status?, oldPath? }, { tab? })
//   Opens the file's diff in a Diff popup over the window, or with tab: true a Diff tab in
//   the shown space, titled with the file's name (a dialog's: a popup over a dialog isn't
//   known to work).
//   root: repository root. on: the machine git runs on (null: this computer).
//   path: the file, relative to root.
//   commit: omitted or null → the working file against HEAD;
//           a commit hash → that commit against its first parent.
//   status: optional hint for a working file ("modified" | "added" | "deleted" |
//           "conflict" | "unversioned"), as git-status.js reports it.
//   oldPath: for a file the commit renamed, the path it had before (git-show.js `from`):
//           the diff is then against that file.
//   A pane's or a tab's props are saved with it, so everything here is plain JSON.
export function openDiff({ root, on = null, path, commit = null, status = null, oldPath = null }, { tab = false } = {}) {
  const props = { root, on, path, commit, status, oldPath };
  if (tab) openTab("diff", props, path.split("/").pop());
  else openDiffPopup("diff", props);
}

// How often a working file's diff is read again without a watch saying so: a space on
// another machine has no watch at all, and a watch can miss things.
const POLL = 10000;
// ms: a first read still unanswered then is made again once.
const FIRST_LOOK = 6000;

const LINE = 20; // row height
const SIZE = 12; // text size
// The width of one character in a monospace font at SIZE, near enough for JetBrains Mono
// and Geist Mono (0.6 em). Only the gutter width and sideways scrolling depend on it.
const CHAR = SIZE * 0.6;
const TAB = 4;
const STEP = 8; // columns per sideways step

// Tabs become spaces up to the next tab stop: a row is one text run and a raw tab
// character has no width of its own there.
function expandTabs(text) {
  if (!text.includes("\t")) return text;
  let out = "";
  for (const ch of text) out += ch === "\t" ? " ".repeat(TAB - (out.length % TAB)) : ch;
  return out;
}

// Added lines are blue and deleted lines red: red-green color blindness can't tell red and
// green rows apart. Blue here means added only; file lists keep blue for modified. The rows
// are deep shades of these hues (diff-colors.js), the signs and numbers the colors themselves.
const ADD = "ansi4";
const DEL = "ansi1";

// The theme color of each kind of text, as the Files panel's preview colors code.
const SYNTAX = { plain: "foreground", keyword: "ansi5", string: "ansi2", comment: "dim", function: "ansi4", type: "ansi3", number: "ansi1", constant: "ansi6" };

// A colored line as one text per color (diff-syntax.js layers), drawn over each other from
// the same place, so every column is where a one-color line has it. Pieces side by side
// don't line up: a line of 60 pieces ends 4 to 5 columns right of where it should (each text
// element's width seems to be rounded up to a whole pixel; not confirmed in the source).
function stacked(parts, palette) {
  return div().relative().flex_1().min_w(0).whitespace_nowrap().overflow_hidden()
    .children(parts.map((p, n) => (n ? div().absolute().top_0().left_0() : div()).text_color(palette[p.kind]).child(p.text)));
}

// The colored pieces of a line that fall in the columns from..to, side by side, for a line
// layers can't draw: each later piece is a little right of its column (stacked).
function painted(text, colors, from, to, palette) {
  const out = [];
  for (let k = 0; k < colors.length; k++) {
    const s = Math.max(pieceStart(colors[k]), from);
    if (s >= to) break;
    const e = Math.min(k + 1 < colors.length ? pieceStart(colors[k + 1]) : text.length, to);
    if (e > s) out.push(div().flex_none().text_color(palette[pieceKind(colors[k])]).child(text.slice(s, e)));
  }
  return out;
}

// Two reads that gave the same lines: their colors are the same too.
function sameRows(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i].kind !== b[i].kind || a[i].text !== b[i].text) return false;
  return true;
}

// 5000 → "5,000". Written out: toLocaleString doesn't group digits in the app's runtime.
const count = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

export default class DiffView {
  init(p, cx) {
    this.root = p.root ?? null; this.on = p.on ?? null;
    this.path = p.path ?? ""; this.commit = p.commit ?? null; this.status = p.status ?? null;
    this.oldPath = p.oldPath ?? null;
    this.result = null; // the last diff read
    this.rows = []; this.adds = 0; this.dels = 0; this.digits = 1; this.widest = 0;
    this.sides = 2; this.olds = true; this.news = true;
    this.error = null;
    this.left = 0; // columns scrolled sideways
    this.width = 0; this.sideways = 0;
    this.list = new WindowedList("diff-rows", { rowHeight: LINE });
    this.handle = cx.focus_handle();
    // drawn: render ran since the last wake. stale: a wake came while it hadn't.
    this.drawn = false; this.stale = false;
    this.waking = oneTimer(); // render's read for a tab shown again, in a timer
    this.paint = null; // the rows' colors, worked out a part at a time (diff-syntax.js paintJob)
    this.painter = oneTimer(); // the next part of the paint
    this.watcher = null; // the folder watch while the tab is shown (watch)
    // In a Diff popup: its overlay id, its anchor (null: no Keep Beside), and the props it
    // moves with. Null in a pane or a tab.
    this.overlay = p.overlay ?? null; this.anchor = p.anchor ?? null;
    this.opened = this.overlay ? p : null;
    this.exits = null;
    // The popup's Keep Beside and Open in New Tab close it in the same click that opens
    // this copy. A new copy's first read started directly in init went unanswered when one
    // press closed a popup and opened another, and when one command closed a tab of this
    // mod and opened another, while one started from a timer answered
    // (docs/herdr-mod-platform.md). This move is the same shape, though untested for that
    // gap, so the first read starts from a timer. Should it still get no answer, once, a
    // little later, it reads again beside it. A first read that is only slow (past
    // FIRST_LOOK on a large repository or another machine) then runs alongside the second:
    // both only read, each draws its diff as it lands and the one that lands last stays, so
    // a working file can show the older of the two until the next read (the watch, POLL).
    cx.timer.after(0, (cx) => { if (this.closed) return; this.load(cx); cx.notify(); });
    cx.timer.after(FIRST_LOOK, (cx) => { if (!this.result && !this.closed) { this.loading = false; this.load(cx); } });
    this.follow(cx);
    // A popup takes the keyboard: the arrows and page keys scroll it at once.
    if (this.overlay) this.handle.focus();
  }

  // ---- reading

  // The language changed (main.js): a failure the tab worded is worded again (ui.js reworded).
  spoke() { this.error = reworded(this.error, this.t); }

  // A closed copy neither reads nor keeps what lands after: letGo emptied it (main.js close).
  load(cx) {
    if (this.closed) return;
    if (this.loading) { this.again = true; return; }
    // error: prepared where it comes in (ui.js readFailure); spoke words ours again.
    if (!this.root || !this.path) { this.result = { ok: false }; this.error = readFailure(this.t, { msg: { key: "dialogs.diff.noFileTab" } }); return; }
    this.loading = true; this.again = false;
    spawnOrUndo(cx, () => { this.loading = false; }, async (cx) => {
      try {
        const r = await readDiff(makeGit(exec, this.on, { wait: this.wait }), this.root, { path: this.path, commit: this.commit, status: this.status, oldPath: this.oldPath });
        if (this.closed) return;
        // A failed read keeps the diff that was read before; git's words go in the strip.
        if (r.ok || !this.result?.ok) this.apply(r);
        this.error = r.ok || !r.err ? null : readFailure(this.t, r);
      } catch (error) {
        this.error = shownOnce(String(error?.message ?? error), this.t);
        this.result ??= { ok: false };
      } finally {
        this.loading = false;
        if (this.again) this.load(cx);
        cx.notify();
      }
    });
  }

  // Keeps a working file's diff up to date. The timer goes on while the tab is hidden (a
  // copy stays alive behind another tab), so it only wakes it.
  follow(cx) {
    if (this.commit || !this.root || !this.path) return;
    cx.timer.every(POLL, (cx) => this.wake(cx));
    this.watch(cx);
  }

  // Only this computer's folders can be watched. Reads don't write under .git (git-port.js
  // READ), so reading the diff never wakes its own watch. A tab nobody looks at doesn't
  // watch: its first wake while hidden stops the watch (wake), and the read when it is
  // drawn again starts it again.
  watch(cx) {
    if (this.on || this.commit || !this.root || !this.path || this.watcher || this.closed) return;
    const mine = this.watcher = { handle: null };
    mine.handle = watchSettled(this.root, {
      live: () => !this.closed, settle: 0,
      wakes: (changed) => touchesDiff(changed, this.root, this.path), wake: (cx) => this.wake(cx),
      // The folder can't be watched (too large on Linux, gone, or the host refused it): the
      // timer still reads, and the next read tries the watch again, as the Commit panel does.
      failed: () => { if (this.watcher === mine) this.watcher = null; },
    }, cx);
  }

  unwatch() {
    const mine = this.watcher;
    this.watcher = null;
    mine?.handle?.stop();
  }

  // Reads again, but only a tab that was drawn since its last wake: every read ends in a
  // redraw, so a tab on screen is drawn again and the next wake reads; a tab nobody looks
  // at stays stale at no cost and reads when it is next drawn (render).
  wake(cx) {
    if (!this.drawn) { this.stale = true; this.unwatch(); return; }
    this.drawn = false; this.stale = false;
    this.load(cx);
    this.watch(cx);
  }

  close() { this.closed = true; this.unwatch(); }

  // The Diff popup's ways out (diff-popup.js), right of Refresh: Keep Beside only with an
  // anchor, Open in New Tab, ×.
  popupButtons(t) {
    // One set for as long as the popup is open: it ignores the second click of a double-click
    // once the first has moved the diff or closed the popup.
    const exits = () => (this.exits ??= popupExits({ props: this.opened, panes, split: splitPane, openTab, notify: (n) => notify(n, this.t), close: () => close(this.overlay), t: this.t }));
    return [
      ...(this.anchor ? [iconButton("diff-beside", "beside", t, { title: this.t("dialogs.diff.keepBeside"), onClick: () => { exits().keepBeside(); } })] : []),
      iconButton("diff-new-tab", "new-tab", t, { title: this.t("dialogs.diff.newTab"), onClick: () => { exits().toTab(); } }),
      iconButton("diff-close", "x", t, { title: this.t("ui.close"), onClick: () => { exits().close(); } }),
    ];
  }

  // Everything render needs is worked out here, once per read.
  apply(r) {
    this.result = r;
    const before = this.rows;
    let adds = 0, dels = 0, last = 1, widest = 0, olds = false, news = false;
    this.rows = r.rows.map((row) => {
      if (row.kind === "add") adds++;
      else if (row.kind === "del") dels++;
      last = Math.max(last, row.old ?? 0, row.new ?? 0);
      olds ||= row.old !== null; news ||= row.new !== null;
      const text = expandTabs(row.text);
      if (row.kind !== "hunk") widest = Math.max(widest, text.length);
      return { kind: row.kind, old: row.old, new: row.new, text };
    });
    this.adds = adds; this.dels = dels; this.widest = widest;
    this.digits = String(last).length;
    // A side with no lines at all (a new file's old side, a deleted file's new side)
    // gets no number column.
    this.sides = (olds ? 1 : 0) + (news ? 1 : 0);
    this.olds = olds; this.news = news;
    this.left = Math.min(this.left, this.maxLeft());
    // A working file is read again every POLL: the same lines keep the colors they have.
    if (!this.paint || !sameRows(before, this.rows)) this.paint = paintJob(diffSyntax(this.path), this.rows);
  }

  // One part of the paint, in a timer. The lines in view are drawn again once they have
  // their colors; the next part waits for the next turn, so the screen keeps drawing between.
  paintMore(cx) {
    const job = this.paint;
    if (!job || job.done || this.closed) return;
    const from = job.next, done = paintSome(job);
    const top = this.list.top;
    if (done || (from <= top + this.list.fit + 1 && job.next > top)) cx.notify();
    if (!done) this.painter.after(cx, 0, (cx) => this.paintMore(cx));
  }

  // ---- scrolling

  gutter() { return this.digits * CHAR + 14; }
  // Columns of text that fit beside the two number columns and the sign.
  columns() { return Math.max(20, Math.floor((this.width - this.sides * this.gutter() - 30) / CHAR)); }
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

  command(name, cx) {
    if (name === "refresh") this.load(cx);
    else if (name === "focus") this.handle.focus();
    else if (name.startsWith("diff-")) this.act(name.slice(5));
  }

  // A git write somewhere else (a commit, a rollback) changes what a working file's diff
  // is. A commit's own diff never changes.
  event(e, cx) {
    if (e.type === "changed" && !this.commit && (!e.root || e.root === this.root)) this.load(cx);
  }

  // ---- drawing

  renderRow(i, t, look) {
    const r = this.rows[i];
    if (r.kind === "hunk") {
      return h_flex().h(LINE).w_full().flex_none().items_center().px(10).bg(t.raised).text_color(t.dim)
        .child(div().min_w(0).whitespace_nowrap().overflow_hidden().child(r.text));
    }
    const mark = r.kind === "add" ? t[ADD] : r.kind === "del" ? t[DEL] : t.dim;
    const number = (n) => div().w(look.gutter).flex_none().pr(6).text_right().text_color(mark).child(n === null ? "" : String(n));
    // Only the columns in view are handed over: a 100,000-character line costs the same
    // as a short one, and sideways scrolling is a different slice.
    const to = this.left + look.columns + 8;
    const colors = r.kind === "note" ? null : this.paint?.colors[i];
    const parts = colors ? layers(r.text, colors, this.left, to) : null;
    const text = colors ? null : r.text.slice(this.left, to);
    return h_flex().h(LINE).w_full().flex_none().items_center()
      .when(r.kind === "add", (el) => el.bg(look.addBg))
      .when(r.kind === "del", (el) => el.bg(look.delBg))
      .when(this.olds, (el) => el.child(number(r.old)))
      .when(this.news, (el) => el.child(number(r.new)))
      .child(div().w(18).flex_none().pl(6).text_color(mark)
        .child(r.kind === "add" ? "+" : r.kind === "del" ? "-" : ""))
      .child(parts ? stacked(parts, look.palette)
        : colors ? h_flex().flex_1().min_w(0).whitespace_nowrap().overflow_hidden().children(painted(r.text, colors, this.left, to, look.palette))
        : div().flex_1().min_w(0).whitespace_nowrap().overflow_hidden()
          .text_color(r.kind === "note" ? t.dim : t.foreground)
          .child(r.kind === "note" ? `\\ ${r.text}` : text));
  }

  compared() {
    const r = this.result;
    if (!r || (!r.from && !r.to)) return this.commit ? String(this.commit).slice(0, 7) : "";
    // A working file is compared with the working tree (git-diff.js's "Working Tree").
    const to = this.commit ? r.to : this.t("dialogs.diff.workingTree");
    return r.from ? `${r.from} → ${to}` : to;
  }

  render(cx) {
    this.drawn = true;
    // Nothing may start inside render: the read a hidden tab skipped starts in a timer.
    if (this.stale) {
      this.waking.after(cx, 0, (cx) => this.wake(cx));
    }
    if (this.paint && !this.paint.done && !this.painter.busy()) this.painter.after(cx, 0, (cx) => this.paintMore(cx));
    const t = theme(), r = this.result;
    const renamed = Boolean(this.commit && this.oldPath && this.oldPath !== this.path);
    const parts = this.path.split("/"), name = parts.pop(), folder = parts.join("/");
    const dark = darkLook(t.background);
    const look = { gutter: this.gutter(), columns: this.columns(), addBg: rowColor(t[ADD], dark) ?? t.raised, delBg: rowColor(t[DEL], dark) ?? t.raised };
    look.palette = KINDS.map((kind) => t[SYNTAX[kind]]);
    const body = !r ? skeleton(t, undefined, this.listSize ??= skeletonSize("diff-wait"))
      : !r.ok ? notice(this.t("dialogs.diff.cantShow"), t)
      : r.binary ? notice(this.t("dialogs.diff.binary"), t)
      : !this.rows.length ? notice(this.t(renamed ? "dialogs.diff.renamedOnly" : r.from ? "dialogs.diff.identical" : "dialogs.diff.empty"), t)
      // Only the lines are in the terminal's font; notices stay in the interface's.
      : div().size_full().min_h(0).font_family(settings().font_family ?? "JetBrains Mono").text_size(SIZE)
        .child(this.list.render(this.rows.length, (i) => this.renderRow(i, t, look), t));
    const cut = r?.ok && r.truncated
      ? (this.rows.length >= MAX_ROWS ? this.t("dialogs.diff.cutLines", { n: count(MAX_ROWS) }) : this.t("dialogs.diff.cutChars", { n: count(MAX_CHARS) }))
      : null;
    return v_flex().id("diff-tab").size_full().min_w(0).min_h(0).bg(t.background).text_color(t.foreground).text_size(13)
      .track_focus(this.handle)
      .on_mouse_down("left", () => this.handle.focus())
      .on_key_down((e, cx) => {
        const name = { up: "up", down: "down", pageup: "page-up", pagedown: "page-down", home: "top", end: "end", left: "left", right: "right", space: "page-down", "shift-space": "page-up" }[e.keystroke];
        if (!name) return;
        cx.stop_propagation();
        if (this.act(name)) cx.notify();
      })
      .child(h_flex().h(34).flex_none().w_full().min_w(0).px(10).gap(8).items_center().border_b(1).border_color(t.border)
        .child(fileGlyph(this.path, { dark: darkLook() }))
        .child(div().flex_none().max_w(360).truncate().font_semibold().child(name))
        .when(Boolean(folder), (el) => el.child(div().min_w(0).truncate().text_color(t.dim).child(folder)))
        .when(renamed, (el) => el.child(div().min_w(0).truncate().text_size(12).text_color(t.dim).child(this.t("dialogs.diff.renamedFrom", { from: this.oldPath }))))
        .child(div().flex_none().text_size(12).text_color(t.muted).child(this.compared()))
        .child(spacer())
        .when(Boolean(r?.ok && this.adds), (el) => el.child(div().flex_none().text_size(12).text_color(t[ADD]).child(`+${count(this.adds)}`)))
        .when(Boolean(r?.ok && this.dels), (el) => el.child(div().flex_none().text_size(12).text_color(t[DEL]).child(`−${count(this.dels)}`)))
        .child(iconButton("diff-refresh", "refresh", t, { title: this.t("dialogs.diff.refresh"), busy: Boolean(this.loading && r), onClick: (_e, cx) => { this.load(cx); cx.notify(); } }))
        .when(Boolean(this.overlay), (el) => el.children(this.popupButtons(t))))
      .when(Boolean(cut), (el) => el.child(div().flex_none().w_full().px(10).py(5).border_b(1).border_color(t.border).bg(t.raised).text_size(12).text_color(t.ansi3).child(cut ?? "")))
      .child(div().id("diff-body").flex_1().min_h(0).min_w(0).overflow_hidden()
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
        .child(body))
      .when(Boolean(this.error), (el) => el.child(errorStrip("diff-error", this.error ?? "", t, r?.ok ? (_e, cx) => { this.error = null; cx.notify(); } : null)));
  }
}
