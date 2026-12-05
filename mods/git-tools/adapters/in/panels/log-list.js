// Commit list: the middle column of the Log panel. One row per commit: graph, subject,
// Ref labels, author, time. Reads 1,000 commits at a time and the next 1,000 when the
// end comes near. The first look at a repository, a branch or a filter is read twice:
// without tags, which answers at once, and in full (see preview).
//
// A part of the Log panel, like log-branches.js, log-filters.js and log-details.js.
// The panel (view-log.js) makes one of each, calls init once and render on every render.
// `host` is the panel:
//   host.repo                  { git, root, on, folder }, or null outside a repository and
//                              while the panel still looks for it
//   host.frame                 what the panel draws for that search (log-frame.js logFrame):
//                              { columns, waiting, empty }
//   host.branch                the ref the list is limited to, or null (all branches).
//                              The Branch tree and the Branch filter read and set this one value.
//   host.setBranch(ref, cx)    sets it (null clears) and reads the list again
//   host.filterArgs            extra `git log` arguments from the filter row ([] when none)
//   host.setFilterArgs(a, cx)  sets them and reads the list again
//   host.selected              the commit last clicked among those picked (as git-log.js
//                              returns it), or null: what a one-commit action works on
//   host.select(hash, cx)      picks a commit that is in the list, alone (null clears)
//   host.pick(hash, cx)        the same for the person's own pick: a hash jump still
//                              running is dropped
//   host.pickWith(hash, { shift, cmd }, cx), host.pickForMenu(hash, cx), host.keepPicks(cx):
//                              Shift and Cmd clicks, a right-click, a list read again
//                              (log-select.js)
//   host.picks, host.isPicked(hash), host.pickedCommits() (newest first)
//   host.items(menu, ctx)      a menu's or toolbar's items now (log-menus.js menuItems with
//                              the actions this panel does); host.run(id, target, cx) runs
//                              one; host.itemTitle(item) is its tooltip
//   host.beginJump()           a new hash jump's turn; host.jumpLive(turn) is false once
//                              a newer jump, search, filter, pick or repository took over
//   host.goTo(hash, cx, turn?) Promise<true | false | null>: finds a commit by (short)
//                              hash, selects and reveals it; false when there is none,
//                              null when the jump was dropped. Await it inside cx.spawn.
//   host.reload(cx)            reads branches and commits again (after checkout, fetch, delete)
//   host.redraw(cx)            a read that ends the loading skeleton landed: draws it, from
//                              the panel's own timer as well (view-log.js redraw)
//   host.busy                  null, or the work of this panel's git write running now
//                              ({ key: "log.fetching" }); it may run on a repository the
//                              panel no longer shows (the panel follows the focused pane)
//   host.setBusy(work, cx, repo?)
//                              takes the repository's write lock (`repo` defaults to
//                              host.repo) → false, changing nothing, when this panel
//                              already writes or any copy holds it; null releases it
//   host.writeBlock()          why no write may start on host.repo now: this panel's own
//                              label, its write on another repository, another copy's
//                              ("Another git operation is running: …"), or null
//   host.writingHere()         host.busy while it runs on host.repo, else null: its key
//                              says which button spins
//   host.shows(repo)           true while the panel shows `repo`: a write that ended
//                              touches the selection, filters and strip only then
//   host.failedOn(repo, t, cx) shows a write's failure on `repo` in the strip, with the
//                              repository's folder name before it when the panel moved
//                              on; returns the text shown
//   host.fail(text, cx)        shows git's output in the panel's error strip (null clears it)
//   host.error                 the text in the error strip now, or null
//   host.errorMark             moves on every time the strip's text is set: whose error
//                              is shown, where the same words may come from two actions
//   host.fetch(cx)             Fetch with the busy lock, then every screen reads again
//   host.listWidth             px the Commit list has (narrow: it drops author, then time)
//   host.fixed                 { folder, on } for a Log tab on a chosen folder, else null
//   host.bus                   the panel's side of the bus, for ui.js openMenu
//   host.list, host.branches, host.details: the parts themselves (host.list.handle gets
//                              the keyboard back after a menu)
//   host.options               the graph and display options (log-options.js readOptions)
//   host.me                    the email git is configured with in host.repo, or null:
//                              whose commits My Commits highlights

import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { theme } from "herdr";
import { readLog, readNotPicked, labelRefs } from "../../../core/app/git-log.js";
import { formatTime } from "../../../core/i18n/i18n.js";
import { layoutGraph, collapseLinear, reachableFrom, longEdges, graphWindow, lineReach, linesIn, fitLabels } from "../logic/graph.js";
import { readArgs } from "../logic/log-options.js";
import { openCommitMenu } from "./log-details.js";
import { tip, ROW, row, notice, skeleton, skeletonSize, strokePath, WindowedList, openMenu, uiGlyph, peeking } from "../shared/ui.js";
import { relatives } from "../../../core/app/git-revision.js";
import { firstBatch } from "../logic/recent.js";
import { readsShort, rereadCount, misses } from "../logic/reread.js";
import { oneTimer, each } from "../logic/later.js";

