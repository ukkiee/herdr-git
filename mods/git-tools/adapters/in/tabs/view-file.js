// File tab (view "compare-file"): one file in a tab or a pane. As it is on disk, to edit:
// what a File popup's Keep Beside or Open in New Tab moved there, or the Files panel's
// cmd-click, Open Beside and Open in New Tab, or the Log's Edit Source opened. As a commit
// has it (Open Repository Version: `rev`), read only.
//
// props, saved with the tab (plain JSON): { root, on, path, rev, line, at }. root: the folder
// `path` is from, on its machine (null: this computer). line: the 1-based line the cursor
// starts on (the line a File popup showed at its top). at: when it was opened (Date.now()):
// only a copy opened just now takes the keyboard, not one Herdr makes again after a restart.
//
// Editing (file-edit.js): the file's text in an editor, saved by cmd+S or the header's Save
// only, never on its own; the header marks unsaved edits. A save writes only over the text
// the edits started from (file-write.js writeFile): a file changed on disk since then is a
// conflict, with a choice between Overwrite and Reload from Disk (the edits dropped). A file
// that changes on disk while there are no edits loads again. A failed save keeps the edits
// and says why. Read only, the reason in the header: a commit's file, text with U+FFFD in it
// (not UTF-8, as far as can be told), a machine whose files can't be saved from this window
// (file-write.js saveLock). A text over EDIT_CHARS characters is drawn as rows, as the File
// popup draws it (code-rows.js); a binary or unreadable file is a notice.
//
// Herdr can't keep a tab or a pane from closing: closing one with unsaved edits drops them.

import { div } from "gpui-kit";
import { h_flex, v_flex, Editor, EditorState } from "gpui-base";
import { exec, theme, settings, readTextFile, writeTextFile, appHome, window as hostWindow } from "herdr";
import { ROW, fileGlyph, darkLook, spacer, notice, skeleton, skeletonSize, errorStrip, button, openTab, openBeside, watchSettled, grouped } from "../shared/ui.js";
import { CodeRows, SCROLL_KEYS, SYNTAX, SIZE } from "../shared/code-rows.js";
import { makeGit } from "../../out/git.js";
import { writeFile, saveLock } from "../../out/file-write.js";
import { readRevisionFile } from "../../../core/app/git-compare.js";
import { editorLanguage } from "../logic/editor-language.js";
import { oneTimer, spawnOrUndo } from "../logic/later.js";
import { joinPath, touchesFile, readOf, readRefusal, readStep, headerMarks, keyboardOf, saveKey, lineStart, reloadEdit, opened, dirty, diskRead, saveOf, overwriteOf, discard, savedAs, NOTES, EDIT_CHARS, SHOW_LINES, SHOW_CHARS } from "../logic/file-edit.js";

const SHORT = 7;
const short = (hash) => String(hash ?? "").slice(0, SHORT);
// How often the file on disk is read again without a watch saying so (another machine has
// no watch, and a watch can miss things).
const POLL = 10000;
// ms: a first read still unanswered then is made again once. A copy that opens as a popup
// closes (Keep Beside, Open in New Tab) can lose a read started in its first moments.
const FIRST_LOOK = 6000;
// ms: a copy opened longer ago than this was made again by Herdr (a restart), not just now.
const FRESH = 10000;
// ms after the editor is first drawn with its cursor at the end of the text: the cursor then
// goes up to the line asked for, and the editor, scrolling up only as far as it must, shows
// that line at its top. A frame has been drawn by then.
const AIM = 50;
// px: the narrowest the conflict band's words go beside its buttons before taking a line of
// their own.
const WRAP_AT = 200;
// What file-write.js needs of Herdr.
const HOST = { exec, readTextFile, writeTextFile, appHome };

// ---- opening

const nameOf = (path) => String(path ?? "").split("/").pop();
const propsOf = ({ root, on = null, path, rev = null, line = 1 }) => ({ root, on, path, rev, line, at: Date.now() });

