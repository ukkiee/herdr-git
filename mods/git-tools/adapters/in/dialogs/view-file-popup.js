// File popup: a file the Files panel opened, read only, over the window (diff-popup.js): its
// lines as rows with line numbers and syntax colors (code-rows.js), no editor. Its header:
// Show Diff (a file with a git mark: the popup gives way to the file's Diff popup), Keep
// Beside (into a pane right of the pane that had the focus when it opened), Open in New Tab,
// ×. Keep Beside and Open in New Tab move it into a File tab (view-file.js), where the file
// can be edited, starting at the line the popup showed at its top. Esc and a click beside it
// close it, as they close a Diff popup.
//
// props: { view: "file-popup", root, on, path, repo, diff } and the popup's anchor and lang
// (ui.js openFilePopup). root: the folder `path` is from (the Files panel's), on its machine
// (null: this computer). repo: { root, prefix } of the repository root is in (files-data.js
// readMarks), or null. diff: what Show Diff opens (view-diff.js openDiff's argument), or null.
//
// It follows the file and its git mark: both read again when a folder watch reports a change
// to it or to what git keeps (this computer only), and every POLL while it is drawn. Show
// Diff comes and goes with the mark.
//
// When it closes it tells the Files panel (ui.js tellPopupClosed: its overlay id and whether
// Esc closed it), which then knows no popup of its own is open and gives the search box the
// keyboard back.

import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, readTextFile, exec, panes } from "herdr";
import { openTab, splitPane, close, watchSettled, notice, skeleton, skeletonSize, iconButton, spacer, fileGlyph, darkLook, notify, grouped, tellPopupClosed, takeEscape } from "../shared/ui.js";
import { CodeRows, SCROLL_KEYS } from "../shared/code-rows.js";
import { openDiff } from "../tabs/view-diff.js";
import { readMark } from "../../out/files-data.js";
import { popupExits, strayPress } from "../logic/diff-popup.js";
import { diffTarget } from "../logic/files-tree.js";
import { joinPath, touchesFile, readOf, readRefusal, readStep, NOTES, SHOW_LINES, SHOW_CHARS } from "../logic/file-edit.js";
import { oneTimer, spawnOrUndo } from "../logic/later.js";

// How often the file is read again without a watch saying so: a space on another machine
// has no watch at all, and a watch can miss things.
const POLL = 10000;
// ms: a first read still unanswered then is made again once.
const FIRST_LOOK = 6000;

export default class FilePopup {
  init(p, cx) {
    this.root = p.root ?? null; this.on = p.on ?? null; this.path = p.path ?? "";
    this.file = this.root && this.path ? joinPath(this.root, this.path) : null;
    this.diff = p.diff ?? null;
    this.repo = typeof p.repo?.root === "string" ? { root: p.repo.root, prefix: typeof p.repo.prefix === "string" ? p.repo.prefix : "" } : null;
    // How it closed: "escape" when Esc closed it (told to the Files panel in close).
    this.how = null;
    // The popup's overlay id and its anchor (null: no Keep Beside), and the props it moves with.
    this.overlay = p.overlay ?? null; this.anchor = p.anchor ?? null;
    this.opened = p;
    this.exits = null;
    this.code = new CodeRows("file-popup-rows", this);
    // What the last read found: null before the first answer, then { kind: "text" | "gone" |
    // "binary" | "failed", why? }. shown: the text the rows show.
    this.found = null; this.shown = null;
    this.handle = cx.focus_handle();
    // drawn: render ran since the last wake. stale: a wake came while it hadn't.
    this.drawn = false; this.stale = false;
    this.waking = oneTimer();
    this.watcher = null;
    // A popup that closes in the same press that opens this one (a second File popup from
    // the Files panel while one is open) leaves a first read started in init unanswered
    // (docs/herdr-mod-platform.md): so it starts from a timer, and once more a little later
    // should it still have no answer.
    cx.timer.after(0, (cx) => { if (this.closed) return; this.load(cx); cx.notify(); });
    cx.timer.after(FIRST_LOOK, (cx) => { if (!this.found && !this.closed) { this.loading = false; this.load(cx); } });
    cx.timer.every(POLL, (cx) => this.wake(cx));
    this.watch(cx);
    // The popup takes the keyboard: the arrows and page keys scroll it at once.
    this.handle.focus();
  }

