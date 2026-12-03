// The Log panel's menus and toolbars as one model: the commit row's menu, Commit details'
// file menu and toolbar, the Branch tree's row menus and vertical toolbar, and the Log
// toolbar. Each lists every item it will have, in the order shown, with the separators
// between groups. No `herdr` import: node tests it (log-menus.test.mjs).
//
// An item is an action id. The screen keeps the table of what each id does (view-log.js
// ACTIONS); menuItems shows only the ids that table has, so an action no screen does yet
// never shows, and the separators close up around what is left.
//
// Names come from the message tables (messages-log.js, messages-branches.js): `key` and
// `args` go to t(). An item's `when` is the place for why it is off now: it returns
// { key, args } or { text } (shown on hover), or null when it is on. `write` items are
// also off while a git write runs on the repository (ctx.writing, its words). `shown`
// hides an item for this selection (Compare Versions needs two commits). `hint` is the
// key that does the same where the menu opens, drawn dim on the item's right.
//
// ctx, as each screen hands it:
//   commit menu:   { count (commits selected), current (branch name), writing, edit? (the
//                  edit facts of the commits selected, git-rewrite.js readEditFacts),
//                  editPending? (those facts are still being read) }
//   file menu:     { writing, count (commits shown), files? ({ picked, total }: the commit's
//                  files picked), edit? (the edit facts of the commit shown), editPending? }
//   branch menus:  { name, current, upstream, gone, writing, deleteBlock, scope (the row's:
//                  "local" | "remote" | "head", a detached HEAD) }: branchContext below
//   toolbars:      { loaded, name, upstream (the cursor's local branch tracks one),
//                  favoritable (the cursor is on a local or remote branch), writing,
//                  deleteBlock, fixed (a Log tab on a chosen folder),
//                  inPanel (the Log toolbar: the Log panel is a tab of the Git panel),
//                  picked (the Log toolbar: how many commits the Commit list has picked),
//                  repo (false while the panel has no repository yet: log-frame.js) }

import { editCheck } from "../../../core/domain/rebase-plan.js";
import { shortenMiddle } from "../../../core/app/git-log.js";

const RULE = "|";

const one = (ctx) => (ctx.count ?? 1) !== 1 ? { key: "log.selectOneCommit" } : null;
const deleteBlock = (ctx) => (ctx.deleteBlock ? { text: ctx.deleteBlock } : null);
// Nothing read yet: off, with nothing to say about it.
const unread = (ctx) => (ctx.loaded === false ? { text: "" } : null);
// No repository yet (the panel is still looking for it): off, with nothing to say.
const noRepo = (ctx) => (ctx.repo === false ? { text: "" } : null);
const name = (ctx) => ({ name: ctx.name });
const current = (ctx) => ({ current: ctx.current });
const both = (ctx) => ({ name: ctx.name, current: ctx.current });
// A branch without a tracked branch has nothing to update from: off, nothing to say.
const tracked = (ctx) => (ctx.upstream ? null : { text: "" });
// A history edit: off for the edit check's reason (rebase-plan.js). ctx.edit: the edit
// facts of the commits picked (git-rewrite.js readEditFacts) when the menu has them; without
// them only the number picked is checked, and the item checks the rest when picked.
// While they are read (ctx.editPending) the item waits, off with nothing to say. Fixup and
// Squash Into wait for the local changes too, the last of the facts to answer.
const WAITING = { text: "" };
const factsDue = (ctx) => Boolean(ctx.editPending && !ctx.edit);
const waits = (action, ctx) => (factsDue(ctx) || (ctx.editPending && (action === "fixup" || action === "squashInto") && ctx.edit.localChanges === undefined) ? WAITING : null);
const edit = (action) => (ctx) => editCheck(action, ctx.edit ?? null, ctx.count ?? 1).why ?? waits(action, ctx);
// The same for Commit details' file edits, which also need how many of the commit's files
// are picked (ctx.files).
const fileEdit = (action) => (ctx) => editCheck(action, ctx.edit ?? null, ctx.count ?? 1, ctx.files ?? null).why ?? waits(action, ctx);
// Cherry-Pick and Revert Commit: off on a merge commit (git needs a parent to be named),
// and Cherry-Pick also on a commit the current branch already has. From the same edit
// facts; without them the item is on and git decides.
const pick = (action) => (ctx) => {
  if (factsDue(ctx)) return WAITING;
  const commits = ctx.edit?.commits ?? [];
  if (commits.some((c) => c.parents > 1)) return { key: "pick.mergeCommit" };
  const here = action === "cherryPick" ? commits.find((c) => c.onBranch) : null;
  return here ? { key: "pick.inBranch", args: { hash: here.hash.slice(0, 8) } } : null;
};