// openFileView(t, { root, on, path, rev, line }): a File tab in the shown space. rev: a
// commit (Open Repository Version: read only, the tab named with its short hash), or null:
// the file on disk, to edit. t: the opener's t (its language names a commit's tab).
export function openFileView(t, file) {
  const name = nameOf(file.path);
  openTab("compare-file", propsOf({ ...file, rev: file.rev ?? null }), file.rev ? t("compare.revisionFileTab", { name, rev: short(file.rev) }) : name);
}

// openFileBeside({ root, on, path, line }) → whether it opened: the file on disk, to edit,
// in a pane right of the pane that has the focus, where a File popup's Keep Beside puts it
// (ui.js openBeside). False when no pane has the focus. Throws when Herdr refuses the split.
export function openFileBeside(file) {
  return openBeside("compare-file", propsOf({ ...file, rev: null }), nameOf(file.path));
}

// ---- the tab

export default class FileTab {
  init(p, cx) {
    this.root = p.root ?? null; this.on = p.on ?? null; this.path = p.path ?? ""; this.rev = p.rev ?? null;
    this.line = Number.isInteger(p.line) && p.line > 1 ? p.line : 1;
    this.file = this.root && this.path ? joinPath(this.root, this.path) : null;
    this.fresh = typeof p.at === "number" && Date.now() - p.at < FRESH;
    // What is shown, one of: the editor (EditorState: read only when `lock`), the rows
    // (CodeRows: a text over EDIT_CHARS characters), a note (a message key), or, before the
    // first answer, none of them.
    this.editor = null; this.rows = null; this.note = null;
    this.shown = null; // the text the editor or the rows were made from
    this.placed = false; // the cursor was put on `line`
    // The file being edited (file-edit.js doc), null while it is read only.
    this.doc = null;
    // Why it is read only: "rev", readOf's lock ("notUtf8", "tooLong"), saveLock's ("window",
    // "machine"), or null.
    this.lock = null;
    // saveLock's answer for this tab's machine, asked once: undefined until it comes.
    this.machineLock = this.rev ? null : undefined;
    this.unsaved = false; this.saving = false;
    // read: an answer was taken (until then any answer shows, a missing file too). unread: why
    // the disk can't be read now, while there are edits to keep (file-edit.js readStep).
    this.read = false; this.unread = null;
    // made: a body (editor, rows) was made before: only the first one may take the keyboard
    // for being fresh (file-edit.js keyboardOf). typing: the editor has the keyboard.
    this.made = false; this.typing = false;
    // The line the cursor goes to once the editor has been drawn (AIM), or null.
    this.aim = null; this.aiming = oneTimer();
    this.keys = saveKey(hostWindow()?.platform ?? null);
    this.handle = cx.focus_handle();
    // drawn: render ran since the last wake. stale: a wake came while it hadn't.
    this.drawn = false; this.stale = false;
    this.waking = oneTimer();
    this.watcher = null;
    cx.timer.after(0, (cx) => { if (this.closed) return; this.load(cx); cx.notify(); });
    cx.timer.after(FIRST_LOOK, (cx) => { if (!this.answered && !this.closed) { this.loading = false; this.load(cx); } });
    // A commit's file doesn't change: only the file on disk is followed.
    if (!this.rev) {
      cx.timer.every(POLL, (cx) => this.wake(cx));
      this.watch(cx);
    }
  }

  // A closed copy neither reads nor keeps what lands after: letGo emptied it (main.js close).
  // A read while a save runs waits for it: the save reads again when it ends.
  load(cx) {
    if (this.closed) return;
    if (this.loading || this.saving) { this.again = true; return; }
    if (!this.file) { this.answered = true; this.note = NOTES.unreadable; return; }
    this.loading = true; this.again = false;
    spawnOrUndo(cx, () => { this.loading = false; }, async (cx) => {
      try {
        if (this.rev) {
          const r = await readRevisionFile(makeGit(exec, this.on, { wait: this.wait }), this.root, { rev: this.rev, path: this.path });
          if (this.closed) return;
          this.answered = true;
          this.take(r.ok ? { text: r.binary ? "\0" : r.text } : { refused: "unreadable" });
        } else {
          if (this.machineLock === undefined) this.machineLock = await saveLock(HOST, { on: this.on, platform: hostWindow()?.platform ?? null });
          const text = await readTextFile(this.file, { on: this.on });
          if (this.closed) return;
          this.answered = true;
          this.take({ text });
        }
      } catch (error) {
        if (this.closed) return;
        this.answered = true;
        this.take({ refused: readRefusal(error) });
      } finally {
        this.loading = false;
        if (this.again && !this.closed) this.load(cx);
        if (!this.closed) cx.notify();
      }
    });
  }