  // A closed copy neither reads nor keeps what lands after: letGo emptied it (main.js close).
  load(cx) {
    if (this.closed) return;
    if (this.loading) { this.again = true; return; }
    if (!this.file) { this.found = { kind: "failed", why: "unreadable" }; return; }
    this.loading = true; this.again = false;
    spawnOrUndo(cx, () => { this.loading = false; }, async (cx) => {
      try {
        let answer;
        try { answer = { text: await readTextFile(this.file, { on: this.on }) }; }
        catch (error) { answer = { refused: readRefusal(error) }; }
        if (this.closed) return;
        this.take(answer);
        try { await this.readDiff(); } catch { /* the mark stays as it was */ }
      } finally {
        this.loading = false;
        if (this.again) this.load(cx);
        cx.notify();
      }
    });
  }

  // A read's answer: { text } or { refused } (file-edit.js readStep). A refused read shows why
  // in place of what was read before.
  take(answer) {
    const note = this.found ? (this.found.kind === "text" ? null : NOTES[this.found.kind === "failed" ? this.found.why : this.found.kind]) : null;
    const step = readStep({ read: Boolean(this.found), shown: this.shown, note, unread: null, dirty: false }, answer);
    if (step === "same") return;
    if (step.note) {
      this.code.show("", this.path); this.shown = null;
      this.found = { kind: "failed", why: answer.refused };
      return;
    }
    const read = readOf(answer.text);
    this.shown = answer.text;
    this.code.show(read.kind === "text" ? answer.text : "", this.path);
    this.found = { kind: read.kind };
  }

  // The file's git mark, read again with the file: Show Diff shows while it has one. A read
  // git refuses keeps what was known.
  async readDiff() {
    if (!this.repo) return;
    const r = await readMark(exec, this.repo.root, `${this.repo.prefix}${this.path}`, { on: this.on });
    if (this.closed || !r.ok) return;
    this.diff = diffTarget({ repoRoot: this.repo.root, prefix: this.repo.prefix, on: this.on, path: this.path, mark: r.mark });
  }

  // Only this computer's folders can be watched. The root's watch is the one the Files panel
  // holds too: Herdr gives the folder one watch for every caller.
  watch(cx) {
    if (this.on || !this.root || !this.path || this.watcher || this.closed) return;
    const mine = this.watcher = { handle: null };
    mine.handle = watchSettled(this.root, {
      live: () => !this.closed, settle: 0,
      wakes: (changed) => touchesFile(changed, this.root, this.path, { repo: this.repo?.root }), wake: (cx) => this.wake(cx),
      // The folder can't be watched: the timer still reads, and the next read tries again.
      failed: () => { if (this.watcher === mine) this.watcher = null; },
    }, cx);
  }

  unwatch() {
    const mine = this.watcher;
    this.watcher = null;
    mine?.handle?.stop();
  }

  // Reads again, but only a popup drawn since its last wake (as view-diff.js wake).
  wake(cx) {
    if (!this.drawn) { this.stale = true; this.unwatch(); return; }
    this.drawn = false; this.stale = false;
    this.load(cx);
    this.watch(cx);
  }

  close() {
    this.closed = true; this.unwatch();
    tellPopupClosed(this.overlay, this.how === "escape");
  }

