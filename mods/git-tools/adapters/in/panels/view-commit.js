// Commit panel: the Changes and Unversioned Files groups as a checkbox tree, flat or
// grouped by directory, kept fresh by a folder watch (this computer) and a 10 s timer
// (everywhere). While Amend is on, a third group at the bottom, the Last commit group,
// lists the files of the commit HEAD is on: no checkboxes, never Included or rolled back,
// and Show Diff opens that commit's Diff tab. The commit form under the list is
// commit-form.js; Rollback… opens
// view-rollback.js, Restore Rolled-Back Changes… opens view-restore.js and Show Diff opens
// view-diff.js. The Rollback, Restore and Push dialogs this panel opens ask it to run
// their writes (serve), under the repository's lock. After a rollback that recorded a
// Rollback snapshot, a notice under the panel offers Restore… for it until it is
// dismissed, the panel starts another write, or the panel moves to another folder.
//
// props: { view: "commit", folder?, on? }. With `folder` the panel shows that folder's
// repository (on machine `on`) instead of following the focused pane: for opening it as a
// tab on a chosen repository.
//
// Commands (`git-tools.<name>`, for keys and scripts; they reach shown copies only):
//   refresh, commit-group-by-directory, commit-expand-all, commit-collapse-all,
//   commit-up, commit-down, commit-left, commit-right, commit-toggle (the Space key),
//   commit-show-diff, commit-rollback, commit-restore (opens the Restore dialog),
//   commit-stash (opens the Stash dialog), commit-unstash (shows the Stash tab).
//   Anything else is passed on to the commit form.

import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { exec, theme } from "herdr";
import { makeGit } from "../../out/git.js";
import { repoRoot } from "../../../core/app/git-root.js";
import { readTurns } from "../logic/read-turns.js";
import { shownOf, sameShown } from "../logic/commit-shown.js";
import { includedCache } from "../logic/commit-included.js";
import { oneTimer, dwell, peekHold, each } from "../logic/later.js";
import { moveRecent } from "../logic/recent.js";
import { readStatus } from "../../../core/app/git-status.js";
import { readGitDir, stateChanged } from "../../../core/app/git-log.js";
import { readOperation } from "../../../core/app/git-operation.js";
import { readLastCommit } from "../../../core/app/git-show.js";
import { buildRows, checkState, toggleIncluded, keepIncluded, folderKeys, parentIndex } from "../../../core/domain/tree.js";
import { tip, location, peeking, watchSettled, uiGlyph, ICON, fileGlyph, folderGlyph, darkLook, panelFrame, toolbar, spacer, iconButton, checkbox, row, notice, skeleton, skeletonSize, faded, notRepository, errorStrip, noteBar, WindowedList, logPanelShown, toggleLogPanel, gitButtonPlaced, openMenu, openDialog, takeWrite, releaseWrite, writeBlock, writeName, readBlocked, copyId, progressBar, activeSpaceId, failure, readFailure, reworded } from "../shared/ui.js";
import { sameRepo } from "../../out/lock.js";
import CommitForm from "./commit-form.js";
import { openRollback, serveRollback } from "../dialogs/view-rollback.js";
import { openRestore, serveRestore } from "../dialogs/view-restore.js";
import { servePush } from "../dialogs/view-push.js";
import { serveAction } from "../shared/serve-actions.js";
import { openDiff } from "../tabs/view-diff.js";
import StashTab from "./commit-stash-tab.js";
import { settleSmartMark } from "../dialogs/view-smart.js";

// The groups' names are worded when drawn (groupName): rows outlive a change of language.
// "last" is the Last commit group: only while Amend is on (see items).
const GROUPS = [{ id: "changes" }, { id: "unversioned" }, { id: "last" }];
// Folding as a folder starts: Unversioned Files folded, the others open. "conflicts" is
// the Merge Conflicts node inside Changes: the files in conflict, above the other changes.
const CLOSED = () => ({ changes: false, conflicts: false, unversioned: true, last: false });
const COLLAPSED = () => ({ changes: new Set(), conflicts: new Set(), unversioned: new Set(), last: new Set() });
const POLL = 10000;
// A working tree that keeps changing (a dev server's cache, a log, npm install) is read once
// per WATCH_GAP while it does, not on every change (folder-watch.js gap): the same 1 s as
// the second look after a change, so a change shows at most 1 s later than without it, and
// a status read of a large tree, hundreds of ms, never runs back to back.
const WATCH_GAP = 1000;
const FIRST_LOOK = 6000; // ms after the panel starts: a first read still unanswered then is made again once
// How many folders besides the one shown the panel keeps the last view of (see remember).
const SEEN = 8;
// localStorage is per copy of the mod and survives restarts: the view mode stays as picked.
const GROUPED_KEY = "commit.grouped";
// This copy's id, for the scratch index of the Rollbacks and Restores it runs (ui.js copyId).
const COPY_KEY = "commit.copy";

const stop = (_e, cx) => cx.stop_propagation();

// The list's rows while the first read runs (ui.js skeleton), as renderRow lays them out:
// a group (arrow, checkbox, name, count), its folders (and their icon) and their files.
const SKELETON = {
  indent: [8, 16], depth: [0, 1, 2, 2, 1, 2, 2, 2],
  lead: ["slot", "check", "file"], cols: [{ name: true }, { fit: 40 }],
  at: { 0: { lead: ["slot", "check"] }, 2: { cols: [{ name: true }] } },
};

// A commit, 14px: a ring on a line. Drawn here because the mod has no commit icon.
function commitGlyph(t) {
  const line = () => div().w(3).h(1).flex_none().bg(t.muted);
  return h_flex().size(14).flex_none().items_center()
    .child(line())
    .child(div().size(8).flex_none().rounded(4).border_1().border_color(t.muted))
    .child(line());
}

