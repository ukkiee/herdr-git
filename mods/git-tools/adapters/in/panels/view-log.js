// Log panel: Branch tree | Commit list | Commit details. This file is the frame and the
// one place the panel's state lives; the columns are parts in their own files:
// log-branches.js, log-filters.js, log-list.js, log-details.js.
// The parts get this panel as `host` (described at the top of log-list.js) and read and
// set the branch limit, the filter arguments and the selected commit only through it.
//
// props: { view: "log", folder?, on? }. With `folder` the panel shows that folder's
// repository instead of following the focused pane (a Log tab: tab.new { mod, props }).
//
// render only looks: a move to another repository, and changes that arrived while the
// panel was hidden, are taken up in a timer of this copy (cx.notify throws inside
// render, and cx.spawn runs its first part there).

import { div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { exec, theme, settings } from "herdr";
import { makeGit } from "../../out/git.js";
import { repoRoot } from "../../../core/app/git-root.js";
import { readTurns, STUCK } from "../logic/read-turns.js";
import { oneTimer, dwell, each, spawnOrUndo } from "../logic/later.js";
import { moveRecent, keepRecent } from "../logic/recent.js";
import { readRefsState, readGitDir, refsChanged, resolveCommit } from "../../../core/app/git-log.js";
import { factsCache } from "../logic/facts-cache.js";
import { fetchAll, restoreBranch, trackedBranch } from "../../../core/app/git-branch.js";
import { remoteFailure } from "../../../core/app/git-remote.js";
import { location, watchSettled, panelFrame, toolbar, spacer, iconButton, notice, notRepository, errorStrip, noteBar, sentence, toggleLogPanel, logPanelShown, broadcast, scriptedRepo, takeWrite, releaseWrite, writeBlock, writeName, writingOn, readBlocked, fromRepo, gitButtonPlaced, openMenu, progressBar, TOOLBAR_PAD, TOOLBAR_GAP, ICON_BUTTON } from "../shared/ui.js";
import { sameRepo } from "../../out/lock.js";
import { serveBranch } from "../dialogs/view-branch-new.js";
import { serveDeletedBranches } from "../dialogs/view-deleted-branches.js";
import { serveAction } from "../shared/serve-actions.js";
import { openReset } from "../dialogs/view-reset.js";
import { servePush } from "../dialogs/view-push.js";
import { VcsWidget, waitingBar } from "./view-vcs-widget.js";
import LogBranches, { TOOLS_WIDTH, FILTER_COMMAND } from "./log-branches.js";
import LogFilters from "./log-filters.js";
import LogList from "./log-list.js";
import LogDetails, { copyRevision, checkoutCommit, newBranchAt, DETAILS_EVENT } from "./log-details.js";
import { menuItems } from "../logic/log-menus.js";
import { logFrame, inRepo, sameRoot } from "../logic/log-frame.js";
import { NONE, pickCommit, pickForMenu, keepPicked, pickedInOrder } from "../logic/log-select.js";
import { commitWithLocal, commitVersions, fileWithLocal, beforeWithLocal, editSource, repositoryVersion, getFromCommit, changesToParents } from "../tabs/view-compare-files.js";
import { compareWithCurrent, diffWithWorkingTree } from "../tabs/view-compare-branches.js";
import { showRepositoryAt } from "../tabs/view-revision-tree.js";
import { historyUpToHere } from "../tabs/view-history-tab.js";
import { openPatch, openFilePatch } from "../dialogs/view-patch.js";
import { goToHash } from "../dialogs/view-go-to-hash.js";
import { undoHere, editMessageHere, dropHere, squashHere } from "./log-rewrite.js";
import { cherryPickHere, revertHere, cherryPickPicked, revertChangesHere, cherryPickChangesHere } from "./log-pick.js";
import { interactiveHere } from "../dialogs/view-interactive-rebase.js";
import { OPTIONS_KEY, readOptions, toggleOption, readArgs, graphMenu, displayMenu, columnsMenu } from "../logic/log-options.js";
import { appSetting, saveAppSetting } from "../../out/app-files.js";
import { readMe } from "../../../core/app/git-log-filter.js";
import { newTagAt } from "../dialogs/view-tag.js";
import { renameFrom } from "../dialogs/view-rename-branch.js";
import { remoteDialog } from "../dialogs/view-remote.js";
import { pushUpTo, pushBranch } from "../dialogs/view-push.js";
import { updateHere, checkoutUpdateHere, pullHere, updateSelected } from "../dialogs/view-update-project.js";
import { aimHere, extractHere, dropChangesHere } from "../dialogs/view-extract.js";
import { operateHere } from "../dialogs/view-merge.js";
import { openNewWorktree } from "../dialogs/view-worktree.js";

// Column widths, px. The Commit list takes what the side columns leave and never gets
// narrower than LIST_MIN: when the panel is too narrow, Commit details goes first, then
// the Branch tree.
const BRANCHES = { key: "log.branches", width: 220, min: 120 };
const DETAILS = { key: "log.details", width: 340, min: 160 };
const LIST_MIN = 360, SPLIT = 5;
// The Commit list's toolbar: the filter row's width that keeps the search box readable
// next to the four filter buttons, and the widest the VCS widget takes there.
const FILTERS_MIN = 420, WIDGET_MAX = 260;
// px: the VCS widget's place while it waits, before the widget has ever been drawn here
// (about a short branch's face). After that it keeps the width the widget last had.
const WIDGET_WAIT = 100;
const SHORT = 7; // a hash as Commit details and the Branch tree's HEAD row show it
const FIRST_LOOK = 6000; // ms after the panel starts: what is still unread then is read again once
const FIRST_DRAW = 100; // ms between the looks of the panel's own timer at what landed (redraw)
// How many folders besides the one shown the panel keeps the last view of (see remember).
// Fewer than the Commit panel: a big repository's first 1,000 commits, branches and tags
// are about 2 MB a folder, and every mod shares one heap.
const SEEN = 4;

const stored = (column) => {
  try { const n = Number(localStorage.getItem(column.key)); return n >= column.min ? n : column.width; }
  catch { return column.width; }
};
const store = (column, width) => { try { localStorage.setItem(column.key, String(Math.round(width))); } catch { /* the width just isn't remembered */ } };

// Script commands that change the repository. A command reaches every shown copy, the
// side panel on the person's own work included, so these run only in a Log tab on a
// chosen folder or for a repository with `gittools.scripted` set (ui.js scriptedRepo).
// Fetch is one of them: it moves remote branches and prunes the gone ones.
const WRITES = new Set(["branches-checkout", "branches-delete", "details-checkout-revision", "log-fetch", "branches-fetch", "log-restore-branch"]);
// The commands that run while the panel waits for its repository (route): they act on no
// row, pick or repository, as the buttons still pressable then.
const WAITING_COMMANDS = new Set(["refresh", "focus", "log-focus", "branches-focus", "details-focus", "branches-expand-all", "branches-collapse-all"]);

// What each menu and toolbar item of the Log panel does (log-menus.js has the items, their
// order and names). An item shows only when it is here. Each gets (host, target, cx):
//   commit.*   target: the commits picked, newest first
//   file.*     target: Commit details' file row
//   branch.*   target: a branch row's { name, from, scope, current } (log-branches.js target)
//   toolbars   target: the Branch tree's cursor branch, or nothing
const ACTIONS = {
  "commit.copyRevision": (host, commits, cx) => copyRevision(commits, cx),
  "commit.checkoutRevision": (host, commits, cx) => checkoutCommit(host, commits[0], cx),
  "commit.newBranch": (host, commits) => newBranchAt(host, commits[0]),
  "file.showDiff": (host, m) => host.details.showDiff(m),
  "details.expandAll": (host, _m, cx) => host.details.expandAll(cx),
  "details.collapseAll": (host, _m, cx) => host.details.collapseAll(cx),
  "details.displayOptions": (host, _m, cx) => host.details.displayOptions(cx),
  "branch.checkout": (host, b, cx) => host.branches.checkout(b, cx),
  "branch.newFrom": (host, b, cx) => host.branches.newBranch(b, cx),
  "branch.delete": (host, b, cx) => host.branches.remove(b, cx),
  "branches.new": (host, _b, cx) => host.branches.newBranch(null, cx),
  "branches.delete": (host, b, cx) => host.branches.remove(b, cx),
  "branches.deleted": (host, _b, cx) => host.branches.deletedBranches(cx),
  "branches.fetch": (host, _b, cx) => host.fetch(cx),
  "branches.expandAll": (host, _b, cx) => host.branches.expandAll(cx),
  "branches.collapseAll": (host, _b, cx) => host.branches.collapseAll(cx),
  "log.refresh": (host, _t, cx) => host.refresh(cx),
  "log.fetch": (host, _t, cx) => host.fetch(cx),
  "log.hide": () => toggleLogPanel(),
  "commit.compareWithLocal": (host, commits) => commitWithLocal(host, commits),
  "commit.compareVersions": (host, commits) => commitVersions(host, commits),
  "branch.compareWith": (host, b) => compareWithCurrent(host, b),
  "branch.showDiffWithWorkingTree": (host, b) => diffWithWorkingTree(host, b),
  "branches.compareWithCurrent": (host, b) => compareWithCurrent(host, b),
  "details.showDiff": (host, m) => host.details.showDiff(m),
  "file.showDiffNewTab": (host, m) => host.details.showDiff(m, { tab: true }),
  "file.compareWithLocal": (host, m) => fileWithLocal(host, m),
  "file.compareBeforeWithLocal": (host, m, cx) => beforeWithLocal(host, m, cx),
  "file.editSource": (host, m) => editSource(host, m),
  "file.openRepositoryVersion": (host, m) => repositoryVersion(host, m),
  "file.getFromRevision": (host, m, cx) => getFromCommit(host, m, cx),
  "file.showChangesToParents": (host, m, cx) => changesToParents(host, m, cx),
  "commit.resetToHere": (host, commits) => { if (host.repo && commits[0] && !host.writeBlock()) openReset({ root: host.repo.root, on: host.repo.on, owner: host.bus.id, commit: commits[0], lang: host.lang }); },
  "commit.showRepository": (host, commits) => showRepositoryAt(host, commits),
  "commit.createPatch": (host, commits) => openPatch(host, { commits }),
  "file.createPatch": (host, m) => openFilePatch(host, m),
  "file.historyUpToHere": (host, m) => historyUpToHere(host, m),
  "details.historyUpToHere": (host, m) => historyUpToHere(host, m),
  "log.goToHash": (host, _t, cx) => goToHash(host, cx),
  "commit.goToChild": (host, commits, cx) => host.list.goToRelative("children", commits[0], cx),
  "commit.goToParent": (host, commits, cx) => host.list.goToRelative("parents", commits[0], cx),
  "commit.undo": (host, commits, cx) => undoHere(host, commits, cx),
  "commit.editMessage": (host, commits, cx) => editMessageHere(host, commits, cx),
  "commit.drop": (host, commits, cx) => dropHere(host, commits, cx),
  "commit.squash": (host, commits, cx) => squashHere(host, commits, cx),
  "log.graphOptions": (host, _t, cx) => host.openOptions("graph", cx),
  "log.displayOptions": (host, _t, cx) => host.openOptions("display", cx),
  "commit.newTag": (host, commits) => newTagAt(host, host.repo, commits[0]),
  "commit.pushUpToHere": (host, commits) => pushUpTo(host, host.repo, commits[0]),
  "branch.rename": (host, b) => renameFrom(host, host.repo, b),
  "branch.push": (host, b) => pushBranch(host, host.repo, b),
  // The tracked branch's own menu, as its row under Remote has it.
  "branch.trackedBranch": (host, b, cx) => { const up = trackedBranch(host.branches.data?.local.find((x) => x.name === b?.name)); if (up) host.branches.menu({ kind: "branch", scope: "remote", key: `remote:${up}`, label: up, branch: { name: up } }, cx); },
  "remote.edit": (host, r) => remoteDialog(host, host.repo, r?.remote, "edit"),
  "remote.remove": (host, r) => remoteDialog(host, host.repo, r?.remote, "remove"),
  "branch.update": (host, b, cx) => updateHere(host, host.repo, "ui.logPanel", b, cx),
  "branch.checkoutAndUpdate": (host, b, cx) => checkoutUpdateHere(host, host.repo, "ui.logPanel", b, cx),
  "branch.pullRebase": (host, b, cx) => pullHere(host, host.repo, "ui.logPanel", b, true, cx),
  "branch.pullMerge": (host, b, cx) => pullHere(host, host.repo, "ui.logPanel", b, false, cx),
  "branches.updateSelected": (host, b, cx) => updateSelected(host, host.repo, "ui.logPanel", b, cx),
  "commit.fixup": (host, commits, cx) => aimHere(host, commits, false, cx),
  "commit.squashInto": (host, commits, cx) => aimHere(host, commits, true, cx),
  "file.extractSelected": (host, m, cx) => extractHere(host, m, cx),
  "file.dropSelected": (host, m, cx) => dropChangesHere(host, m, cx),
  "commit.cherryPick": (host, commits, cx) => cherryPickHere(host, commits, cx),
  "commit.revert": (host, commits, cx) => revertHere(host, commits, cx),
  "log.cherryPick": (host, _t, cx) => cherryPickPicked(host, cx),
  "file.revertSelected": (host, m, cx) => revertChangesHere(host, m, cx),
  "file.cherryPickSelected": (host, m, cx) => cherryPickChangesHere(host, m, cx),
  "details.revertSelected": (host, m, cx) => revertChangesHere(host, m, cx),
  "branch.mergeInto": (host, b, cx) => operateHere(host, { type: "merge", target: b.name }, cx),
  "branch.rebaseOnto": (host, b, cx) => operateHere(host, { type: "rebase", target: b.name }, cx),
  "branch.checkoutAndRebase": (host, b, cx) => operateHere(host, { type: "checkout-rebase", name: b.name, remote: b.scope === "remote" }, cx),
  "commit.rebaseOnto": (host, commits, cx) => { if (commits[0]?.hash) operateHere(host, { type: "rebase", target: commits[0].hash }, cx); },
  "commit.interactiveRebase": (host, commits, cx) => interactiveHere(host, commits, cx),
  "branch.newWorktreeFrom": (host, b) => openNewWorktree(host, host.repo, b),
  "branches.hide": (host, _b, cx) => host.branches.toggle("hidden", cx),
  "branches.showMine": (host, _b, cx) => host.branches.toggle("mine", cx),
  "branches.favorite": (host, b, cx) => host.branches.toggleFavorite(b, cx),
  "branches.navigateLog": (host, b, cx) => host.branches.navigate(b, cx),
  "branches.settings": (host, _b, cx) => host.branches.openSettings(cx),
};

// The bus event that tells every Log panel the options file changed.
const OPTIONS_EVENT = "log-options";

// A log-options.js popup item as an openMenu item: group names are dim lines nothing
// can pick, a tick in the menu's check slot before what is on, "▸" after an item that
// opens a list.
const menuItem = (it, t, first) => (it.header
  ? { label: t(it.key), value: null, disabled: true, rule: !first }
  : { label: t(it.key), value: it.id, checked: Boolean(it.checked), disabled: Boolean(it.disabled), hint: it.more ? "▸" : undefined });
const popupItems = (items, t) => items.map((it, i) => menuItem(it, t, i === 0));
const handled = (id) => Object.prototype.hasOwnProperty.call(ACTIONS, id);

// The Log toolbar's buttons, by item (log-menus.js logTools): element id and icon. Written
// out as calls so ui-icons.test.mjs sees every icon name. An item missing here draws the
// settings icon: an unknown name would throw in render.
const LOG_BUTTONS = {
  "log.graphOptions": (t, o) => iconButton("log-graph-options", "graph-options", t, o),
  "log.refresh": (t, o) => iconButton("log-refresh", "refresh", t, o),
  "log.fetch": (t, o) => iconButton("log-fetch", "fetch", t, o),
  "log.cherryPick": (t, o) => iconButton("log-cherry-pick", "cherry-pick", t, o),
  "log.displayOptions": (t, o) => iconButton("log-display-options", "layout", t, o),
  "log.goToHash": (t, o) => iconButton("log-go-to-hash", "go-to-hash", t, o),
  "log.hide": (t, o) => iconButton("log-hide", "x", t, o),
};
function logButton(id, t, o) {
  if (LOG_BUTTONS[id]) return LOG_BUTTONS[id](t, o);
  const elementId = id.split(".").join("-");
  return iconButton(elementId, "settings", t, o);
}

export default class LogView {
  init(p, cx) {
    this.fixed = p.folder ? { folder: p.folder, on: p.on ?? null } : null;
    // The panel's state. Parts read these and change them through the methods below.
    // { git, root, on, folder }: the repository the panel reads and writes. null while it
    // waits, and while it checks the folder after a cd (aside).
    this.repo = null;
    // While the panel checks the folder after a cd inside the repository drawn: that
    // repository, whose rows stay drawn while nothing reads or writes it (log-frame.js
    // checking). null otherwise.
    this.aside = null;
    this.branch = null; // the ref the list is limited to
    this.filterArgs = []; // extra `git log` arguments from the filter row
    this.selected = null; // the commit last clicked among those picked (picks.lead)
    this.picks = NONE; // the commits picked in the Commit list (log-select.js)
    this.detailsOf = ""; // the hashes Commit details was last told to show
    this.busy = null; // the work of the git write running now ({ key }, ui.js takeWrite)
    this.held = null; // the repository this panel's write lock is on (ui.js takeWrite)
    this.progress = {}; // the progress strip's measured width (ui.js progressBar)
    this.error = null;
    this.writeError = null; // the strip's text when it came from a dialog's write
    // The branch deleted last, for the Restore notice: deleteBranch's `deleted` plus
    // repo { root, on }. One only: replaced by the next branch deleted, gone on dismiss,
    // a Restore that worked, another repository.
    this.deleted = null;
    this.widths = { branches: stored(BRANCHES), details: stored(DETAILS) };
    this.listWidth = null;
    this.refs = null; // the refs' state the list was last read at
    // The commit menus' edit facts kept per commits picked and refs' state (facts-cache.js).
    this.facts = factsCache();
    this.lost = false; // finding the repository failed (not "not a repository"): the poll asks again
    this.missing = false; // with notRepo: the folder itself isn't there (the notice's words)
    this.finding = readTurns(); // the searches for the shown folder's repository (refresh)
    this.polls = readTurns(); // the poll's look at the refs
    this.catching = oneTimer(); // render's catchUp, one timer at a time
    this.stay = dwell(); // a folder moved to is read once it has stayed DWELL ms (refresh)
    this.watching = null; this.watcher = null; // the git folder's watch: its record and handle (watch)
    this.reloadAt = 0; // when the branches and the list were last asked for (reload)
    this.jumpTurn = 0; // one per hash jump; a search, a filter or a pick makes older ones void
    // The graph and display options (log-options.js): the defaults until the settings
    // file is read, app-wide, saved on every change.
    this.options = readOptions(undefined);
    this.me = null; // the email of the user git is configured with in this.repo
    // context key → what the panel showed there when it left (see remember), newest last.
    this.seen = new Map();
    // The context key the repository drawn was found (or recalled) for: what remember keeps
    // it under. While the folder shown is another, the panel checks it (checking).
    this.confirmed = null;
    // What refresh took out of `seen` for the folder a cd inside the repository went to,
    // { context, was }: recalled when the search finds the repository it was kept for there
    // (a submodule seen before), dropped when it finds the one drawn (what is drawn is
    // newer), put back when the panel moves on first.
    this.ahead = null;
    this.branches = new LogBranches();
    this.filters = new LogFilters();
    this.list = new LogList();
    this.details = new LogDetails();
    for (const part of [this.branches, this.filters, this.list, this.details]) part.init(this, cx);
    // Reads only while drawn: it follows the folder from render (view-vcs-widget.js).
    this.widget = new VcsWidget();
    this.widget.init(this, { who: "ui.logPanel" });
    this.loadOptions(cx);
    // The first read starts from a timer: a git call made from a task init starts, after
    // its first await and before the first draw, has been seen to get no answer at all in a
    // copy started by switching back to the layout (docs/herdr-mod-platform.md). render's
    // catchUp sets a timer at 0 too, and which of the two rings first is not promised: the
    // one that rings second finds the folder taken up and reads nothing.
    cx.timer.after(0, (cx) => { if (this.contextKey() !== this.context) this.refresh(cx); });
    // A Log tab just opened has been seen to get no answer to its first reads: once, a
    // little later, what is still unread is read again.
    cx.timer.after(FIRST_LOOK, (cx) => this.firstLook(cx));
    // What the first reads bring is drawn by a timer of the panel's own (redraw).
    const since = Date.now();
    this.firstDraws = cx.timer.every(FIRST_DRAW, (cx) => this.drawLanded(cx, since));
    // The watch below covers this computer; this covers other machines and a watch that
    // could not start. Cheap: one for-each-ref, and only while the panel shows.
    cx.timer.every(10000, (cx) => this.poll(cx));
  }

  firstLook(cx) {
    if (!this.shown() || this.readBlocked()) return;
    if (!this.read) this.refresh(cx);
    else if (this.repo && (!this.list.read || !this.branches.read)) this.reload(cx);
  }

  // A read that ends the loading skeleton (the repository, the Branch tree, the Commit
  // list) landed: draw it. Just after the mod is reloaded, a cx.notify() made in a task
  // once git answered, or in a timer such a task set, has been seen to draw nothing until
  // something else redrew the window, while one made in a timer the panel set in init drew
  // (docs/herdr-mod-platform.md). So drawLanded, on such a timer, draws what landed too,
  // until the first reads are drawn or FIRST_LOOK has passed.
  redraw(cx) {
    this.landed = true;
    cx.notify();
  }

  drawLanded(cx, since) {
    if (this.landed) { this.landed = false; cx.notify(); }
    const drawn = this.read && (this.notRepo || !this.repo || (this.list.read && this.branches.read && !this.list.loading));
    if (!drawn && Date.now() - since < FIRST_LOOK) return;
    this.firstDraws?.cancel();
    this.firstDraws = null;
  }

  where() { return this.fixed ?? this.here ?? location(); }
  // One look at where the panel is for a whole synchronous pass (a frame, a command, an
  // item): location() reads every space, tab and pane, a pass asks many times, and Herdr
  // cuts a render off at about 50 ms. Anything later (a task, a timer) looks again.
  at(fn) {
    if (this.here || this.fixed) return fn();
    this.here = location();
    try { return fn(); } finally { this.here = null; }
  }
  contextKey() { const { folder, on } = this.where(); return JSON.stringify([folder, on]); }
  // The repository whose rows are drawn: the one the panel reads and writes, or the one set
  // aside while the folder is checked.
  drawnRepo() { return this.repo ?? this.aside; }
  // Another folder than the one taken up, and not one inside the repository drawn
  // (log-frame.js inRepo): what the panel holds is not that folder's.
  movedAway() { return this.contextKey() !== this.context && !inRepo(this.where(), this.drawnRepo()); }
  // The repository drawn is not yet known to hold the folder shown (log-frame.js checking):
  // set aside, or a cd refresh hasn't taken up yet (drawn so from its first frame on).
  get checking() { return Boolean(this.aside) || (Boolean(this.repo) && this.confirmed !== this.contextKey()); }
  // A folder moved to that no timer has taken up yet is taken up now (refresh), before a
  // command or an item acts on what the panel holds: after a cd inside the repository the
  // panel checks the folder, so a write finds no repository; after a move elsewhere it waits.
  followNow(cx) { if (!this.fixed && this.contextKey() !== this.context) this.refresh(cx); }
  shown() { return this.fixed ? true : logPanelShown() !== false; }
  // What the panel draws for its search for the folder's repository (log-frame.js): the
  // parts read it too. `moved` is set by render, before anything is drawn.
  get frame() { return logFrame({ repo: this.drawnRepo(), notRepo: this.notRepo, read: this.read, moved: this.moved, checking: this.checking }); }

  // ---- what the parts call (host)

  setBranch(ref, cx) {
    this.branch = ref || null;
    this.jumpTurn++;
    this.list.reload(cx);
    cx.notify();
  }

  setFilterArgs(args, cx) {
    this.filterArgs = Array.isArray(args) ? args : [];
    this.jumpTurn++;
    this.list.reload(cx);
    cx.notify();
  }

  // The person picked a commit (click, arrow key): a hash jump still running is dropped.
  pick(hash, cx) {
    this.jumpTurn++;
    this.select(hash, cx);
  }

  // hash: a commit in the list, picked alone, or null: nothing picked. Commit details hears
  // about it only when the commits picked change (not when a reload reads them again).
  select(hash, cx) {
    this.picks = hash && this.list.find(hash) ? pickCommit(NONE, hash, {}, this.listIndex()) : NONE;
    this.settle(cx);
  }

  // A click with Shift (a range) or Cmd (one more, one fewer) on a commit row.
  pickWith(hash, mods, cx) {
    this.jumpTurn++;
    this.picks = pickCommit(this.picks, hash, mods, this.listIndex());
    this.settle(cx);
  }

  // A right-click: the menu acts on what is picked when the row is one of them.
  pickForMenu(hash, cx) {
    this.jumpTurn++;
    this.picks = pickForMenu(this.picks, hash);
    this.settle(cx);
  }

  // The list was read again: commits still in it stay picked.
  keepPicks(cx) {
    const at = (h) => this.list.index.get(h);
    this.picks = keepPicked(this.picks, (h) => at(h) !== undefined, at);
    this.settle(cx);
  }

  isPicked(hash) { return this.picks.picked.has(hash); }

  // The commits picked, newest first, as the list has them now.
  pickedCommits() {
    return pickedInOrder(this.picks, (h) => this.list.index.get(h)).map((h) => this.list.find(h));
  }

  listIndex() {
    const { list } = this;
    return { at: (h) => list.index.get(h), hashAt: (i) => list.rows[i]?.commit.hash };
  }

  // `selected` follows the lead (a newly read object after a reload: Commit details sees
  // that and reads the containing branches again); Commit details is told when the commits
  // picked are others now.
  settle(cx) {
    const commits = this.pickedCommits(), key = commits.map((c) => c.hash).join(" ");
    this.selected = this.picks.lead ? this.list.find(this.picks.lead) : null;
    if (key !== this.detailsOf) {
      this.detailsOf = key;
      if (commits.length > 1) this.details.showMany(commits, cx);
      else this.details.show(commits[0] ?? null, cx);
    }
    cx.notify();
  }

  // ---- the graph and display options (log-options.js)

  // Reads the options from the settings file (at start, and when another panel saved).
  loadOptions(cx) {
    cx.spawn(async (cx) => {
      const saved = await appSetting(OPTIONS_KEY);
      this.useOptions(readOptions(saved), cx);
    });
  }

  // Takes `next` as the options now: the list reads again when what it reads changed,
  // else it only draws its rows again.
  useOptions(next, cx) {
    const before = this.options;
    if (JSON.stringify(next) === JSON.stringify(before)) return;
    this.options = next;
    if (JSON.stringify(readArgs(next)) !== JSON.stringify(readArgs(before))) {
      this.jumpTurn++;
      if (this.repo) this.list.reload(cx);
    } else this.list.restyle(cx);
    cx.notify();
  }

  // An item picked in a popup: shown at once, then saved, then the other panels told.
  setOption(id, cx) {
    const next = toggleOption(this.options, id);
    this.useOptions(next, cx);
    cx.spawn(async (cx) => {
      const r = await saveAppSetting(OPTIONS_KEY, next);
      if (r.ok) broadcast({ type: OPTIONS_EVENT });
      else this.fail(this.t("graph.saveFailed", { err: r.err }), cx);
      cx.notify();
    });
  }

  // which: "graph" (Graph Options) or "display" (Display Options, and its Columns list).
  openOptions(which, cx) {
    const items = which === "graph" ? graphMenu(this.options, { collapsed: this.list.collapsed }) : displayMenu(this.options);
    cx.spawn(async (cx) => {
      const id = await openMenu(this.bus, popupItems(items, this.t), { width: 260, lang: this.lang });
      if (!id) { this.list.handle.focus(); return; }
      if (id === "collapseLinear" || id === "expandLinear") this.list.setCollapsed(id === "collapseLinear", cx);
      else if (id === "columns") {
        const column = await openMenu(this.bus, popupItems(columnsMenu(this.options), this.t), { width: 200, lang: this.lang });
        if (column) this.setOption(column, cx);
      } else this.setOption(id, cx);
      this.list.handle.focus();
      cx.notify();
    });
  }

  // ---- menus and toolbars (log-menus.js, ACTIONS)

  // items(menu, ctx) → what that menu or toolbar shows now: the model's items this panel does.
  items(menu, ctx) { return menuItems(menu, handled, { fixed: Boolean(this.fixed), ...ctx }); }

  // Runs the item `id` on `target`, on what the panel holds for the folder shown now
  // (followNow): a menu may have been open across a cd.
  run(id, target, cx) {
    if (!handled(id)) return;
    this.at(() => { this.followNow(cx); ACTIONS[id](this, target, cx); });
  }

  // An item's tooltip: its reason when it is off, else its name.
  itemTitle(it) {
    if (it.why) return it.why.text ?? this.t(it.why.key, it.why.args);
    return this.t(it.key, it.args);
  }

  // A hash jump takes a turn (beginJump) before its first read and checks it after every
  // one (jumpLive): a newer jump, a search or filter change, a pick or another repository
  // makes it void, so a late answer can't move the selection or post its note.
  beginJump() { return ++this.jumpTurn; }
  jumpLive(turn) { return turn === this.jumpTurn; }

  // true: selected; false: no such commit in the list; null: dropped for something newer.
  async goTo(text, cx, turn = this.beginJump()) {
    const repo = this.repo;
    // While the folder is checked there is none to look in: the jump is dropped, not missed.
    if (!repo) return this.aside ? null : false;
    const live = () => turn === this.jumpTurn && repo === this.repo;
    const r = await resolveCommit(repo.git, repo.root, String(text).trim());
    if (!live()) return null;
    if (!r.ok) return false;
    return this.list.goTo(r.hash, cx, live);
  }

  reload(cx) {
    this.reloadAt = Date.now();
    // A part whose read the host refuses costs the others nothing: the poll reads it again
    // (unread, or the refs' next move).
    each(() => this.branches.reload(cx), () => this.list.reload(cx), () => this.details.retry(cx));
    cx.notify();
  }

  // main.js: the copy's language changed. What a part keeps already worded is made again.
  spoke() { this.details.spoke(); }

  // setBusy(work, cx, repo, { asked }) takes the repository's write lock for work ({ key,
  // args? }, ui.js takeWrite; `repo` defaults to the panel's) and returns false, changing
  // nothing, when this panel already writes or any copy holds that repository.
  // setBusy(null, cx) releases it.
  // A write the panel starts itself (a button, a menu item, a key, a script, the VCS
  // widget) runs on this.repo and nowhere else: none while the folder is checked (this.repo
  // is null then), none on a record kept from before (a confirmation or a menu open across
  // a cd). A dialog's request names its repository, confirmed in the dialog (ui.js
  // serveRequest): `asked`.
  setBusy(work, cx, repo = this.repo, { asked = false } = {}) {
    if (work && !asked && !sameRoot(repo, this.repo)) return false;
    let ok = true;
    if (work) ok = takeWrite(this, repo, work);
    else releaseWrite(this);
    cx.notify();
    return ok;
  }

  // Why no write may start now: this panel's own label, its write on another repository
  // ("Another git operation is running in another repository: …"), another copy's
  // ("Another git operation is running: Committing…"), or null. While the folder shown is
  // checked (log-frame.js checking) no write finds a repository either, and this says so,
  // so the menus' write items show off. The progress strip reads the lock alone (render).
  writeBlock() { return this.checking ? this.t("log.checkingFolder") : writeBlock(this, this.repo); }

  // This panel's own write while it runs on the shown repository (its work, whose key says
  // which button spins), else null. The panel follows the focused pane while it writes.
  writingHere() { return writingOn(this, this.drawnRepo()) ? this.busy : null; }

  // Reads wait while anyone (this panel included) writes to the shown repository; they
  // run on the "changed" that follows, or the next poll.
  readBlocked() { return readBlocked(this, this.repo); }

  fail(text, cx) { this.error = text || null; cx.notify(); }

  // The strip's text. Every time it is set, errorMark moves on, so a part that put up an
  // error can tell it is still its own: the same words may come from another action.
  get error() { return this.strip ?? null; }
  set error(text) { this.strip = text; this.errorMark = (this.errorMark ?? 0) + 1; }

  // Whether the panel shows `repo` now: what a write does when it ends touches the
  // selection, filters and strip only then.
  shows(repo) { return sameRepo(repo, this.repo); }

  // A write on `repo` failed: git's words for the strip, with the repository's folder
  // name before them when the panel has moved on (ui.js fromRepo).
  failedOn(repo, text, cx) { this.fail(fromRepo(this, repo, text), cx); return this.error; }

  // A write a dialog asked for failed (ui.js serveRequest): git's words in the strip.
  // A later success clears only these words, not a read's error.
  writeFailed(text, cx) {
    if (text) { this.writeError = String(text); this.fail(text, cx); }
    else if (this.writeError) { if (this.error === this.writeError) this.fail(null, cx); this.writeError = null; }
  }

  // The New Branch, Delete Branch and Deleted Branches dialogs this panel opened ask it
  // to run their writes, so the branches and the result outlive the dialog.
  serve(e, cx) {
    // The VCS widget's Push… opens the Push dialog with this panel as its owner.
    if (e.action === "push") { servePush(this, e, cx); return true; }
    return serveBranch(this, e, cx) || serveDeletedBranches(this, e, cx) || serveAction(this, e, cx);
  }

  // noteDeleted(repo, deleted): a Delete on `repo` deleted a branch (git-branch.js
  // deleteBranch's `deleted`); its notice replaces the one before. A refused or
  // cancelled Delete never calls this, so the notice before stays restorable. A delete
  // that ends after the panel moved on puts up nothing. Called from a running write:
  // the write redraws when it ends.
  noteDeleted(repo, deleted) {
    if (deleted && this.shows(repo)) this.deleted = { ...deleted, repo: { root: repo.root, on: repo.on ?? null } };
  }

  // restoredElsewhere(repo, restored): the Deleted Branches dialog brought `restored`
  // ([{ name, hash }]) back on `repo`. The notice for one of them goes: its Restore would
  // only be refused now. A notice for any other branch stays. Called from a running
  // write: the write redraws when it ends.
  restoredElsewhere(repo, restored) {
    const gone = this.deleted;
    if (gone && sameRepo(gone.repo, repo) && restored.some((b) => b.name === gone.name && b.hash === gone.hash)) this.deleted = null;
  }

  // The notice's Restore: the branch again at its commit, with its upstream, under the
  // write lock. On success the notice goes and every screen on the repository reads
  // again; on failure (a branch of that name exists now) git's words go to the strip and
  // the notice stays.
  restoreDeleted(cx) {
    const repo = this.repo, gone = this.deleted;
    if (!repo || !gone || !sameRepo(gone.repo, repo) || !this.setBusy({ key: "log.restoring" }, cx)) return;
    spawnOrUndo(cx, () => this.setBusy(null, cx), async (cx) => {
      let r;
      try { r = await restoreBranch(repo.git, repo.root, gone); } catch (error) { r = { ok: false, err: String(error?.message ?? error) }; }
      this.setBusy(null, cx);
      if (r.ok) {
        if (this.deleted === gone) this.deleted = null;
        // Only the strip a failed Restore put up, by its mark: the same words may have come
        // since from a read or from another repository.
        if (this.restoreMark != null && this.errorMark === this.restoreMark) this.fail(null, cx);
        this.restoreMark = null;
        // After the lock is released: the panel skips reads while a write runs.
        broadcast({ type: "changed", root: repo.root });
        if (this.shows(repo)) this.branches.reload(cx);
      } else {
        this.failedOn(repo, sentence(this.t, r.msg, r.err) || this.t("ui.gitFailed"), cx);
        this.restoreMark = this.errorMark;
      }
      cx.notify();
    });
  }

  deletedNote(gone, t) {
    const writing = this.writeBlock();
    return noteBar("log-deleted", this.t("branches.deleted", { name: gone.name, hash: gone.hash.slice(0, SHORT) }), t, {
      action: { label: this.t("branches.restore"), busy: this.writingHere()?.key === "log.restoring", disabled: Boolean(writing), title: writing ?? undefined, onClick: (_e, cx) => this.restoreDeleted(cx) },
      onDismiss: (_e, cx) => { this.deleted = null; cx.notify(); },
    });
  }

  // Fetch from the Commit list's toolbar (the Branch tree has its own button for the same).
  fetch(cx) {
    const repo = this.repo;
    if (!repo || !this.setBusy({ key: "log.fetching" }, cx)) return;
    spawnOrUndo(cx, () => this.setBusy(null, cx), async (cx) => {
      let r;
      try { r = await fetchAll(repo.git, repo.root); } catch (error) { r = { ok: false, err: String(error?.message ?? error) }; }
      this.setBusy(null, cx);
      // Every screen on this repository reads again, this one included (see event()).
      if (r.ok) broadcast({ type: "changed", root: repo.root });
      else this.failedOn(repo, remoteFailure(this.t, r, "fetch").err, cx);
    });
  }

  // ---- reading

  // Finds the repository of the folder shown and reads everything again. This is the
  // Refresh button; changes in the repository come through poll(). Never from render.
  // It never waits for a search still going: one whose answer never comes would keep the
  // panel on "Loading…" for every space it shows (read-turns.js). A folder moved to shows at
  // once (its remembered view, or the columns with their skeletons) and is read once it has
  // stayed DWELL ms (later.js): switching spaces quickly reads none of the folders passed
  // through.
  refresh(cx) {
    const { folder, on } = this.where(), context = this.contextKey();
    if (context !== this.context) {
      // What is shown is kept under the folder it was found for (confirmed), which after a
      // cd not yet looked up is a folder before it, not the last one shown.
      const left = this.context, kept = this.remember(), from = this.confirmed;
      if (this.ahead) { keepRecent(this.seen, this.ahead.context, this.ahead.was, SEEN); this.ahead = null; }
      if (inRepo({ folder, on }, this.drawnRepo())) {
        // A cd inside the repository drawn: its rows, picks, branch limit, filters, strips
        // and watch (on its git folder) stay, but the panel sets the repository aside, so
        // nothing reads or writes it (checking), until the search below, once the folder
        // has stayed, says which repository holds it: one nested there (a submodule) takes
        // over. The folder before keeps what it showed too, so coming back to it shows it
        // at once; what this folder showed waits for the search's answer (ahead).
        const was = moveRecent(this.seen, from, kept, context, SEEN);
        this.ahead = was ? { context, was } : null;
        if (this.repo) { this.aside = this.repo; this.repo = null; }
        this.context = context; this.moved = false;
        this.finding.drop();
      } else {
        this.context = context; this.moved = false; this.error = null; this.writeError = null; this.notRepo = false; this.missing = false; this.read = false;
        this.lost = false; this.lostMark = null; this.jumpTurn++;
        this.finding.drop();
        this.setRepo(null, cx);
        this.confirmed = this.recall(moveRecent(this.seen, from, kept, context, SEEN)) ? context : null;
        // Drawn now, remembered or not: else the window keeps the folder left's commits and
        // branches up until the search below ends, DWELL ms and a git call later.
        this.redraw(cx);
      }
      if (left !== undefined) this.stay.moved();
    }
    if (!folder || this.stay.hold(cx, (cx) => this.refresh(cx))) return;
    const turn = this.finding.start();
    let used = false;
    cx.spawn(async (cx) => {
      try {
        const git = makeGit(exec, on, { wait: this.wait });
        const top = await repoRoot(git, folder);
        used = this.contextKey() === context && this.finding.use(turn);
        if (used) this.tookRoot(top, { git, folder, on, context }, cx);
      } finally {
        const newest = this.finding.end(turn);
        if (newest || used) this.read = true;
        this.redraw(cx);
      }
    });
  }

  // The search's answer (repoRoot's `top`) for the folder shown, `context` its key. The
  // repository found is that folder's now (confirmed): after a cd inside the one shown,
  // writes start again, or the one nested there takes over. A method of its own so node
  // can hand it answers (log-wait.test.mjs).
  tookRoot(top, { git, folder, on, context }, cx) {
    this.folder = folder;
    if (!top.ok && !top.notRepo) {
      // git or the machine couldn't be reached: what was read stays, with git's words
      // under it, and the next poll asks again.
      this.lost = true; this.error = top.err; this.lostMark = this.errorMark;
      return;
    }
    if (this.lost && this.lostMark != null && this.errorMark === this.lostMark) this.error = null;
    this.lost = false; this.lostMark = null;
    this.notRepo = !top.ok; this.missing = Boolean(top.gone);
    const ahead = this.ahead?.context === context ? this.ahead.was : null;
    this.ahead = null;
    if (!top.ok) { this.setRepo(null, cx); this.error = null; this.deleted = null; return; }
    const drawn = this.drawnRepo(), here = { root: top.root, on };
    if (!sameRoot(here, drawn)) {
      // Another repository than the one drawn (one nested in it, after a cd there): the
      // strip's words were that one's. The same repository found again keeps them. What
      // the folder showed when last left comes back, if it was this repository's.
      if (drawn) { this.error = null; this.writeError = null; }
      if (ahead && sameRoot(ahead.repo, here)) { this.setRepo(null, cx); this.recall(ahead); this.folder = folder; this.watch(this.repo, cx); }
      else this.setRepo({ git, root: top.root, on, folder }, cx);
    } else {
      // The same repository (recalled, found again, or set aside for the check): it reads
      // and writes again, and its watch goes on, if none goes yet.
      if (this.aside) { this.repo = this.aside; this.aside = null; }
      this.watch(this.repo, cx);
    }
    this.confirmed = context;
    this.reload(cx);
    this.note(cx);
  }

  // Leaving a folder: what the Branch tree and the Commit list show of its repository is
  // kept, so coming back shows it at once instead of the loading skeleton (recall); the
  // read that follows puts it right. The selection and Commit details are not: a move
  // clears them, as it clears the branch limit. → what to keep (refresh puts it in `seen`
  // after taking out the folder come back to, recent.js moveRecent), or null.
  // Kept under the folder the repository was found for (confirmed, refresh).
  remember() {
    const repo = this.drawnRepo();
    if (!this.confirmed || !repo || !this.read || this.notRepo) return null;
    const list = this.list.keep(), branches = this.branches.keep();
    if (!list && !branches) return null;
    return { repo, folder: this.folder, me: this.me, list, branches };
  }

  // Back on a folder seen before: its Branch tree and Commit list as they were left, rows
  // laid out again here (a timer: refresh never runs in render). → true when there was one.
  // setRepo(null) ran just before, so a tree not kept shows its skeleton, not the last one.
  // Nothing is read here, the watch included: the folder may only be passed through, and
  // refresh starts the watch once it reads (DWELL).
  recall(was) {
    if (!was) return false;
    // A new record, not the one kept: the watch belongs to the record it was started for
    // (`this.watching`), so the one below starts afresh.
    this.repo = { ...was.repo }; this.folder = was.folder; this.me = was.me;
    this.read = true;
    this.branches.restore(was.branches);
    this.list.restore(was.list);
    return true;
  }

  // Another repository (or none): the branch limit and the selection belonged to the old one.
  setRepo(repo, cx) {
    this.unwatch();
    this.repo = repo; this.aside = null;
    // Kept while no repository is known yet (a move to another folder passes null first);
    // it shows only on its own repository.
    if (repo && this.deleted && !sameRepo(this.deleted.repo, repo)) this.deleted = null;
    this.branch = null;
    this.refs = null;
    if (this.picks.picked.size || this.selected) { this.picks = NONE; this.selected = null; this.detailsOf = ""; this.details.show(null, cx); }
    this.me = null;
    // No repository: both columns are emptied, and their reads still on the way are
    // dropped (each reload takes a new turn), so one from the folder left can't land over
    // what recall puts back.
    if (!repo) { this.list.reload(cx); this.branches.reload(cx); return; }
    this.watch(repo, cx);
    // Whose commits My Commits highlights. A task the host refuses leaves it unknown (null)
    // for this repository, and costs nothing of the reads refresh makes right after.
    each(() => cx.spawn(async (cx) => {
      const r = await readMe(repo.git, repo.root);
      if (repo !== this.drawnRepo()) return;
      this.me = r.ok && r.email ? r.email : null;
      cx.notify();
    }));
  }

  // On this computer: wake when a ref or HEAD moves (commit, checkout, fetch). One watch, for
  // the repository record shown (`this.watching`); another record or none stops it (unwatch).
  watch(repo, cx) {
    if (repo.on || this.watching === repo) return;
    this.unwatch();
    this.watching = repo;
    // Set aside while the folder is checked, the repository is still watched: the poll it
    // wakes reads nothing then, and the check's answer reads it again.
    const live = () => this.watching === repo && this.drawnRepo() === repo;
    // A task the host refuses costs the watch only, not the reads refresh makes right after:
    // the poll reads meanwhile, and the next refresh tries the watch again.
    try {
      cx.spawn(async (cx) => {
        const where = await readGitDir(repo.git, repo.root);
        if (!where.ok || !live()) { if (this.watching === repo) this.watching = null; return; }
        // A folder that can't be watched is not tried again for this record: the poll reads.
        this.watcher = watchSettled(where.dir, { live, wakes: (paths) => refsChanged(where.dir, paths), wake: (cx) => this.poll(cx) }, cx);
      });
    } catch { this.watching = null; }
  }

  // The watch stops: its pending call is cancelled now, not at the folder's next change.
  unwatch() {
    this.watching = null;
    this.watcher?.stop();
    this.watcher = null;
  }

  // Remembers the refs' state without reading the list (a reload just did).
  note(cx) {
    const repo = this.repo;
    cx.spawn(async () => {
      const r = await readRefsState(repo.git, repo.root);
      if (r.ok && repo === this.repo) this.refs = r.state;
    });
  }

  // Reads the list again only if a ref or HEAD moved since it was last read, or the last
  // read of the list or the branches failed, so a quiet repository costs one small git
  // call and nothing is redrawn. A repository that couldn't be found, or whose search
  // never answered, is looked for again; a details read or a next batch of the list that
  // failed is read again, and so are branches or a list whose first read never answered.
  // A failed look at the refs asks for the repository once more before it says anything:
  // one gone from under the panel (a worktree removed) shows its notice (refresh), not the
  // failed read's words, which for a folder that isn't there only say git "cannot run".
  poll(cx) {
    // The widget's read is its own: one the host refuses costs this poll nothing.
    if (this.drawsWidget() && this.shown()) each(() => this.widget.refresh(cx));
    // A folder moved to is read once it has stayed DWELL ms (refresh): nothing of it before
    // then, and a read that lost its timer to the host's limit is made now.
    if (this.stay.late()) { this.refresh(cx); return; }
    const repo = this.repo, lost = this.lost || this.finding.stuck();
    // Only a read is held. With no repository and nothing lost there is none (a place with
    // no folder among them): a hold there whose timer the host refused would leave late()
    // on, and refresh, which returns before hold with no folder, would never take it off.
    if ((repo || lost) && this.stay.hold(cx, (cx) => this.refresh(cx))) return;
    if (this.readBlocked() || !this.shown()) { this.stale = Boolean(repo) || lost; return; }
    // Not beside a search still going: on a slow machine the checks would pile them up.
    if (lost) { this.stale = false; if (!this.finding.busy()) this.refresh(cx); return; }
    if (!repo) { this.stale = false; return; }
    if (this.polls.busy()) { this.again = true; return; }
    const turn = this.polls.start();
    this.stale = false;
    cx.spawn(async (cx) => {
      const r = await readRefsState(repo.git, repo.root);
      const top = r.ok ? null : await repoRoot(repo.git, repo.root);
      const used = this.polls.use(turn), last = this.polls.end(turn);
      if (repo !== this.repo || !used) return;
      if (top?.notRepo) { if (!this.finding.busy()) this.refresh(cx); }
      else if (!r.ok) {
        // git or the machine can't be reached: say so, try again on the next poll. Set even
        // when the strip has these words already (from a failed Restore, say), so its mark
        // moves on and the strip is this read's now.
        this.error = r.err; this.pollMark = this.errorMark; cx.notify();
      } else {
        // Only the strip this read put up: the same words may be another action's since.
        if (this.pollMark != null && this.errorMark === this.pollMark) { this.error = null; cx.notify(); }
        this.pollMark = null;
        if (r.state !== this.refs || this.list.failed || this.branches.failed || this.unread()) { this.refs = r.state; this.reload(cx); }
        else each(() => this.details.retry(cx), () => this.list.retry(cx));
      }
      if (last && this.again) { this.again = false; this.poll(cx); }
    });
  }

  // The Branch tree or the Commit list still has nothing of this repository to show,
  // though the read that should fill it began STUCK ago: its answer never came.
  unread() { return (!this.list.read || !this.branches.read) && Date.now() - this.reloadAt >= STUCK; }

  // `git-tools.<name>`: refresh, log-fetch, log-restore-branch (the Restore notice's
  // button), focus (Herdr sends it when a popup over the panel closes), and the parts'
  // branches-*, details-*, log-* names (see each part).
  // On what the panel holds for the folder shown now (followNow), with one look at where
  // that is for the whole command (at).
  command(name, cx) {
    this.at(() => {
      this.followNow(cx);
      if (!this.takes(name)) return;
      if (WRITES.has(name)) this.whenScripted(cx, (cx) => this.route(name, cx));
      else this.route(name, cx);
    });
  }

  // Whether command `name` runs now; command asks before a script's write reads its
  // opt-in, route again once that read is back, and main.js before it opens the VCS
  // Operations popup. While the panel looks for the folder's repository nothing drawn is
  // this folder's (log-frame.js waiting): only what acts on no row, pick or repository runs
  // (WAITING_COMMANDS), and the Branch tree's filter text, which no repository owns. Once
  // the search has ended without one (not a repository, git not reached) every command
  // runs, and what needs a repository finds none. While the panel checks the folder after a
  // cd, all but the VCS Operations popup, whose items would act on none; a write finds no
  // repository then (aside) and does nothing. A refused command is dropped, not kept.
  takes(name) {
    return this.at(() => {
      const frame = logFrame({ repo: this.drawnRepo(), notRepo: this.notRepo, read: this.read, moved: this.movedAway(), checking: this.checking });
      if (frame.waiting && !frame.empty) return WAITING_COMMANDS.has(name) || name.startsWith(FILTER_COMMAND);
      if (frame.checking) return name !== "vcs-ops";
      return true;
    });
  }

  route(name, cx) {
    if (!this.takes(name)) return;
    if (name === "refresh") this.refresh(cx);
    else if (name === "focus") this.list.handle.focus();
    else if (name === "log-fetch") this.fetch(cx);
    else if (name === "log-restore-branch") this.restoreDeleted(cx);
    else if (name.startsWith("branches-")) this.branches.command(name, cx);
    else if (name.startsWith("details-")) this.details.command(name, cx);
    else if (name.startsWith("log-")) this.list.command(name, cx);
  }

  // Runs `act` if this copy may obey a script command that writes: a Log tab on a chosen
  // folder, or a repository that opted in. Asked at the time, since the panel may have
  // moved to another repository since the last read.
  whenScripted(cx, act) {
    if (this.fixed) { act(cx); return; }
    const repo = this.repo;
    if (!repo) return;
    cx.spawn(async (cx) => {
      if (!(await scriptedRepo(repo.git, repo.root)) || repo !== this.repo) return;
      act(cx);
      cx.notify();
    });
  }

  // The VCS widget at the left end of the Commit list's toolbar: in the panel that
  // follows the focused pane, where the layout has no widget block of its own beside the
  // Git button (every OS but macOS; layout.mjs).
  drawsWidget() { return !this.fixed && !gitButtonPlaced(); }

  event(e, cx) {
    if (this.drawsWidget()) this.widget.event(e, cx);
    if (e.type === OPTIONS_EVENT) { this.loadOptions(cx); return; }
    if (e.type === DETAILS_EVENT) { this.details.loadOptions(cx); return; }
    if (e.type !== "changed" || (e.root && e.root !== this.repo?.root)) return;
    // A write can change what the refs' state doesn't show (an operation begun, the index).
    this.facts.clear();
    if (this.repo) this.poll(cx);
    else if (!this.finding.busy()) this.refresh(cx);
  }

  // ---- drawing

  // Which side columns fit, and the width each column gets.
  columns() {
    const total = this.width ?? 100000;
    let { branches, details } = this.widths;
    // Hide Git Branches leaves the Branch tree's toolbar, to bring it back.
    const hidden = this.branches.hidden();
    if (hidden) branches = TOOLS_WIDTH;
    const showDetails = total >= branches + details + LIST_MIN + SPLIT * 2;
    if (!showDetails) details = 0;
    const showBranches = total >= branches + LIST_MIN + SPLIT;
    if (!showBranches) branches = 0;
    const list = total - branches - details - (showDetails ? SPLIT : 0) - (showBranches && !hidden ? SPLIT : 0);
    return { branches, details, list, showBranches, showDetails, total, hidden };
  }

  split(id, which, t) {
    return div().id(id).flex_none().w(SPLIT).h_full().flex().justify_center().cursor_col_resize()
      .hover((s) => s.bg(t.hover))
      .on_mouse_down("left", (e, cx) => {
        cx.stop_propagation();
        this.drag = { which, x: e.position.x, start: this.widths[which] };
        cx.notify();
      })
      .child(div().w(1).h_full().bg(this.drag?.which === which ? t.accent : t.border));
  }

  dragTo(x, cx) {
    const { which, start } = this.drag, c = this.columns();
    const column = which === "branches" ? BRANCHES : DETAILS;
    // The Branch tree grows to the right, Commit details to the left; neither may push
    // the Commit list under its minimum (that would hide a column mid-drag).
    const room = c.total - LIST_MIN - SPLIT * 2 - (which === "branches" ? c.details : c.branches);
    const width = Math.max(column.min, Math.min(which === "branches" ? start + (x - this.drag.x) : start - (x - this.drag.x), room));
    if (width === this.widths[which]) return;
    this.widths[which] = width;
    cx.notify();
  }

  body(cx, t) {
    const c = this.columns(), frame = this.frame, loading = this.list.loading || this.finding.busy();
    this.listWidth = c.list;
    // While waiting nothing of a repository counts here: no commits picked, no write running.
    const writing = frame.waiting ? null : this.writeBlock();
    const tools = this.items("logTools", { writing, picked: frame.waiting ? 0 : this.picks.picked.size, repo: !frame.waiting }), widget = this.drawsWidget();
    // The buttons keep their room first. The widget takes at most WIDGET_MAX of what they
    // leave, and the filter row keeps FILTERS_MIN of the rest, so the search box stays wide
    // enough to read, or all of it in a narrow column.
    const left = c.list - TOOLBAR_PAD * 2 - tools.length * (ICON_BUTTON + TOOLBAR_GAP);
    const widest = widget ? Math.max(0, Math.min(WIDGET_MAX, left - TOOLBAR_GAP)) : 0;
    const room = left - (widget ? widest + TOOLBAR_GAP : 0);
    // A plain flex row: its children stretch to the panel's height.
    return div().id("log-columns").flex().flex_1().min_h(0).w_full()
      // Dragged from the whole body: moves only arrive while the pointer is over it.
      .on_mouse_move((e, cx) => { if (this.drag) this.dragTo(e.position.x, cx); })
      .on_mouse_up("left", (_e, cx) => {
        if (!this.drag) return;
        store(this.drag.which === "branches" ? BRANCHES : DETAILS, this.widths[this.drag.which]);
        this.drag = null;
        cx.notify();
      })
      .when(c.showBranches, (el) => el
        .child(div().id("log-branches").flex_none().w(c.branches).h_full().min_h(0).overflow_hidden().child(this.branches.render(cx)))
        .when(!c.hidden, (el) => el.child(this.split("log-split-branches", "branches", t))))
      .child(v_flex().id("log-center").flex_1().min_w(0).h_full().min_h(0)
        .child(toolbar(t)
          .when(widget, (el) => el.child(div().id("log-vcs-widget").flex_none().max_w(widest).min_w(0).child(this.vcsWidget(cx, frame, t, widest))))
          // A running write is named by the progress strip under the panel.
          .child(div().id("log-filter-box").flex_1().min_w(Math.min(FILTERS_MIN, Math.max(0, room))).h_full().child(this.filters.render(cx)))
          .children(tools.map((it) => this.toolButton(it, t, it.id === "log.refresh" && loading))))
        .child(div().flex_1().min_h(0).w_full().child(this.list.render(cx))))
      .when(c.showDetails, (el) => el
        .child(this.split("log-split-details", "details", t))
        .child(div().id("log-details").flex_none().w(c.details).h_full().min_h(0).overflow_hidden().child(this.details.render(cx))));
  }

  // The VCS widget in the toolbar, once it shows the folder the panel shows. While the
  // panel waits or checks the folder, or the widget hasn't followed it or answered there
  // yet, its waiting bar (which reads nothing of the widget) holds the place at the width
  // the widget last had here, at most `widest`: the face, its Continue and Abort included,
  // would be another folder's, and an empty place would move the filter row twice. The
  // widget is only told to follow, as its render does (a timer takes the move up).
  vcsWidget(cx, frame, t, widest) {
    const w = this.widget, here = !frame.waiting && !frame.checking && w.context === this.context;
    // The face only on the panel's own repository: a folder the widget last saw in another
    // (one that has become a submodule since) waits for the widget's own read.
    const face = here && w.face();
    if (face && sameRoot(w.repo, this.repo)) {
      return div().id("log-vcs-widget-face").min_w(0)
        // Window px: kept in the px the bar is given, whatever the zoom.
        .on_size_change((size) => { this.widgetWidth = size.width / (settings()?.zoom || 1); })
        .child(w.render(cx));
    }
    w.catchUp(cx);
    // The widget answered here with nothing to show (no repository, or a read that failed):
    // no place, as the widget itself draws none, rather than a bar that never ends.
    if (here && w.read && !face) return div().id("log-vcs-widget-none");
    return div().id("log-vcs-widget-wait").flex().w(Math.min(this.widgetWidth ?? WIDGET_WAIT, widest)).h(26).child(waitingBar(t));
  }

  // A Log toolbar item as a button (LOG_BUTTONS). No write of a repository spins while waiting.
  toolButton(it, t, spinning = false) {
    const busy = spinning || (!this.frame.waiting && it.work !== null && this.writingHere()?.key === it.work);
    return logButton(it.id, t, { title: this.itemTitle(it), disabled: it.disabled, busy, onClick: (_e, cx) => this.run(it.id, null, cx) });
  }

  // Another folder to follow, changes that arrived while the panel was hidden, or a search
  // for the repository whose answer never came: taken up in a timer, one at a time. A timer
  // the host refuses leaves nothing set: the next render tries again (later.js).
  catchUp(cx) {
    if (this.catching.busy()) return;
    // A poll skipped while a write ran is taken up once the lock is released (the release
    // redraws every copy), even if the writer's "changed" never comes.
    const moved = this.contextKey() !== this.context || (this.finding.stuck() && this.shown()) || this.stay.late();
    const waiting = this.stale && this.shown() && !this.readBlocked();
    if (!moved && !waiting) return;
    this.catching.after(cx, 0, (cx) => {
      if (this.contextKey() !== this.context || this.finding.stuck() || this.stay.late()) this.refresh(cx);
      else if (this.stale && this.shown()) this.poll(cx);
    });
  }

  // One look at where the panel is for the whole frame (at): the frame asks through
  // `frame` and the parts many times.
  render(cx) { return this.at(() => this.draw(cx)); }

  draw(cx) {
    this.catchUp(cx);
    // A folder moved to that refresh hasn't taken up yet (catchUp's timer does): this frame
    // shows it waiting already, with none of the folder left's rows (log-frame.js). A cd
    // inside the repository shown is no move (movedAway). Only the drawing: the move itself
    // stops the folder left's watch and reads, which render may not, so it stays with refresh.
    this.moved = this.movedAway();
    const t = theme(), frame = this.frame;
    const card = panelFrame("log-panel", t);
    // The columns from the first frame, each waiting on its own (log-frame.js). Only a
    // folder outside any repository has the panel's own toolbar over the notice instead.
    const filled = frame.columns
      ? card.child(this.body(cx, t))
      : card
        .child(toolbar(t)
          .child(div().px(6).font_semibold().child("Git"))
          .child(div().text_size(12).text_color(t.muted).child(this.t("log.title")))
          .child(spacer())
          .child(iconButton("log-refresh", "refresh", t, { title: this.t("log.refresh"), busy: this.finding.busy() && this.read, onClick: (_e, cx) => this.refresh(cx) }))
          .when(!this.fixed, (el) => el.child(iconButton("log-hide", "x", t, { title: this.t("log.hide"), onClick: () => toggleLogPanel() }))))
        .child(div().flex_1().min_h(0).child(notice(notRepository(this.folder, this.t, { gone: this.missing }), t)));
    // The strips below are the folder left's until the move is taken up.
    const drawn = this.drawnRepo();
    const gone = !frame.moved && this.deleted && sameRepo(this.deleted.repo, drawn) ? this.deleted : null;
    // Any write on this repository (or this panel's elsewhere): its name over a moving bar.
    const writing = drawn && !frame.moved ? writeBlock(this, drawn) : null;
    // The layout pads this block left and right only; the gap above is work-body's own
    // padding, the gap to the status bar is this one. A Log tab is padded by its pane.
    return div().id("log-root").size_full().min_h(0).when(!this.fixed, (el) => el.pb(8))
      .on_size_change((size, cx) => {
        // Window px, as the size comes, made layout px, as the columns and the toolbar are
        // worked out in. The card's border takes 2px of the width.
        const width = size.width / (settings()?.zoom || 1) - 2;
        if (width === this.width) return;
        this.width = width;
        cx.notify();
      })
      .child(filled.when(Boolean(writing), (el) => el.child(progressBar("log-progress", t, { label: writeName(this, drawn), title: writing, state: this.progress })))
        .when(Boolean(gone), (el) => el.child(this.deletedNote(gone, t))).when(Boolean(this.error) && !frame.moved, (el) => el.child(errorStrip("log-error", this.error ?? "", t, (_e, cx) => { this.error = null; cx.notify(); }))));
  }
}
