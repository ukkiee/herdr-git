// Git console: every git command git-tools ran that may write (git.js records them,
// app-files.js keeps them), oldest first: the time, repository, machine and command
// line, then what git printed (a long output's start and end, with a row saying how much
// of its middle was left out), then the exit code when it failed. A row with the day
// (Today, Yesterday or the date) goes before each day's first command: the time alone
// reads as today's. It is one row as high as the others, so the list's fixed row height
// and the way to the end stay as they are.
// Two places show it (ui.js showConsole). In the git-tools layout it is the Git panel's
// Console tab, a layout block (layout.mjs, props.panel). In other layouts it is a space
// tab, one per space:
//   herdr-app do tab.new '{"name":"Console","mod":"git-tools","props":{"view":"console"}}'
// A tool strip on its left: Soft-Wrap, Scroll to End, and Clear All, which hides the lines
// read so far on this copy only (git-console.js afterClear): the log stays, since every
// console reads it. Git Console and View in Console (ui.js showConsole) bring the whole log
// back on the console they bring forward.
// Soft-Wrap is app-wide (the app setting console.softWrap, the bus's "console-wrap" event
// tells the other consoles). On, long lines are cut into rows that fit the list's width
// (console-wrap.js), as the list draws every row at one height.
// The log is read again when a copy says it grew (the bus's "console" event), or when
// this copy missed events.

import { div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, settings, panes } from "herdr";
import { panelFrame, iconButton, notice, notify, broadcast, skeleton, skeletonSize, WindowedList, CONSOLE_END, activeSpaceId, omittedText, readFailure, reworded } from "../shared/ui.js";
import { readConsole, CONSOLE_EVENT, appSetting, saveAppSetting } from "../../out/app-files.js";
import { consoleRows, afterClear } from "../../out/git-console.js";
import { formatDay } from "../../../core/i18n/i18n.js";
import { spawnOrUndo, oneTimer } from "../logic/later.js";
import { wrapJob, wrapSome, firstOf, place, TEXT_SIZE, PAD, INDENT, GAP } from "../logic/console-wrap.js";
import { consoleEndFor } from "../logic/git-panel.js";
import { TOOLS_WIDTH } from "../panels/log-branches.js";

const ROW_H = 20;
const WRAP_KEY = "console.softWrap";
const WRAP_EVENT = "console-wrap";