// "renamed" only comes from the Last commit group: a renamed file is the same file under a
// new name, the color of a change.
function statusColor(status, t) {
  return { modified: t.ansi4, renamed: t.ansi4, added: t.ansi2, deleted: t.muted, conflict: t.ansi9 ?? t.ansi1, unversioned: t.ansi1 }[status] ?? t.foreground;
}

// The list as drawn: a group row, then its files (flat) or its folder tree.
//   items(group) → the group's files; closed, collapsed: the folding; paths: each group's
//   paths (apply); grouped: by directory. Built when the data or the folding changes, never
//   in render.
function panelRows({ items, closed, collapsed, paths, grouped }) {
  const rows = [];
  for (const group of GROUPS) {
    const files = items(group.id);
    if (!files.length) continue;
    const open = !closed[group.id];
    // The Last commit group's paths are none: nothing in it is checked or rolled back.
    rows.push({ id: `g:${group.id}`, kind: "group", group: group.id, depth: 0, count: files.length, paths: paths[group.id] ?? [], open, item: null });
    if (!open) continue;
    // Changes opens with the Merge Conflicts node: the files in conflict under it, the
    // operation's other files and the person's changes after it.
    const conflicts = group.id === "changes" ? files.filter((f) => f.status === "conflict") : [];
    if (conflicts.length) {
      const shown = !closed.conflicts;
      rows.push({ id: "node:conflicts", kind: "node", group: "conflicts", depth: 1, count: conflicts.length, paths: paths.conflicts, open: shown, item: null });
      if (shown) {
        for (const r of buildRows(conflicts, { grouped, compact: true, collapsed: collapsed.conflicts })) {
          rows.push({ ...r, id: `conflicts:${r.key}`, kind: r.folder ? "folder" : "file", group: "conflicts", depth: r.depth + 2 });
        }
      }
    }
    const rest = conflicts.length ? files.filter((f) => f.status !== "conflict") : files;
    for (const r of buildRows(rest, { grouped, compact: true, collapsed: collapsed[group.id] })) {
      rows.push({ ...r, id: `${group.id}:${r.key}`, kind: r.folder ? "folder" : "file", group: group.id, depth: r.depth + 1 });
    }
  }
  return rows;
}

// The row `selected` (a row id) is at in `rows`, or -1.
const rowAt = (rows, selected) => (selected ? rows.findIndex((r) => r.id === selected) : -1);

export default class CommitView {
  init(p, cx) {
    this.fixed = p?.folder ? { folder: p.folder, on: p.on ?? null } : null;
    // The layout's card draws the frame (ui.js panelFrame); the stash tab reads it too.
    this.bare = p?.bare === true;
    this.changes = []; this.unversioned = [];
    this.paths = { changes: [], unversioned: [] };
    this.hasHead = false;
    this.detached = false;
    // The commit HEAD is on, read only while Amend is on: { hash, subject, files }, or null.
    this.last = null;
    // The operation in progress and the files in conflict (git-operation.js readOperation),
    // read with every status; null until read or when it couldn't be.
    this.op = null;
    // What the operation staged, while one is in progress: always Included, can't be unchecked.
    this.locked = new Set();
    // The Included paths. Not `this.included`: that name is the method the form calls,
    // and a field of the same name would hide it.
    this.picked = new Set();
    this.grouped = false;
    try { this.grouped = localStorage.getItem(GROUPED_KEY) === "1"; } catch { /* no storage: flat */ }
    this.copy = copyId(COPY_KEY);
    this.closed = CLOSED();
    this.collapsed = COLLAPSED();
    this.rows = []; this.checks = new Map();
    // included(), check and isLocked, worked out once per change of what they read.
    this.including = includedCache();
    this.selected = null; this.at = -1;
    this.busy = null; this.held = null; // ui.js takeWrite
    this.progress = {}; // the progress strip's measured width (ui.js progressBar)
    this.writeError = null;
    // The Rollback notice: { repo, snapshot, n }, or null (see rolledBack).
    this.note = null;
    // context key → what the panel showed there when it left (see remember), newest last.
    this.seen = new Map();
    this.reads = readTurns(); // the reads of the folder shown (refresh)
    this.moving = oneTimer(); // what render leaves to a timer, one at a time
    this.parted = false; // a move was taken up and no refresh ran since (see move)
    this.stay = dwell(); // a folder moved to is read once it has stayed DWELL ms (refresh)
    this.peek = peekHold(peeking, (cx, asks) => this.afterPeek(cx, asks)); // a read under a peek waits for it to close (holdRead)
    this.watching = null; // the watches of the shown root: { root, stops } (watch)
    this.drawn = null; // what the last frame drew, for a read to compare (render)
    this.list = new WindowedList("commit-files");
    this.handle = cx.focus_handle();
    this.form = new CommitForm();
    this.form.init(this, cx);
    // The head's "Commit | Stash" tabs and the Stash tab (commit-stash-tab.js).
    this.stashTab = new StashTab();
    this.stashTab.init(this);
    // The first read starts from a timer, not from init: see firstLook. render takes the
    // folder up meanwhile (move) and reads nothing on a first move.
    cx.timer.after(0, (cx) => this.refresh(cx));
    cx.timer.after(FIRST_LOOK, (cx) => this.firstLook(cx));
    // The watch can miss things (a remote space has none at all), so the timer stays on.
    cx.timer.every(POLL, (cx) => this.refresh(cx));
  }

