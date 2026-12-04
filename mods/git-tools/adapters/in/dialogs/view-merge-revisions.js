// Merge Revisions dialog: one conflicted file in three panes, the person's side on the
// left, the result in the middle (the base at first), the other side on the right. Each
// chunk has Accept (≫ / ≪) and Ignore (✕) on the side that changed it, Append on a
// conflict whose other side is in already; the toolbar walks the conflicts, applies the
// changes that don't conflict, resolves the simple conflicts and counts what is left.
// What is shown and what is on comes from merge-revisions-model.js; the chunks and the
// decisions are merge-chunks.js's.
//
// The editor can't color lines, so the middle pane is drawn, not edited. "Edit Result
// Directly" swaps it for a plain editor holding the result text; pressed again, the text
// is cut into chunks again (merge-chunks.js edit) and the picture comes back.
//
// The dialog reads but never writes: saving the result, and Accept Left or Right, are
// asked of the panel copy that opened the Conflicts dialog (props.owner, serve-actions.js),
// which runs them under the repository's lock. After a file is resolved the dialog goes on
// to the next conflicted file, and closes when none is left. Closed with × or Esc after
// the result changed, it asks the panel to keep the result in the working file, still in
// conflict (leave), asking first when that file changed on disk since it was read; opening
// the file again goes on from there.

import { div } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState } from "gpui-base";
import { exec, theme, settings, appHome } from "herdr";
import { makeGit } from "../../out/git.js";
import { readOperation } from "../../../core/app/git-operation.js";
import { readVersions, dropStaged, localPlacer, remotePlacer } from "../../../core/app/git-conflict.js";
import { columns, editedSince } from "../logic/conflicts-model.js";
import { writerOn, readerOn } from "./view-conflicts.js";
import { decide, applyNonConflicting, resolveSimple, resultText, edit } from "../../../core/domain/merge-chunks.js";
import { paneTitles, openFile, layoutRows, chunkButtons, toolbar, countWords, seekConflict, nextFile, leftToDecide, saveQuestion, leaveQuestion, stageSave } from "../logic/merge-revisions-model.js";
import { tip, dialogFrame, button, iconButton, close, askOwner, writeBlock, scrollText, notice, skeleton, skeletonSize, WindowedList, takeEscape, failureOf } from "../shared/ui.js";
import { spawnOrUndo } from "../logic/later.js";
import { APP_FOLDER } from "../../out/mod-name.js";

// Where a local space's result is staged for the panel: the mod's own folder of the app home
// (app-files.js).
const STAGE_DIR = APP_FOLDER;

// placerOn(on): how the panel puts a staged result in place (serve-actions.js
// "conflicts-save"). Another machine's space: with sh there. This computer's: written the
// way a local space writes (view-conflicts.js writerOn); read with cat, as readTextFile
// stops at 1 MiB.
export function placerOn(on) {
  if (on) return remotePlacer(exec, on);
  return localPlacer({
    read: async (file) => {
      const r = await exec("cat", [file]);
      if (r.code !== 0) throw new Error((r.stderr ?? "").trim() || `cat exited with ${r.code}`);
      return r.stdout ?? "";
    },
    write: writerOn(null),
    remove: (file) => dropStaged(exec, null, file),
  });
}

// The height of one line of the picture.
const LINE = 20;
// The text size of the lines, and of the editor.
const SIZE = 12;
// Width of a line number, and of the gutter between two panes (its buttons).
const NUMBER = 40;
const GUTTER = 46;
// A pane's lines while the file is read (ui.js skeleton), as pane() lays them out: the
// number ending 6px before the text, then the line.
const SKELETON = { rowHeight: LINE, indent: [NUMBER - 6 - 16, 0], gap: 6, padRight: 0, cols: [{ fit: 16 }, { grow: true }] };
// The characters of a line handed to the drawing: a very long line costs the same as
// one that fills the pane.
const COLUMNS = 400;