  // A read's answer: { text } (readTextFile's: null when no file is there) or { refused }
  // (file-edit.js readRefusal). With edits, a text goes to follow; else readStep decides.
  take(answer) {
    const first = !this.read;
    this.read = true;
    if (this.doc && !("refused" in answer)) { this.unread = null; this.follow(answer.text); return; }
    const step = readStep({ read: !first, shown: this.shown, note: this.note, unread: this.unread, dirty: this.unsaved }, answer);
    if (step === "same") return;
    if (step.unread) { this.unread = step.unread; return; }
    this.unread = null;
    if (step.note) { this.showNote(step.note); return; }
    const read = readOf(answer.text);
    if (!this.refresh(answer.text, read)) this.show(answer.text, read);
  }

  // A new read of the file being edited (text: null when it is gone), beside the edits.
  follow(text) {
    const read = readOf(text);
    const value = this.editor.value();
    if (read.kind === "binary" || read.lock) {
      // The disk now holds what can't be edited: shown so with no edits; with edits, a
      // conflict whose Reload from Disk shows it so.
      if (!dirty(this.doc, value)) this.show(text, read);
      else this.doc = { ...this.doc, conflict: { disk: text } };
      return;
    }
    const next = diskRead(this.doc, read.kind === "gone" ? null : text, value);
    this.doc = next.doc;
    if (next.load !== undefined) this.setText(next.load);
    this.unsaved = dirty(this.doc, this.editor.value());
  }

  // A read-only text that changed on disk goes into the editor or the rows already showing
  // it, not new ones: a released editor's memory may not come back to the mods' heap.
  // False when it needs show (another kind of text, or a lock that changed).
  refresh(text, read) {
    if (read.kind !== "text" || this.note) return false;
    const lock = this.rev ? "rev" : read.lock ?? this.machineLock ?? null;
    if (this.editor && lock && lock === this.lock && text.length <= EDIT_CHARS) this.setText(text);
    else if (this.rows && text.length > EDIT_CHARS) { this.rows.show(text, this.path); this.lock = lock; }
    else return false;
    this.shown = text;
    return true;
  }

  // A notice in place of the text (a NOTES key): what was shown goes, edits there were none.
  showNote(note) {
    this.drop();
    this.doc = null; this.unsaved = false; this.shown = null; this.lock = null;
    this.note = note;
  }

  // Whether the body shown now has the keyboard: the editor (its focus and blur), or the rows
  // (the tab's own handle).
  hasKeyboard() {
    if (this.editor) return this.typing;
    return Boolean(this.rows) && this.handle.is_focused();
  }

  // Whether the body about to be made takes the keyboard (file-edit.js keyboardOf).
  takesKeyboard(had) {
    const takes = keyboardOf({ first: !this.made, fresh: this.fresh, had });
    this.made = true;
    return takes;
  }