const BATCH = 1000;
// Rows below the last one drawn within which the next batch starts reading.
const NEAR = 60;
const LANE = 14, PAD = 5, MID = ROW / 2;
const laneX = (lane) => PAD + lane * LANE + LANE / 2;
const lanePalette = (t) => [t.ansi4, t.ansi2, t.ansi3, t.ansi5, t.ansi6, t.ansi1, t.ansi12, t.ansi10, t.ansi13, t.ansi14];
// A row's own padding (row(): 2px left here, 8px right) and the 6px between its parts.
const ROW_PAD = 10, GAP = 6, AUTHOR = 120, TIME = 124, HASH = 64;
// Long edges off: a line this many rows long or more shows `part` rows at each end.
const LONG_EDGE = { long: 30, part: 1 };
// A folded line (a collapsed linear branch) is drawn in dashes, px.
const DASH = 4, DASH_GAP = 3;
// The subject keeps at least this much before Ref labels take the rest.
const SUBJECT_MIN = 40;
// 11px text with no way to measure it: a character is taken as 6.5px, above the
// interface font's real average, so a label counted as fitting does fit.
const LABEL_LOOK = { char: 6.5, pad: 12, gap: 4, most: 3 };
const STRIP = 3; // the sideways scroll strip under the graph part

// A row's long edge cut when it has none: shared, never changed.
const NONE = Object.freeze([]);

// A straight line from (x1, y1) to (x2, y2) in dashes, on a path builder.
function dashed(p, x1, y1, x2, y2) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (!length) return p.move_to(x1, y1).line_to(x2, y2);
  const dx = (x2 - x1) / length, dy = (y2 - y1) / length;
  for (let d = 0; d < length; d += DASH + DASH_GAP) {
    const e = Math.min(length, d + DASH);
    p = p.move_to(x1 + dx * d, y1 + dy * d).line_to(x1 + dx * e, y1 + dy * e);
  }
  return p;
}

// The Ref labels as the display options word them.
const labelLook = (options) => ({ compact: options.compactRefs, tagNames: options.tagNames });

// What a row draws, worked out once when the commits arrive: render only places it.
// The lines are graph.lines alone (render turns the ones in view into strokes); hide and
// arrows: the long edge cut's (graph.js longEdges), reach: graph.js lineReach's.
function rowModel(commit, graph, options) {
  return {
    commit, graph, hide: NONE, arrows: NONE, reach: lineReach(graph, laneX),
    lane: graph.lane, color: graph.color,
    width: PAD * 2 + graph.cols * LANE,
    labels: labelRefs(commit.refs, labelLook(options)),
    merge: commit.merge ?? commit.parents.length > 1, // collapseLinear's merge, as parents may fold into one
    head: commit.refs.some((r) => r.kind === "head"),
    minute: -1, time: "",
    fitRoom: -1, fit: null, // fitLabels' answer for the room it was worked out for
  };
}

// A filtered list has gaps between its commits, so there are no lines to draw: dots only.
const LONE = { lane: 0, color: 0, cols: 1, lines: [] };

export default class LogList {
  init(host, cx) {
    this.host = host;
    this.later = oneTimer(); // render's start of the next batch, one timer at a time
    this.list = new WindowedList("log-commits");
    // At the end of the rows read, scrolling down can't move the list, so a next batch
    // that failed there is read again on the wheel itself: once per input, never while a
    // read runs (loadMore checks), never from a redraw alone.
    this.list.onWheel = (rows, cx) => {
      if (rows > 0 && this.stalled && this.list.nearEnd(this.rows.length, NEAR)) this.loadMore(cx);
    };
    this.handle = cx.focus_handle();
    this.rows = [];
    this.index = new Map(); // hash → row number
    this.carry = null;
    // Everything read for the rows, in git's order: what a relayout (collapse, expand,
    // long edges) starts from. seen: how many commits git gave (merges left out under
    // No Merges count too: the next batch skips them). through: graph.js layoutGraph's.
    this.commits = [];
    this.loaded = new Set();
    this.seen = 0;
    // The most commits git gave the list in the view its rows are of (rowsView): a read again
    // that keeps fewer (reread.js) still reads this deep for what the person sees or picked.
    // Kept through a reload into another view until rows of that view land, so its first
    // read reads as deep as the list was read: a pick kept across views may sit that deep.
    this.deepest = 0;
    this.through = [];
    this.graphRows = []; // layoutGraph's row for each row in this.rows
    this.cuts = new Map(); // graph.js longEdges' answer the rows are drawn with
    this.collapsed = false; // Collapse Linear Branches is in effect (until Expand)
    this.current = new Set(); // the hashes HEAD reaches among those read
    // Non-Picked Commits: { key, hashes: Set } for the branch the list is limited to,
    // or null when it does not apply (no branch, the current one, a read that failed).
    this.notPicked = null;
    this.more = false; // commits beyond the ones read
    // { err, top, mark }: the next batch failed to read. mark: host.errorMark when its error
    // went up on the strip (null: not shown).
    this.stalled = null;
    this.loading = false;
    this.read = false; // false until the first read of this repository ends
    this.turn = 0;
    this.pending = null;
    this.previewed = false; // the rows are a preview's: no tags, the full read is on its way
    // The view the rows held were read for: this.view is the one last asked for, whose rows
    // may not have landed yet. A read again cuts the list short only over rows of its view.
    this.rowsView = null;
    // Go to Hash searches reading on (goTo), each by its live(): a read again keeps their depth
    // while one is live. One taken over waits for git before it ends, and keeps none.
    this.seeking = new Set();
    this.awaited = null; // the turn whose full read a preview may still stand in for
    // How far the graph part is scrolled sideways, px. One for the whole list, so lanes
    // stay joined from row to row. Kept as asked; each frame shows it clamped to what
    // the rows in view need (graphWindow), so scrolling down into narrower history
    // doesn't leave the graph scrolled past its lanes.
    this.left = 0;
  }

  filtered() { return Boolean(this.host.branch) || this.host.filterArgs.length > 0; }

  // Lines only make sense when every parent is in the list: not with the filter row's
  // arguments. A branch alone still has its whole history.
  graphed() { return this.host.filterArgs.length === 0; }

