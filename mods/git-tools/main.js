// git-tools: one mod, many screens. The layout, an overlay or a tab says which screen
// a copy is with props.view; this file only routes. Screens live in view-*.js.
//
// A screen is a plain class (default export of its file):
//   init(props, cx)      once; props is props() (view, overlay id, whatever the opener passed)
//   render(cx)           returns the element tree
//   command(name, cx)    optional: a `git-tools.<name>` key or script command, for shown copies
//   event(e, cx)         optional: something another screen broadcast (ui.js `broadcast`)
//   close(cx)            optional: the last call before the copy goes (250 ms at most)
//   serve(e, cx)         optional: a dialog's request { key, action, args } for this copy
//                        to run (ui.js `serveRequest`); returns true when it took it
//   this.bus             set before init: this copy's side of the bus, for ui.js
//                        `openMenu` and `answerMenu` (never another copy's)
//   this.locks           set before init: this copy's side of the repository write locks
//                        (ui.js `takeWrite`, `writeBlock`)
//   this.wait            set before init: this copy's clock, wait(ms, ring) → stop (clock.js);
//                        handed to makeGit (git.js `wait`) so a git call whose answer never
//                        comes doesn't hold the screen
//   this.lang, this.t    set before init: the copy's language ("en" | "ko") and its
//                        t(key, args) (i18n.js). Both are replaced when the system's
//                        language turns out different, followed by a redraw: call
//                        this.t when drawing, and word again any text kept from before
//                        in spoke(cx) (optional), called right after they are replaced.
//   A screen never assigns these fields: its own state goes in fields of other names
//   (screen-fields.test.mjs fails on `this.wait ??= …` and the like).
//
// The copy's language: props.lang when the opener gave one (dialogs and menus get the
// opener's, ui.js openDialog/openMenu), else the language last read on this computer
// (ui.js rememberedLang), else English; a copy without props.lang then reads the
// system's language and switches when it differs. Right after the app starts the system
// may not answer yet: the copy asks again, and follows what another copy remembered.

import { View, div } from "gpui-kit";
import { props, nextCommand, theme } from "herdr";
import { subscribe, broadcast, lockSide, LOCK_BEAT, UNKNOWN, openCommitPanel, close, speakAs, fixedLang, rememberedLang, rememberLang, readSystemLang, claimTab, tabRecorded } from "./adapters/in/shared/ui.js";
import { isTabScreen } from "./adapters/in/logic/focus-repo.js";
import { letGo } from "./adapters/in/logic/let-go.js";
import { translator } from "./core/i18n/i18n.js";
import { warmIcons } from "./adapters/in/logic/icon-theme.js";
import Commit from "./adapters/in/panels/view-commit.js";
import Log from "./adapters/in/panels/view-log.js";
import Diff from "./adapters/in/tabs/view-diff.js";
import Push from "./adapters/in/dialogs/view-push.js";
import Rollback from "./adapters/in/dialogs/view-rollback.js";
import Restore from "./adapters/in/dialogs/view-restore.js";
import BranchNew from "./adapters/in/dialogs/view-branch-new.js";
import Menu from "./adapters/in/dialogs/view-menu.js";
import IconSheet from "./adapters/in/tabs/view-icon-sheet.js";
import LogButton from "./adapters/in/panels/view-log-button.js";
import PanelTabs from "./adapters/in/panels/view-panel-tabs.js";
import DeletedBranches from "./adapters/in/dialogs/view-deleted-branches.js";
import Files from "./adapters/in/panels/view-files.js";
import { recordWith } from "./adapters/out/git.js";
import { makeClock } from "./adapters/out/clock.js";
import { oneTimer } from "./adapters/in/logic/later.js";
import { recordGit } from "./adapters/out/app-files.js";
import Console from "./adapters/in/tabs/view-console.js";
import CompareFiles, { FileDiff } from "./adapters/in/tabs/view-compare-files.js";
import FileTab from "./adapters/in/tabs/view-file.js";
import FilePopup from "./adapters/in/dialogs/view-file-popup.js";
import CompareBranches from "./adapters/in/tabs/view-compare-branches.js";
import Conflicts from "./adapters/in/dialogs/view-conflicts.js";
import Reset from "./adapters/in/dialogs/view-reset.js";
import ResetHead from "./adapters/in/dialogs/view-reset-head.js";
import RevisionTree from "./adapters/in/tabs/view-revision-tree.js";
import HistoryTab from "./adapters/in/tabs/view-history-tab.js";
import Patch from "./adapters/in/dialogs/view-patch.js";
import GoToHash from "./adapters/in/dialogs/view-go-to-hash.js";
import MergeRevisions from "./adapters/in/dialogs/view-merge-revisions.js";
import Stash from "./adapters/in/dialogs/view-stash.js";
import Unstash from "./adapters/in/dialogs/view-unstash.js";
import VcsWidget from "./adapters/in/panels/view-vcs-widget.js";
import VcsPopup from "./adapters/in/dialogs/view-vcs-popup.js";
import VcsOps, { vcsOpsCommand } from "./adapters/in/dialogs/view-vcs-ops.js";
import Reword from "./adapters/in/dialogs/view-reword.js";
import Squash from "./adapters/in/dialogs/view-squash.js";
import DropCommits from "./adapters/in/dialogs/view-drop-commits.js";
import Smart from "./adapters/in/dialogs/view-smart.js";
import Tag from "./adapters/in/dialogs/view-tag.js";
import RenameBranch from "./adapters/in/dialogs/view-rename-branch.js";
import Remote from "./adapters/in/dialogs/view-remote.js";
import Pull from "./adapters/in/dialogs/view-pull.js";
import UpdateProject from "./adapters/in/dialogs/view-update-project.js";
import UpdateInfo from "./adapters/in/tabs/view-update-info.js";
import Extract from "./adapters/in/dialogs/view-extract.js";
import Merge from "./adapters/in/dialogs/view-merge.js";
import Rebase from "./adapters/in/dialogs/view-rebase.js";
import InteractiveRebase from "./adapters/in/dialogs/view-interactive-rebase.js";
import NewWorktree from "./adapters/in/dialogs/view-worktree.js";
import CheckoutRef from "./adapters/in/dialogs/view-checkout-ref.js";
import CreatePatch from "./adapters/in/dialogs/view-create-patch.js";
import ApplyPatch from "./adapters/in/dialogs/view-apply-patch.js";
import Remotes from "./adapters/in/dialogs/view-remotes.js";

