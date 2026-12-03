// VCS Operations popup (view "vcs-ops"): cmd-shift-v's list of the menu bar Git menu's
// operations, numbered 1 … 9, 0. The items, their order and which copy opens it are in
// vcs-ops.js; what each item does is VCS_ACTIONS below.
//
// The key is a mod command (`git-tools.vcs-ops`), so it reaches every shown copy and no
// opener is known. Every copy hands it to vcsOpsCommand, and exactly one acts (vcs-ops.js
// takesVcsOps): the Commit panel or the Log panel opens the popup, or, behind the Git
// console, the Git panel's tab line hands it to the Log panel (openHandedVcsOps). That
// panel is the owner:
// the popup answers it with the pick (as a popup menu does, ui.js answerMenu), and the
// panel runs the item as its own work, so the dialogs it opens ask it to run their writes.
// props: { key, group?, items, overlay }.

import { div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, theme, layout, openOverlay, closeOverlay } from "herdr";
import { MOD, answerMenu, logPanelShown, logInFront, openCommitPanel, showLogPanel, showConsole, serveRequest, uiGlyph, darkLook, broadcast, activeSpaceId } from "../shared/ui.js";
import { vcsOpsItems, numberedPick, takesVcsOps, commitPanelShown, VCS_OPS_EVENT } from "../logic/vcs-ops.js";
import { makeGit } from "../../out/git.js";
import { fetchAll } from "../../../core/app/git-branch.js";
import { remoteFailure } from "../../../core/app/git-remote.js";
import { openPush } from "./view-push.js";
import { openBranchNew } from "./view-branch-new.js";
import { newTagAtHead } from "./view-tag.js";
import { openResetHead } from "./view-reset-head.js";
import { openStash } from "./view-stash.js";
import { openUnstash } from "./view-unstash.js";
import { listStashes } from "../../../core/app/git-stash.js";
import { startUpdateProject } from "./view-update-project.js";
import { openPull } from "./view-pull.js";
import { openMerge } from "./view-merge.js";
import { openRebase } from "./view-rebase.js";
import { openNewWorktree } from "./view-worktree.js";
import { VcsWidget } from "../panels/view-vcs-widget.js";
import { createPatchFrom } from "./view-create-patch.js";
import { openApplyPatch } from "./view-apply-patch.js";
import { openRemotes } from "./view-remotes.js";

// What each item does, run in the owning panel's copy: run(panel, cx, how).
//   panel: the Log panel (kind "log") or the Commit panel (kind "commit"): repo, bus, t,
//   lang, writeBlock(), setBusy(), writeFailed().
//   how: { kind }.
//   by: the panel kinds that can serve the item's write; without it, both.
// A new operation is one line here; an id with no line never shows.
const WHO = { commit: "ui.commitPanel", log: "ui.logPanel" };
const repoOf = (panel) => (panel.repo?.root && !panel.writeBlock() ? panel.repo : null);
export const VCS_ACTIONS = {
  "commit": { run: () => openCommitPanel() },
  // The owning panel runs the push (view-push.js servePush; both panels serve it).
  "push": { run: (panel) => { const r = repoOf(panel); if (r) openPush({ root: r.root, on: r.on ?? null, owner: panel.bus.id, lang: panel.lang }); } },
  "fetch": { run: (panel, cx, how) => fetchFrom(panel, how.kind, cx) },
  "branches": { run: (panel, cx, how) => openBranches(panel, cx, how) },
  "newBranch": { run: (panel, cx, how) => {
    if (how.kind === "log") { panel.branches.newBranch(null, cx); return; }
    const r = repoOf(panel);
    if (r) openBranchNew({ root: r.root, on: r.on ?? null, owner: panel.bus.id, lang: panel.lang });
  } },
  "newTag": { run: (panel, cx, how) => newTagAtHead(panel, repoOf(panel), cx, WHO[how.kind]) },
  "resetHead": { run: (panel, _cx, how) => { const r = repoOf(panel); if (r) openResetHead({ root: r.root, on: r.on ?? null, owner: panel.bus.id, who: WHO[how.kind], lang: panel.lang }); } },
  "newWorktree": { run: (panel, _cx, how) => openNewWorktree(panel, repoOf(panel), null, WHO[how.kind]) },
  "showLog": { run: () => showLogPanel() },
  "stash": { run: (panel, _cx, how) => { const r = repoOf(panel); if (r) openStash({ root: r.root, on: r.on ?? null, owner: panel.bus.id, lang: panel.lang, who: WHO[how.kind] }); } },
  // The Unstash dialog is for one stash: the newest. Off while there is none.
  "unstash": {
    off: async (panel) => !(await newestStash(panel)),
    run: (panel, cx) => cx.spawn(async (cx) => {
      const r = repoOf(panel), stash = r ? await newestStash(panel) : null;
      if (stash && r === repoOf(panel)) openUnstash({ root: r.root, on: r.on ?? null, owner: panel.bus.id, lang: panel.lang, stash: { hash: stash.hash, ref: stash.ref, message: stash.message } });
      cx.notify();
    }),
  },
  // The Commit panel's Rollback with nothing selected: every changed file, checked.
  "rollback": { by: ["commit"], run: (panel) => panel.rollback(null) },
  "console": { run: (panel) => showConsole(panel.t) },
  "updateProject": { run: (panel, cx, how) => startUpdateProject(panel, repoOf(panel), WHO[how.kind], cx) },
  "pull": { run: (panel, _cx, how) => { const r = repoOf(panel); if (r) openPull({ root: r.root, on: r.on ?? null, owner: panel.bus.id, lang: panel.lang, who: WHO[how.kind] }); } },
  "merge": { run: (panel, _cx, how) => { const r = repoOf(panel); if (r) openMerge({ root: r.root, on: r.on ?? null, owner: panel.bus.id, who: WHO[how.kind], lang: panel.lang }); } },
  "rebase": { run: (panel, _cx, how) => { const r = repoOf(panel); if (r) openRebase({ root: r.root, on: r.on ?? null, owner: panel.bus.id, who: WHO[how.kind], lang: panel.lang }); } },
  // Patch ▸. Create Patch… takes the Commit panel's checked files and message when it owns the popup.
  "createPatch": { run: (panel, _cx, how) => createPatchFrom(panel, repoOf(panel), WHO[how.kind], how.kind) },
  "applyPatch": { run: (panel, _cx, how) => openApplyPatch(panel, repoOf(panel), WHO[how.kind]) },
  "applyPatchFromClipboard": { run: (panel, _cx, how) => openApplyPatch(panel, repoOf(panel), WHO[how.kind], { clipboard: true }) },
  "manageRemotes": { run: (panel) => openRemotes(panel, repoOf(panel)) },
};