  // A read started straight from init, when the git-tools layout is switched back to, has
  // been seen to get no answer at all: neither git's answer nor the runner's clock comes
  // (docs/herdr-mod-platform.md), and while that read counts as going (read-turns.js STUCK)
  // every poll waits for it and the panel stays on "Loading…". The first read starts from a
  // timer for that; should it still go unanswered, before any answer was shown, it is given
  // up and made again once.
  // Under a peek the read going is kept, as it may still answer: it is looked at again once
  // the peek is over (afterPeek). → whether it read.
  firstLook(cx) {
    if (this.read || !this.reads.busy() || this.peek.hold(cx, "look")) return false;
    this.reads.drop();
    this.refresh(cx);
    return true;
  }

  // What was asked under the peek (later.js peekHold): a first look that reads stands for
  // the refresh.
  afterPeek(cx, asks) {
    if (asks.has("look") && this.firstLook(cx)) return;
    if (asks.has("refresh")) this.refresh(cx);
  }

  where() { return this.fixed ?? location(); }
  contextKey() { const { folder, on } = this.where(); return JSON.stringify([folder, on]); }

  // ---- what the commit form (and anything else hosted here) may use

  // repo: { git, root, on, folder }, or null outside a repository.
  // settled(): the panel shows where the focused pane is. A move is taken up by the next
  // render or refresh (move), so until then repo is still the repository left, and a press
  // that writes would write there.
  settled() { return this.contextKey() === this.context; }

  // included() →[{ path, status }]: the files checked for the next commit, both groups,
  // the operation's staged files with them.
  included() { return this.including.included(this); }

  // operation() → readOperation's result for the shown repository ({ kind, conflicts, … }),
  // or null when not read.
  operation() { return this.op; }

  // hasHead: false while the repository has no commit (nothing to amend).
  // detached: HEAD is on no branch (the form warns before a commit is made there).
  // busy: null, or the work of the git write running now ({ key, args? }); `held` is the
  // repository it runs on, which stops being the shown one when the panel follows the
  // focused pane elsewhere. While it's set the panel opens no other write anywhere.
  // setBusy(work, cx, repo) takes the repository's lock (ui.js takeWrite; `repo`
  // defaults to the panel's) and returns false, changing nothing, when this panel
  // already writes or any copy holds that repository. setBusy(null, cx) releases it.
  setBusy(work, cx, repo = this.repo) {
    let ok = true;
    if (work) {
      // A refused request leaves the write that runs, its lock and the notice as they are.
      ok = takeWrite(this, repo, work);
      // The next write ends the Rollback notice (a rollback's own sets a new one).
      if (ok) this.note = null;
    } else releaseWrite(this);
    if (this.waiting && !this.readBlocked()) this.refresh(cx);
    cx.notify();
    return ok;
  }

  // Why no write may start now (this panel's own label, its write on another
  // repository, or another copy's), or null.
  writeBlock() { return writeBlock(this, this.repo); }

  // Reads wait while anyone (this panel included) writes to the shown repository, and
  // run once it is released (render notices, see there).
  readBlocked() { return readBlocked(this, this.repo); }

  // A write's failure, prepared as it comes (ui.js failure). Kept apart from `error` (the
  // last read's), which the next read clears; a failed write causes one, and its words
  // would be gone at once.
  writeFailed(said, cx) { this.writeError = failure(said, this.t); cx.notify(); }

  // The language changed (main.js): a read failure the panel worded is worded again (ui.js
  // reworded), and the Stash tab words its own again.
  spoke() { this.error = reworded(this.error, this.t); this.stashTab.spoke(); }

  // A dialog this panel opened asks it to run the write (ui.js serveRequest), so the
  // write and its result outlive the dialog.
  serve(e, cx) {
    if (e.action === "push") servePush(this, e, cx);
    else if (e.action === "rollback") serveRollback(this, e, cx);
    else if (e.action === "restore") serveRestore(this, e, cx);
    else return serveAction(this, e, cx);
    return true;
  }

  // serveRollback's word that a rollback on `repo` recorded `snapshot` (n files rolled
  // back): the notice under the panel, while it shows that repository.
  // by: the rollback request's key, which its own "changed" carries (see event).
  rolledBack(repo, { snapshot, n, by }) { this.note = { repo, snapshot, n, by }; }

  // After a commit on `repo`: Included is cleared and the list read again, only while the
  // panel still shows that repository (the shown one's Included isn't the commit's). When
  // the panel has moved on, the commit's Included goes from what it kept of that
  // repository for coming back (remember), or the next commit there would start with it.
  committed(cx, repo) {
    for (const was of this.seen.values()) if (sameRepo(was.repo, repo)) was.picked = new Set();
    if (!sameRepo(repo, this.repo)) return;
    this.picked = new Set(); this.checks.clear();
    this.refresh(cx);
    cx.notify();
  }

  // The form's Amend was turned on or off. On: the Last commit group is read and comes
  // unfolded. Off: it goes at once.
  amendChanged(cx) {
    this.last = null;
    if (this.form.amend) {
      this.closed.last = false; this.collapsed.last = new Set();
      this.refresh(cx);
    }
    this.rebuild();
    cx.notify();
  }

  fail(said, cx) { this.error = failure(said, this.t); cx.notify(); }

  // ---- reading