  // Shows a text afresh: in an editor (to edit unless locked), as rows, or as a note.
  show(text, read) {
    const at = this.cursor(), had = this.hasKeyboard();
    this.drop();
    this.doc = null; this.unsaved = false; this.shown = text;
    if (read.kind !== "text") { this.note = NOTES[read.kind]; this.lock = null; return; }
    this.note = null;
    this.lock = this.rev ? "rev" : read.lock ?? this.machineLock ?? null;
    if (text.length > EDIT_CHARS) {
      this.rows = new CodeRows("file-tab-rows", this);
      this.rows.show(text, this.path);
      if (!this.placed) { this.rows.scrollToLine(this.line); this.placed = true; }
      if (this.takesKeyboard(had)) this.handle.focus();
      return;
    }
    const t = theme(), tabs = /^\t/m.test(text);
    this.editor = EditorState.new({
      language: editorLanguage(this.path), readonly: Boolean(this.lock), value: text,
      font_family: settings().font_family, font_size: SIZE,
      tab_size: tabs ? 4 : 2, hard_tabs: tabs,
      syntax: Object.fromEntries(Object.entries(SYNTAX).filter(([kind]) => kind !== "plain").map(([kind, color]) => [kind, t[color]])),
    });
    if (!this.lock) {
      this.doc = opened(text);
      this.editor.on("change", (_e, cx) => this.edited(cx));
    }
    this.editor.on("focus", () => { this.typing = true; });
    this.editor.on("blur", () => { this.typing = false; });
    // The cursor on the line asked for, the first time; afterwards where it was. An editor
    // scrolls only as far as shows its cursor, so the first time the cursor starts at the end
    // and goes up to the line once drawn (AIM): the line is then at the top, as it was at the
    // top of the File popup.
    if (this.placed) this.put(Math.min(at, text.length));
    else {
      const start = lineStart(text, this.line);
      this.put(start > 0 ? text.length : 0);
      this.aim = start > 0 ? start : null;
    }
    this.placed = true;
    if (this.takesKeyboard(had)) this.editor.focus();
  }

  cursor() {
    try { return this.editor ? this.editor.selected_range().start : 0; } catch { return 0; }
  }

  // set_selected_range throws for a place outside the text: the callers keep it inside.
  put(at) {
    try { this.editor.set_selected_range({ start: at, end: at }); } catch { /* the cursor stays where the editor put it */ }
  }

  // The file's new text in the editor, the cursor and the view where they were. Not
  // set_value, which puts the cursor at the start and the view at the top: the stretch that
  // changed is selected and replaced (file-edit.js reloadEdit), then the cursor goes where the
  // change carried it. The view stays while the cursor is in it (a cursor out of view is
  // scrolled to). The replace is one undo step. set_value when the editor's text came out
  // otherwise (a selection the editor widened to a whole character).
  setText(text) {
    const edit = reloadEdit(this.editor.value(), text, this.cursor());
    if (!edit) return;
    try {
      this.editor.set_selected_range({ start: edit.start, end: edit.end });
      this.editor.replace(edit.text);
    } catch { /* set_value below */ }
    if (this.editor.value() !== text) this.editor.set_value(text);
    this.put(edit.cursor);
  }

  drop() {
    this.editor?.release();
    this.editor = null; this.rows = null; this.typing = false; this.aim = null;
  }

  edited(cx) {
    if (!this.doc || !this.editor) return;
    const was = this.unsaved;
    this.unsaved = dirty(this.doc, this.editor.value());
    if (this.unsaved !== was) cx.notify();
  }

  // save(cx, how) → whether a write started. how: saveOf (cmd+S, Save) or overwriteOf (a
  // conflict's Overwrite, or Save Again for a deleted file).
  save(cx, how = saveOf) {
    if (!this.doc || !this.editor || this.saving) return false;
    const save = how(this.doc, this.editor.value());
    if (!save) return false;
    this.saving = true;
    this.doc = { ...this.doc, failure: null };
    spawnOrUndo(cx, () => { this.saving = false; }, async (cx) => {
      let outcome;
      try { outcome = await writeFile(HOST, this.file, save.text, save.expected, { on: this.on }); }
      catch (error) { outcome = { saved: false, failure: { reason: "other", detail: String(error?.message ?? error ?? "") } }; }
      this.saving = false;
      if (this.closed || !this.doc || !this.editor) return;
      this.doc = savedAs(this.doc, save, outcome);
      this.unsaved = dirty(this.doc, this.editor.value());
      // What changed on disk while it saved shows now.
      this.load(cx);
      cx.notify();
    });
    return true;
  }

