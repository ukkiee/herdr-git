// Branch compare tab (view "compare-branches"): Compare with '<current>' on a branch.
// Two commit lists, one above the other: the commits the current branch has and the
// branch hasn't, then the other way. Right of them the picked commit's files and
// message; a double click on a file opens its Diff tab. One per space (space-tabs.js).
//
// props: { root, on, a, b, aName, bName }: a and b are what git compares (full ref
// names), aName and bName how they are shown. Saved with the tab: plain JSON.

import { div } from "gpui-kit";
import { h_flex, v_flex, InputState, Input } from "gpui-base";
import { exec, theme } from "herdr";
import { tip, ICON, fileGlyph, folderGlyph, darkLook, row, toolbar, spacer, iconButton, notice, skeleton, skeletonSize, errorStrip, WindowedList, panelFrame, readFailure, shownOnce, reworded } from "../shared/ui.js";
import { makeGit } from "../../out/git.js";
import { readTurns } from "../logic/read-turns.js";
import { readCommit } from "../../../core/app/git-show.js";
import { buildRows } from "../../../core/domain/tree.js";
import { formatDateTime } from "../../../core/i18n/i18n.js";
import { openDiff } from "./view-diff.js";
import { openSpaceTab } from "../shared/space-tabs.js";
import { openWorkingTreeCompare } from "./view-compare-files.js";
import { branchCommits } from "../../../core/app/git-compare.js";
import { filterArgs } from "../../../core/app/git-log-filter.js";
import { en, ko } from "../../../core/i18n/messages-compare.js";

const SHORT = 7;
const short = (hash) => String(hash ?? "").slice(0, SHORT);
const ROW_H = 24;
const INDENT = 14;
// The rows while they are read (ui.js skeleton), as commitRow and fileRow lay them out.
const SKELETON_COMMITS = { indent: [10, 0], gap: 8, padRight: 10, cols: [{ grow: true }, { fit: 72 }, { fit: 96 }] };
const SKELETON_FILES = { indent: [6, INDENT], gap: 5, padRight: 10, depth: [0, 1, 1, 0, 1, 1, 1], lead: ["slot", "file"] };
const FIRST_LOOK = 6000; // ms: the first read still unanswered then is made again once
const KIND = [en["compare.branchesTab"], ko["compare.branchesTab"]];

// t: the opener's t (its language names the tab).
export function openBranchCompare(t, { root, on = null, a, b, aName, bName }) {
  openSpaceTab({ view: "compare-branches", props: { root, on, a, b, aName, bName }, name: t("compare.branchesTab", { a: aName, b: bName }), kind: KIND });
}

// ---- the Branch tree's items, run by the Log panel (view-log.js ACTIONS)

// The current branch as the opener read it ({ branch, hash }: the Branch tree's or the
// VCS widget's HEAD): its name, or a short hash on a detached HEAD. A detached HEAD is
// compared by its commit: "HEAD" would be another commit after the next checkout, under
// a tab still named by this hash.
function currentOf(head) {
  if (head?.branch) return { ref: `refs/heads/${head.branch}`, name: head.branch };
  return { ref: head?.hash ?? "HEAD", name: head?.hash ? short(head.hash) : "HEAD" };
}

// Compare with '<current>' (a branch row) and Compare with Current (the toolbar, on the
// cursor's branch). host: { repo, t }; b: log-branches.js target ({ name, from }); head:
// the opener's HEAD, the Branch tree's when omitted. The current branch comes first: the
// tab "Compare: <current> and <branch>", above it the commits only the current branch has.
export function compareWithCurrent(host, b, head = host.branches?.data?.head) {
  if (!host.repo || !b?.from) return;
  const current = currentOf(head);
  openBranchCompare(host.t, { root: host.repo.root, on: host.repo.on, a: current.ref, b: b.from, aName: current.name, bName: b.name });
}

// Show Diff with Working Tree (a branch row). Arguments as compareWithCurrent.
export function diffWithWorkingTree(host, b, head = host.branches?.data?.head) {
  if (!host.repo || !b?.from) return;
  openWorkingTreeCompare(host.t, { root: host.repo.root, on: host.repo.on, ref: b.from, refName: b.name, current: currentOf(head).name });
}