  refresh(cx) {
    const { folder, on } = this.where(), context = this.contextKey();
    // Another folder is taken up before asking whether reads wait: a write on the
    // repository left behind must not keep that repository on screen. Drawn now, not when
    // the read ends: the window would keep the folder left on screen until then. Never
    // called from render (render takes a move up itself, see there).
    if (context !== this.context) { this.move(context); cx.notify(); }
    // Leaving for reads and watches: the folder left stops being watched, and the one moved
    // to is read once it has stayed DWELL ms. Here, not in move: render may stop nothing.
    if (this.parted) { this.parted = false; this.unwatch(); this.stay.moved(); }
    // A change that lands while this folder is read is read once that read is done.
    // Another folder doesn't wait for it (move dropped its reads), nor does anything once
    // it is stuck: a read whose answer never comes would keep the panel on "Loading…" for
    // good (read-turns.js).
    if (this.reads.busy()) { this.again = true; return; }
    if (this.readBlocked()) { this.waiting = true; return; }
    this.waiting = false;
    // Under a peek nothing is read until it closes (holdRead). A folder moved to is read
    // once it has stayed DWELL ms: one passed through is never read. What it shows
    // meanwhile is its remembered view or the skeleton, and settled() holds already, so a
    // press writes to the repository shown, never to the one left.
    if (this.holdRead(cx) || !folder || this.stay.hold(cx, (cx) => this.refresh(cx))) return;
    const turn = this.reads.start();
    this.again = false;
    let held = false, used = false;
    cx.spawn(async (cx) => {
      try {
        let repo = this.repo, asked = false;
        // No repository to show: the notice when there is none here (or no folder), else
        // git's words in the strip.
        const none = (top) => {
          used = this.reads.use(turn);
          if (!used) return;
          this.repo = null; this.unwatch();
          this.notRepo = top.notRepo; this.missing = Boolean(top.gone); this.folder = folder;
          this.error = top.notRepo ? null : readFailure(this.t, top);
          if (top.notRepo) { this.op = null; this.apply({ hasHead: false, changes: [], unversioned: [] }); }
        };
        // The root is asked for once per folder, and again after a failed read (the
        // folder may have stopped being a repository).
        if (!repo || this.lost) {
          asked = true;
          const git = makeGit(exec, on, { wait: this.wait });
          const top = await repoRoot(git, folder);
          if (this.contextKey() !== context) return;
          if (!top.ok) { none(top); return; }
          repo = { git, root: top.root, on, folder };
          // Just arrived on a repository someone writes to: its files are read once the
          // write is over (the release redraws, render takes the wait up).
          if (readBlocked(this, repo)) { this.repo = repo; this.waiting = held = true; return; }
        }
        const status = await readStatus(repo.git, repo.root);
        if (this.contextKey() !== context) return;
        // A repository found before that fails to read may be gone from under the panel (a
        // worktree removed): asked for at once, so that shows as its notice and not as the
        // read's words, which for a folder that isn't there only say git "cannot run".
        if (!status.ok && !asked) {
          const top = await repoRoot(repo.git, folder);
          if (this.contextKey() !== context) return;
          if (top.notRepo) { none(top); return; }
        }
        // The same status answers both: one more read of the state files, not of the tree.
        const op = status.ok ? await readOperation(repo.git, repo.root, { status }) : null;
        if (this.contextKey() !== context) return;
        // The Last commit group follows HEAD (a commit, an amend, a checkout, another
        // copy's write): asked on every read while Amend is on, its files read again only
        // when HEAD moved. Not asked on a repository just arrived on: the form turns Amend
        // off there once it follows (amendsIn).
        const amend = this.form.amendsIn(repo);
        let last = null;
        if (status.ok && status.hasHead && amend) {
          last = await readLastCommit(repo.git, repo.root, { known: this.last?.hash ?? null });
          if (this.contextKey() !== context) return;
        }
        used = this.reads.use(turn);
        if (!used) return;
        this.repo = repo; this.notRepo = false;
        this.lost = !status.ok;
        if (!status.ok || !status.hasHead || !amend) this.last = null;
        else if (last.ok && !last.same) this.last = last.hash ? { hash: last.hash, subject: last.subject, files: last.files } : null;
        // A failed read keeps what was read before; git's words go in the strip below.
        if (status.ok) {
          // Unread (git failed on the state files): the operation shown before stays, and
          // the commit module reads it again before committing anyway.
          if (op?.ok) this.op = op;
          // Nothing in progress: what a stopped Smart left in the stash comes back now. A task
          // the host refuses for it costs this read nothing: the next read tries again.
          each(() => settleSmartMark(this, repo, op, cx));
          this.apply(status);
          this.error = last && !last.ok ? readFailure(this.t, last) : op && !op.ok ? readFailure(this.t, op) : null;
        }
        else this.error = readFailure(this.t, status);
        this.watch(cx);
        this.stashTab.refresh(cx, true);
      } finally {
        // Read once an answer shows, or the newest read is over; what waited for that runs.
        const newest = this.reads.end(turn);
        if ((newest || used) && !held) this.read = true;
        // The read that waited, refused, still leaves this one drawn: the next change or POLL reads.
        if (newest && this.again) each(() => this.refresh(cx));
        // A read that found what is drawn already asks for no redraw (commit-shown.js).
        if (!sameShown(this.drawn, shownOf(this))) cx.notify();
      }
    });
  }

  // Under a peek no read starts: one refresh is made once it closes (later.js peekHold). The
  // Stash tab asks too before it reads its list alone (commit-stash-tab.js), and that
  // refresh reads the list as well.
  holdRead(cx) { return this.peek.hold(cx, "refresh"); }

  // Taking up another folder: the folder left is remembered, and the panel shows the one
  // moved to as it was left there (recall), or its skeleton. render calls it before it
  // draws, so it builds no rows and starts or stops nothing: the next refresh (render's
  // timer) stops the watches of the folder left and starts the wait before reading
  // (`parted`). Taken up in that timer instead, the first frame on a folder come back to
  // would show the folder left, its list and its folding: a Changes group folded there
  // would open for a moment.
  move(context) {
    this.reads.drop(); this.again = false;
    const left = this.context, kept = this.remember();
    // Before the first move nothing is held: the panel's first look reads at once.
    this.parted = left !== undefined;
    this.context = context; this.repo = null; this.lost = false;
    // A write's failure belongs to the repository it ran on, like a read's.
    this.error = null; this.writeError = null; this.note = null; this.notRepo = false; this.missing = false; this.read = false;
    this.picked = new Set(); this.selected = null; this.last = null; this.op = null;
    this.closed = CLOSED();
    this.collapsed = COLLAPSED();
    this.apply({ hasHead: false, changes: [], unversioned: [] });
    this.list.top = 0;
    this.recall(moveRecent(this.seen, left, kept, context, SEEN));
  }