const ITEMS = {
  // ---- the commit row's menu
  "commit.copyRevision": { key: "log.copyRevision" },
  "commit.createPatch": { key: "log.createPatch" },
  "commit.cherryPick": { key: "log.cherryPick", write: true, when: pick("cherryPick") },
  "commit.checkoutRevision": { key: "log.checkoutRevision", write: true, when: one },
  "commit.showRepository": { key: "log.showRepositoryAtRevision" },
  "commit.compareVersions": { key: "log.compareVersions", shown: (ctx) => ctx.count === 2 },
  "commit.compareWithLocal": { key: "log.compareWithLocal", shown: (ctx) => (ctx.count ?? 1) === 1 },
  "commit.resetToHere": { key: "log.resetToHere", write: true, when: one },
  "commit.revert": { key: "log.revertCommit", write: true, when: pick("revert") },
  "commit.undo": { key: "log.undoCommit", write: true, when: edit("undo") },
  "commit.editMessage": { key: "log.editMessage", write: true, when: edit("editMessage") },
  "commit.fixup": { key: "log.fixup", write: true, when: edit("fixup") },
  "commit.squashInto": { key: "log.squashInto", write: true, when: edit("squashInto") },
  "commit.drop": { key: "log.dropCommits", args: (ctx) => ({ n: ctx.count ?? 1 }), write: true, when: edit("drop") },
  "commit.squash": { key: "log.squashCommits", shown: (ctx) => (ctx.count ?? 1) >= 2, write: true, when: edit("squash") },
  "commit.interactiveRebase": { key: "log.interactiveRebase", write: true, when: edit("interactiveRebase") },
  "commit.pushUpToHere": { key: "log.pushUpToHere", when: one },
  // Only for a commit outside the current branch (one in it is already under it), and
  // only on a branch.
  "commit.rebaseOnto": { key: "log.rebaseOntoCommit", args: current, write: true, when: (ctx) => one(ctx) ?? (!ctx.current || factsDue(ctx) || ctx.edit?.commits?.[0]?.onBranch ? { text: "" } : null) },
  "commit.newBranch": { key: "log.newBranch", write: true, when: one },
  "commit.newTag": { key: "log.newTag", write: true, when: one },
  // The Commit list's left and right keys (log-list.js).
  "commit.goToChild": { key: "log.goToChild", hint: "←" },
  "commit.goToParent": { key: "log.goToParent", hint: "→" },

  // ---- Commit details: a file's menu and the toolbar
  "file.showDiff": { key: "log.showDiff" },
  "file.showDiffNewTab": { key: "log.showDiffNewTab" },
  "file.compareWithLocal": { key: "log.compareWithLocal" },
  "file.compareBeforeWithLocal": { key: "log.compareBeforeWithLocal" },
  "file.editSource": { key: "log.editSource" },
  "file.openRepositoryVersion": { key: "log.openRepositoryVersion" },
  "file.revertSelected": { key: "log.revertSelectedChanges", write: true },
  "file.cherryPickSelected": { key: "log.cherryPickSelectedChanges", write: true },
  "file.extractSelected": { key: "log.extractSelectedChanges", write: true, when: fileEdit("extractChanges") },
  "file.dropSelected": { key: "log.dropSelectedChanges", write: true, when: fileEdit("dropChanges") },
  "file.createPatch": { key: "log.createPatch" },
  "file.getFromRevision": { key: "log.getFromRevision", write: true },
  "file.historyUpToHere": { key: "log.historyUpToHere" },
  "file.showChangesToParents": { key: "log.showChangesToParents" },
  "details.showDiff": { key: "log.showDiff" },
  "details.revertSelected": { key: "log.revertSelectedChanges", write: true, when: unread, work: "pick.revertingChanges" },
  "details.historyUpToHere": { key: "log.historyUpToHere" },
  "details.displayOptions": { key: "log.displayOptions" },
  "details.expandAll": { key: "log.expandAll", when: unread },
  "details.collapseAll": { key: "log.collapseAll", when: unread },

  // ---- the Branch tree: a branch row's menu, a remote's folder
  "branch.checkout": { key: "log.checkout", write: true },
  "branch.newFrom": { key: "log.newBranchFrom", args: name, write: true },
  "branch.checkoutAndRebase": { key: "branches.checkoutAndRebase", args: current, write: true },
  "branch.checkoutAndUpdate": { key: "branches.checkoutAndUpdate", write: true, when: tracked },
  "branch.compareWith": { key: "branches.compareWith", args: current },
  "branch.showDiffWithWorkingTree": { key: "branches.showDiffWithWorkingTree" },
  "branch.rebaseOnto": { key: "branches.rebaseOnto", args: both, write: true },
  "branch.mergeInto": { key: "branches.mergeInto", args: both, write: true },
  "branch.newWorktreeFrom": { key: "branches.newWorktreeFrom", args: name },
  // The current branch updates without a tracked branch too (as git pull does), but not
  // from one that is gone.
  "branch.update": { key: "branches.update", write: true, when: (ctx) => (ctx.name === ctx.current && !ctx.gone ? null : tracked(ctx)) },
  "branch.push": { key: "branches.push" },
  "branch.trackedBranch": { key: "branches.trackedBranch", args: (ctx) => ({ upstream: ctx.upstream }), shown: (ctx) => Boolean(ctx.upstream) },
  "branch.pullRebase": { key: "branches.pullRebase", args: current, write: true },
  "branch.pullMerge": { key: "branches.pullMerge", args: current, write: true },
  // No F2: the app's own F2 (rename the tab) takes the key before the panel sees it. A
  // detached HEAD has no branch name to change.
  "branch.rename": { key: "branches.rename", write: true, shown: (ctx) => ctx.scope !== "head" },
  "branch.delete": { key: "log.delete", write: true, when: deleteBlock },
  "remote.edit": { key: "branches.editRemote", write: true },
  "remote.remove": { key: "branches.removeRemote", write: true },
  // A tag's menu (the VCS widget popup's Tags): Push Tag opens one "Push to <remote>" per remote.
  "tag.push": { key: "refs.pushTag", write: true },

  // ---- the Branch tree's vertical toolbar
  "branches.hide": { key: "branches.hide" },
  "branches.new": { key: "log.newBranch", write: true, when: unread },
  // On the cursor's branch, when it tracks one (ctx.upstream).
  "branches.updateSelected": { key: "branches.updateSelected", write: true, work: "remote.updating", when: tracked },
  "branches.delete": { key: "log.deleteBranch", args: name, write: true, when: deleteBlock, work: "log.deleting" },
  // The branches deleted here, kept to restore: after Delete Branch, its neighbor.
  "branches.deleted": { key: "branches.openDeleted", when: unread },
  // On the cursor's branch: off without one.
  "branches.compareWithCurrent": { key: "branches.compareWithCurrent", when: (ctx) => (ctx.name ? null : { text: "" }) },
  "branches.showMine": { key: "branches.showMine" },
  "branches.fetch": { key: "log.fetch", write: true, work: "log.fetching", when: noRepo },
  // On the cursor's branch, local or remote (ctx.favoritable).
  "branches.favorite": { key: "branches.favorite", when: (ctx) => (ctx.favoritable ? null : { text: "" }) },
  "branches.navigateLog": { key: "branches.navigateLog", when: (ctx) => (ctx.name ? null : { text: "" }) },
  "branches.settings": { key: "branches.settings" },
  "branches.expandAll": { key: "log.expandAll" },
  "branches.collapseAll": { key: "log.collapseAll" },

  // ---- the Log toolbar. Fetch and Hide are this panel's own.
  "log.regex": { key: "log.regex" },
  "log.matchCase": { key: "log.matchCase" },
  "log.graphOptions": { key: "log.graphOptions" },
  "log.refresh": { key: "log.refresh" },
  "log.fetch": { key: "log.fetch", write: true, work: "log.fetching", when: noRepo },
  // On the commits picked in the Commit list: off with none.
  "log.cherryPick": { key: "log.cherryPick", write: true, work: "pick.picking", when: (ctx) => (ctx.picked === 0 ? { text: "" } : null) },
  "log.displayOptions": { key: "log.displayOptions" },
  "log.goToHash": { key: "log.goToHash", when: noRepo },
  // Not in a Log tab, nor in the Git panel, whose tab line has its own (view-panel-tabs.js).
  "log.hide": { key: "log.hide", shown: (ctx) => !ctx.fixed && !ctx.inPanel },
};