  // The graph options as graph.js takes them.
  graphOptions() { return { firstParent: this.host.options.firstParent, through: this.through }; }

  // r: a readLog answer. Collapsed, the whole list is laid out again (a commit read now
  // may make one above it a fork); else the new rows go on from the carry.
  add(r, fresh) {
    if (fresh) { this.commits = []; this.loaded = new Set(); this.seen = 0; this.through = []; this.carry = null; this.previewed = false; this.clearRows(); }
    this.commits.push(...r.commits);
    for (const c of r.commits) this.loaded.add(c.hash);
    this.seen += r.read ?? r.commits.length;
    this.deepest = Math.max(this.deepest, this.seen);
    if (r.through?.length) this.through.push(...r.through);
    if (this.collapsed && this.graphed()) this.relayout();
    else this.place(r.commits);
    this.settleRows();
  }

  clearRows() { this.rows = []; this.index = new Map(); this.graphRows = []; this.cuts = new Map(); }

  place(commits) {
    const graph = this.graphed() ? layoutGraph(commits, this.carry, this.graphOptions()) : null;
    if (graph) this.carry = graph.carry;
    for (let i = 0; i < commits.length; i++) {
      const g = graph ? graph.rows[i] : LONE;
      this.index.set(commits[i].hash, this.rows.length);
      this.rows.push(rowModel(commits[i], g, this.host.options));
      this.graphRows.push(g);
    }
  }

  // Every row again from what was read: after Collapse or Expand.
  relayout() {
    const top = this.rows[Math.min(this.list.top, this.rows.length - 1)]?.commit.hash ?? null;
    this.clearRows();
    this.carry = null;
    if (this.collapsed && this.graphed()) {
      const shown = collapseLinear(this.commits, this.graphOptions());
      const graph = layoutGraph(shown, null, this.graphOptions());
      for (let i = 0; i < shown.length; i++) {
        this.index.set(shown[i].hash, this.rows.length);
        this.rows.push(rowModel(shown[i], graph.rows[i], this.host.options));
        this.graphRows.push(graph.rows[i]);
      }
    } else this.place(this.commits);
    // The commit on top stays on top when it is still a row.
    const at = top ? this.index.get(top) : undefined;
    if (at !== undefined) this.list.top = at;
  }

  // What depends on all the rows read: the long edges' cuts and the current branch.
  settleRows() {
    const { options } = this.host;
    const cuts = !options.longEdges && this.graphed() ? longEdges(this.graphRows, LONG_EDGE) : new Map();
    for (const i of new Set([...this.cuts.keys(), ...cuts.keys()])) {
      const m = this.rows[i];
      if (!m) continue;
      const cut = cuts.get(i) ?? null;
      m.hide = cut?.hide ?? NONE;
      m.arrows = cut?.arrows ?? NONE;
    }
    this.cuts = cuts;
    const head = this.commits.find((c) => c.refs.some((ref) => ref.kind === "head"));
    this.current = reachableFrom(this.commits, head?.hash ?? null, this.graphOptions());
    this.headBranch = head?.refs.find((ref) => ref.current)?.name ?? null;
  }

  // Collapse Linear Branches (true) or Expand Linear Branches (false).
  setCollapsed(on, cx) {
    if (this.collapsed === on) return;
    this.collapsed = on;
    this.relayout();
    this.settleRows();
    // A picked commit folded away is no row any more: the ones still shown stay picked,
    // so Commit details and the toolbar act on the same commits.
    if (this.host.picks.picked.size) this.host.keepPicks(cx);
    cx.notify();
  }

  // The display options changed: the rows' labels, times and long edges again.
  restyle(cx) {
    for (const m of this.rows) { m.labels = labelRefs(m.commit.refs, labelLook(this.host.options)); m.fitRoom = -1; m.minute = -1; }
    this.settleRows();
    this.readNotPicked(cx);
    cx.notify();
  }

  // Non-Picked Commits applies to a list limited to another branch than the current one
  // (headBranch: the branch HEAD is on, from the refs read).
  readNotPicked(cx) {
    const { host } = this, repo = host.repo, branch = host.branch;
    const on = host.options.highlight.notPicked && repo && branch && branch !== "HEAD" && branch !== this.headBranch;
    if (!on) { this.notPicked = null; return; }
    const key = JSON.stringify([repo.root, repo.on, branch]);
    if (this.notPicked?.key === key) return;
    cx.spawn(async (cx) => {
      const r = await readNotPicked(repo.git, repo.root, branch);
      if (repo !== host.repo || branch !== host.branch) return;
      this.notPicked = r.ok ? { key, hashes: new Set(r.notPicked) } : null;
      cx.notify();
    });
  }

  // How many rows, from the top, a read again must hold again: down to the rows drawn and
  // NEAR below them (WindowedList want, where render's next batch starts, so the read
  // doesn't land where it starts at once), the last commit picked and the Shift range's
  // anchor (picked or not: Cmd-click takes a commit out and leaves it the anchor).
  depth() {
    const { picks } = this.host;
    let depth = this.list.want(NEAR);
    for (const hash of [...picks.picked, picks.anchor]) {
      const at = hash == null ? undefined : this.index.get(hash);
      if (at !== undefined && at >= depth) depth = at + 1;
    }
    return depth;
  }

  // The hashes a read again's answer must hold (reread.js misses): the commits picked, the
  // anchor, the rows drawn. Only those the list holds now: one it lacks already (a pick
  // waiting for the first read) is no sign of the answer's.
  kept() {
    const { picks } = this.host, { top } = this.list;
    const keep = [...picks.picked, picks.anchor].filter((hash) => hash != null && this.index.has(hash));
    for (let i = top; i < top + this.list.drawn(this.rows.length); i++) keep.push(this.rows[i].commit.hash);
    return keep;
  }