  // Leaving a folder: what the panel shows of its repository is kept, so coming back
  // shows it at once instead of "Loading…" (recall); the read that follows puts it right.
  // The rows drawn are kept with it: recall runs in render, where none are built. Not the
  // Last commit group's (always last): Amend is off there until the form follows, and its
  // commit is read again.
  // → what to keep (move puts it in `seen`, recent.js moveRecent), or null.
  remember() {
    if (!this.context || !this.repo || !this.read || this.notRepo) return null;
    let end = this.rows.length;
    while (end > 0 && this.rows[end - 1].group === "last") end--;
    const at = this.at < end ? this.at : -1;
    return {
      repo: this.repo, op: this.op, status: { hasHead: this.hasHead, detached: this.detached, changes: this.changes, unversioned: this.unversioned },
      picked: this.picked, selected: at >= 0 ? this.selected : null, closed: this.closed, collapsed: this.collapsed, top: this.list.top,
      paths: this.paths, rows: end < this.rows.length ? this.rows.slice(0, end) : this.rows, at,
    };
  }

  // Back on a folder seen before: its files, Included, folding, rows and place in the list
  // as they were left. They may be out of date for the moment the read takes; files gone
  // since then drop out of Included when it lands (apply).
  recall(was) {
    if (!was) return;
    this.repo = was.repo;
    this.op = was.op ?? null;
    this.take(was.status);
    this.picked = was.picked; this.selected = was.selected; this.at = was.at;
    this.closed = was.closed; this.collapsed = was.collapsed;
    this.paths = was.paths; this.rows = was.rows; this.checks.clear();
    this.list.top = was.top;
    this.read = true;
  }

  // Takes a status as readStatus returns it, with this.op already set. Files still listed
  // stay Included.
  apply(status) {
    this.take(status);
    const conflicts = this.changes.filter((f) => f.status === "conflict");
    this.paths = { changes: this.changes.map((f) => f.path), conflicts: conflicts.map((f) => f.path), unversioned: this.unversioned.map((f) => f.path) };
    this.picked = keepIncluded(this.picked, [...this.changes, ...this.unversioned]);
    this.rebuild();
  }

  // A status's files and HEAD, with this.op already set.
  take(status) {
    this.changes = status.changes; this.unversioned = status.unversioned; this.hasHead = status.hasHead;
    this.detached = Boolean(status.detached);
    // Continue commits whatever is staged, so those files can't be left out.
    this.locked = new Set(this.op?.kind ? this.op.staged : []);
  }

  // Only this computer's folders can be watched. Reads don't write under .git (git-port.js
  // READ), so a refresh never wakes its own watch. The watches of one root at a time: a
  // newer root, or leaving the repository, stops them (unwatch), which cancels their
  // pending calls at once. The repository's git folder is watched too: a linked worktree's
  // state (its HEAD, index, MERGE_HEAD) is not inside its root.
  watch(cx) {
    const repo = this.repo;
    if (!repo || repo.on || this.watching?.root === repo.root) return;
    this.unwatch();
    const mine = this.watching = { root: repo.root, stops: [] };
    const live = () => this.watching === mine;
    // Watched again by the next read: the root and its git folder go together.
    const failed = () => { if (live()) this.unwatch(); };
    mine.stops.push(watchSettled(mine.root, { live, gap: WATCH_GAP, wake: (cx) => this.refresh(cx), failed }, cx));
    // A task the host refuses costs the watches only, not what refresh reads right after
    // (the Stash tab): like a folder that can't be watched.
    try {
      cx.spawn(async (cx) => {
        const where = await readGitDir(repo.git, repo.root, { own: true });
        if (!where.ok || !live() || where.dir.startsWith(`${mine.root}/`)) return;
        mine.stops.push(watchSettled(where.dir, { live, wakes: (paths) => stateChanged(where.dir, paths), wake: (cx) => this.refresh(cx) }, cx));
      });
    } catch { failed(); }
  }

  // The watches stop: their pending calls are cancelled now, not at the folder's next change.
  unwatch() {
    const mine = this.watching;
    this.watching = null;
    for (const watch of mine?.stops.splice(0) ?? []) watch.stop();
  }

  // ---- rows

  // The rows of the shown folder (panelRows), the selection kept on its row if still there.
  rebuild() {
    const rows = panelRows({ items: (group) => this.items(group), closed: this.closed, collapsed: this.collapsed, paths: this.paths, grouped: this.grouped });
    this.rows = rows;
    this.checks.clear();
    this.at = rowAt(rows, this.selected);
    if (this.at < 0) this.selected = null;
  }

  // A group's files as listed. The Last commit group has them only while Amend is on.
  items(group) {
    if (group === "last") return this.form.amending() && this.last ? this.last.files : [];
    return this[group];
  }

  check(r) {
    let state = this.checks.get(r.id);
    if (!state) {
      state = checkState(r.paths, this.including.on(this));
      this.checks.set(r.id, state);
    }
    return state;
  }

  // A row whose every file the operation staged: its checkbox stays checked and off.
  isLocked(r) { return this.including.isLocked(this, r); }

  current() { return this.rows[this.at] ?? null; }

  select(index) {
    const r = this.rows[index];
    if (!r) return false;
    this.at = index; this.selected = r.id;
    this.list.reveal(index, this.rows.length);
    return true;
  }

  toggleOpen(r) {
    if (r.kind === "group" || r.kind === "node") this.closed[r.group] = !this.closed[r.group];
    else if (r.kind === "folder") {
      const set = this.collapsed[r.group];
      if (!set.delete(r.key)) set.add(r.key);
    } else return false;
    this.rebuild();
    return true;
  }