// The Git console's recorder: one function for every copy, so each copy installs the same one.
const recordConsole = (call) => recordGit(call, broadcast);

// When the system's language isn't known yet, how long to wait before each next ask.
const ASK_AGAIN = [1000, 3000, 10000];

// The screen table: props.view → the screen's class.
export const VIEWS = {
  "commit": Commit, // Commit panel: the `changes` block of the git-tools layout
  "log": Log, // Log panel: the Log tab of the git-tools layout's Git panel (the `git-log` stack)
  "log-button": LogButton, // Git button: the `git-log-button` block right of the tab bar
  "panel-tabs": PanelTabs, // Git panel tab line: the header of the `git-log` stack
  "diff": Diff, // a file's diff: Diff popup (openOverlay, the default), a pane beside (pane.split) or a Diff tab (tab.new), each { mod, props }
  "push": Push, // Push dialog
  "rollback": Rollback, // Rollback dialog
  "restore": Restore, // Restore dialog
  "branch-new": BranchNew, // New Branch dialog
  "menu": Menu, // popup menus (ui.js `openMenu`)
  "icon-sheet": IconSheet, // every Icon theme icon, for checking: tab.new { mod, props } only
  "deleted-branches": DeletedBranches, // Deleted Branches dialog
  "files": Files, // Files panel: the `files` block of the git-tools layout
  "console": Console, // Git console: the Git panel's Console tab (props.panel), else a space tab (ui.js showConsole)
  "compare-files": CompareFiles, // working tree, local and version compare tabs (space-tabs.js)
  "compare-diff": FileDiff, // one file between two revisions: opens as "diff" does
  "compare-file": FileTab, // File tab: one file, to edit as on disk or read only as a commit has it: tab.new or pane.split { mod, props }
  "file-popup": FilePopup, // File popup: a file the Files panel opened, read only (ui.js openFilePopup)
  "compare-branches": CompareBranches, // branch compare tab (space-tabs.js)
  "conflicts": Conflicts, // Conflicts dialog (view-conflicts.js openConflicts)
  "reset": Reset, // Git Reset dialog (view-reset.js openReset)
  "reset-head": ResetHead, // Reset Head dialog (view-reset-head.js openResetHead)
  "revision-tree": RevisionTree, // repository at revision tab (space-tabs.js)
  "history": HistoryTab, // history up to here tab (space-tabs.js)
  "patch": Patch, // Patch File Settings dialog
  "go-to-hash": GoToHash, // Go to Hash/Branch/Tag popup
  "merge-revisions": MergeRevisions, // Merge Revisions dialog (Resolve Manually in the Conflicts dialog)
  "stash": Stash, // Stash dialog, and the Drop and Clear questions (view-stash.js openStash, openStashConfirm)
  "unstash": Unstash, // Unstash dialog (view-unstash.js openUnstash)
  "vcs-widget": VcsWidget, // VCS widget: the `git-vcs-widget` block left of the Git button
  "vcs-popup": VcsPopup, // VCS widget popup, and the question before an abort
  "vcs-ops": VcsOps, // VCS Operations popup (cmd-shift-v, view-vcs-ops.js vcsOpsCommand)
  "reword": Reword, // Edit Commit Message dialog (view-reword.js openReword)
  "squash": Squash, // Squashed Commit Message dialog (view-squash.js openSquash)
  "drop-commits": DropCommits, // Drop Commits confirmation (view-drop-commits.js openDropCommits)
  "smart": Smart, // Smart dialog: local changes in the way of a request (view-smart.js openSmart)
  "tag": Tag, // New Tag dialog (view-tag.js openTag)
  "rename-branch": RenameBranch, // Rename Branch dialog (view-rename-branch.js openRenameBranch)
  "remote": Remote, // Define Remote dialog and the Remove Remote question (view-remote.js)
  "pull": Pull, // Pull dialog (view-pull.js openPull)
  "update-project": UpdateProject, // Update Project dialog (view-update-project.js openUpdateProject)
  "update-info": UpdateInfo, // Update Info tab: what an update brought in (view-update-info.js openUpdateInfo)
  "extract": Extract, // Extract Selected Changes dialog, and the first-commit question (view-extract.js openExtract)
  "merge": Merge, // Merge dialog (view-merge.js openMerge)
  "rebase": Rebase, // Rebase dialog (view-rebase.js openRebase)
  "interactive-rebase": InteractiveRebase, // Rebasing Commits dialog (view-interactive-rebase.js openInteractiveRebase)
  "worktree": NewWorktree, // New Worktree dialog (view-worktree.js openNewWorktree)
  "checkout-ref": CheckoutRef, // Checkout Tag or Revision popup (view-checkout-ref.js checkoutRefFrom)
  "create-patch": CreatePatch, // Create Patch dialog on local changes (view-create-patch.js createPatchFrom)
  "apply-patch": ApplyPatch, // Apply Patch dialog, from a file or the clipboard (view-apply-patch.js openApplyPatch)
  "remotes": Remotes, // Git Remotes dialog (view-remotes.js openRemotes)
};