  // One read. `fresh`: from the top again; else the next batch. Resolves when the rows are
  // in place. A newer reload makes an older read's answer void.
  // A read again reads as far as the list was read (`all`: `deepest`, the view before's for
  // the first read of another view), but over rows of the same view (`moved` false) where
  // each row is one commit git gave (No Merges and Collapse Linear Branches off) and no live
  // Go to Hash search reads on (its batches are where it looks, not where the person is),
  // only as far as depth() (reread.js readsShort), within `deepest`; the rows past it are let go.
  fetch(fresh, moved = false) {
    const { host } = this, repo = host.repo, turn = fresh ? ++this.turn : this.turn, view = this.view;
    // Fixed here for every git log of this read: an option changed while it runs (a peek
    // takes new options at once and reads them at its next reload) waits for the next read.
    const args = { skip: fresh ? 0 : this.seen, branch: host.branch, extra: host.filterArgs, ...readArgs(host.options) };
    const read = (count) => readLog(repo.git, repo.root, { ...args, count });
    const deepest = Math.max(this.seen, this.deepest), all = rereadCount(Infinity, deepest, BATCH);
    // The view and options are this read's from its start; Collapse and a live search are
    // looked at again for the second try (one turned on while git answered reads deeper).
    const fixed = { fresh, moved, rowsView: this.rowsView, view, noMerges: args.noMerges };
    const need = () => (readsShort({ ...fixed, collapsed: this.collapsed, searching: this.searching() }) ? rereadCount(this.depth(), deepest, BATCH) : all);
    let count = fresh ? need() : BATCH;
    this.loading = true;
    const work = (async () => {
      let r = await read(count);
      // anew: the rows are replaced from the top, a read again or a next batch that met another
      // history. The refs are looked at only by the poll and the folder watch, so a commit may
      // land on top between a read and its next batch: --skip, counted in the history before,
      // then starts inside the rows held and a commit would be a row twice. Any commit of the
      // batch the list holds tells; the list is read from the top again as deep as the batch
      // would have taken it, its rows replaced as a read again replaces them. A commit gone from
      // above shifts no row into the batch and is not seen here: the batch skips one commit,
      // until the poll or the watch sees the refs moved and reads the list again.
      let anew = fresh;
      if (!fresh && r.ok && turn === this.turn && r.commits.some((c) => this.loaded.has(c.hash))) {
        anew = true; count = rereadCount(Infinity, args.skip + BATCH, BATCH); r = null;
        r = await readLog(repo.git, repo.root, { ...args, skip: 0, count });
      }
      // A full answer cut short of `all` is read once more as far as the list was read when
      // it may not hold what the person sees or uses (misses), or they scrolled or picked
      // past it while git answered. The answer it replaces is let go first: held until the
      // new one is parsed, it would sit in the heap every mod shares beside the rows and the
      // new answer.
      if (fresh && count < all && turn === this.turn && r.ok && r.commits.length >= count && (need() > count || misses(this.kept(), r.commits))) {
        count = all; r = null;
        r = await read(count);
      }
      if (turn !== this.turn) return null;
      this.loading = false; this.read = true; this.pending = null;
      // The full read is here (or failed): a preview that lands after it is void, also
      // while a next batch is being read.
      if (fresh) { this.awaited = null; if (!r.ok) this.previewed = false; }
      // A failed next batch keeps `more` and the rows read: the poll or the next scroll
      // reads that batch again (stalled holds where the list stood, so a redraw alone
      // doesn't retry it over and over).
      if (!r.ok) {
        if (fresh) this.more = false;
        // An error shown for an earlier try of this batch is still this batch's.
        else this.stalled = { err: r.err, top: this.list.top, mark: this.stalled?.mark ?? null };
        return r;
      }
      // recovered: the next batch that failed before and reads now; whoever asked for this
      // read takes its error off the strip (see recover).
      const recovered = !fresh && this.stalled ? this.stalled : null;
      this.stalled = null;
      // Over a preview the person may have scrolled already: the commit on top stays there
      // when it is among the rows read (commits only tags reach may have pushed it past
      // them: then the list stays at the same row number). At the very top it stays at
      // the top, where the newest commits are.
      const over = fresh && this.previewed;
      const top = over && this.list.top > 0 ? this.rows[this.list.top]?.commit.hash : null;
      // The first rows of another view: how deep the one before was read counts no more.
      if (fresh && this.rowsView !== view) this.deepest = 0;
      this.add(r, anew);
      if (fresh) this.rowsView = view;
      this.more = (r.read ?? r.commits.length) >= count;
      const at = top ? this.index.get(top) : undefined;
      if (at !== undefined) this.list.top = at;
      return { ...r, recovered, over, anew };
    })();
    this.pending = work;
    return work;
  }

  // The first look at a repository, a branch or a filter. The full read opens every tag,
  // to label commits and to find the ones only a tag reaches: in a repository with tens of
  // thousands of tags that takes a second or two, and the same read without tags a tenth
  // of that. So the rows without tags show first, and the full read replaces them when it
  // lands (it brings the tag labels and the commits only tags reach). Nothing is read on
  // from a preview: the next batch waits for the full read.
  preview(turn, moved, cx) {
    const { host } = this, repo = host.repo, view = this.view;
    cx.spawn(async (cx) => {
      const r = await readLog(repo.git, repo.root, { count: BATCH, branch: host.branch, extra: host.filterArgs, tags: false, ...readArgs(host.options) });
      // Void when the full read landed first or a newer reload began (`awaited` is this
      // turn only until then; `loading` won't do, a next batch sets it again).
      // An empty answer may only mean every commit hangs on a tag: the full read says.
      if (this.awaited !== turn || !r.ok || !r.commits.length) return;
      if (this.rowsView !== view) this.deepest = 0;
      this.add(r, true);
      this.rowsView = view;
      this.previewed = true; this.read = true;
      if (moved) this.list.top = 0;
      host.redraw(cx);
    });
  }