// writes(id) → whether the item writes to the repository (its `write`): the screen runs it only
// on the repository it was asked on, once found (view-log.js run).
export const writes = (id) => ITEMS[id]?.write === true;

// Order and separators. A branch row's menu depends on the row: a local branch, the
// current branch, the HEAD row (the current branch without its tracked branch), a
// remote branch.
const BRANCH_MIDDLE = [RULE, "branch.compareWith", "branch.showDiffWithWorkingTree", RULE, "branch.rebaseOnto", "branch.mergeInto", RULE, "branch.newWorktreeFrom", RULE];
const OWN = ["branch.newFrom", RULE, "branch.showDiffWithWorkingTree", RULE, "branch.newWorktreeFrom", RULE, "branch.update", "branch.push"];

export const MENUS = {
  commit: [
    "commit.copyRevision", "commit.createPatch", "commit.cherryPick", RULE,
    "commit.checkoutRevision", "commit.showRepository", "commit.compareVersions", "commit.compareWithLocal", RULE,
    "commit.resetToHere", "commit.revert", "commit.undo", RULE,
    "commit.editMessage", "commit.fixup", "commit.squashInto", "commit.drop", "commit.squash", "commit.interactiveRebase", "commit.pushUpToHere", RULE,
    "commit.rebaseOnto", "commit.newBranch", "commit.newTag", RULE,
    "commit.goToChild", "commit.goToParent",
  ],
  file: [
    "file.showDiff", "file.showDiffNewTab", "file.compareWithLocal", "file.compareBeforeWithLocal", "file.editSource", "file.openRepositoryVersion", RULE,
    "file.revertSelected", "file.cherryPickSelected", "file.extractSelected", "file.dropSelected",
    "file.createPatch", "file.getFromRevision", "file.historyUpToHere", "file.showChangesToParents",
  ],
  detailsTools: ["details.showDiff", "details.revertSelected", "details.historyUpToHere", "details.displayOptions", "details.expandAll", "details.collapseAll"],
  localBranch: [
    "branch.checkout", "branch.newFrom", "branch.checkoutAndRebase", "branch.checkoutAndUpdate", ...BRANCH_MIDDLE,
    "branch.update", "branch.push", RULE, "branch.rename", "branch.delete",
  ],
  currentBranch: [...OWN, "branch.trackedBranch", RULE, "branch.rename"],
  headBranch: [...OWN, RULE, "branch.rename"],
  remoteBranch: [
    "branch.checkout", "branch.newFrom", "branch.checkoutAndRebase", ...BRANCH_MIDDLE,
    "branch.pullRebase", "branch.pullMerge", RULE, "branch.delete",
  ],
  remoteFolder: ["remote.edit", "remote.remove"],
  tag: ["tag.push"],
  branchTools: [
    "branches.hide", "branches.new", "branches.updateSelected", "branches.delete", "branches.deleted", "branches.compareWithCurrent",
    "branches.showMine", "branches.fetch", "branches.favorite", "branches.navigateLog", "branches.settings", RULE,
    "branches.expandAll", "branches.collapseAll",
  ],
  // Right of the filter row. Regex and Match Case sit inside the search box, which draws
  // them (log-filters.js): logSearch.
  logTools: ["log.graphOptions", "log.refresh", "log.fetch", "log.cherryPick", "log.displayOptions", "log.goToHash", "log.hide"],
  logSearch: ["log.regex", "log.matchCase"],
};