// `mod.open:git-tools` (cmd-k) opens a copy with no view. No single app command both
// selects a stack child and shows its hidden parent, and a mod command only reaches
// copies that are already shown, so this copy does the two steps and closes itself.
class OpenCommitPanel {
  init(p) { openCommitPanel(); close(p.overlay); }
  render() { return div(); }
}

class Unknown {
  init(p) { this.view = p.view; }
  render() { return div().p(12).text_color(theme().dim).child(this.t("ui.noScreen", { view: this.view ?? "" })); }
}

export default class GitTools extends View {
  init(_props, cx) {
    const p = props() ?? {};
    // What render leaves to a timer, one at a time (later.js).
    this.turning = oneTimer();
    this.claiming = oneTimer();
    // Made here, per copy: the modules may be shared by every copy (ui.js).
    this.events = subscribe(p.view === "log" && !isTabScreen(p));
    this.locks = lockSide(this.events.id);
    this.screen = new (VIEWS[p.view] ?? (p.view === undefined && p.overlay ? OpenCommitPanel : Unknown))();
    this.screen.bus = this.events;
    this.screen.locks = this.locks;
    // One timer for all the copy's git calls (clock.js). init's cx is the copy's async
    // context: valid across awaits while the copy lives, and it throws once the copy closes
    // (the runner then waits without a limit).
    this.clock = makeClock((ms, fire) => cx.timer.after(ms, fire));
    this.screen.wait = this.clock.wait;
    const fixed = fixedLang(p);
    this.fixed = Boolean(fixed);
    this.speak(fixed ?? rememberedLang() ?? "en");
    // Here, not in a screen's first render: the copies share the module, so only the
    // first copy pays for it.
    warmIcons();
    // Every runner records its writes in the Git console (git.js). Each copy installs the
    // same function, before its screen can run git.
    recordWith(recordConsole);
    this.say(() => this.screen.init(p, cx));
    // A tab's screen records its pane with its repository, so the panels follow that
    // repository while the tab has the focus (ui.js claimTab). Again from render while
    // it has no record: the pane may be known only once the tab has the focus.
    this.props = p;
    this.tabPane = null;
    this.claimTab(cx);
    if (!fixed) this.askLang(cx, 0);
    // A lock this copy holds stays alive only while it beats (lock.js STALE). Writes
    // nothing while the copy holds none.
    cx.timer.every(LOCK_BEAT, () => this.locks.beat());
    // In both loops one command or event that throws (a task or timer the host refused, past
    // its limit) ends neither loop: the copy would never hear another.
    cx.spawn(async (cx) => {
      for (;;) {
        const name = await nextCommand();
        try {
          // cmd-shift-v reaches every shown copy; the Log or Commit panel opens the popup.
          if (name === "vcs-ops") this.say(() => vcsOpsCommand(this.screen, p.view, cx, { folder: p.folder ?? null }));
          else this.say(() => this.screen.command?.(name, cx));
        } catch { /* this command is lost; the next one comes */ }
        cx.notify();
      }
    });
    cx.spawn(async (cx) => {
      for (;;) {
        const e = await this.events.next();
        if (!e) return;
        let served = false;
        try {
          if (e.type === "request") served = this.say(() => this.screen.serve?.(e, cx));
          else this.say(() => this.screen.event?.(e, cx));
        } catch { /* this event is lost; the next one comes */ }
        // Answered either way, so the dialog never waits for a screen that can't run it (an
        // answer already given stands).
        if (e.type === "request" && !served) this.events.answer(e.key, { ok: false, err: this.t("ui.cantServe"), msg: { key: "ui.cantServe" } });
        cx.notify();
      }
    });
  }