  // The panel calls this after host.reload and when host.branch or host.filterArgs change.
  // What is shown stays until the new commits are there.
  reload(cx) {
    const { host } = this, repo = host.repo;
    if (!repo) { this.turn++; this.forget(); this.carry = null; this.more = false; this.stalled = null; this.loading = false; this.read = false; this.previewed = false; this.awaited = null; this.key = null; return; }
    // Another sort or graph option is another view: read from the top, at the top.
    const key = JSON.stringify([repo.root, repo.on]), view = JSON.stringify([host.branch, host.filterArgs, readArgs(host.options)]);
    if (key !== this.key) { this.key = key; this.forget(); this.stalled = null; this.read = false; this.previewed = false; this.list.top = 0; this.left = 0; }
    const moved = view !== this.view;
    this.view = view;
    // Rows still on screen from the view before are not a preview of this one: where they
    // were scrolled to says nothing about the new list. How deep it was read stays until rows
    // of the new view land (fetch, preview): the new view's first read reads that deep.
    if (moved) this.previewed = false;
    const stalled = this.stalled;
    // Rows of this view already on screen are left as they are until the full read lands.
    const first = moved || !this.rows.length;
    cx.spawn(async (cx) => {
      const work = this.fetch(true, moved);
      this.awaited = first ? this.turn : null;
      // A preview the host refuses leaves the full read to land alone.
      if (first) each(() => this.preview(this.turn, moved, cx));
      const r = await work;
      if (!r) return;
      if (!r.ok) { this.failed = r.err; host.fail(r.err, cx); this.failedMark = host.errorMark; }
      else {
        // The read works again: its own old error goes, anyone else's stays, even in the
        // same words.
        if (this.failed && host.errorMark === this.failedMark) host.fail(null, cx);
        else if (stalled?.mark != null && host.errorMark === stalled.mark) host.fail(null, cx);
        this.failed = null;
        // A preview already put the list at the top of this view; from there on the
        // place is the person's.
        if (moved && !r.over) this.list.top = 0;
        // Picked commits may be gone (amended, filtered out); the ones still here stay
        // picked, and host.selected becomes the newly read object.
        if (host.picks.picked.size) host.keepPicks(cx);
        // The branches may have moved: git cherry is asked again.
        this.notPicked = null;
        each(() => this.readNotPicked(cx));
      }
      host.redraw(cx);
    });
  }

  // What the panel keeps of the list when it leaves the folder (view-log.js remember): the
  // commits of the first batch, not the rows (restore lays them out again), and the commit
  // on top. null when there is nothing whole to keep: not read yet, a first look whose
  // full read hasn't landed, a failed read, or a list recent.js firstBatch can't cut.
  // Copies: a list kept shown (a move inside the repository) reads on into its own arrays.
  keep() {
    if (!this.read || this.awaited !== null || this.failed || !this.key) return null;
    const first = firstBatch({ commits: this.commits, seen: this.seen, through: this.through }, BATCH);
    if (!first) return null;
    return {
      ...first, commits: [...first.commits], through: [...first.through], key: this.key, view: this.view, more: this.more || first.seen < this.seen,
      collapsed: this.collapsed, top: this.rows[this.list.top]?.commit.hash ?? null, left: this.left,
    };
  }

  // Back on a folder: what keep() gave, laid out as rows again, at the commit that was on
  // top (or the top, when it was past the first batch). With the key and the view the same,
  // the reload that follows leaves them until its read lands. Kept under another view (a
  // branch limit, which a move clears), the list is read afresh instead.
  restore(was) {
    const { host } = this;
    if (!was || !host.repo) return;
    const view = JSON.stringify([host.branch, host.filterArgs, readArgs(host.options)]);
    if (was.view !== view) return;
    this.key = was.key; this.view = view; this.rowsView = view;
    this.collapsed = was.collapsed;
    this.deepest = 0;
    this.add({ commits: was.commits, read: was.seen, through: was.through }, true);
    this.more = was.more;
    this.read = true;
    this.list.top = (was.top && this.index.get(was.top)) ?? 0;
    this.left = was.left;
  }

  // Nothing read is kept: another repository, or none.
  forget() {
    this.clearRows();
    this.commits = []; this.loaded = new Set(); this.seen = 0; this.deepest = 0; this.through = []; this.current = new Set(); this.notPicked = null;
    this.rowsView = null;
  }

  // Under Herdr's peek the next batch waits (ui.js peeking): the list's first draw once it
  // closes asks again (render), and so does the panel's poll for one that failed (retry).
  loadMore(cx) {
    if (this.loading || !this.more || !this.host.repo || peeking()) return;
    const work = this.fetch(false);
    cx.spawn(async (cx) => {
      const r = await work;
      if (r && !r.ok) this.stall(r, cx);
      else { this.recover(r, cx); this.repick(r, cx); }
      cx.notify();
    });
  }

  // The next batch failed: its error goes on the strip, marked as this batch's.
  stall(r, cx) {
    this.host.fail(r.err, cx);
    if (this.stalled) this.stalled.mark = this.host.errorMark;
  }

  // A next batch that failed reads now, by whatever way (scroll, poll, hash search): its
  // own old error goes from the strip while nothing else has been put there since; anyone
  // else's stays, even in the same words.
  recover(r, cx) {
    const mark = r?.ok ? r.recovered?.mark : null;
    if (mark != null && this.host.errorMark === mark) this.host.fail(null, cx);
  }