// menuItems(menu, handled, ctx) → [{ id, key, args, rule, disabled, why, work, hint }] in order.
//   menu: a MENUS name. handled: a Set of the ids the screen can do, or a function id → bool.
//   rule: a separator line goes above this item (ui.js openMenu's `rule`). Only between
//   items shown: never first, never last, never two in a row.
//   why: null when on, else { key, args } or { text } (text may be "": off, nothing to say).
//   work: the write lock's key while this item's own write runs (a toolbar button spins).
//   hint: the item's key, or null.
export function menuItems(menu, handled, ctx = {}) {
  const has = typeof handled === "function" ? handled : (id) => Boolean(handled?.has?.(id));
  const out = [];
  let ruled = false;
  for (const id of MENUS[menu] ?? []) {
    if (id === RULE) { ruled = out.length > 0; continue; }
    const item = ITEMS[id];
    if (!item || !has(id) || (item.shown && !item.shown(ctx))) continue;
    const why = item.when?.(ctx) ?? (item.write && ctx.writing ? { text: ctx.writing } : null);
    out.push({ id, key: item.key, args: item.args ? item.args(ctx) : {}, rule: ruled, disabled: Boolean(why), why, work: item.work ?? null, hint: item.hint ?? null });
    ruled = false;
  }
  return out;
}

// branchContext(b, { head, writing?, deleteBlock? }) → the branch menus' ctx (above) for a
// row of the Branch tree or the VCS widget popup, so both menus decide alike.
//   b: { name, scope?, upstream, gone }: upstream the branch it tracks (git-branch.js
//   trackedBranch: null when none or gone); gone: the branch it tracked is no longer on the
//   remote, which a current branch's Update can't do without.
//   head: readHeads' or readBranches' head ({ branch, hash }): the current branch, else the
//   short hash of a detached HEAD.
export function branchContext(b, { head = null, writing = null, deleteBlock = null } = {}) {
  return {
    name: shortenMiddle(b.name, 30), current: head?.branch ?? (head?.hash ? head.hash.slice(0, 7) : "HEAD"),
    upstream: b.upstream ?? "", gone: b.gone === true, writing, deleteBlock, scope: b.scope ?? null,
  };
}