  // Reads the system's language and remembers it for every copy; not known, it asks
  // again a few times.
  askLang(cx, attempt) {
    cx.spawn(async (cx) => {
      const lang = await readSystemLang();
      if (!lang) {
        if (attempt < ASK_AGAIN.length) cx.timer.after(ASK_AGAIN[attempt], (cx) => this.askLang(cx, attempt + 1));
        return;
      }
      rememberLang(lang);
      this.turnTo(lang, cx);
    });
  }

  // Switches the copy to `lang` when it speaks another, and draws again.
  turnTo(lang, cx) {
    if (!lang || lang === this.lang) return;
    this.speak(lang);
    this.say(() => this.screen.spoke?.(cx));
    cx.notify();
  }

  // The copy's language, on this view and its screen.
  speak(lang) {
    this.t = translator(lang);
    this.lang = this.t.lang;
    this.screen.t = this.t;
    this.screen.lang = this.lang;
  }

  // Runs one of the screen's calls with the shared parts speaking its language (ui.js
  // speakAs): what they word while it runs is in this copy's language.
  say(fn) { return speakAs(this.t, fn); }

  render(cx) {
    // What other copies posted since this one last looked (ui.js): the loop in init gets it.
    this.events.pump(cx);
    // The remembered language changed (another copy read the system's): this copy follows.
    // In a timer: nothing may be redrawn from inside render.
    if (!this.fixed && (rememberedLang() ?? this.lang) !== this.lang) this.turning.after(cx, 0, (cx) => this.turnTo(rememberedLang(), cx));
    if (isTabScreen(this.props) && !tabRecorded(this.tabPane)) this.claimTab(cx);
    return this.say(() => this.screen.render(cx));
  }

  // In a timer: the shared value can't be set from inside render.
  claimTab(cx) {
    if (!isTabScreen(this.props)) return;
    this.claiming.after(cx, 0, () => {
      this.tabPane = claimTab(this.props) ?? this.tabPane;
      // The screen may ask which tab it is in (view-console.js).
      this.screen.tabPane = this.tabPane;
    });
  }

  async close(cx) {
    // A dialog may wait on a write this copy took: it is told the result is unknown (git
    // may still be running), never that nothing started.
    this.events.stop(UNKNOWN);
    // First and synchronous: the 250 ms may run out in the screen's own close.
    this.locks.releaseAll();
    // The pane's entry in git-tools.tabs stays: close runs when the app quits too, and the
    // copy that starts again finds its pane by that entry (ui.js claimTab). A closed pane's
    // entry goes at the next write of the record.
    // The calls still waiting let go of their deadlines, and the clock's timer goes.
    this.clock.close();
    // The screen's own close first (it answers a menu, releases an editor), then what the
    // screen held: closed, it is never freed, so its data goes now (let-go.js).
    try { await this.say(() => this.screen.close?.(cx)); }
    finally {
      letGo(this.screen);
      // The props too: a dialog's are what its opener passed (the files, the commits).
      this.props = null;
    }
  }
}