  // Reload from Disk: the edits dropped for what the conflict found there.
  reloadDisk() {
    const next = this.doc && discard(this.doc);
    if (!next) return;
    const read = readOf(next.load);
    if (read.kind !== "text" || read.lock) return this.show(next.load, read);
    this.doc = next.doc;
    this.setText(next.load);
    this.unsaved = dirty(this.doc, this.editor.value());
  }

  // Only this computer's folders can be watched; the root's watch is shared with the Files
  // panel's (Herdr gives a folder one watch for every caller).
  watch(cx) {
    if (this.on || this.rev || !this.root || !this.path || this.watcher || this.closed) return;
    const mine = this.watcher = { handle: null };
    mine.handle = watchSettled(this.root, {
      live: () => !this.closed, settle: 0,
      wakes: (changed) => touchesFile(changed, this.root, this.path), wake: (cx) => this.wake(cx),
      // The folder can't be watched: the timer still reads, and the next read tries again.
      failed: () => { if (this.watcher === mine) this.watcher = null; },
    }, cx);
  }

  unwatch() {
    const mine = this.watcher;
    this.watcher = null;
    mine?.handle?.stop();
  }

  // Reads again, but only a copy drawn since its last wake (as view-diff.js wake).
  wake(cx) {
    if (!this.drawn) { this.stale = true; this.unwatch(); return; }
    this.drawn = false; this.stale = false;
    this.load(cx);
    this.watch(cx);
  }

  // What a closed copy holds goes now: letGo (main.js close) empties one level of the screen
  // only, and a conflict keeps the whole file's text a level down.
  close() {
    this.closed = true; this.unwatch(); this.drop();
    this.doc = null; this.shown = null;
  }

  // The words after the file's name (file-edit.js headerMarks): the commit, why it is read
  // only, a file gone from disk, a disk that can't be read now, unsaved edits. They give way
  // before the Save button does.
  marks(t) {
    const words = {
      rev: () => [t.muted, short(this.rev)],
      lock: () => [t.muted, this.t(`files.edit.lock.${this.lock}`, { n: grouped(EDIT_CHARS) })],
      gone: () => [t.ansi3, this.t("files.edit.gone")],
      unread: () => [t.ansi3, this.t(this.unread === "tooLarge" ? "files.edit.unreadLarge" : "files.edit.unread")],
      unsaved: () => [t.accent, `● ${this.t("files.edit.unsaved")}`],
    };
    const marks = headerMarks({ rev: Boolean(this.rev), lock: Boolean(this.lock), gone: Boolean(this.doc?.gone), conflict: Boolean(this.doc?.conflict), unread: Boolean(this.unread), unsaved: this.unsaved });
    return marks.map((mark) => {
      const [color, text] = words[mark]();
      return div().min_w(0).flex_shrink_1().truncate().text_size(12).text_color(color).child(text);
    });
  }

  // A conflict: the file changed (or was deleted) on disk while there were edits.
  conflictBar(t) {
    const c = this.doc?.conflict;
    if (!c) return null;
    const gone = c.disk === null;
    // The words take a line of their own once the pane is too narrow for them beside the
    // buttons (WRAP_AT), and the buttons wrap under each other: every line shows.
    return h_flex().id("file-tab-conflict").w_full().flex_none().flex_wrap().gap(8).px(10).py(5).items_center().border_b(1).border_color(t.border).bg(t.raised).text_size(12.5)
      .child(div().flex_grow(1).flex_shrink(1).flex_basis(WRAP_AT).min_w(0).text_color(t.ansi3).child(this.t(gone ? "files.edit.deleted" : "files.edit.changed")))
      .child(h_flex().flex_none().max_w_full().flex_wrap().gap(8)
        .child(button("file-tab-overwrite", this.t(gone ? "files.edit.saveAgain" : "files.edit.overwrite"), t, { busy: this.saving, onClick: (_e, cx) => { this.save(cx, overwriteOf); cx.notify(); } }))
        .when(!gone, (el) => el.child(button("file-tab-reload", this.t("files.edit.reload"), t, { disabled: this.saving, onClick: (_e, cx) => { this.reloadDisk(); cx.notify(); } }))));
  }