// Branches…: the VCS widget's popup on the panel's repository. The Log panel's own widget
// when it follows that repository; otherwise one made for this pick, which reads the
// branches itself while the popup opens (its picks run in this panel's copy). That one
// starts from the operation the Commit panel has read, until its own read answers, so the
// popup's in-progress items stand from the start.
function openBranches(panel, cx, how) {
  const r = repoOf(panel);
  if (!r) return;
  let w = panel.widget?.repo?.root === r.root ? panel.widget : null;
  if (!w) {
    w = new VcsWidget();
    w.init(panel, { who: WHO[how.kind] });
    w.refresh(cx);
    w.repo = r;
    w.op = panel.operation?.() ?? null;
  }
  w.open(null, cx);
}

const handledBy = (kind) => (id) => Object.prototype.hasOwnProperty.call(VCS_ACTIONS, id) && (!VCS_ACTIONS[id].by || VCS_ACTIONS[id].by.includes(kind));

// The panel's repository's newest stash ({ hash, ref, message }), or null.
async function newestStash(panel) {
  const r = panel.repo;
  if (!r?.root) return null;
  const list = await listStashes(makeGit(exec, r.on ?? null, { wait: panel.wait }), r.root);
  return list.ok ? list.stashes[0] ?? null : null;
}

// Fetch as the panel's own write: the Log panel's toolbar Fetch (its button spins), or in
// the Commit panel the same write under the lock, with its failure in the panel's strip.
function fetchFrom(panel, kind, cx) {
  if (kind === "log") { panel.fetch(cx); return; }
  const r = repoOf(panel);
  if (!r) return;
  // serveRequest wants a request: this one's key is answered to nobody.
  const e = { key: `vcs-ops-fetch-${Date.now().toString(36)}`, args: { root: r.root, on: r.on ?? null } };
  serveRequest(panel, e, { key: "log.fetching" }, async (repo) => remoteFailure(panel.t, await fetchAll(makeGit(exec, repo.on, { wait: panel.wait }), repo.root), "fetch"), cx);
}

// Popup size, px: title row, the group's caption, rows and separators.
const WIDTH = 300, TITLE = 34, CAPTION = 24, ROW = 26, RULE = 9, PAD = 5;
const heightOf = (items, group) => TITLE + (group ? 0 : CAPTION) + PAD * 2 + items.length * ROW + items.filter((it, i) => it.rule && i > 0).length * RULE;