export default class CompareBranches {
  init(p, cx) {
    this.repo = p.root ? { root: p.root, on: p.on ?? null } : null;
    this.a = p.a ?? null; this.b = p.b ?? null;
    this.aName = p.aName ?? this.a; this.bName = p.bName ?? this.b;
    this.lists = null; // { onlyA, onlyB }
    this.reads = readTurns();
    this.error = null;
    this.picked = null; // { side, hash }
    this.info = null; this.files = []; this.cursor = null;
    this.turn = 0;
    this.listA = new WindowedList("compare-only-a", { rowHeight: ROW_H });
    this.listB = new WindowedList("compare-only-b", { rowHeight: ROW_H });
    this.fileList = new WindowedList("compare-commit-files");
    this.waits = { a: skeletonSize("compare-only-a-wait"), b: skeletonSize("compare-only-b-wait"), files: skeletonSize("compare-commit-files-wait") };
    // Each list's filter: User, Date (from), Path; Enter in a box applies that list's.
    this.inputs = { a: this.filterInputs("a"), b: this.filterInputs("b") };
    this.filters = { a: [], b: [] }; // git-log-filter.js filterArgs for each list
    // A tab opened in place of the one before (space-tabs.js) gets no answer to a read init
    // starts directly (docs/herdr-mod-platform.md); one started from a timer answers. And
    // should the first read still get none, once, a little later, it reads again beside it.
    cx.timer.after(0, (cx) => { this.load(cx); cx.notify(); });
    cx.timer.after(FIRST_LOOK, (cx) => { if (this.lists === null) this.load(cx); });
  }

  git() { return makeGit(exec, this.repo?.on ?? null, { wait: this.wait }); }

  // The placeholders are fixed when an input is made: spoke() makes new ones holding what
  // was typed when the tab's language changes.
  filterInputs(side, was = null) {
    const make = (placeholder, value) => {
      const state = InputState.new({ placeholder, value: value ?? "" });
      state.on("submit", (_e, cx) => this.applyFilter(side, cx));
      return state;
    };
    return {
      user: make(this.t("filters.user"), was?.user.value()),
      since: make(this.t("log.date"), was?.since.value()),
      path: make(this.t("log.path"), was?.path.value()),
    };
  }

  // The language changed (main.js, outside render). The old inputs aren't released: a
  // handler of them may still be on its way.
  spoke(cx) {
    this.inputs = { a: this.filterInputs("a", this.inputs.a), b: this.filterInputs("b", this.inputs.b) };
    // A failure the tab worded is worded again (ui.js reworded).
    this.error = reworded(this.error, this.t); this.infoError = reworded(this.infoError, this.t);
    cx.notify();
  }

  applyFilter(side, cx) {
    const box = this.inputs[side], path = box.path.value().trim();
    this.filters[side] = filterArgs({ user: box.user.value(), since: box.since.value().trim(), paths: path ? [path] : [] });
    this.load(cx);
    cx.notify();
  }

  // Always reads, also while a read is going: an answer that never comes must not keep the
  // tab on "Loading…" nor Refresh from reading (read-turns.js). An answer older than one
  // shown already is dropped.
  load(cx) {
    if (!this.repo || !this.a || !this.b) { this.lists = { onlyA: [], onlyB: [] }; this.error = this.t("dialogs.diff.noFileTab"); return; }
    const turn = this.reads.start();
    const { a, b } = this, git = this.git(), root = this.repo.root, fa = this.filters.a, fb = this.filters.b;
    cx.spawn(async (cx) => {
      try {
        // One read when both lists are filtered alike, else one per list.
        const ra = await branchCommits(git, root, { a, b, filterArgs: fa });
        const rb = JSON.stringify(fa) === JSON.stringify(fb) ? ra : await branchCommits(git, root, { a, b, filterArgs: fb });
        if (!this.reads.use(turn)) return;
        const failed = !ra.ok ? ra : !rb.ok ? rb : null;
        if (!failed) { this.lists = { onlyA: ra.onlyA, onlyB: rb.onlyB }; this.error = null; }
        else { this.lists ??= { onlyA: [], onlyB: [] }; this.error = readFailure(this.t, failed, "ui.gitFailed"); }
      } catch (error) {
        if (this.reads.use(turn)) { this.lists ??= { onlyA: [], onlyB: [] }; this.error = shownOnce(String(error?.message ?? error), this.t); }
      } finally {
        this.reads.end(turn);
        cx.notify();
      }
    });
  }

  // Branches move with a commit, a fetch or a checkout elsewhere.
  event(e, cx) {
    if (e.type === "changed" && (!e.root || e.root === this.repo?.root)) this.load(cx);
  }

  pick(side, hash, cx) {
    this.picked = { side, hash };
    const turn = ++this.turn;
    this.info = null; this.files = []; this.cursor = null;
    cx.spawn(async (cx) => {
      const r = await readCommit(this.git(), this.repo.root, hash);
      if (turn !== this.turn) return;
      this.info = r;
      this.infoError = r.ok ? null : readFailure(this.t, r, "ui.gitFailed");
      this.files = r.ok ? buildRows(r.files, { grouped: true, compact: true }) : [];
      cx.notify();
    });
    cx.notify();
  }

  openFile(m) {
    if (!m || m.folder || !this.info?.ok) return;
    openDiff({ root: this.repo.root, on: this.repo.on, path: m.path, commit: this.info.hash, status: m.item.status, oldPath: m.item.from ?? null });
  }

  // ---- drawing