  failureStrip(t) {
    const f = this.doc?.failure;
    if (!f) return null;
    const said = [this.t(`files.edit.failure.${f.reason}`), f.detail].filter(Boolean).join("\n");
    // As tall as its words: one sentence and the system's reason, no git output to scroll.
    return errorStrip("file-tab-failure", said, t, (_e, cx) => { if (this.doc) this.doc = { ...this.doc, failure: null }; cx.notify(); }, { fit: true });
  }

  render(cx) {
    this.drawn = true;
    // Nothing may start inside render: the read a hidden copy skipped starts in a timer.
    if (this.stale) this.waking.after(cx, 0, (cx) => this.wake(cx));
    if (this.aim !== null && this.editor) this.aiming.after(cx, AIM, () => { if (this.aim !== null && this.editor) this.put(this.aim); this.aim = null; });
    const t = theme();
    const parts = this.path.split("/"), name = parts.pop(), folder = parts.join("/");
    const body = this.editor ? Editor.new(this.editor).flex_1().min_h(0)
      : this.rows ? div().flex_1().min_h(0).min_w(0).overflow_hidden().child(this.rows.render(t, cx))
      : this.note ? notice(this.t(this.note), t)
      : div().flex_1().min_h(0).w_full().child(skeleton(t, undefined, this.waitSize ??= skeletonSize("file-tab-wait")));
    const cut = this.rows?.cut === "lines" ? this.t("files.read.cutLines", { n: grouped(SHOW_LINES) })
      : this.rows?.cut === "chars" ? this.t("files.read.cutChars", { n: grouped(SHOW_CHARS) }) : null;
    const marks = this.marks(t), conflict = this.conflictBar(t), failure = this.failureStrip(t);
    return v_flex().id("file-tab").size_full().min_w(0).min_h(0).bg(t.background).text_color(t.foreground).text_size(13)
      .track_focus(this.handle)
      .when(Boolean(this.rows), (el) => el.on_mouse_down("left", () => this.handle.focus()))
      // Keys reach here while the tab or the editor in it has the keyboard.
      .on_key_down((e, cx) => {
        if (e.keystroke === this.keys.keystroke && this.doc) { cx.stop_propagation(); this.save(cx); cx.notify(); return; }
        const scroll = this.rows && SCROLL_KEYS[e.keystroke];
        if (!scroll) return;
        cx.stop_propagation();
        if (this.rows.act(scroll)) cx.notify();
      })
      .child(h_flex().h(ROW + 10).flex_none().w_full().min_w(0).px(10).gap(8).items_center().border_b(1).border_color(t.border)
        .child(fileGlyph(this.path, { dark: darkLook(t.background) }))
        .child(div().flex_shrink_1().min_w(0).max_w(360).truncate().font_semibold().child(name))
        .when(Boolean(folder), (el) => el.child(div().flex_shrink_1().min_w(0).truncate().text_color(t.dim).child(folder)))
        .children(marks)
        .child(spacer())
        .when(Boolean(this.doc), (el) => el.child(button("file-tab-save", this.t("files.edit.save"), t, {
          kind: this.unsaved ? "primary" : "plain", disabled: !this.unsaved || Boolean(this.doc?.conflict), busy: this.saving,
          title: this.t("files.edit.saveTip", { key: this.keys.label }), onClick: (_e, cx) => { this.save(cx); cx.notify(); },
        }))))
      .when(Boolean(conflict), (el) => el.child(conflict))
      // Under the header, beside the Save that failed: at the foot of a tall pane it is out of sight.
      .when(Boolean(failure), (el) => el.child(failure))
      .when(Boolean(cut), (el) => el.child(div().flex_none().w_full().px(10).py(5).border_b(1).border_color(t.border).bg(t.raised).text_size(12).text_color(t.ansi3).child(cut ?? "")))
      .child(body);
  }
}