  toggleCheck(r) {
    if (!r || r.group === "last") return false;
    // The operation's staged files stay checked: only the others under the row toggle.
    const paths = this.locked.size ? r.paths.filter((path) => !this.locked.has(path)) : r.paths;
    if (!paths.length) return false;
    this.picked = toggleIncluded(this.picked, paths);
    this.checks.clear();
    return true;
  }

  // The Conflicts dialog, on the shown repository. It asks this panel to run its writes.
  resolveConflicts() {
    if (!this.repo || !this.paths.conflicts?.length) return false;
    openDialog("conflicts", { root: this.repo.root, on: this.repo.on, owner: this.bus.id, lang: this.lang }, { width: 760, height: 460 });
    return true;
  }

  setGrouped(grouped) {
    this.grouped = grouped;
    try { localStorage.setItem(GROUPED_KEY, grouped ? "1" : "0"); } catch { /* not kept, still switches */ }
    this.rebuild();
    // The rows kept for the folders left are built again now: coming back takes them as
    // they are (recall runs in render).
    for (const was of this.seen.values()) {
      was.rows = panelRows({ items: (group) => was.status[group] ?? [], closed: was.closed, collapsed: was.collapsed, paths: was.paths, grouped });
      was.at = rowAt(was.rows, was.selected);
      if (was.at < 0) was.selected = null;
    }
    if (this.at >= 0) this.list.reveal(this.at, this.rows.length);
  }

  expandAll() {
    this.closed = { changes: false, conflicts: false, unversioned: false, last: false };
    this.collapsed = COLLAPSED();
    this.rebuild();
  }

  collapseAll() {
    this.closed = { changes: true, conflicts: true, unversioned: true, last: true };
    for (const group of GROUPS) this.collapsed[group.id] = new Set(folderKeys(this.items(group.id), { compact: true }));
    this.collapsed.conflicts = new Set(folderKeys(this.changes.filter((f) => f.status === "conflict"), { compact: true }));
    this.rebuild();
  }

  // ---- other screens

  showDiff(r = this.current()) {
    if (!this.repo || r?.kind !== "file") return false;
    // A Last commit group file: that commit against its parent, as Commit details opens it.
    const last = r.group === "last" ? this.last : null;
    if (r.group === "last" && !last) return false;
    openDiff({ root: this.repo.root, on: this.repo.on, path: r.item.path, commit: last?.hash ?? null, status: r.item.status, oldPath: last ? r.item.from ?? null : null });
    return true;
  }

  canRollback() { return Boolean(this.repo && this.changes.length && !this.writeBlock()); }

  // Always through the dialog. It opens with the selection checked (a file, or all files
  // under the selected folder); with nothing selected in Changes, with every file. The
  // dialog asks this panel to run the rollback.
  rollback(r = this.current()) {
    if (!this.canRollback()) return false;
    const checked = r && (r.group === "changes" || r.group === "conflicts") && r.kind !== "group" ? r.paths : [];
    openRollback({ root: this.repo.root, on: this.repo.on, files: this.changes, checked, owner: this.bus.id, lang: this.lang });
    return true;
  }

  // The Restore dialog, with `snapshot` selected (else the newest). Open even with no
  // snapshot: the dialog says so, and the panel doesn't ask git on every refresh.
  restore(snapshot = null) {
    if (!this.repo) return false;
    openRestore({ root: this.repo.root, on: this.repo.on, owner: this.bus.id, select: snapshot, chosen: Boolean(this.fixed), lang: this.lang });
    return true;
  }

  rowMenu(r, cx) {
    const items = [];
    if (r.kind === "file") items.push({ label: this.t("commit.showDiff"), value: "diff" });
    // Unversioned Files have nothing to roll back to. Files in conflict are Changes too.
    if (r.group === "changes" || r.group === "conflicts") items.push({ label: this.t("commit.rollback"), value: "rollback", disabled: !this.canRollback(), title: this.writeBlock() ?? undefined });
    if (!items.length) return;
    cx.spawn(async (cx) => {
      const picked = await openMenu(this.bus, items, { lang: this.lang });
      if (picked === "diff") this.showDiff(r);
      else if (picked === "rollback") this.rollback(r);
      cx.notify();
    });
  }

  viewOptions(cx) {
    cx.spawn(async (cx) => {
      const picked = await openMenu(this.bus, [{ label: this.t("commit.groupByDirectory"), value: "group", checked: Boolean(this.grouped) }], { lang: this.lang });
      if (picked === "group") this.setGrouped(!this.grouped);
      cx.notify();
    });
  }

  // ---- keys and commands

  // One list action by name: the arrow keys, Space and Enter, and the same from commands.
  act(name) {
    const r = this.current(), n = this.rows.length;
    if (name === "up") return this.select(this.at < 0 ? n - 1 : Math.max(0, this.at - 1));
    if (name === "down") return this.select(this.at < 0 ? 0 : Math.min(n - 1, this.at + 1));
    if (!r) return false;
    const folds = r.kind !== "file";
    if (name === "left") return folds && r.open ? this.toggleOpen(r) : this.select(parentIndex(this.rows, this.at));
    if (name === "right") {
      if (!folds) return false;
      return r.open ? this.select(this.at + 1) : this.toggleOpen(r);
    }
    if (name === "space") return this.toggleCheck(r);
    if (name === "enter") return folds ? this.toggleOpen(r) : this.showDiff(r);
    return false;
  }