const pad2 = (n) => String(n).padStart(2, "0");
const clock = (ms) => { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`; };

export default class Console {
  init(props, cx) {
    this.inPanel = Boolean(props?.panel);
    this.list = new WindowedList("console-list", { rowHeight: ROW_H });
    this.rows = [];
    this.loaded = false;
    this.error = null;
    this.lastId = null; // the id of the log's last record in the last read
    this.clearedAfter = null; // Clear All: what lastId was then; only records added later show
    this.wrap = false; // Soft-Wrap
    this.width = 0; // the list's width in layout px, 0 until drawn
    this.wrapped = null; // the last cut that finished (console-wrap.js wrapJob): what Soft-Wrap draws
    this.cutting = null; // a cut under way, of this.rows for this.width
    this.cutter = oneTimer(); // the next part of that cut
    this.load(cx);
    this.loadWrap(cx);
  }

  // The language changed (main.js): a failure the console worded is worded again (ui.js reworded).
  spoke() { this.error = reworded(this.error, this.t); }

  // What the list draws: { shown, from }, from[k] being the index in this.rows of the row
  // shown[k] came from (null: shown is this.rows). With Soft-Wrap on, the last cut that
  // finished: until the next one lands (rewrap) it may be of an older read or width.
  view() {
    return this.wrap && this.wrapped ? this.wrapped : { shown: this.rows, from: null };
  }

  // The newest line is in view: new lines keep it so. Scrolled up, the view stays put.
  atEnd() { return this.list.top >= this.list.limit(this.view().shown.length); }

  // What the list draws changes (`change` does it): the row at the top stays at the top, or
  // the end stays in view.
  reflow(change, cx) {
    const end = this.atEnd(), before = this.view();
    const top = before.from ? before.from[this.list.top] ?? this.rows.length : this.list.top;
    change();
    const after = this.view();
    this.list.scrollTo(end ? after.shown.length : after.from ? firstOf(after.from, top) : top, after.shown.length);
    cx.notify();
  }

  // With Soft-Wrap on, this.rows are cut for this.width a part per timer turn (console-wrap.js
  // wrapSome): a 512 KiB log cut at once took over 100 ms in the app on a slow machine, past
  // render's limit. The first part is cut at once, so a short log lands at once; until a long
  // one lands, the list keeps what it drew.
  rewrap(cx) {
    const w = this.wrapped;
    if (!this.wrap || !this.width || (w && w.rows === this.rows && w.width === this.width)) { this.cutting = null; return; }
    const job = this.cutting;
    if (!job || job.rows !== this.rows || job.width !== this.width) this.cutting = wrapJob(this.rows, this.width);
    this.cutMore(cx);
  }

  cutMore(cx) {
    const job = this.cutting;
    if (!job) return;
    if (!wrapSome(job)) { this.cutter.after(cx, 0, (cx) => this.cutMore(cx)); return; }
    this.cutting = null;
    this.reflow(() => { this.wrapped = job; }, cx);
  }

  // Soft-Wrap turned, here or by another console. Off, the cut goes with it.
  setWrap(on, cx) {
    if (on === this.wrap) return;
    if (on) { this.wrap = true; this.rewrap(cx); cx.notify(); return; }
    this.cutting = null;
    this.reflow(() => { this.wrap = false; this.wrapped = null; }, cx);
  }

  // Soft-Wrap as saved (at start, and when another console turned it).
  loadWrap(cx) {
    cx.spawn(async (cx) => {
      this.setWrap((await appSetting(WRAP_KEY, false)) === true, cx);
    });
  }

  // The Soft-Wrap button: turned here at once, then saved, then the other consoles told.
  turnWrap(cx) {
    const on = !this.wrap;
    this.setWrap(on, cx);
    cx.spawn(async () => {
      const r = await saveAppSetting(WRAP_KEY, on);
      if (r.ok) broadcast({ type: WRAP_EVENT });
      else notify({ title: this.t("console.wrapNotSaved"), body: r.err ?? "", level: "error" }, this.t);
    });
  }

  load(cx) {
    if (this.loading) { this.again = true; return; }
    this.loading = true;
    spawnOrUndo(cx, () => { this.loading = false; }, async (cx) => {
      const r = await readConsole();
      this.loading = false;
      const follow = this.atEnd() || this.toEndNext;
      this.toEndNext = false;
      if (r.ok) {
        this.lastId = r.entries.at(-1)?.id ?? null;
        this.rows = consoleRows(afterClear(r.entries, this.clearedAfter));
        this.error = null;
        this.rewrap(cx);
      } else this.error = readFailure(this.t, { msg: { key: "console.readFailed", args: { err: r.err } } });
      this.loaded = true;
      if (follow) { const n = this.view().shown.length; this.list.scrollTo(n, n); }
      if (this.again) { this.again = false; this.load(cx); }
      cx.notify();
    });
  }

  event(e, cx) {
    // A "changed" without a root stands for events that went unseen: one may be ours.
    if (e.type === CONSOLE_EVENT || (e.type === "changed" && !e.root)) this.load(cx);
    if (e.type === WRAP_EVENT || (e.type === "changed" && !e.root)) this.loadWrap(cx);
    // Git Console or View in Console (ui.js showConsole) brought this console forward: the
    // whole log, freshly read, at its end. Another console's is left alone.
    if (e.type === CONSOLE_END && consoleEndFor(e, { panel: this.inPanel, tab: this.tab(), space: activeSpaceId() })) {
      this.clearedAfter = null;
      this.toEndNext = true;
      this.load(cx);
    }
  }

  // The tab this console's pane is in, or null: the Git panel's block has none, and a tab's
  // screen knows its pane once main.js has found it (claimTab).
  tab() {
    if (this.inPanel || !this.tabPane) return null;
    return panes().find((p) => p.pane === this.tabPane)?.tab ?? null;
  }

  toEnd(cx) {
    const n = this.view().shown.length;
    this.list.scrollTo(n, n);
    cx.notify();
  }

  // Clear All: the lines read so far go from this copy; what is recorded later shows.
  // Whether Clear All can be used: with lines, and, in a space tab, once the console knows
  // its tab. One that doesn't (opened by an older version, its pane not given by Herdr after
  // a restart) can't tell a console-end is for it (git-panel.js consoleEndFor): cleared, it
  // would never show a failure again. Closed and opened again by Git Console it knows it.
  clearable() { return this.rows.length > 0 && (this.inPanel || this.tab() !== null); }

  clear(cx) {
    if (this.lastId === null || !this.clearable()) return;
    this.clearedAfter = this.lastId;
    this.rows = [];
    this.rewrap(cx);
    this.list.scrollTo(0, 0);
    cx.notify();
  }

  // now: the time render started, the "today" of the day rows. The paddings and gaps are
  // console-wrap.js's, which cuts rows to fit them.
  drawRow(r, i, t, now) {
    const line = div().id(`console-row-${i}`).h(ROW_H).w_full().min_w(0).flex_none().px(PAD).flex().items_center().whitespace_nowrap().overflow_hidden();
    if (r.kind === "day") {
      return line.gap(8).text_color(t.dim)
        .child(div().flex_none().font_semibold().child(formatDay(r.at / 1000, this.lang, now)))
        .child(div().flex_1().min_w(0).h(1).bg(t.border));
    }
    if (r.kind === "command") {
      // A command's later pieces under Soft-Wrap keep its time and place unseen, so their
      // text starts under its text whatever the font draws them as.
      const more = r.more === true;
      return line.gap(GAP)
        .child(div().flex_none().text_color(t.dim).when(more, (el) => el.opacity(0)).child(clock(r.at)))
        .child(div().flex_none().text_color(t.dim).when(more, (el) => el.opacity(0)).child(place(r)))
        .child(div().flex_1().min_w(0).truncate().text_color(r.failed ? t.ansi1 : t.foreground).child(r.text));
    }
    if (r.kind === "exit") return line.pl(INDENT).text_color(t.ansi1).child(this.t("console.exit", { code: r.code }));
    if (r.kind === "omitted") return line.pl(INDENT).text_color(t.muted).child(omittedText(r.chars, this.t));
    return line.pl(INDENT).text_color(t.dim).child(div().min_w(0).truncate().child(r.text || " "));
  }

  // The vertical strip, as the Log panel's Branch tree has (log-branches.js tools).
  tools(t) {
    return v_flex().id("console-tools").flex_none().w(TOOLS_WIDTH).h_full().py(5).gap(2).items_center().border_r(1).border_color(t.border)
      .child(iconButton("console-wrap", "soft-wrap", t, { title: this.t("console.softWrap"), active: this.wrap, onClick: (_e, cx) => this.turnWrap(cx) }))
      .child(iconButton("console-end", "scroll-end", t, { title: this.t("console.toEnd"), disabled: !this.rows.length || this.atEnd(), onClick: (_e, cx) => this.toEnd(cx) }))
      .child(iconButton("console-clear", "clear", t, { title: this.t(this.rows.length && !this.clearable() ? "console.clearReopen" : "console.clear"), disabled: !this.clearable(), onClick: (_e, cx) => this.clear(cx) }));
  }

  render(cx) {
    // A cut whose next part found no timer goes on from a later draw.
    if (this.cutting && !this.cutter.busy()) this.cutter.after(cx, 0, (cx) => this.cutMore(cx));
    const t = theme(), now = new Date(), rows = this.view().shown;
    const body = !this.loaded ? skeleton(t, undefined, this.listSize ??= skeletonSize("console-wait"))
      : this.error ? notice(this.error, t)
      : !this.rows.length ? notice(this.t(this.clearedAfter === null ? "console.empty" : "console.cleared"), t)
      : div().flex_1().min_h(0).w_full().font_family(settings().font_family ?? "JetBrains Mono").text_size(TEXT_SIZE)
        .child(this.list.render(rows.length, (i) => this.drawRow(rows[i], i, t, now), t));
    const card = panelFrame("console", t)
      .child(h_flex().id("console-body").flex_1().min_h(0).w_full().items_start()
        .child(this.tools(t))
        .child(v_flex().id("console-lines").flex_1().min_w(0).h_full().min_h(0)
          .on_size_change((size, cx) => {
            // Window px, as the size comes, made layout px, as console-wrap.js counts in.
            const width = size.width / (settings()?.zoom || 1);
            if (width !== this.width) { this.width = width; this.rewrap(cx); }
          })
          .child(body)));
    // In the Git panel the layout pads the block left and right only: the gap to the status
    // bar is this one, as under the Log panel (view-log.js render). A tab is padded by its pane.
    return this.inPanel ? div().id("console-root").size_full().min_h(0).pb(8).child(card) : card;
  }
}