  // A next batch that read the list from the top again (fetch's anew): the commits picked that
  // are still rows stay picked and host.selected becomes the newly read object, as after a reload.
  repick(r, cx) { if (r?.ok && r.anew && this.host.picks.picked.size) this.host.keepPicks(cx); }

  // The panel's poll: a next batch that failed is read again.
  retry(cx) { if (this.stalled) this.loadMore(cx); }

  find(hash) {
    const at = this.index.get(hash);
    return at === undefined ? null : this.rows[at].commit;
  }

  // Reads on until the commit is in the list, then selects it and scrolls it to the
  // middle. False when the list ends without it (filtered out, or another branch); null
  // as soon as live() says something newer took over (the selection is left alone).
  async goTo(hash, cx, live = () => true) {
    const search = { live };
    this.seeking.add(search);
    try { return await this.seek(hash, cx, live); } finally { this.seeking.delete(search); }
  }

  // Whether a Go to Hash search still reads on for the person (its live() holds).
  searching() {
    for (const { live } of this.seeking) if (live()) return true;
    return false;
  }

  async seek(hash, cx, live) {
    for (let reads = 0; reads < 500; reads++) {
      if (!live()) return null;
      // Read but folded away: linear branches are expanded to show it.
      if (this.collapsed && this.loaded.has(hash) && !this.index.has(hash)) this.setCollapsed(false, cx);
      const at = this.index.get(hash);
      if (at !== undefined) {
        this.host.select(hash, cx);
        this.list.scrollTo(at - Math.floor(this.list.fit / 2), this.rows.length);
        cx.notify();
        return true;
      }
      if (this.pending) { await this.pending; continue; }
      if (!this.more || !this.host.repo) return false;
      const r = await this.fetch(false);
      // A read that worked clears its batch's old error even when this search was given up
      // (fetch answers null for a list that was read again since).
      this.recover(r, cx);
      this.repick(r, cx);
      if (!live()) return null;
      if (r && !r.ok) { this.stall(r, cx); return false; }
    }
    return false;
  }

  // Go to Parent Commit (which "parents") and Go to Child Commit ("children") from
  // `commit`: one goes straight there; several open a popup to pick one (each as its
  // short hash and subject); none does nothing. Children are those of what the list
  // shows: every branch, or host.branch alone.
  goToRelative(which, commit, cx) {
    const host = this.host, repo = host.repo;
    if (!repo || !commit?.hash) return;
    const turn = host.beginJump();
    cx.spawn(async (cx) => {
      const r = await relatives(repo.git, repo.root, commit.hash, { branch: host.branch ?? null });
      if (repo !== host.repo || !host.jumpLive(turn)) return;
      if (!r.ok) { host.fail(r.err || host.t("ui.gitFailed"), cx); cx.notify(); return; }
      const next = r[which];
      let hash = next.length === 1 ? next[0].hash : null;
      if (next.length > 1) {
        hash = await openMenu(host.bus, next.map((c) => ({ label: `${c.hash.slice(0, 8)}  ${c.subject}`, value: c.hash })), { width: 380, lang: host.lang });
        this.handle.focus();
      }
      if (!hash || repo !== host.repo || !host.jumpLive(turn)) return;
      await host.goTo(hash, cx, turn);
      cx.notify();
    });
  }

  move(by, cx) {
    const n = this.rows.length;
    if (!n) return;
    const now = this.host.selected ? this.index.get(this.host.selected.hash) : undefined;
    const at = now === undefined ? (by > 0 ? this.list.top : Math.min(n - 1, this.list.top + this.list.fit - 1)) : Math.max(0, Math.min(n - 1, now + by));
    this.host.pick(this.rows[at].commit.hash, cx);
    this.list.reveal(at, n);
    cx.notify();
  }

  // Script and key commands the panel passes on (git-tools.log-next, …).
  command(name, cx) {
    if (name === "log-next") this.move(1, cx);
    else if (name === "log-prev") this.move(-1, cx);
    else if (name === "log-top") { this.list.scrollTo(0, this.rows.length); cx.notify(); }
    else if (name === "log-end") { this.list.scrollTo(this.rows.length, this.rows.length); cx.notify(); }
    else if (name === "log-page-down" || name === "log-page-up") { this.list.scrollBy((name === "log-page-down" ? 1 : -1) * Math.max(1, this.list.fit - 1), this.rows.length); cx.notify(); }
    else if (name === "log-focus") this.handle.focus();
  }

  // Worked out again each minute, and when the copy's language changes. The author's
  // date, or with Commit Timestamp the commit date (restyle starts it over).
  timeOf(m) {
    const minute = Math.floor(Date.now() / 60000), lang = this.host.lang;
    if (m.minute !== minute || m.timeLang !== lang) {
      const { commit } = m, seconds = this.host.options.commitTimestamp ? commit.time : (commit.authorTime ?? commit.time);
      m.minute = minute; m.timeLang = lang; m.time = formatTime(seconds, lang);
    }
    return m.time;
  }

  // The Columns the display options ask for, as many as the width allows (a narrow list
  // drops author and hash, then the date).
  columns(width) {
    const shown = this.host.options.columns, wide = width >= 520 ? 2 : width >= 380 ? 1 : 0;
    return { author: shown.author && wide > 1, date: shown.date && wide > 0, hash: shown.hash && wide > 1 };
  }