  commitRow(side, c, i, t) {
    const picked = this.picked?.side === side && this.picked.hash === c.hash;
    return row(`compare-${side}-${i}`, t, { selected: picked, height: ROW_H }).px(10).gap(8)
      .on_click((_e, cx) => this.pick(side, c.hash, cx))
      .map((el) => tip(el, c.subject))
      .child(div().flex_1().min_w(0).truncate().child(c.subject))
      .child(div().flex_none().max_w(140).truncate().text_size(12).text_color(t.dim).child(c.author))
      .child(div().flex_none().text_size(12).text_color(t.dim).child(formatDateTime(c.time, this.lang)));
  }

  // commits: null while the lists are read; the header and filters stand meanwhile.
  half(side, commits, list, a, b, t) {
    const body = !commits ? skeleton(t, SKELETON_COMMITS, this.waits[side])
      : !commits.length ? notice(this.t("compare.noCommits"), t) : list.render(commits.length, (i) => this.commitRow(side, commits[i], i, t), t);
    const box = (state, width) => h_flex().w(width).flex_none().h(22).px(6).items_center().rounded(4).border_1().border_color(t.input).bg(t.background)
      .child(Input.new(state).flex_1().min_w(0).h_full().text_size(12).text_color(t.foreground));
    const inputs = this.inputs[side];
    return v_flex().flex_1().min_h(0).w_full()
      .child(h_flex().flex_none().h(28).px(10).gap(6).items_center().border_b(1).border_color(t.border).bg(t.raised).text_size(12)
        .child(div().flex_none().text_color(t.ansi3).child("⚠"))
        .child(div().min_w(0).truncate().child(this.t("compare.onlyIn", { a, b }))))
      .child(h_flex().flex_none().h(30).px(10).gap(6).items_center().border_b(1).border_color(t.border)
        .child(box(inputs.user, 140)).child(box(inputs.since, 110)).child(box(inputs.path, 200)))
      .child(div().flex_1().min_h(0).w_full().child(body));
  }

  fileRow(i, t, dark) {
    const m = this.files[i];
    const el = row(`compare-commit-file-${i}`, t, { selected: this.cursor === m.key }).pl(6 + m.depth * INDENT).pr(10).gap(5)
      .on_click((e, cx) => { this.cursor = m.key; if (e.click_count === 2) this.openFile(m); cx.notify(); });
    if (m.folder) return el.child(div().size(ICON).flex_none()).child(folderGlyph(m.name, { open: true, size: 13 })).child(div().flex_1().min_w(0).truncate().child(m.name));
    const color = { modified: t.ansi4, renamed: t.ansi4, added: t.ansi2, deleted: t.muted }[m.item.status] ?? t.foreground;
    return tip(el, m.path).child(div().size(ICON).flex_none()).child(fileGlyph(m.path, { dark, size: 13 }))
      .child(div().flex_1().min_w(0).truncate().text_color(color).child(m.name));
  }

  details(t) {
    const dark = darkLook(t.background), info = this.info;
    const body = !this.picked ? notice(this.t("compare.selectCommit"), t)
      : !info ? skeleton(t, SKELETON_FILES, this.waits.files)
      : !info.ok ? notice(this.infoError, t)
      : v_flex().size_full().min_h(0)
        .child(div().flex_1().min_h(0).w_full().child(this.fileList.render(this.files.length, (i) => this.fileRow(i, t, dark), t)))
        .child(v_flex().flex_none().max_h(200).w_full().px(10).py(8).gap(4).border_t(1).border_color(t.border).overflow_hidden()
          .child(div().w_full().font_semibold().child(info.message.split("\n")[0] ?? ""))
          .child(div().w_full().text_size(12).text_color(t.dim).child(`${short(info.hash)} · ${formatDateTime(info.authorTime, this.lang)} · ${info.author} <${info.email}>`)));
    return div().flex_none().w(340).h_full().min_h(0).border_l(1).border_color(t.border).child(body);
  }

  render() {
    const t = theme(), lists = this.lists;
    const bar = toolbar(t)
      .child(div().pl(4).min_w(0).truncate().text_color(t.dim).child(this.t("compare.branchesTab", { a: this.aName, b: this.bName })))
      .child(spacer())
      .child(iconButton("compare-branches-refresh", "refresh", t, { title: this.t("compare.refresh"), busy: Boolean(this.reads.busy() && lists), onClick: (_e, cx) => { this.load(cx); cx.notify(); } }));
    const body = h_flex().flex_1().min_h(0).w_full()
      .child(v_flex().flex_1().min_w(0).h_full()
        .child(this.half("a", lists?.onlyA ?? null, this.listA, this.aName, this.bName, t))
        .child(div().flex_none().h(1).w_full().bg(t.border))
        .child(this.half("b", lists?.onlyB ?? null, this.listB, this.bName, this.aName, t)))
      .child(this.details(t));
    return panelFrame("compare-branches-tab", t)
      .child(bar)
      .child(body)
      .when(Boolean(this.error), (el) => el.child(errorStrip("compare-branches-error", this.error ?? "", t, (_e, cx) => { this.error = null; cx.notify(); })));
  }
}