  command(name, cx) {
    if (name === "refresh") this.refresh(cx);
    else if (name === "focus") this.handle.focus();
    else if (name === "commit-group-by-directory") this.setGrouped(!this.grouped);
    else if (name === "commit-expand-all") this.expandAll();
    else if (name === "commit-collapse-all") this.collapseAll();
    else if (name === "commit-toggle") this.act("space");
    else if (name === "commit-show-diff") this.showDiff();
    else if (name === "commit-rollback") this.rollback();
    else if (name === "commit-restore") this.restore();
    else if (/^commit-(up|down|left|right)$/.test(name)) this.act(name.slice(7));
    else if (this.stashTab.command(name)) return;
    else this.form.command?.(name, cx);
  }

  event(e, cx) {
    // cmd-k or another way of opening this panel in this window (ui.js openCommitPanel).
    if (e.type === "commit-focus" && e.space === activeSpaceId()) this.handle.focus();
    if (e.type === "changed" && (!e.root || e.root === this.repo?.root)) this.refresh(cx);
    // A push another copy ran for a Push dialog failed (view-push.js): its words go here too,
    // with the link to the console when that copy said the console has it.
    if (e.type === "push-failed" && e.from !== this.bus.id && sameRepo({ root: e.root, on: e.on ?? null }, this.repo)) this.writeFailed(failure(e.text, this.t, e.inConsole === true), cx);
    // Fixup… or Squash Into… picked in the Log panel on this repository (view-extract.js).
    if (e.type === "rewrite-target" && sameRepo({ root: e.root, on: e.on ?? null }, this.repo)) this.form.aim(e, cx);
    // Another write on the noticed repository, whichever copy ran it, ends the notice; the
    // rollback's own "changed" (by its request's key) doesn't. A "changed" without a root
    // stands for events that went unseen, which may hold such a write: it ends it too.
    if (e.type === "changed" && this.note && (!e.root || e.root === this.note.repo?.root) && (!e.by || e.by !== this.note.by)) this.note = null;
    this.stashTab.event(e, cx);
  }

  // ---- drawing