  // The graph part's window for the rows in view: as wide as the widest of them needs,
  // at most half the list, and no more than the columns leave. A few dozen rows, not the
  // whole list.
  graphView(width) {
    const n = this.rows.length, top = Math.max(0, Math.min(this.list.top, this.list.limit(n)));
    const end = Math.min(n, top + this.list.fit + 1);
    let widest = 0;
    for (let i = top; i < end; i++) widest = Math.max(widest, this.rows[i].width);
    const cols = this.columns(width);
    const others = ROW_PAD + GAP + (cols.author ? AUTHOR + GAP : 0) + (cols.date ? TIME + GAP : 0) + (cols.hash ? HASH + GAP : 0);
    return graphWindow({ widest, listWidth: width, others, left: this.left });
  }

  // A sideways wheel (a touchpad, or Shift with a plain wheel) moves the graph part of
  // every row. True when the graph could take it: the list then doesn't also scroll down.
  slide(e, cx) {
    const { x, y } = e.delta;
    const by = Math.abs(x) > Math.abs(y) ? x : e.modifiers?.shift ? y : 0;
    if (!by) return false;
    const v = this.graphView(this.host.listWidth ?? 9999);
    if (!v.max) return false;
    const next = Math.max(0, Math.min(v.left - by, v.max));
    if (next !== this.left) { this.left = next; cx.notify(); }
    return true;
  }

  graphCell(m, t, palette, v) {
    const w = Math.min(m.width, v.room), left = v.left;
    const color = palette[m.color % palette.length], x = laneX(m.lane) - left;
    let cell = div().relative().flex_none().h(ROW).w(w).overflow_hidden();
    const { lines, lane } = m.graph;
    for (const i of linesIn(m.graph, left, left + w, { x: laneX, reach: m.reach, hide: m.hide })) {
      const l = lines[i], stroke = palette[l.color % palette.length];
      const x1 = laneX(l.from ?? lane) - left, y1 = l.from === null ? MID : 0;
      const x2 = laneX(l.to ?? lane) - left, y2 = l.to === null ? MID : ROW;
      cell = cell.child(strokePath((p) => (l.folded ? dashed(p, x1, y1, x2, y2) : p.move_to(x1, y1).line_to(x2, y2)), stroke, 1.5));
    }
    // Where a long edge is cut: a chevron pointing the way the line goes on.
    for (const a of m.arrows) {
      const ax = laneX(a.lane) - left, tip = a.dir === "down" ? ROW - 3 : 3, back = a.dir === "down" ? tip - 4 : tip + 4;
      if (ax < -6 || ax > w + 6) continue;
      cell = cell.child(strokePath((p) => p.move_to(ax - 4, back).line_to(ax, tip).line_to(ax + 4, back), palette[(m.graph.lines.find((l) => l.to === a.lane || l.from === a.lane)?.color ?? 0) % palette.length], 1.5));
    }
    if (x < -6 || x > w + 6) return cell;
    // HEAD's commit is a ring around a dot.
    if (m.head) return cell.child(div().absolute().left(x - 6).top(MID - 6).size(12).rounded(6).border_1().border_color(color).bg(t.background).flex().items_center().justify_center().child(div().size(6).rounded(3).bg(color)));
    return cell.child(div().absolute().left(x - 4).top(MID - 4).size(8).rounded(4).bg(color));
  }

  label(label, t, id) {
    const color = label.current ? t.ansi3 : { local: t.ansi2, remote: t.ansi5, tag: t.muted, head: t.ansi3 }[label.kind];
    // Tags without their names (Tag Names off): one tag mark, the names as its tooltip.
    if (label.names) {
      return h_flex().id(id).flex_none().h(16).px(3).items_center().rounded(4).border_1().border_color(color)
        .map((el) => tip(el, label.names.join(", "))).child(uiGlyph("tag", { size: 12 }));
    }
    return h_flex().flex_none().h(16).px(5).items_center().rounded(4).border_1().border_color(color).text_size(11).text_color(color).whitespace_nowrap()
      .when(label.current, (el) => el.font_semibold())
      .child(label.text);
  }