// "#rrggbb" plus an alpha byte: a tint of a theme color that works in light and dark.
const tint = (color, alpha) => (/^#[0-9a-f]{6}$/i.test(color ?? "") ? color + alpha : color);
// The size of a question's card over the dialog.
const QUESTION = { width: 460, height: 190 };
// A line's text without its line end.
const bare = (text) => text.replace(/\r?\n$/, "");

export default class MergeRevisionsView {
  init(p, cx) {
    this.overlay = p.overlay;
    this.root = p.root ?? null;
    this.on = p.on ?? null;
    this.owner = p.owner ?? null;
    this.who = typeof p.who === "string" ? p.who : "ui.commitPanel";
    this.stash = typeof p.stash === "string" ? p.stash : null;
    this.path = typeof p.path === "string" ? p.path : null;
    this.git = makeGit(exec, this.on, { wait: this.wait });
    this.op = null;
    this.cols = columns(null, {});
    this.titles = paneTitles(null, {});
    this.file = null; // openFile's answer: { mode, state? }
    this.rows = []; this.starts = [];
    this.current = -1; // the chunk Previous and Next Conflict went to
    this.editor = null; // the EditorState while the result is edited by hand
    this.waiting = false; // asked the owner, no answer yet
    // The question shown over the dialog: { kind: "unresolved" | "overwrite", after, passed }
    // before saving (saveQuestion), { kind: "accept", column } before Accept Left or Right
    // on a file edited since git left it.
    this.confirm = null;
    this.opened = null; // the working file's text when the file was read, null if unreadable
    this.checking = false; // reading the disk before a write
    this.error = null;
    this.turn = 0;
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.list = new WindowedList("merge-revisions-lines", { rowHeight: LINE });
    this.leftList = new WindowedList("merge-revisions-left", { rowHeight: LINE });
    this.rightList = new WindowedList("merge-revisions-right", { rowHeight: LINE });
    this.waits = { left: skeletonSize("mr-left-wait"), result: skeletonSize("mr-result-wait"), right: skeletonSize("mr-right-wait") };
    this.load(cx);
  }

  repo() { return { root: this.root, on: this.on }; }

  // Reads the operation, the branch and the file's three versions; the chunks and the
  // picture are made here, once, not while drawing.
  load(cx) {
    if (!this.root || !this.path || this.closed) return;
    const turn = ++this.turn, path = this.path;
    this.file = null;
    cx.spawn(async (cx) => {
      const [op, head, v] = await Promise.all([
        readOperation(this.git, this.root),
        this.git.read(this.root, ["symbolic-ref", "--short", "-q", "HEAD"]),
        readVersions(this.git, this.root, path, { read: readerOn(this.on) }),
      ]);
      if (turn !== this.turn) return;
      if (!op.ok || !v.ok) { const r = op.ok ? v : op; this.error = failureOf(this.t, r); cx.notify(); return; }
      const branch = head.ok ? head.out.trim() || null : null;
      this.op = op;
      this.opened = v.worktree ?? null;
      this.cols = columns(op, { branch, stash: this.stash });
      this.titles = paneTitles(op, { branch, stash: this.stash });
      this.file = openFile(v, this.cols);
      this.startText = this.file.state ? resultText(this.file.state) : null;
      this.keepFailed = false;
      this.current = -1;
      this.list.top = 0;
      if (this.file.state) this.lay();
      cx.notify();
    });
  }

  // The picture again, after a decision.
  lay() {
    const { rows, starts } = layoutRows(this.file.state);
    this.rows = rows; this.starts = starts;
  }

  change(state) {
    this.file = { ...this.file, state };
    this.lay();
  }

  free() { return Boolean(this.file?.state) && !this.waiting && !this.checking && !this.writing(); }

  // The working file as it is now, null when it can't be read.
  async disk() {
    try { const text = await readerOn(this.on)(`${this.root}/${this.path}`); return typeof text === "string" ? text : null; } catch { return null; }
  }

  writing() { return this.root ? writeBlock(this, this.repo()) : null; }

  // ---- decisions

  decideChunk(index, side, action) {
    if (!this.free() || this.editor) return;
    this.change(decide(this.file.state, index, side, action));
  }

  applyNonConflicting(which) {
    if (!this.free() || this.editor) return;
    this.change(applyNonConflicting(this.file.state, which));
  }

  resolveSimple() {
    if (!this.free() || this.editor) return;
    this.change(resolveSimple(this.file.state));
  }

  // Previous or Next Conflict: the picture scrolls to put it near the top.
  seek(dir) {
    if (!this.file?.state || this.editor) return;
    const found = seekConflict(this.file.state, this.current, dir);
    if (found < 0) return;
    this.current = found;
    this.list.scrollTo(this.starts[found] - 2, this.rows.length);
  }

  // Edit Result Directly, on and off. Off cuts the written text into chunks again.
  toggleEdit() {
    if (!this.file?.state || this.waiting) return;
    if (this.editor) {
      const text = this.editor.value();
      this.editor.release();
      this.editor = null;
      this.change(edit(this.file.state, text));
      return;
    }
    this.editor = EditorState.new({ value: resultText(this.file.state), font_family: settings().font_family, font_size: SIZE });
  }

  // The result as it stands, with what is in the editor taken in.
  settled() {
    if (this.editor) this.change(edit(this.file.state, this.editor.value()));
    return this.file.state;
  }

  // ---- writes (asked of the owner)

  ask(action, args, cx, done, failed) {
    this.waiting = true; this.error = null;
    cx.notify();
    askOwner(this, action, { ...this.repo(), ...args }, this.who, cx, (r, cx) => {
      this.waiting = false;
      if (!r.ok) { failed?.(r); this.error = failureOf(this.t, r); return; }
      done?.(cx);
    });
  }

  // Apply Changes (then: "apply", the next file) or Save and Close (then: "close"). It asks
  // first while something is left to decide, then when the working file changed on disk
  // since it was read (saveQuestion), except the questions in `passed`.
  save(then, cx, passed = []) {
    if (!this.free()) return;
    const state = this.settled();
    this.confirm = null; this.checking = true; this.error = null;
    // The footer buttons don't redraw on their own: without cx.notify() the question
    // would wait for some later redraw.
    cx.notify();
    spawnOrUndo(cx, () => { this.checking = false; }, async (cx) => {
      const now = await this.disk();
      this.checking = false;
      const kind = saveQuestion(state, { opened: this.opened, now, passed });
      if (kind) { this.confirm = { kind, after: then, passed }; this.handle.focus(); cx.notify(); return; }
      if (this.editor) { this.editor.release(); this.editor = null; }
      const text = resultText(state);
      this.waiting = true;
      cx.notify();
      const staged = await stageSave(exec, this.on, { path: this.path, text, dir: `${appHome()}/${STAGE_DIR}` });
      if (!staged.ok) { this.waiting = false; this.error = failureOf(this.t, staged); cx.notify(); return; }
      this.ask("conflicts-save", staged.args, cx, (cx) => (then === "apply" ? this.goOn(cx) : this.shut()), (r) => {
        // A panel that never took the request leaves the staged file to us; one that took
        // it removes it.
        if (r.unheard) dropStaged(exec, this.on, staged.args.file);
      });
    });
  }

  // Accept Left or Accept Right: the whole file from that side. A file edited since git
  // left it asks first (editedSince), unless `anyway`.
  acceptAll(column, cx, anyway = false) {
    if (!this.file || this.waiting || this.checking || this.writing()) return;
    this.confirm = null;
    const take = (cx) => {
      if (this.editor) { this.editor.release(); this.editor = null; }
      this.ask("conflicts-accept", { path: this.path, side: this.cols[column].side }, cx, (cx) => this.goOn(cx));
    };
    if (anyway) { take(cx); return; }
    this.checking = true; this.error = null;
    cx.notify();
    spawnOrUndo(cx, () => { this.checking = false; }, async (cx) => {
      const v = await readVersions(this.git, this.root, this.path, { read: readerOn(this.on) });
      this.checking = false;
      if (v.ok && editedSince(v)) { this.confirm = { kind: "accept", column }; this.handle.focus(); cx.notify(); return; }
      take(cx);
    });
  }

  // The next conflicted file, or close when none is left.
  goOn(cx) {
    cx.spawn(async (cx) => {
      const op = await readOperation(this.git, this.root);
      const next = op.ok ? nextFile(op.conflicts, this.path) : null;
      if (!next) { this.shut(); return; }
      this.path = next;
      this.load(cx);
      cx.notify();
    });
  }

  shut() {
    if (this.editor) { this.editor.release(); this.editor = null; }
    close(this.overlay);
  }

  // × and Esc. A result changed since the file was opened is kept: the owner writes it to
  // the working file, which stays in conflict with its staging as it was
  // ("conflicts-keep"), and opening the file again goes on from it
  // (merge-revisions-model.js openFile). Unchanged, nothing is written. A working file
  // changed on disk since it was read asks first (leaveQuestion), unless in `passed`;
  // cancelled, the dialog stays. When keeping failed (its words show), the next press
  // closes without it.
  leave(cx, passed = []) {
    if (this.waiting || this.checking) return;
    const text = this.file?.state && !this.keepFailed ? resultText(this.settled()) : null;
    if (text === null || text === this.startText) { this.shut(); return; }
    this.confirm = null; this.checking = true; this.error = null;
    cx.notify();
    spawnOrUndo(cx, () => { this.checking = false; }, async (cx) => {
      const now = await this.disk();
      this.checking = false;
      const kind = leaveQuestion({ opened: this.opened, now, passed });
      if (kind) { this.confirm = { kind, after: "leave", passed }; this.handle.focus(); cx.notify(); return; }
      if (this.editor) { this.editor.release(); this.editor = null; }
      this.waiting = true;
      cx.notify();
      const staged = await stageSave(exec, this.on, { path: this.path, text, dir: `${appHome()}/${STAGE_DIR}` });
      if (!staged.ok) { this.waiting = false; this.keepFailed = true; this.error = failureOf(this.t, staged); cx.notify(); return; }
      this.ask("conflicts-keep", staged.args, cx, () => this.shut(), (r) => {
        this.keepFailed = true;
        if (r.unheard) dropStaged(exec, this.on, staged.args.file);
      });
    });
  }

  // The three versions and their chunks (file.state) are megabytes for a big file, one level
  // deeper than letGo empties (let-go.js), and a closed dialog's husk stays for good: they go
  // here. A read still running finds another turn and keeps nothing, and none starts (load).
  close() {
    if (this.editor) { this.editor.release(); this.editor = null; }
    this.closed = true;
    this.turn++;
    this.file = null;
  }

  // ---- drawing

  word(w) { return this.t(w.key, w.args); }

  // A side's chunk buttons in a gutter: on the left pane's side ✕ then ≫, on the right
  // pane's side ≪ then ✕, each pointing at the result.
  gutter(r, side, t) {
    const cell = h_flex().w(GUTTER).flex_none().h_full().items_center().justify_center().gap(2);
    if (!r.first || this.editor) return cell;
    const b = chunkButtons(this.file.state, r.chunk)[side];
    if (!b) return cell;
    const left = side === "ours";
    const add = b.apply === "add";
    const applyTitle = left ? (add ? "conflicts.mrAppendLeftSide" : "conflicts.mrAcceptLeftSide") : (add ? "conflicts.mrAppendRightSide" : "conflicts.mrAcceptRightSide");
    const ignoreTitle = left ? "conflicts.mrIgnoreLeftSide" : "conflicts.mrIgnoreRightSide";
    const ok = this.free();
    const glyph = (id, text, title, onClick) => div().id(id).w(18).h(16).flex().items_center().justify_center().rounded(3)
      .text_size(12).text_color(ok ? t.muted : t.dim).map((el) => tip(el, this.t(title)))
      .when(ok, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => { cx.stop_propagation(); onClick(); cx.notify(); }))
      .child(text);
    const apply = glyph(`mr-${side}-apply-${r.chunk}`, add ? (left ? "+≫" : "≪+") : (left ? "≫" : "≪"), applyTitle, () => this.decideChunk(r.chunk, side, add ? "add" : "accept"));
    const ignore = glyph(`mr-${side}-ignore-${r.chunk}`, "✕", ignoreTitle, () => this.decideChunk(r.chunk, side, "ignore"));
    return left ? cell.child(ignore).child(apply) : cell.child(apply).child(ignore);
  }

  pane(cell, t, look) {
    const bg = cell?.color ? look[cell.color] : null;
    return h_flex().flex_1().min_w(0).h_full().items_center()
      .when(Boolean(bg), (el) => el.bg(bg))
      .child(div().w(NUMBER).flex_none().pr(6).text_right().text_color(t.dim).child(cell ? String(cell.no) : ""))
      .child(div().flex_1().min_w(0).whitespace_nowrap().overflow_hidden().child(cell ? bare(cell.text).slice(0, COLUMNS) : ""));
  }

  renderRow(i, t, look, panes = "all") {
    const r = this.rows[i];
    const row = h_flex().h(LINE).w_full().flex_none().items_center();
    if (panes === "left") return row.child(this.pane(r.left, t, look));
    if (panes === "right") return row.child(this.pane(r.right, t, look));
    return row
      .child(this.pane(r.left, t, look))
      .child(this.gutter(r, "ours", t))
      .child(this.pane(r.result, t, look))
      .child(this.gutter(r, "theirs", t))
      .child(this.pane(r.right, t, look));
  }

  renderToolbar(t) {
    // Before the file is read every button is off.
    const bar = this.file ? toolbar(this.file.state) : {};
    const on = this.free() && !this.editor;
    const glyphButton = (id, text, title, enabled, onClick) => div().id(id).h(24).px(6).flex_none().flex().items_center().justify_center().rounded(5)
      .text_color(enabled ? t.muted : t.dim).map((el) => tip(el, title, id))
      .when(enabled, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => { cx.stop_propagation(); onClick(); cx.notify(); }))
      .child(text);
    const count = this.file ? countWords(this.file.state).map((w) => this.word(w)).join(", ") : "";
    return h_flex().w_full().flex_none().px(14).py(6).gap(4).items_center().border_b(1).border_color(t.border)
      .child(glyphButton("mr-prev", "↑", this.t("conflicts.mrPrevConflict"), on && bar.conflicts > 0, () => this.seek(-1)))
      .child(glyphButton("mr-next", "↓", this.t("conflicts.mrNextConflict"), on && bar.conflicts > 0, () => this.seek(1)))
      .child(div().w(8).flex_none())
      .child(div().flex_none().text_size(12).text_color(t.muted).child(this.t("conflicts.mrApplyLabel")))
      .child(glyphButton("mr-apply-left", "≫", this.t("conflicts.mrApplyLeft"), on && bar.applyLeft, () => this.applyNonConflicting("ours")))
      .child(iconButton("mr-apply-all", "apply-non-conflicts", t, { title: this.t("conflicts.mrApplyAll"), disabled: !(on && bar.applyAll), onClick: (_e, cx) => { this.applyNonConflicting("all"); cx.notify(); } }))
      .child(glyphButton("mr-apply-right", "≪", this.t("conflicts.mrApplyRight"), on && bar.applyRight, () => this.applyNonConflicting("theirs")))
      .child(iconButton("mr-resolve-simple", "magic-resolve", t, { title: this.t("conflicts.mrResolveSimple"), disabled: !(on && bar.resolveSimple), onClick: (_e, cx) => { this.resolveSimple(); cx.notify(); } }))
      .child(div().w(8).flex_none())
      .child(button("mr-edit", this.t("conflicts.mrEditResult"), t, { kind: this.editor ? "primary" : "plain", disabled: this.waiting || !this.file, onClick: (_e, cx) => { this.toggleEdit(); cx.notify(); } }))
      .child(div().flex_1().min_w(0))
      .child(div().flex_none().text_size(12).text_color(t.muted).child(count));
  }

  renderPanes(t) {
    const look = { conflict: tint(t.ansi1, "30"), modified: tint(t.ansi4, "28"), inserted: tint(t.ansi2, "28"), deleted: tint(t.dim, "30") };
    const head = (text) => div().flex_1().min_w(0).px(8).truncate().child(text);
    const titles = h_flex().w_full().h(26).flex_none().items_center().bg(t.raised).border_b(1).border_color(t.border).text_size(12).text_color(t.muted)
      .child(head(this.word(this.titles.left)))
      .child(div().w(GUTTER).flex_none())
      .child(head(this.t("conflicts.mrResult", { path: this.path })))
      .child(div().w(GUTTER).flex_none())
      .child(head(this.word(this.titles.right)));
    const font = (el) => el.font_family(settings().font_family ?? "JetBrains Mono").text_size(SIZE);
    const lines = !this.file
      ? h_flex().flex_1().min_h(0).w_full()
        .child(div().flex_1().min_w(0).h_full().child(skeleton(t, SKELETON, this.waits.left)))
        .child(div().w(GUTTER).flex_none())
        .child(div().flex_1().min_w(0).h_full().child(skeleton(t, SKELETON, this.waits.result)))
        .child(div().w(GUTTER).flex_none())
        .child(div().flex_1().min_w(0).h_full().child(skeleton(t, SKELETON, this.waits.right)))
      : this.editor
      ? h_flex().flex_1().min_h(0).w_full()
        .child(font(div().flex_1().min_w(0).h_full()).child(this.leftList.render(this.rows.length, (i) => this.renderRow(i, t, look, "left"), t)))
        .child(div().w(GUTTER).flex_none())
        .child(div().flex_1().min_w(0).h_full().border_1().border_color(t.accent).child(Editor.new(this.editor).size_full()))
        .child(div().w(GUTTER).flex_none())
        .child(font(div().flex_1().min_w(0).h_full()).child(this.rightList.render(this.rows.length, (i) => this.renderRow(i, t, look, "right"), t)))
      : font(div().flex_1().min_h(0).w_full()).child(this.list.render(this.rows.length, (i) => this.renderRow(i, t, look), t));
    return v_flex().flex_1().min_h(0).mx(14).mt(8).rounded(4).border_1().border_color(t.border).overflow_hidden().bg(t.background)
      .child(titles)
      .child(lines);
  }

  // The question (this.confirm) as a small card over the dialog, which stays drawn behind
  // it; the card's buttons are the only ones that take a click.
  renderConfirm(t, behind) {
    const q = this.confirm;
    const back = (_e, cx) => { this.confirm = null; cx.notify(); };
    let id, title, text, cancel, ok, yes;
    if (q.kind === "unresolved") {
      [id, title, text] = ["mr-unresolved", this.t("conflicts.mrUnresolvedTitle"), this.t("conflicts.mrUnresolvedBody", { n: this.file?.state ? leftToDecide(this.file.state) : 0 })];
      [cancel, ok] = [this.t("conflicts.mrBackToResolving"), this.t("conflicts.mrSaveAnyway")];
      yes = (cx) => this.save(q.after, cx, [...q.passed, "unresolved"]);
    } else if (q.kind === "overwrite") {
      [id, title, text] = ["mr-changed", this.t("conflicts.overwriteTitle"), this.t("conflicts.mrChangedOnDiskBody", { path: this.path ?? "" })];
      [cancel, ok] = [this.t("dialogs.cancel"), this.t("conflicts.mrOverwrite")];
      yes = (cx) => (q.after === "leave" ? this.leave(cx, [...q.passed, "overwrite"]) : this.save(q.after, cx, [...q.passed, "overwrite"]));
    } else {
      const column = this.word(q.column === "yours" ? this.titles.left : this.titles.right);
      [id, title, text] = ["mr-overwrite", this.t("conflicts.overwriteTitle"), this.t("conflicts.overwriteBody", { path: this.path ?? "", column })];
      [cancel, ok] = [this.t("dialogs.cancel"), this.t("conflicts.discardAccept")];
      yes = (cx) => this.acceptAll(q.column, cx, true);
    }
    const card = div().id(`${id}-card`).w(QUESTION.width).h(QUESTION.height).rounded(8).border_1().border_color(t.border).overflow_hidden()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .child(dialogFrame(id, title, t, {
        body: v_flex().size_full().min_h(0).px(14).py(12).child(div().w_full().child(text)),
        onClose: back,
        footer: [
          button(`${id}-back`, cancel, t, { onClick: back }),
          button(`${id}-yes`, ok, t, { kind: "primary", onClick: (_e, cx) => yes(cx) }),
        ],
      }));
    const shell = div().relative().size_full()
      .child(behind)
      .child(div().id("mr-question").absolute().inset_0().flex().items_center().justify_center().bg(tint(t.canvas, "99"))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_mouse_down("right", (_e, cx) => cx.stop_propagation())
        .child(card));
    // Esc closes only the card.
    return takeEscape(shell, () => { this.confirm = null; })
      .track_focus(this.handle).on_key_down((e, cx) => {
        if (e.key === "escape") this.confirm = null;
        else if (e.key === "enter") yes(cx);
        else return;
        cx.stop_propagation();
        cx.notify();
      });
  }

  render() {
    const t = theme();
    const main = this.renderMain(t);
    if (this.confirm) return this.renderConfirm(t, main);
    // Herdr's Esc is its overlay.close action, which reaches us before on_key_down does:
    // taken here, Esc goes through leave() (keeping a changed result) like × does.
    const body = this.editor ? main : takeEscape(main, (cx) => this.leave(cx));
    return body.track_focus(this.handle).on_key_down((e, cx) => {
      // Keys typed in the editor stay the editor's.
      if (this.editor) return;
      if (e.key === "escape") this.leave(cx);
      else return;
      cx.stop_propagation();
    });
  }

  renderMain(t) {
    const said = this.error ?? this.writing();
    const text = this.file?.mode === "text";
    const busy = this.waiting || this.checking || Boolean(this.writing());
    let body;
    // While the file is read the toolbar and the three panes stand, each pane waiting.
    if (!this.file && this.error) body = notice("", t);
    else if (this.file && !text) body = notice(this.t(this.file.mode === "binary" ? "conflicts.mrBinary" : "conflicts.mrDeleted", { path: this.path }), t);
    else body = v_flex().size_full().min_h(0).child(this.renderToolbar(t)).child(this.renderPanes(t));
    const frame = v_flex().size_full().min_h(0)
      .child(div().flex_1().min_h(0).child(body))
      .when(Boolean(said), (el) => el.child(div().w_full().flex_none().px(14).pt(6)
        .child(scrollText("mr-error", said ?? "", t, { maxHeight: 48, color: this.error ? t.ansi1 : t.muted }))))
      .child(div().h(6).flex_none());
    const loaded = Boolean(this.file) && !busy;
    return dialogFrame("merge-revisions", this.path ?? "", t, {
      body: frame,
      onClose: (_e, cx) => this.leave(cx),
      footer: [
        button("mr-accept-left", this.t("conflicts.mrAcceptLeft"), t, { disabled: !loaded, onClick: (_e, cx) => this.acceptAll("yours", cx) }),
        button("mr-accept-right", this.t("conflicts.mrAcceptRight"), t, { disabled: !loaded, onClick: (_e, cx) => this.acceptAll("theirs", cx) }),
        div().w(12).flex_none(),
        // Standing (dimmed) while the file is read too, so the row doesn't shift when it lands.
        ...(text || !this.file ? [
          button("mr-save-close", this.t("conflicts.mrSaveClose"), t, { disabled: !loaded, busy: this.waiting, onClick: (_e, cx) => this.save("close", cx) }),
          button("mr-apply", this.t("conflicts.mrApply"), t, { kind: "primary", disabled: !loaded, onClick: (_e, cx) => this.save("apply", cx) }),
        ] : []),
      ],
    });
  }
}