// ask(panel, kind, group) → Promise<{ id } | null>: opens the popup over the panel's
// copy and resolves with the pick. Items with an `off` check are asked first (a read).
// Await it inside cx.spawn.
async function ask(panel, kind, group) {
  const shown = vcsOpsItems(handledBy(kind), group), off = new Set();
  for (const it of shown) {
    const check = VCS_ACTIONS[it.id]?.off;
    if (check && (await check(panel))) off.add(it.id);
  }
  const items = vcsOpsItems(handledBy(kind), group, (id) => off.has(id)).map((it) => ({ ...it, label: panel.t(it.key) }));
  if (!items.length) return null;
  const key = `vcs-ops-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const answer = panel.bus.wait(key);
  openOverlay({ mod: MOD, kind: "popup", width: WIDTH, height: heightOf(items, group), props: { view: "vcs-ops", key, group: group ?? null, items, lang: panel.lang } });
  return answer;
}

// vcsOpsCommand(screen, kind, cx, { folder }): a copy's `vcs-ops` command. kind: its
// props.view; "log" and "commit" open the popup, "panel-tabs" hands it on. folder: the
// copy's props.folder (a tab on a chosen folder never acts).
export function vcsOpsCommand(screen, kind, cx, { folder = null } = {}) {
  const tree = layout();
  const does = takesVcsOps(kind, { commitShown: commitPanelShown(tree), logShown: logPanelShown() === true, logFront: logInFront() !== false, folder });
  if (does === "hand") broadcast({ type: VCS_OPS_EVENT, space: activeSpaceId() });
  else if (does === "open") openGroup(screen, kind, undefined, cx);
}

// openHandedVcsOps(panel, cx): the Log panel opens the popup the tab line handed on
// (view-log.js vcsOpsHanded, once its repository is the focused folder's).
export const openHandedVcsOps = (panel, cx) => openGroup(panel, "log", undefined, cx);

// Shows the popup for `group` (the top list when undefined) and takes the pick: a group
// opens the same way, an item runs. A function of the module, handed the panel: a closure
// inside vcsOpsCommand that called itself would hold itself, and the panel with it, in a
// cycle, and the app's JS engine frees no cycles.
function openGroup(panel, kind, group, cx) {
  cx.spawn(async (cx) => {
    const pick = await ask(panel, kind, group);
    if (!pick || typeof pick.id !== "string") return;
    if (vcsOpsItems(handledBy(kind), pick.id).length) { openGroup(panel, kind, pick.id, cx); return; }
    if (handledBy(kind)(pick.id)) VCS_ACTIONS[pick.id].run(panel, cx, { kind });
    cx.notify();
  });
}

export default class VcsOps {
  init(p, cx) {
    this.key = p.key;
    this.overlay = p.overlay;
    this.group = p.group ?? null;
    this.items = Array.isArray(p.items) ? p.items : [];
    this.at = Math.max(0, this.items.findIndex((it) => !it.disabled));
    this.handle = cx.focus_handle();
    this.handle.focus();
  }

  pick(i) {
    const item = this.items[i];
    if (!item || item.disabled) return;
    answerMenu(this.bus, this.key, { id: item.id });
    closeOverlay(this.overlay);
  }

  // Dismissed without a pick: the owner's promise still settles.
  close() { answerMenu(this.bus, this.key, null); }

  move(by) {
    const n = this.items.length;
    for (let step = 1; step <= n; step++) {
      const i = (((this.at + by * step) % n) + n) % n;
      if (!this.items[i].disabled) { this.at = i; return; }
    }
  }

  key_down(e) {
    if (e.key === "down") this.move(1);
    else if (e.key === "up") this.move(-1);
    else if (e.key === "enter" || (e.key === "right" && this.items[this.at]?.sub)) this.pick(this.at);
    else if (e.key === "escape") closeOverlay(this.overlay);
    else {
      // A digit picks its row (Option-digit types a character on many Mac keyboards).
      const i = numberedPick(this.items, e.key);
      if (i < 0) return false;
      this.pick(i);
    }
    return true;
  }

  render() {
    const t = theme(), dark = darkLook(t.popover);
    return v_flex().id("vcs-ops").track_focus(this.handle).size_full().min_h(0).bg(t.popover).text_size(12.8)
      .on_key_down((e, cx) => { if (this.key_down(e)) { cx.stop_propagation(); cx.notify(); } })
      .child(h_flex().h(TITLE).flex_none().px(12).items_center().border_b(1).border_color(t.border).font_semibold()
        .child(div().flex_1().min_w(0).truncate().child(this.group ? this.t(`vcs-ops.${this.group}`) : this.t("vcs-ops.title"))))
      .child(v_flex().flex_1().min_h(0).p(PAD)
        .when(!this.group, (el) => el.child(div().h(CAPTION).flex_none().px(8).flex().items_center().text_size(11.5).text_color(t.dim).child(this.t("vcs-ops.group"))))
        .children(this.items.map((item, i) =>
          v_flex().flex_none()
            .when(Boolean(item.rule) && i > 0, (el) => el.child(div().mx(7).my(4).h(1).bg(t.border)))
            .child(h_flex().id(`vcs-ops-${item.id}`).h(ROW).px(8).gap(8).rounded(6).items_center()
              .when(i === this.at && !item.disabled, (el) => el.bg(t.selected))
              .when(!item.disabled, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover))
                .on_click((_e, cx) => { cx.stop_propagation(); this.pick(i); }))
              .child(div().w(12).flex_none().text_size(11.5).text_color(t.dim).child(item.number ?? ""))
              .child(div().flex_1().min_w(0).truncate().text_color(item.disabled ? t.dim : t.foreground).child(item.label))
              .when(Boolean(item.sub), (el) => el.child(uiGlyph("chevron-right", { dark, size: 12 })))))));
  }
}