  renderRow(i, t) {
    const r = this.rows[i], folds = r.kind !== "file";
    const el = row(`commit-row-${r.id}`, t, { selected: i === this.at, depth: r.depth })
      .on_click((e, cx) => {
        this.handle.focus();
        this.select(i);
        if (e.click_count === 2) { if (folds) this.toggleOpen(r); else this.showDiff(r); }
        cx.notify();
      })
      .on_mouse_down("right", (_e, cx) => {
        this.handle.focus();
        this.select(i);
        this.rowMenu(r, cx);
        cx.notify();
      })
      // The arrow's place is kept on file rows so checkboxes line up under their folder's.
      .child(folds
        ? div().id(`commit-fold-${r.id}`).size(ICON).flex_none().flex().items_center().justify_center().rounded(3).text_color(t.muted)
          .cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_mouse_down("left", stop)
          .on_click((_e, cx) => { cx.stop_propagation(); this.toggleOpen(r); cx.notify(); })
          .child(uiGlyph(r.open ? "chevron-down" : "chevron-right"))
        : div().size(ICON).flex_none())
      // The Last commit group has no checkboxes: its group row shows the commit glyph in the
      // checkbox's place and its files keep the place empty, so icons line up with the
      // other groups'.
      // The Merge Conflicts node has none either: what's in conflict can't be committed.
      .child(r.kind === "node" ? div().size(14).flex_none()
        : r.group !== "last" ? checkbox(`commit-check-${r.id}`, this.check(r), t, { disabled: this.isLocked(r), onClick: (_e, cx) => { this.toggleCheck(r); cx.notify(); } })
        : r.kind === "group" ? commitGlyph(t) : div().size(14).flex_none());
    const count = folds ? this.t("commit.files", { n: r.count }) : "";
    if (r.kind === "node") {
      return el
        .child(div().flex_none().max_w("60%").truncate().font_semibold().text_color(statusColor("conflict", t)).child(this.t("ops.mergeConflicts")))
        .child(div().id("commit-resolve").flex_none().px(4).rounded(3).text_color(t.accent).cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_mouse_down("left", stop)
          .on_click((_e, cx) => { cx.stop_propagation(); this.resolveConflicts(); cx.notify(); })
          .child(this.t("ops.resolve")))
        .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(count));
    }
    if (r.kind === "group" && r.group === "last") {
      const last = this.last;
      // A commit made with an empty message has no subject: its short hash stands in.
      // A subject can be long, so it is the one cut and the file count stays whole.
      return tip(el, last?.hash ?? "", `commit-row-${r.id}`)
        .child(div().flex_initial().min_w(0).truncate().font_semibold().child(last?.subject || (last?.hash ?? "").slice(0, 8)))
        .child(div().flex_none().text_size(12).text_color(t.dim).child(count));
    }
    if (r.kind === "group") {
      const name = r.group === "changes" ? this.t("commit.changes") : this.t("commit.unversioned");
      return el
        .child(div().flex_none().max_w("70%").truncate().font_semibold().child(name))
        .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(count));
    }
    if (r.kind === "folder") {
      return el
        .child(folderGlyph(r.name, { open: r.open }))
        .child(div().flex_none().max_w("70%").truncate().child(r.name))
        .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(count));
    }
    // Flat rows say where the file is; in the tree its folders already do.
    const status = r.item.status, where = this.grouped ? "" : r.dir;
    const name = div().truncate().text_color(statusColor(status, t))
      .when(status === "deleted", (el) => el.line_through())
      .when(status === "conflict", (el) => el.font_semibold())
      .child(r.name);
    const from = status === "renamed" ? r.item.from : null;
    return el.when(Boolean(from), (el) => tip(el, this.t("log.renamedFrom", { path: r.path, from })))
      .child(fileGlyph(r.path, { dark: this.dark }))
      // A name alone takes the rest of the row and is cut there; next to its folder it
      // keeps its own width up to 70% so both stay readable at the panel's 280px.
      .child(where ? name.flex_none().max_w("70%") : name.flex_1().min_w(0))
      .when(Boolean(where), (el) => el.child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).child(where)));
  }

  render(cx) {
    // Another folder to follow is taken up before drawing (move), so the first frame there
    // already shows it. It is read in a timer, since nothing may start inside render
    // (cx.notify throws there and cx.spawn runs its first part there). A timer the host
    // refuses leaves nothing set: the next render tries again (later.js).
    const here = this.contextKey();
    if (here !== this.context) this.move(here);
    if (this.parted || this.stay.late()) {
      this.moving.after(cx, 0, (cx) => { if (this.parted || this.contextKey() !== this.context || this.stay.late()) this.refresh(cx); });
    }
    // A read skipped while another copy wrote to this repository: the release redraws
    // every copy (shared state), so it is taken up here, even if that copy's "changed"
    // never comes (its write failed, or it closed).
    else if (this.waiting && !this.readBlocked()) {
      this.moving.after(cx, 0, (cx) => { if (this.waiting && !this.readBlocked()) this.refresh(cx); });
    }
    // What this frame draws, for the next read to compare (refresh).
    this.drawn = shownOf(this);
    const t = theme(), shown = logPanelShown(), r = this.current();
    const writing = this.repo ? this.writeBlock() : null;
    if (this.stashTab.showing()) return this.stashTab.render(cx, t);
    this.dark = darkLook();
    const note = this.note && sameRepo(this.note.repo, this.repo) ? this.note : null;
    const loading = !this.read && !this.notRepo;
    const body = this.notRepo ? notice(notRepository(this.folder, this.t, { gone: this.missing }), t)
      : loading ? skeleton(t, SKELETON, this.listSize ??= skeletonSize("commit-changes-wait"))
      : !this.rows.length ? notice(this.repo ? this.t("commit.noChanges") : "", t)
      : this.list.render(this.rows.length, (i) => this.renderRow(i, t), t);
    const redraw = (fn) => (_e, cx) => { fn(cx); cx.notify(); };
    return panelFrame("commit-panel", t, { bare: this.bare })
      .when(this.stashTab.any(), (el) => el.child(this.stashTab.header(t)))
      .child(toolbar(t)
        .child(iconButton("commit-refresh", "refresh", t, { title: this.t("commit.refresh"), busy: this.reads.busy() && this.read, onClick: redraw((cx) => this.refresh(cx)) }))
        .child(iconButton("commit-rollback", "rollback", t, { title: this.repo && this.writeBlock() || this.t("commit.rollback"), disabled: !this.canRollback(), onClick: redraw(() => this.rollback()) }))
        .child(iconButton("commit-restore", "restore", t, { title: this.t("restore.button"), disabled: !this.repo, onClick: () => this.restore() }))
        .child(iconButton("commit-diff", "diff", t, { title: this.t("commit.showDiff"), disabled: r?.kind !== "file", onClick: redraw(() => this.showDiff()) }))
        .child(iconButton("commit-view-options", "eye", t, { title: this.t("commit.viewOptions"), active: this.grouped, onClick: (_e, cx) => this.viewOptions(cx) }))
        .child(iconButton("commit-expand", "expand-all", t, { title: this.t("commit.expandAll"), disabled: !this.rows.length, onClick: redraw(() => this.expandAll()) }))
        .child(iconButton("commit-collapse", "collapse-all", t, { title: this.t("commit.collapseAll"), disabled: !this.rows.length, onClick: redraw(() => this.collapseAll()) }))
        .child(spacer())
        // The tab bar's Git button does the same where it is placed (macOS).
        .when(shown !== null && !gitButtonPlaced(), (el) => el.child(iconButton("commit-log", "panel-bottom", t, { title: this.t("commit.gitLog"), active: shown === true, onClick: () => toggleLogPanel() }))))
      .child(div().id("commit-list").flex_1().min_h(0).track_focus(this.handle)
        .on_key_down((e, cx) => {
          // Tab goes on to the message box, so the keyboard alone gets from picking files
          // to cmd-enter (Shift-Tab there comes back: commit-form.js).
          if (e.keystroke === "tab") {
            if (this.repo && this.form.focusMessage()) { cx.stop_propagation(); cx.notify(); }
            return;
          }
          const name = { up: "up", down: "down", left: "left", right: "right", space: "space", enter: "enter" }[e.keystroke];
          if (!name) return;
          this.act(name);
          cx.stop_propagation();
          cx.notify();
        })
        .child(body))
      .when(Boolean(this.repo), (el) => el.child(this.form.render(cx)))
      // The form stands from the start, faded and taking no presses until the first read
      // has found the repository it would commit to.
      .when(!this.repo && loading, (el) => el.child(faded("commit-form-wait", this.form.render(cx, { waiting: true })).w_full().flex_none()))
      // Any write on this repository (or this panel's elsewhere): its name over a moving bar.
      .when(Boolean(writing), (el) => el.child(progressBar("commit-progress", t, { label: writeName(this, this.repo), title: writing, state: this.progress })))
      .when(Boolean(note), (el) => el.child(noteBar("commit-note", this.t("restore.rolledBack", { n: note?.n ?? 0 }), t, {
        action: { label: this.t("restore.open"), onClick: (_e, cx) => { this.restore(note?.snapshot ?? null); cx.notify(); } },
        onDismiss: (_e, cx) => { this.note = null; cx.notify(); },
      })))
      .when(Boolean(this.writeError), (el) => el.child(errorStrip("commit-write-error", this.writeError ?? "", t, (_e, cx) => { this.writeError = null; cx.notify(); })))
      .when(Boolean(this.error), (el) => el.child(errorStrip("commit-error", this.error ?? "", t, (_e, cx) => { this.error = null; cx.notify(); })));
  }
}