  // Ref labels get 45% of the row at most, and never the subject's last SUBJECT_MIN px.
  // labelSpace: what the row's other parts leave, before the graph part takes its own.
  labels(m, t, labelSpace, graphWidth, i) {
    const room = Math.max(0, Math.min(labelSpace.most, labelSpace.left - graphWidth));
    if (m.fitRoom !== room) { m.fit = fitLabels(m.labels, room, LABEL_LOOK); m.fitRoom = room; }
    const { shown, rest } = m.fit;
    // Nothing fits: no box at all, since even an empty one adds the row's gap and moves
    // the author and time off the other rows' line.
    if (!shown.length && !rest) return null;
    // Left-aligned in a box no wider than the room: should the estimate fall short, the
    // last label's end is cut, never the first label's start.
    return h_flex().flex_none().max_w(room).gap(LABEL_LOOK.gap).overflow_hidden()
      .children(shown.map((l, k) => this.label(l, t, `log-tags-${i}-${k}`)))
      .when(rest > 0, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(`+${rest}`)));
  }

  // How the rows stand out now (the display options' Highlight), worked out per frame.
  highlights() {
    const { host } = this, h = host.options.highlight;
    const me = h.mine && host.me ? host.me.toLowerCase() : null;
    // The current branch stands out among others: not in a list limited to it.
    const current = h.current && !(host.branch && (host.branch === "HEAD" || host.branch === this.headBranch)) ? this.current : null;
    return { me, current, merges: h.merges, picked: this.notPicked?.hashes ?? null };
  }

  commitRow(i, t, palette, cols, v, labelSpace, look) {
    const m = this.rows[i], { commit } = m, { host } = this;
    const selected = host.isPicked(commit.hash);
    // Non-Picked Commits: what the current branch has already is grayed.
    const gray = (look.merges && m.merge) || (look.picked !== null && !look.picked.has(commit.hash));
    const mine = look.me !== null && commit.email.toLowerCase() === look.me;
    const subject = div().flex_1().min_w(0).truncate().text_color(gray ? t.dim : t.foreground).when(mine, (el) => el.font_semibold()).child(commit.subject);
    const labels = m.labels.length > 0 ? this.labels(m, t, labelSpace, Math.min(m.width, v.room), i) : null;
    const left = labels && host.options.refsLeft;
    const muted = gray ? t.dim : t.muted;
    return row(`log-commit-${i}`, t, { selected }).pl(2)
      .when(!selected && look.current !== null && look.current.has(commit.hash), (el) => el.bg(t.raised))
      .on_click((e, cx) => {
        this.handle.focus();
        const mods = { shift: Boolean(e.modifiers?.shift), cmd: Boolean(e.modifiers?.platform || e.modifiers?.control) };
        if (mods.shift || mods.cmd) host.pickWith(commit.hash, mods, cx);
        else host.pick(commit.hash, cx);
        cx.notify();
      })
      .on_mouse_down("right", (_e, cx) => { this.handle.focus(); host.pickForMenu(commit.hash, cx); openCommitMenu(host, host.pickedCommits(), cx); cx.notify(); })
      // On the row, so it runs before the list's own wheel handling and can stop it.
      .on_scroll_wheel((e, cx) => { if (this.slide(e, cx)) cx.stop_propagation(); })
      .child(this.graphCell(m, t, palette, v))
      .when(left, (el) => el.child(labels))
      .child(subject)
      .when(Boolean(labels) && !left, (el) => el.child(labels))
      .when(cols.author, (el) => el.child(div().flex_none().w(AUTHOR).truncate().text_size(12).text_color(muted).when(mine, (el) => el.font_semibold()).child(commit.author)))
      .when(cols.date, (el) => el.child(div().flex_none().w(TIME).truncate().text_size(12).text_color(muted).child(this.timeOf(m))))
      .when(cols.hash, (el) => el.child(div().flex_none().w(HASH).truncate().text_size(12).text_color(muted).child(commit.hash.slice(0, 8))));
  }

  // The rows while the commits are read (ui.js skeleton), as commitRow lays them out: one
  // lane's dot, the subject, and the columns the width shows.
  skeleton(width) {
    const cols = this.columns(width);
    return {
      indent: [2, 0], lead: ["graph"], cols: [{ grow: true },
        ...(cols.author ? [{ px: AUTHOR, bar: 56 }] : []), ...(cols.date ? [{ px: TIME, bar: 88 }] : []), ...(cols.hash ? [{ px: HASH, bar: 52 }] : [])],
    };
  }

  // A thin strip under the graph part while it has more than it shows: where the window is.
  scrollStrip(v, t) {
    const widest = v.room + v.max, thumb = Math.max(16, (v.room * v.room) / widest);
    return div().absolute().left(2).bottom(1).w(v.room).h(STRIP).rounded(2).bg(t.border)
      .child(div().absolute().top(0).h(STRIP).rounded(2).bg(t.muted).w(thumb).left(((v.room - thumb) * v.left) / v.max));
  }

  render(cx) {
    const { host } = this, n = this.rows.length, t = theme(), tr = host.t;
    // Also while the panel still looks for its repository (log-frame.js): the skeleton, or
    // nothing once git couldn't be reached (the panel's strip says why).
    if (!this.read || (!n && this.loading)) return host.frame.empty ? notice("", t) : skeleton(t, this.skeleton(host.listWidth ?? 9999), this.listSize ??= skeletonSize("commit-list-wait"));
    // A read that failed says so in the panel's error strip, not "No commits yet".
    if (!n) return notice(this.failed ? "" : this.filtered() ? tr("log.noMatchingCommits") : tr("log.noCommits"), t);
    // The next batch starts in a timer: nothing may start inside render.
    const scrolled = !this.stalled || this.stalled.top !== this.list.top;
    // A timer the host refuses leaves nothing set: the next render tries again (later.js).
    if (this.list.nearEnd(n, NEAR) && this.more && !this.loading && scrolled) this.later.after(cx, 0, (cx) => this.loadMore(cx));
    const palette = lanePalette(t), width = host.listWidth ?? 9999;
    const v = this.graphView(width), cols = this.columns(width);
    const labelSpace = {
      most: Math.floor((width - ROW_PAD) * 0.45),
      left: width - ROW_PAD - GAP * 2 - SUBJECT_MIN - (cols.author ? AUTHOR + GAP : 0) - (cols.date ? TIME + GAP : 0) - (cols.hash ? HASH + GAP : 0),
    };
    const look = this.highlights();
    return div().id("log-list").track_focus(this.handle).relative().size_full().min_h(0)
      .on_key_down((e, cx) => {
        const page = Math.max(1, this.list.fit - 1);
        if (e.key === "down") this.move(1, cx);
        else if (e.key === "up") this.move(-1, cx);
        else if (e.key === "pagedown") this.move(page, cx);
        else if (e.key === "pageup") this.move(-page, cx);
        else if (e.key === "home") this.move(-this.rows.length, cx);
        else if (e.key === "end") this.move(this.rows.length, cx);
        else if (e.key === "left" && host.selected) host.run("commit.goToChild", [host.selected], cx);
        else if (e.key === "right" && host.selected) host.run("commit.goToParent", [host.selected], cx);
        else return;
        cx.stop_propagation();
      })
      .child(this.list.render(n, (i) => this.commitRow(i, t, palette, cols, v, labelSpace, look), t))
      .when(v.max > 0 && v.room > 0, (el) => el.child(this.scrollStrip(v, t)));
  }
}