  // The popup's ways out (diff-popup.js), in the Diff popup's order: Show Diff only for a file
  // with a git mark, Keep Beside only with an anchor, Open in New Tab, ×. One set for as long
  // as the popup is open; each moves with the line at the top of the rows when pressed.
  popupButtons(t) {
    const screen = this;
    const exits = () => (this.exits ??= popupExits({
      // at: the copy it moves to opens now, and takes the keyboard (view-file.js).
      get props() { return { ...screen.opened, line: screen.code.top(), at: Date.now() }; },
      panes, split: splitPane, openTab,
      // Read at the press: the mark may have come or gone since the popup opened.
      get openDiff() { return screen.diff ? () => openDiff(screen.diff, { anchor: screen.anchor }) : null; },
      notify: (n) => notify(n, this.t), close: () => close(this.overlay), t: this.t,
      words: { besideFailed: "files.popup.besideFailed", anchorGone: "files.popup.anchorGone" },
    }));
    return [
      ...(this.diff ? [iconButton("file-popup-diff", "diff", t, { title: this.t("files.showDiff"), onClick: (e) => { exits().showDiff(e); } })] : []),
      ...(this.anchor ? [iconButton("file-popup-beside", "beside", t, { title: this.t("dialogs.diff.keepBeside"), onClick: (e) => { exits().keepBeside(e); } })] : []),
      iconButton("file-popup-new-tab", "new-tab", t, { title: this.t("dialogs.diff.newTab"), onClick: (e) => { exits().toTab(e); } }),
      iconButton("file-popup-close", "x", t, { title: this.t("ui.close"), onClick: (e) => { exits().close(e); } }),
    ];
  }

  render(cx) {
    this.drawn = true;
    // Nothing may start inside render: the read a hidden popup skipped starts in a timer.
    if (this.stale) this.waking.after(cx, 0, (cx) => this.wake(cx));
    const t = theme(), found = this.found;
    const parts = this.path.split("/"), name = parts.pop(), folder = parts.join("/");
    const body = !found ? skeleton(t, undefined, this.waitSize ??= skeletonSize("file-popup-wait"))
      : found.kind === "text" ? this.code.render(t, cx)
      : notice(this.t(NOTES[found.kind === "failed" ? found.why : found.kind]), t);
    const cut = found?.kind === "text" && this.code.cut
      ? (this.code.cut === "lines" ? this.t("files.read.cutLines", { n: grouped(SHOW_LINES) }) : this.t("files.read.cutChars", { n: grouped(SHOW_CHARS) }))
      : null;
    return v_flex().id("file-popup").size_full().min_w(0).min_h(0).bg(t.background).text_color(t.foreground).text_size(13)
      .track_focus(this.handle)
      // Herdr's Esc, taken to know that Esc closed it (close tells the Files panel).
      .map((el) => takeEscape(el, () => { this.how = "escape"; close(this.overlay); }))
      .on_mouse_down("left", () => this.handle.focus())
      // The second press of the double-click that opened the popup, landing beside it, is
      // kept from closing it (diff-popup.js strayPress).
      .on_mouse_down_out((e, cx) => { if (strayPress(e)) cx.stop_propagation(); })
      .on_key_down((e, cx) => {
        const name = SCROLL_KEYS[e.keystroke];
        if (!name) return;
        cx.stop_propagation();
        if (found?.kind === "text" && this.code.act(name)) cx.notify();
      })
      .child(h_flex().h(34).flex_none().w_full().min_w(0).px(10).gap(8).items_center().border_b(1).border_color(t.border)
        .child(fileGlyph(this.path, { dark: darkLook() }))
        .child(div().flex_none().max_w(360).truncate().font_semibold().child(name))
        .when(Boolean(folder), (el) => el.child(div().min_w(0).truncate().text_color(t.dim).child(folder)))
        .child(div().flex_none().text_size(12).text_color(t.muted).child(this.t("files.popup.readOnly")))
        .child(spacer())
        .children(this.popupButtons(t)))
      .when(Boolean(cut), (el) => el.child(div().flex_none().w_full().px(10).py(5).border_b(1).border_color(t.border).bg(t.raised).text_size(12).text_color(t.ansi3).child(cut ?? "")))
      .child(div().id("file-popup-body").flex_1().min_h(0).min_w(0).overflow_hidden().child(body));
  }
}
