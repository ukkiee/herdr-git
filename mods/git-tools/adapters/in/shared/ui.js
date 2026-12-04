// Shared parts for every git-tools screen: the copy's language, where the repository is,
// rows, icon buttons, checkboxes, the windowed list, the loading skeleton, popup menus,
// dialogs, the error strip and the note bar, stroked lines, and the bus the screens talk to each other on.
// Screens import from here and don't edit it; a part only one screen needs stays in that
// screen's file.

import { div, svg, image, PathBuilder } from "gpui-kit";
import { h_flex, v_flex, Textarea, Scrollbar } from "gpui-base";
import { spaces, panes, focused, machines, layout, openOverlay, closeOverlay, run, shared, setShared, exec, settings, theme, watchFolder, notify as herdrNotify, window as hostWindow } from "herdr";
import { makeCopy, post } from "../../out/bus.js";
import { makeLocks, BEAT, sameRepo, repoName } from "../../out/lock.js";
import { LANGS, translator, systemLang, sentence } from "../../../core/i18n/i18n.js";
import { fileIcon, folderIcon, darkColor } from "../logic/icon-theme.js";
import { iconShape, iconDraw } from "../logic/ui-icons.js";
import { menuWidth, dialogFills, dialogRoom, MENU_CHECK, MENU_GAP } from "../logic/ui-size.js";
import { skeletonRows, skeletonCount, skeletonFills, skeletonSize, checkSize, HEIGHT as SKELETON_HEIGHT } from "../logic/skeleton.js";
import { whereFocused, layoutLoading, peekOpen, noteOpened, registerTab, paneRename, ownPaneRename } from "../logic/focus-repo.js";
import { anchorPane, popupOverlay, besideSplit } from "../logic/diff-popup.js";
import { logInFront as logInFrontOf, showSteps } from "../logic/git-panel.js";
import { watchSettled as watchFolderSettled } from "../../out/folder-watch.js";
import { spawnOrUndo } from "../logic/later.js";
import { inConsole } from "../../out/git.js";
import { shareText, shareAnswer, shownText as shownWithin, shownUrl as shownUrlWithin, shownNote, prepared } from "../logic/shared-text.js";
import { en as consoleEn, ko as consoleKo } from "../../../core/i18n/messages-console.js";
import { MOD, sharedKey, commonKey } from "../../out/mod-name.js";

// The name Herdr knows this mod by, "git-tools" unless the gallery installed it under
// another (mod-name.js).
export { MOD };
export const ROW = 24;
// The shape of a named icon (ui-icons.js), for svg(): drawn in the text color. A colored
// icon goes through uiGlyph or iconButton instead.
export const icon = (name) => iconShape(name);
// The size buttons and menus draw their icons at: the icons' own 16-pixel grid.
export const ICON = 16;

// ---- language

// Each copy has its language and its t(key, args) (i18n.js), set by main.js before the
// screen's init as `screen.lang` and `screen.t`. A screen words everything with
// `this.t(...)` at the time it draws, never a t kept from earlier: the language can
// change after the first draw.
//
// The shared parts below are called from screens that don't hand them a `t`. main.js
// runs each of the screen's calls (init, render, command, event, serve) inside
// `speakAs(screen.t, …)`, and a part called during that call speaks the screen's
// language. This one module-level value is safe where per-copy state isn't: it is set
// only for the length of one synchronous call (nothing else runs meanwhile, so no other
// copy sees it) and put back right after. A click handler or a spawned task runs outside
// that call: a part used there takes the screen (askOwner, writeBlock) or a `t`, else
// it speaks English.
let speaking = null;
const ENGLISH = translator("en");
const words = (t) => t ?? speaking ?? ENGLISH;

export function speakAs(t, fn) {
  const before = speaking;
  speaking = t ?? null;
  try { return fn(); } finally { speaking = before; }
}

// The language the window's computer last said, kept in Herdr's shared state so a copy
// opened later starts in it instead of English. Written only when it differs (every
// write redraws every copy).
const LANG = sharedKey("lang");

// props.lang ("en" | "ko") fixes a copy's language: the opener's for a dialog or a popup
// menu, or a person's choice when they open a tab with it to check the other language.
export const fixedLang = (p) => (LANGS.includes(p?.lang) ? p.lang : null);
export function rememberedLang() {
  const lang = shared(LANG);
  return LANGS.includes(lang) ? lang : null;
}
export function rememberLang(lang) {
  if (LANGS.includes(lang) && shared(LANG) !== lang) setShared(LANG, lang);
}

// The language of the computer the window is on (a remote space's too): macOS's first
// preferred language, Linux's locale variables, Windows' display language (UI culture).
// null when it isn't known: no window yet (right after the app starts) or the command
// failed, couldn't start or said nothing. The copy then keeps what it has and asks again
// (main.js).
export async function readSystemLang() {
  const platform = hostWindow()?.platform;
  let read = null;
  try {
    if (platform === "macos") read = await exec("defaults", ["read", "-g", "AppleLanguages"], { timeout: 5000 });
    else if (platform === "linux") read = await exec("sh", ["-c", 'printf "%s\\n%s\\n%s\\n" "$LC_ALL" "$LC_MESSAGES" "$LANG"'], { timeout: 5000 });
    // -NoProfile: a person's profile script can print text of its own or be slow to load.
    else if (platform === "windows") read = await exec("powershell", ["-NoProfile", "-Command", "(Get-UICulture).Name"], { timeout: 5000 });
  } catch { /* read stays null: not known */ }
  return systemLang(platform, read);
}

// The language a dialog or popup menu opened now gets: the caller's `lang`, else the
// language of the screen whose call is running, else the system's as last read.
const openingLang = (lang) => fixedLang({ lang }) ?? speaking?.lang ?? rememberedLang() ?? "en";

// sentence(t, msg, text) → what a screen shows for a git module's result: the sentence
// for `msg` ({ key, args }) in the screen's language, else `text` as it came (git's own
// words, or a module that doesn't word its results yet). i18n.js has it; here so screens
// import their parts from one place.
export { sentence };

// ---- where git runs

// The last place location() found with no peek open. It is the window's, the same for every
// copy: copies that share this module share it, and a copy with a module of its own keeps
// what it found last itself.
let beforePeek = null;

// The focused pane's folder, else the space's (the order the shipped Changes panel uses),
// and the machine to run git on (null: this computer). A tab this mod opened stands for
// the repository it was opened on (focus-repo.js). `loading`: no folder yet, because Herdr
// is still reading the layout one would come from (focus-repo.js layoutLoading): no folder
// is not an answer then. While a peek is open (peeking), the place the focus was at before
// it in the same space, else (a copy started under it, another space) no folder yet, as
// while Herdr reads the layout: the terminal peeked at moves no screen to its folder.
export function location() {
  const space = spaces().find((s) => s.active), f = focused();
  if (peekOpen({ focused: f, layout })) {
    const id = space?.id ?? null;
    return beforePeek?.space === id ? { ...beforePeek } : { folder: null, on: null, space: id, loading: true };
  }
  const at = whereFocused({ space, focused: f, panes: panes(), tabs: shared(TABS) ?? {} });
  beforePeek = { ...at, loading: !at.folder && layoutLoading({ space, machines: machines() }) };
  return { ...beforePeek };
}

// Whether Herdr's peek is open over the window (focus-repo.js peekOpen): the screens put
// their reads off meanwhile (later.js peekHold).
export const peeking = () => peekOpen({ focused: focused(), layout });

// ---- watching a folder (this computer only)

// watchSettled(dir, { live, wakes, wake, failed, settle }, cx) → { stop() }: folder-watch.js
// on herdr's watchFolder. Keep what it returns and stop it when the screen stops showing the
// folder: the pending call is cancelled then, not at the folder's next change.
export const watchSettled = (dir, options, cx) => watchFolderSettled(watchFolder, dir, options, cx);

// ---- the git-tools layout's nodes

// Ids install.mjs (layout.mjs) gives the layout. The Commit panel is the `changes` child
// of the `panel-body` stack inside `panel`, as in Herdr's own main layout.
export const LOG_NODE = "git-log";

const findNode = (node, id) => {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const hit = findNode(child, id);
    if (hit) return hit;
  }
  return null;
};

// Whether the Git panel shows, whichever of its tabs is in front (an older git-tools layout:
// the Log panel block). null when the shown layout has none (not the git-tools layout).
export function logPanelShown() {
  const node = findNode(layout(), LOG_NODE);
  return node ? !node.hidden : null;
}

// Whether the Log panel itself shows: false behind the Git console (git-panel.js logInFront).
export const logInFront = () => logInFrontOf(layout());

export const toggleLogPanel = () => { run("layout.toggle", { id: LOG_NODE }); };

// Show Git Log: the Git panel shown with the Log panel in front.
export function showLogPanel() {
  for (const s of showSteps(layout(), "log") ?? [{ name: "layout.show", args: { id: LOG_NODE } }]) run(s.name, s.args);
}

// Whether the shown layout has the tab bar's Git button (the git-tools layout on macOS).
export const gitButtonPlaced = () => findNode(layout(), "git-log-button") !== null;

// The id of the space this copy's window shows, or null.
export const activeSpaceId = () => spaces().find((s) => s.active)?.id ?? null;

// Shows the Commit panel and gives its list the keyboard. The mod isn't focusable, so
// Herdr gives a shown panel no keys of its own: the panel focuses its list when it takes
// "commit-focus" in its own timer (view-commit.js event), after the copy that sent it
// is done (cmd-k's popup closes itself at once). `space` keeps it to the panel of the
// window that asked: another window's panel would take the keys from its terminal.
export function openCommitPanel() {
  run("layout.select", { stack: "panel-body", child: "changes" });
  run("layout.show", { id: "panel" });
  broadcast({ type: "commit-focus", space: activeSpaceId() });
}

// ---- screens talking to each other

// Copies of this mod (panel, dialog, popup, tab) may share these modules, so a copy's
// own state is never kept at module level: each copy has its side of the bus (bus.js
// `makeCopy`, made by `subscribe` in main.js and handed to the screen as `screen.bus`).
// What one copy tells the others (the repository changed, a popup menu's pick) goes
// through Herdr's shared state: one small value (bus.js) holding the last few events,
// each with a number. Setting it re-renders every shown copy; a copy's render (main.js
// calls `bus.pump`) sees a number it hasn't handled and takes the new events in a timer
// of its own. A hidden copy does the same when it shows again.
//
// Never hand anything to another copy directly (a promise or a callback kept in
// globalThis): what the receiving code starts then runs inside the SENDER's call, belongs
// to the sender, and is dropped unfinished when the sender closes (a panel's read would
// hang with its loading flag on; a menu's pick would never run). Taken from its own
// render, the work is the receiving copy's own.
//
// A repository change is told on the bus every installed copy of git-tools shares (mod-name.js
// commonKey): a tab another installed copy opened shows the same repository and must read it
// again too. The rest (requests, menus' answers, news of a setting) stays on the bus of this
// installed copy, which is that same one under "git-tools".
const BUS = sharedKey("bus");
const slot = { read: () => shared(BUS), write: (value) => setShared(BUS, value) };
const CHANGES = commonKey("bus");
const changesSlot = { read: () => shared(CHANGES), write: (value) => setShared(CHANGES, value) };

// main.js calls this once per copy, in init: the copy's side of the bus (bus.js
// `makeCopy`: next, stop, pump, and what openMenu and answerMenu use). Its events go to
// the screen's `event(e, cx)`.
// logPanel: the copy is the Git panel's Log panel (main.js), told by its id's start
// (LOG_PANEL), so a dialog it opened can bring it forward (askOwner).
export const LOG_PANEL = "log-panel-";
export const subscribe = (logPanel = false) => makeCopy(slot, {
  ...(logPanel ? { id: `${LOG_PANEL}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}` } : {}),
  ...(CHANGES === BUS ? {} : { changes: changesSlot }),
});

// event: { type, ...fields }: plain JSON and small (the value is saved with the person's
// shared state). Known type: "changed" { root, by? } (a git write finished: screens
// showing that repository read it again; without `root`, every screen does, as after
// events went unseen). by: the request key of a write a panel ran for a dialog
// (serveRequest), so the panel can tell that write's own "changed" from later ones.
// Every copy gets it a moment later, the sender too if it is still there; a "changed" goes
// to the copies of every installed git-tools.
export function broadcast(event) {
  post(event?.type === "changed" ? changesSlot : slot, event);
}

// ---- the File popup's close

// The last File popup that closed, for the Files panel that opened it (view-files.js keeps its
// popup's overlay id): { overlay, escaped, at }. A value of its own, not a bus event: a popup
// closes for every file looked at, and the bus keeps only its last few events for every
// screen. at: when it closed (Date.now()), since overlay ids may come again after a restart.
const POPUP_CLOSED = sharedKey("file-popup-closed");
export const tellPopupClosed = (overlay, escaped) => setShared(POPUP_CLOSED, { overlay, escaped: Boolean(escaped), at: Date.now() });
export const popupClosed = () => shared(POPUP_CLOSED) ?? null;

// ---- one git write at a time per repository

// Every copy shares one lock value (lock.js) in Herdr's shared state: whichever screen
// starts a write (a panel, a tab on the same repository), the others see the repository
// held and don't start one. main.js makes each copy's side in init (`screen.locks`),
// beats it every BEAT ms and releases what the copy holds in close.
// Every installed copy of git-tools shares it (mod-name.js commonKey): any of them may write
// to the same repository.
const LOCK = commonKey("lock");
const lockSlot = { read: () => shared(LOCK), write: (value) => setShared(LOCK, value) };
export const lockSide = (owner) => makeLocks(lockSlot, owner, () => Date.now());
export const LOCK_BEAT = BEAT;

// tr: a t (i18n.js) when called outside the screen's own call (see speakAs).
export const runningText = (label, tr) => words(tr)("ui.running", { label });
export const elsewhereText = (label, tr) => words(tr)("ui.runningElsewhere", { label });

// A write is named by a work: { key, args? }, a message key ("commit.committing") that each
// copy words in its own language. What tells writes apart (which button spins) compares
// the key, never the words.
// workName(work, tr) → the work worded in tr's language.
export const workName = (work, tr) => words(tr)(work?.key ?? "", work?.args ?? {});
// heldName(held, tr) → a lock record's write (lock.js holder) in tr's language: by its
// work, or by its label when the copy that holds it wrote none.
const heldName = (held, tr) => (held.work ? workName(held.work, tr) : held.label);

// A screen that writes keeps `busy` (the work of its own write, or null) and `held`
// (the repository its lock is on). These two are the one place a write takes and lets go
// of the lock; screens call them from their setBusy.
//
// A panel follows the focused pane while its write runs, so `held` and the repository it
// shows (`repo` below) may differ. One write at a time per screen still holds: `busy`
// blocks every write of the screen, wherever it is.

// writingOn(screen, repo) → true while the screen's own write runs on `repo`: only then
// is its spinner drawn on that repository's buttons.
export const writingOn = (screen, repo) => Boolean(screen.busy) && sameRepo(screen.held, repo);

// writeBlock(screen, repo) → why a write can't start on `repo` now, or null: the
// screen's own write there (its name, shown next to its own spinner), its own write on
// another repository ("Another git operation is running in another repository: …"), or
// another copy's write there ("Another git operation is running: Committing…"). Each in
// the screen's language.
export function writeBlock(screen, repo) {
  if (screen.busy) {
    const name = workName(screen.busy, screen.t);
    return writingOn(screen, repo) ? name : elsewhereText(name, screen.t);
  }
  const held = repo?.root ? screen.locks?.holder(repo) : null;
  return held ? runningText(heldName(held, screen.t), screen.t) : null;
}

// writeName(screen, repo) → writeBlock's short form for a narrow toolbar, or null. It
// starts with the running write's name so cutting the end still leaves the name:
// "Committing…" for any write on `repo`, "Checking out… (another repository)" for the
// screen's own write elsewhere. The full sentence goes in its tooltip.
export function writeName(screen, repo) {
  if (screen.busy) {
    const name = workName(screen.busy, screen.t);
    return writingOn(screen, repo) ? name : words(screen.t)("ui.anotherRepository", { label: name });
  }
  const held = repo?.root ? screen.locks?.holder(repo) : null;
  return held ? heldName(held, screen.t) : null;
}

// readBlocked(screen, repo) → true while a write runs on `repo` (the screen's own or any
// copy's): a read then would see it half done. A write on another repository never
// holds a read back.
export function readBlocked(screen, repo) {
  return writingOn(screen, repo) || Boolean(repo?.root && screen.locks?.holder(repo));
}

// fromRepo(screen, repo, text) → a write's failure as the screen shows it: as it is when
// the screen still shows `repo`, else with the repository's folder name before it
// ("slowhook: …"), since it lands on another repository's screen.
export const fromRepo = (screen, repo, text) => (sameRepo(repo, screen.repo) ? text : `${repoName(repo?.root)}: ${text}`);

// takeWrite(screen, repo, work): true when the screen now holds `repo` and `busy` is
// `work` ({ key, args? }); false (nothing changed) while the screen already writes or
// anyone holds the repository. The lock gets the work and its words in this screen's
// language (lock.js).
export function takeWrite(screen, repo, work) {
  if (screen.busy || !repo?.root || !screen.locks) return false;
  if (!screen.locks.take(repo, workName(work, screen.t), work).ok) return false;
  screen.busy = work;
  screen.held = { root: repo.root, on: repo.on ?? null };
  return true;
}

export function releaseWrite(screen) {
  if (screen.held) screen.locks?.release(screen.held);
  screen.held = null;
  screen.busy = null;
}

// copyId(key): this copy's id, which names the scratch index its Rollbacks and Restores
// write in a repository's git folder (git-snapshot.js): lower-case hex, made once and
// kept in localStorage under `key`, so a copy keeps one file per repository across
// restarts. Copies of another Herdr app have other ids and never write that file; copies
// of this app that share the storage take turns under the write lock. Without storage,
// an id for this run only. Only for a copy whose props stay the same from one opening to
// the next (a layout's panels): localStorage is kept per props, so a screen newTab or
// splitPane opens, whose props carry a new claim each time, takes appCopyId.
const COPY_ID = /^[0-9a-f]{16,64}$/;
const newCopyId = () => Array.from({ length: 20 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
export function copyId(key) {
  try {
    const kept = localStorage.getItem(key);
    if (COPY_ID.test(kept ?? "")) return kept;
  } catch { /* no storage: a new id below */ }
  const id = newCopyId();
  try { localStorage.setItem(key, id); } catch { /* kept for this run only */ }
  return id;
}

// appCopyId(): an id of the same kind, one for the whole app, kept in the shared values
// (Herdr keeps them in the app home), for the screens newTab and splitPane open. With
// copyId such a screen would make a new id each time it opens, and every id leaves its
// own scratch index file in the git folder of each repository it wrote to. Copies of
// another Herdr app have their own shared values, so their own id; the copies of this app
// all write the one file per repository, taking turns under the write lock.
const APP_COPY = sharedKey("copy");
export function appCopyId() {
  const kept = shared(APP_COPY);
  if (typeof kept === "string" && COPY_ID.test(kept)) return kept;
  const id = newCopyId();
  setShared(APP_COPY, id);
  return id;
}

// ---- a dialog's write, run by the panel copy that opened it

// Herdr closes a dialog on Esc whatever the mod does, and what a closed copy started
// stops after its current await: the push or the new branch would happen with nobody
// left to tell the panels or show git's error. So a dialog only asks, and the panel copy
// that opened it (props.owner, its bus id) runs the write as its own work.

// How long the panel has to take a request. A panel that didn't take it by then never
// runs it, so the dialog can say nothing was started and let the person press again.
export const ASK_WITHIN = 3000;
// The answer a panel copy leaves, as it closes, for a request it took and hasn't
// answered (main.js close): git may have run, or may still run, so nobody can say.
export const UNKNOWN = { ok: false, unknown: true, err: "" };
// An answer travels in the shared value, which is saved with the person's state, so its
// URL credentials are hidden and a longer text is cut to its start and its end with a
// line of words for the gap between them, as the Git console keeps git's output
// (shared-text.js). git says what went wrong last: a push's "error: failed to push some
// refs" comes after all a pre-push hook printed. tr: a t (see speakAs), the language of
// the gap's words.
// 12345 → "12,345": the app's runtime doesn't group digits in toLocaleString.
export const grouped = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
// omittedText(chars, tr) → the words for `chars` characters left out of a long text's middle.
export const omittedText = (chars, tr) => words(tr)("ui.omitted", { n: grouped(chars) });
export const clip = (text, tr) => shareText(text, (n) => omittedText(n, tr));

// failure(text, tr, has?) → the failure an error strip keeps (shared-text.js prepared), or
// null for no text; one already prepared comes back as it is. Made once, where the failure
// comes in: a panel's own strip gets git's whole output, megabytes when a hook printed much,
// and the strip draws only what this made (errorStrip). has: what the copy that ran git said
// of it (a dialog's answer, a failed push's event); without it, this copy's records tell, by
// git's words as they came (git.js inConsole). tr: the screen's t, for the gap's line.
export function failure(text, tr, has) {
  if (text && typeof text === "object") return text;
  if (text == null || text === "") return null;
  const s = String(text);
  return prepared(s, has ?? inConsole(s), (n) => omittedText(n, tr));
}

// failureOf(tr, r, key?) → failure for a result or an answer r ({ ok: false, err, msg?,
// inConsole? }): sentence(tr, r.msg, r.err), or tr(key) when that has no words. An answer's
// inConsole is what the panel that ran git said (serveRequest), kept as it is.
export const failureOf = (tr, r, key) => failure(sentence(tr, r?.msg, r?.err) || (key ? words(tr)(key) : ""), tr, typeof r?.inConsole === "boolean" ? r.inConsole : undefined);

// shownOnce(text, tr) → words a screen keeps to draw, prepared as failure prepares git's (a
// URL's credentials hidden, a long text cut), with no link: the Git console records no
// reads, and a partial restore's list is not a failure. Made where the words come in, so
// scrollText, errorStrip and notice draw them as they are, at no cost to a render.
export const shownOnce = (text, tr) => failure(text, tr, false);

// readFailure(tr, r, key?) → shownOnce for a read's result r: sentence(tr, r.msg, r.err), or
// tr(key) when that has no words. Words the screen made (r.msg, key) can be made again in
// another language (reworded); git's words alone stay as they were prepared.
export function readFailure(tr, r, key) {
  const said = shownOnce(sentence(tr, r?.msg, r?.err) || (key ? words(tr)(key) : ""), tr);
  const ours = typeof r?.msg?.key === "string" ? { msg: r.msg } : !r?.err && key ? {} : null;
  return said && ours ? { ...said, reword: (tr) => readFailure(tr, ours, key) } : said;
}

// reworded(said, tr) → readFailure's `said` made again in tr's language when the screen made
// its words, else `said` as it is. For a tab's or a panel's spoke (main.js): one opens in the
// language last remembered and turns to the system's once it is read, maybe after a read
// failed.
export const reworded = (said, tr) => (typeof said?.reword === "function" ? said.reword(tr) : said);

// askOwner(screen, action, args, who, cx, done)
//   From a dialog (screen.owner, screen.bus). done(r, cx) gets the panel's answer
//   ({ ok, err, msg?, inConsole, … }: inConsole on a failure, see serveRequest), or { ok: false, err, unheard: true } when the panel didn't take
//   the request in time, or { ok: false, err } when the answer got lost on the way or the
//   panel closed while it ran the write (the result is unknown then: it is never said
//   that nothing started, and nothing is run again).
//   who: the panel as the person knows it: a message key ("ui.commitPanel"), or the
//   English name ("Commit panel", "Log panel"), which is worded from its key too.
//   The sentences are in the dialog's language (screen.t).
const PANELS = { "Commit panel": "ui.commitPanel", "Log panel": "ui.logPanel" };
export function askOwner(screen, action, args, who, cx, done) {
  const tr = words(screen.t), panel = tr(PANELS[who] ?? who);
  const notTaken = tr("ui.notTaken", { who: panel });
  const gone = tr("ui.lostWhileRunning", { who: panel });
  if (!screen.owner) { done({ ok: false, err: notTaken, unheard: true }, cx); return; }
  // A copy takes requests as it draws (main.js render), and the Log panel behind the Git
  // console isn't drawn: a dialog it opened (whose View in Console brought the console
  // forward) brings it to the front first. The request posted next redraws the window.
  if (String(screen.owner).startsWith(LOG_PANEL) && logInFrontOf(layout()) === false) for (const s of showSteps(layout(), "log") ?? []) run(s.name, s.args);
  const { key, reply } = screen.bus.request(screen.owner, action, args, ASK_WITHIN);
  let gaveUp = false;
  // The host refused the timer or the task below (past its limit of outstanding tasks): the
  // dialog stops waiting, told that what the panel does with the request shows there.
  const lost = () => { screen.bus.drop(key); done({ ok: false, err: tr("ui.lostShownThere", { who: panel }) }, cx); };
  // A little after the panel's own deadline, so a request it took right at the end
  // shows up as taken here.
  try {
    cx.timer.after(ASK_WITHIN + 250, () => {
      if (screen.bus.acked(key)) return;
      gaveUp = true;
      screen.bus.drop(key);
    });
  } catch (error) { lost(); throw error; }
  spawnOrUndo(cx, lost, async (cx) => {
    const r = await reply;
    // The dialog's copy closed while it waited (bus stop settles the wait null): its
    // done would show a failure on a closed screen and some start a read (Push, Rollback).
    if (screen.bus.stopped?.() === true) return;
    if (r?.unknown) done({ ok: false, err: gone }, cx);
    else done(r ?? (gaveUp ? { ok: false, err: notTaken, unheard: true } : { ok: false, err: tr("ui.lostShownThere", { who: panel }) }), cx);
    cx.notify();
  });
}

// serveRequest(screen, e, label, work, cx)
//   From a panel's serve(): runs request `e` ({ key, args: { root, on, … } }) as this
//   copy's write on that repository, under `label` (a work: { key, args? }, see
//   takeWrite). work(repo) → { ok, err, changed?, … }
//   (`changed`: the repository changed although the write failed). After it: the lock
//   goes, every screen on the repository is told "changed" (by: e.key), a failure goes to the
//   panel's error strip (screen.writeFailed; see fromRepo when the panel moved on), and
//   the dialog gets the answer. The repository is the request's, never the panel's.
//   A failure that comes with msg (i18n.js `sentence`) is worded in the panel's language
//   for its strip and the answer's err; the answer carries the msg on too, its words hidden
//   and cut with err's so the whole answer stays within SHARED_CHARS (shared-text.js
//   shareAnswer). The strip is this copy's own, not shared: it gets the failure prepared
//   (failure), its link told by git's words as they came (git.js inConsole).
//   inConsole on a failed answer: whether the console has the failure, told the same way;
//   the dialog's words come hidden and cut, so its strip keeps what this says (failureOf).
//   screen: setBusy(label, cx, repo) → bool, writeFailed(text | null, cx), repo, bus, t.
//   failed(repo, r, answered), when given: for a failure work returned (not one it threw), right
//   after the answer and before the strip, in the same run of code. answered: what the dialog
//   was sent ({ ok, err, msg?, inConsole }), git's words already hidden and cut in the screen's
//   language, to be told on as they are rather than cut again (a cut of a long line reads it back
//   to its start). The strip's cut shares the answer's count of the whole text in that run
//   (git-console.js gapChars), where a cut before an await would count it again.
export function serveRequest(screen, e, label, work, cx, failed) {
  const args = e.args ?? {}, repo = { root: args.root ?? null, on: args.on ?? null }, tr = words(screen.t);
  // Only what the dialog shows: git's whole output would sit in the saved shared value,
  // and the msg's words too (a reset's msg holds git's).
  const answer = (r) => {
    const value = { ok: Boolean(r.ok), ...shareAnswer(r.err, r.msg, (n) => omittedText(n, tr)), ...(r.moved ? { moved: true } : {}), ...(r.ok ? {} : { inConsole: r.inConsole === true }) };
    screen.bus.answer(e.key, value);
    return value;
  };
  if (!repo.root) { answer({ ok: false, err: tr("ui.noRepository"), msg: { key: "ui.noRepository" } }); return; }
  if (!screen.setBusy(label, cx, repo)) {
    const why = writeBlock(screen, repo);
    answer({ ok: false, err: screen.busy ? runningText(workName(screen.busy, tr), tr) : why ?? runningText("…", tr) });
    return;
  }
  // A task the host refuses (past its limit of outstanding tasks) gives the lock back:
  // nothing ran, and main.js answers the dialog that this copy couldn't serve it.
  spawnOrUndo(cx, () => screen.setBusy(null, cx), async (cx) => {
    let r, threw = false;
    try { r = await work(repo); } catch (error) { threw = true; r = { ok: false, err: String(error?.message ?? error) }; }
    r = r ?? { ok: false, err: "" };
    // Released first: panels skip reads while a write runs.
    screen.setBusy(null, cx);
    if (r.ok || r.changed) broadcast({ type: "changed", root: repo.root, by: e.key });
    // The panel may show another repository by now: its strip is that one's, so a success
    // here leaves it alone and a failure comes with this repository's folder name.
    const err = r.ok ? null : sentence(tr, r.msg, r.err) || tr("ui.gitFailed");
    const has = !r.ok && inConsole(err);
    // The dialog's answer first: it waits for it, and if preparing the strip ran past the
    // step's time, the dialog still has its answer.
    const answered = answer({ ok: r.ok, moved: r.moved, err: r.ok ? "" : err, msg: r.ok ? undefined : r.msg, inConsole: has });
    if (!r.ok && !threw) failed?.(repo, r, answered);
    if (sameRepo(repo, screen.repo)) screen.writeFailed(failure(err, tr, has), cx);
    else if (err) screen.writeFailed(failure(fromRepo(screen, repo, err), tr, has), cx);
    cx.notify();
  });
}

// ---- opening other screens

// props.owner, for a dialog whose write the opener runs: the opener's bus id (`bus.id`).
// props.lang: the dialog's language, so it draws in it from the start. Pass the
// opener's (`lang: this.lang`) from a click handler or a task: there the opener isn't
// known here, and the system's language as last read is used.
// width, height: the room the dialog gets. A form draws its own frame only as tall as it
// needs inside it (dialogFrame), so the height is a ceiling there: give what the form
// needs without an error, and the room for its error text is added (ui-size.js dialogRoom).
export function openDialog(view, props = {}, { width = 560, height = 420 } = {}) {
  return openOverlay({ mod: MOD, kind: "dialog", modal: true, frame: "none", width, height: dialogRoom(view, height), props: { ...props, view, lang: openingLang(props.lang) } });
}

// A tab in the shown space whose only pane is one of our screens. Its props are saved
// with the tab, so they must be plain JSON. No language goes in them: a saved language
// would stay after the system's changed. A tab reads the system's language itself; a
// `lang` the caller puts in props fixes it (for checking the other language).
export function openTab(view, props = {}, name) {
  newTab(name, { ...props, view });
}

// newTab(name, props): a tab in the shown space whose only pane is this mod with `props`,
// recorded with its repository (props.root, props.on) so the panels follow that
// repository while the tab has the focus (focus-repo.js). The record here is a first try:
// panes() may not show the new pane yet, and the tab's screen records itself (claimTab).
// Every installed copy of git-tools shares the record (mod-name.js commonKey): the panels
// of one follow the repository of a tab another opened, as a layout switch leaves the tabs.
const TABS = commonKey("tabs");

// A key for the props of a screen newTab or splitPane opens, no other screen's: the opener
// notes the pane it added under it, and the screen finds that pane by it (focus-repo.js
// registerTab). It is saved with the tab and the entry outlives the copy (main.js close
// leaves it), so a copy started again with the same props, after the app quits or a layout
// switch, finds its pane again while the pane keeps its id.
const claimKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// claimTab(props): a tab's screen finds its own pane and records it with its repository.
// Returns that pane, or null (not a tab's screen, or its pane not known yet). It also names
// the pane when it has no name yet (focus-repo.js ownPaneRename): newTab and splitPane name
// it only when panes() lists it right after, and a name it has stays, so nothing is named
// twice.
export function claimTab(p) {
  const all = panes();
  const tabs = spaces().flatMap((s) => s.tabs ?? []).map((tab) => ({ id: tab.id, name: tab.name, named: Boolean(tab.named) }));
  const got = registerTab(shared(TABS), { props: p, focused: focused(), panes: all, tabs });
  if (got?.record) setShared(TABS, got.record);
  namePane(got ? ownPaneRename(p, got.pane, all, tabs) : null);
  return got?.pane ?? null;
}

// Runs a pane.rename (paneRename, ownPaneRename). The pane is open by now: should Herdr
// refuse the name, it keeps the mod's id rather than the opening failing (Keep Beside
// would then leave the popup open over the new pane).
function namePane(rename) {
  if (rename) try { run("pane.rename", rename); } catch { /* unnamed */ }
}

// tabRecorded(pane) → whether the record has `pane`. main.js claims again from render until
// it does: before the screen has found its pane, and should a write have dropped its entry.
export function tabRecorded(pane) {
  const record = shared(TABS);
  return Boolean(pane && record && typeof record === "object" && record[pane]);
}

// The tab's name goes in its props (tabName): should panes() not list the pane right
// after, the screen guesses its own pane by it when several tabs open at once
// (focus-repo.js registerTab). The pane gets the tab's name too, here or from its screen
// (claimTab).
export function newTab(name, props) {
  const before = panes();
  props = { ...props, claim: claimKey() };
  if (typeof name === "string" && name) props.tabName = name;
  run("tab.new", { name, mod: MOD, props });
  namePane(paneRename(notePanes(before, props), name));
}

// splitPane(args, name): pane.split { pane, direction, mod, props } for one of this mod's
// screens, and, as newTab does, a claim in the props, a first try at recording the pane it
// added with its repository and that claim, and one at naming it `name` (a tab's name, as
// tab.new names a tab): a mod pane with no name shows the mod's id. When panes() doesn't
// list the pane yet, the pane's own screen does both (claimTab). Throws when Herdr refuses
// the split.
export function splitPane(args, name = null) {
  const before = panes();
  const props = { ...args.props, claim: claimKey() };
  run("pane.split", { ...args, props });
  namePane(paneRename(notePanes(before, props), name));
}

// Records the pane of this mod that wasn't in `before` with the repository and claim of
// `props` (focus-repo.js noteOpened), and returns the ids of all such panes.
function notePanes(before, props) {
  const { added, record } = noteOpened(shared(TABS), { before, after: panes(), props });
  if (JSON.stringify(record) !== JSON.stringify(shared(TABS) ?? {})) setShared(TABS, record);
  return added;
}

// openDiffPopup(view, props, { anchor }): the Diff popup (diff-popup.js) of the Diff tab's
// screen `view` ("diff" or "compare-diff") with `props`, over the window, in the language
// openDialog gives a dialog. Its anchor is the pane that has the focus now (by the time Keep
// Beside is pressed the focus may be elsewhere), or `anchor` when given: a File popup's
// Show Diff hands on its own.
export function openDiffPopup(view, props, { anchor } = {}) {
  return openOverlay(popupOverlay(view, props, { anchor: anchor === undefined ? focusedPane() : anchor, lang: openingLang(props.lang) }));
}

const focusedPane = () => anchorPane({ focused: focused(), panes: panes() });

// canOpenBeside() → whether openBeside has a pane to open beside now.
export const canOpenBeside = () => Boolean(focusedPane());

// openFilePopup(props): the File popup (view-file-popup.js) of { root, on, path, diff }, over
// the window, as openDiffPopup opens a Diff popup.
export const openFilePopup = (props) => openDiffPopup("file-popup", props);

// openBeside(view, props, name) → whether it opened: the screen `view` with `props` in a pane
// right of the pane that has the focus, named `name`, where a popup's Keep Beside puts it
// (diff-popup.js besideSplit), with no popup first. False when no pane has the focus (the
// focus is on a layout block's terminal, or nowhere). Throws when Herdr refuses the split.
export function openBeside(view, props, name) {
  const all = panes();
  const split = besideSplit({ ...props, view, anchor: anchorPane({ focused: focused(), panes: all }) }, all);
  if (!split) return false;
  splitPane(split, name);
  return true;
}

const MENU_ROW = 28, MENU_PAD = 5, MENU_RULE = 9;
// The open menu's rows that settled after it opened: { key, states } (openMenu's live). A
// shared value, not an event: the answer may come before the menu's copy has started.
export const MENU_ROWS = sharedKey("menu-rows");

// A popup menu. Resolves with the chosen item's `value`, or null when it's dismissed.
// items: [{ label, value, disabled?, hint?, title?, rule?, checked? }] (`hint`: dim text on
// the right, `title`: a tooltip, `rule`: a line above the item, `checked`: true or false
// for an item that can be on; the menu then keeps a check slot before such items' labels
// and ticks the ones that are true, see view-menu.js). Items go through overlay
// props, so they are plain JSON: no functions. `bus` is the opening copy's (`this.bus` on
// a screen, `host.bus` in a part of the Log panel). Await it inside cx.spawn:
//   cx.spawn(async (cx) => { const v = await openMenu(this.bus, items); if (v) …; cx.notify(); });
// at: where the menu's top left goes, { x, y } in window coordinates (a mouse event's
// `position`). Without it the popup opens where Herdr last saw the pointer, which for a
// press inside a dialog is somewhere outside the dialog: a dialog passes `at`.
// lang: the menu's language, as for openDialog (pass `lang: this.lang`). Labels are the
// opener's to word; the menu screen draws them as given.
// width: the narrowest the menu is. It widens to its longest label (ui-size.js menuWidth),
// so a label with a long branch name still shows what it does.
// live(update): for a menu that opens before all it shows is known. Called once the menu is
// open; update(rows) sets each row's `disabled` and `title` (the same rows in the same order).
export function openMenu(bus, items, { width = 220, at, lang, live } = {}) {
  // Unique among all copies: every opener sees every answer and takes the one with its key.
  const key = `menu-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const height = MENU_PAD * 2 + items.length * MENU_ROW + items.filter((it, i) => it.rule && i > 0).length * MENU_RULE;
  const answer = bus.wait(key);
  menuShown(key, true);
  answer.then(() => menuShown(key, false), () => menuShown(key, false));
  const spot = at && Number.isFinite(at.x) && Number.isFinite(at.y) ? { x: at.x, y: at.y } : undefined;
  openOverlay({ mod: MOD, kind: "popup", width: menuWidth(items, { min: width }), height, ...(spot ? { at: spot } : {}), props: { view: "menu", key, items, lang: openingLang(lang) } });
  if (live) {
    let open = true;
    const closed = () => { open = false; if (shared(MENU_ROWS)?.key === key) setShared(MENU_ROWS, null); };
    answer.then(closed, closed);
    live((rows) => { if (open) setShared(MENU_ROWS, { key, states: rows.map((r) => ({ disabled: Boolean(r.disabled), title: r.title ?? null })) }); });
  }
  return answer;
}

// True when the repository opted in to script commands that change it:
//   git config --local gittools.scripted true
// A `git-tools.<command>` reaches every shown copy, the side panels on the person's own
// repositories included, so the commands that write only run where this says yes (or in
// a copy opened on a chosen folder, which the screen checks itself).
export async function scriptedRepo(git, root) {
  if (!git || !root) return false;
  const r = await git.read(root, ["config", "--local", "--type=bool", "--get", "gittools.scripted"]);
  return r.ok && r.out.trim() === "true";
}

// Called by the menu screen (in the popup's copy, with that copy's `bus`): once with the
// pick, and with null when it closes unanswered. The first call for a key counts. The
// answer travels like any event and settles only in the opener's own pump, so what the
// pick starts there (git, a dialog) is the opener's work and outlives the popup.
export function answerMenu(bus, key, value) {
  bus.answer(key, value);
}

// check: the check slot's width, gap: the row's gap; ui-size.js menuWidth counts the same.
export const menuMetrics = { row: MENU_ROW, pad: MENU_PAD, rule: MENU_RULE, check: MENU_CHECK, gap: MENU_GAP };

// The menus openMenu has open, by key. Module state, so shared by every copy of this
// source: while any is open, no screen draws a tooltip. The pointer is still resting on
// the element that opened the menu, and its tooltip would sit over the menu's first items
// (Herdr has no call that hides a tooltip; leaving it off the element does).
const openMenus = new Set();
// The count goes in a shared value too: setting it redraws every copy, so the opener
// drops its tooltip as the menu opens and gets it back once it closes.
const MENUS = sharedKey("menus");
function menuShown(key, open) {
  if (open) openMenus.add(key);
  else openMenus.delete(key);
  if (shared(MENUS) !== openMenus.size) setShared(MENUS, openMenus.size);
}

// tip(el, text, id) → el with the tooltip `text`, unless a menu is open or text is empty.
// Screens attach every tooltip with it (ui-ids.test.mjs); the menu screens draw their own.
// Herdr builds a tooltip once, when the pointer comes to rest, and keeps it while the
// element stays the same one: a text that changes under a resting pointer (Commit turning
// back from Amend Commit, Push naming another branch) would stay as it was. Pass the
// element's own `id` where the text can change: the element is then named after its text
// too, so a new text is a new element, and its tooltip is built again.
export function tip(el, text, id) {
  if (!text || openMenus.size) return el;
  return (id ? el.id(`${id}~${textKey(text)}`) : el).tooltip(text);
}

// A short name for a text (FNV-1a), to tell one tooltip text from another in an id.
function textKey(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

// ---- small parts

const stop = (_e, cx) => cx.stop_propagation();

// The card a panel draws itself as, like the shipped Files and Changes panels.
// bare: no rounded corners and no border, for a block the layout gives `bare: true` (the
// layout's card around it has both, layout.mjs). Its background stays: the corners cut it.
export function panelFrame(id, t, { bare = false } = {}) {
  return v_flex().id(id).size_full().min_w(0).min_h(0).overflow_hidden()
    .when(!bare, (el) => el.rounded(10).border_1().border_color(t.border))
    .bg(t.background).text_color(t.foreground).text_size(13);
}

// The strip of icon buttons on top of a panel. Children: iconButton()s, a title, spacer().
// A toolbar's side padding and the gap between its children, and an iconButton's default
// size: a screen that shares a toolbar's width out counts with these.
export const TOOLBAR_PAD = 6, TOOLBAR_GAP = 2, ICON_BUTTON = 24;

export function toolbar(t) {
  return h_flex().h(34).flex_none().w_full().min_w(0).px(TOOLBAR_PAD).gap(TOOLBAR_GAP).items_center().border_b(1).border_color(t.border);
}

export const spacer = () => div().flex_1().min_w(0);

// A list row: fixed height, indented by depth, selected or hoverable. Add children and
// handlers to it. Give every row a unique id.
export function row(id, t, { selected = false, depth = 0, height = ROW } = {}) {
  return h_flex().id(id).h(height).w_full().min_w(0).flex_none().items_center().gap(6).pl(8 + depth * 16).pr(8)
    .when(selected, (el) => el.bg(t.selected))
    .when(!selected, (el) => el.hover((s) => s.bg(t.hover)));
}

// ---- file and folder icons (icon-theme.js)

// darkColor(color): see icon-theme.js, where it is tested without the host.
export { darkColor };

// True when the icons are drawn on a dark background, so the theme's _dark variants show.
// Judged from the color the rows are painted on (`background`, default: the theme's
// background, which panelFrame paints), never from the appearance setting: what decides
// whether an icon shows is the paint under it, and the two can disagree. Read it once per
// render and pass it to fileGlyph: a change of theme redraws every copy, so the icons follow.
export const darkLook = (background = theme().background) => darkColor(background) ?? settings()?.dark === true;

// A file row's icon in the theme's own colors. `path` is the repository-relative path, so
// rules that look at folders ("tests/a.ts") match too. The lookup remembers every path:
// only the first draw of a path runs the theme's rules, later draws are a table read.
export function fileGlyph(path, { dark = false, size = 14 } = {}) {
  return image(fileIcon(path, { dark })).size(size).flex_none();
}

// A folder row's icon. `name` may be a compact row's joined folders ("src/app"): the last
// folder picks the icon. `open`: the row is expanded. Folder icons have no dark variant.
export function folderGlyph(name, { open = false, size = 14 } = {}) {
  return image(folderIcon(name.slice(name.lastIndexOf("/") + 1), { open })).size(size).flex_none();
}

// A named icon (ui-icons.js) as an element: in the file's colors, or its shape in the
// surrounding text color for the gray ones and for `disabled` (one gray, like a turned-off
// button). `dark`: the background is dark, so a _dark file shows where there is one; pass
// darkLook() of what the icon sits on.
export function uiGlyph(name, { dark = false, disabled = false, size = ICON } = {}) {
  const { path, tint } = iconDraw(name, { dark, disabled });
  return (tint ? svg(path) : image(path)).size(size).flex_none();
}

// A square toolbar button drawing a named icon (ui-icons.js) at 16 pixels. The press stops
// here so a row or a draggable bar underneath doesn't also get it. The button sits on the
// panel's background (t.background), which picks the dark files.
// inert: drawn as on, but without the hand, the hover or presses: a button in a faded row
// (faded), whose cover stops presses but not hovers.
export function iconButton(id, name, t, { title, disabled = false, active = false, busy = false, size = ICON_BUTTON, inert = false, onClick } = {}) {
  let el = div().id(id).size(size).flex_none().flex().items_center().justify_center().rounded(5)
    .text_color(disabled ? t.dim : active ? t.foreground : t.muted)
    .when(active, (el) => el.bg(t.selected))
    .when(disabled, (el) => el.opacity(0.5))
    .child(busy ? svg(icon("spinner")).size(15).spin(900) : uiGlyph(name, { dark: darkLook(t.background), disabled, size: Math.min(ICON, size - 2) }));
  el = tip(el, title, id);
  if (disabled || inert) return el;
  return el.cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
    .on_mouse_down("left", stop)
    .on_click((e, cx) => { cx.stop_propagation(); onClick?.(e, cx); });
}

// state: true | false | "all" | "some" | "none". Three states for folders and groups.
export function checkbox(id, state, t, { disabled = false, onClick } = {}) {
  const s = state === true ? "all" : state === false ? "none" : state;
  let el = div().id(id).size(14).flex_none().flex().items_center().justify_center().rounded(3).border_1()
    .border_color(s === "none" ? t.input : t.accent)
    .when(s !== "none", (el) => el.bg(t.accent))
    .when(disabled, (el) => el.opacity(0.5))
    .when(s !== "none", (el) => el.child(svg(icon(s === "all" ? "checkbox-all" : "checkbox-some")).size(11).text_color(t.accent_foreground)));
  if (disabled) return el;
  return el.cursor_pointer().on_mouse_down("left", stop)
    .on_click((e, cx) => { cx.stop_propagation(); onClick?.(e, cx); });
}

// A text button for dialogs and forms. kind: "primary" | "plain".
export function button(id, label, t, { kind = "plain", disabled = false, busy = false, title, onClick } = {}) {
  const primary = kind === "primary";
  let el = h_flex().id(id).h(28).px(14).gap(6).flex_none().items_center().rounded(6).border_1().text_size(12.5)
    .border_color(primary && !disabled ? t.solid : t.input)
    .bg(primary && !disabled ? t.solid : t.raised)
    .text_color(disabled ? t.dim : primary ? t.solid_foreground : t.foreground)
    .when(busy, (el) => el.child(svg(icon("spinner")).size(12).spin(900)))
    .child(label);
  el = tip(el, title, id);
  if (disabled || busy) return el;
  return el.cursor_pointer().hover((s) => s.opacity(0.88))
    .on_mouse_down("left", stop)
    .on_click((e, cx) => { cx.stop_propagation(); onClick?.(e, cx); });
}

// progressBar(id, t, { label, title, state }) → the strip at the bottom of a panel while
// a git write runs there: the write's name ("Updating…") over a bar that slides back and
// forth, since how long a fetch or a pull takes isn't known. title: the tooltip (the
// whole sentence when the name is cut). state: an object the screen keeps ({}), where the
// strip remembers its measured width; the slide runs natively, render isn't called for it.
const SLIDE = 1600;
export function progressBar(id, t, { label, title, state }) {
  const width = state?.width ?? 240, piece = Math.max(40, Math.round(width * 0.3));
  return v_flex().id(id).flex_none().w_full().min_w(0).px(10).pt(6).pb(8).gap(5).border_t(1).border_color(t.border)
    .when(Boolean(label), (el) => el.child(div().id(`${id}-label`).w_full().min_w(0).truncate().text_size(12).text_color(t.foreground)
      .map((el) => tip(el, title, `${id}-label`)).child(label ?? "")))
    .child(div().id(`${id}-track`).relative().w_full().h(4).rounded(2).bg(t.border).overflow_hidden()
      .on_size_change((size, cx) => {
        if (!state || size.width === state.width) return;
        state.width = size.width;
        cx.notify();
      })
      .child(div().absolute().top(0).h(4).w(piece).rounded(2).bg(t.accent)
        .loop("left", { from: 0, to: Math.max(0, width - piece), period: SLIDE })));
}

// faded(id, el) → `el` drawn before its screen has found the repository it would act on:
// at half opacity, under a cover (element id `id`) that stops left and right presses, so
// nothing in it acts on no repository or on the one left. The cover doesn't stop hovers:
// draw `el` without its tooltips, hands and hover looks (iconButton's `inert`). Nor keys:
// an Input in `el` keeps the keyboard it has, and a Tab can still reach it, so draw its
// text instead (heldText). Size the returned element as `el` would be sized.
export function faded(id, el) {
  return div().relative().child(el.opacity(0.5))
    .child(div().id(id).absolute().inset_0().on_mouse_down("left", stop).on_mouse_down("right", stop));
}

// heldText(value, placeholder, t, size) → an input's text as plain text, for a field drawn
// faded: no caret, no keys, so its change and submit don't fire. The placeholder when
// `value` is empty, as the Input draws it.
export function heldText(value, placeholder, t, size) {
  return div().flex_1().min_w(0).truncate().text_size(size).text_color(value ? t.foreground : t.muted).child(value || placeholder);
}

// shownText(text, tr?) → git's words as a screen draws them: a URL's credentials hidden and
// a long text cut to SHOWN_CHARS first (shared-text.js shownText), the gap worded in tr.
export const shownText = (text, tr) => shownWithin(text, (n) => omittedText(n, tr));
// shownUrl(url, tr?) → a URL given whole (a remote's) as shownText shows git's words, a quote
// in it read as the URL's own (shared-text.js shownUrl).
export const shownUrl = (url, tr) => shownUrlWithin(url, (n) => omittedText(n, tr));

// What scrollText and notice draw of `said`: a prepared failure's shown words (failure), or a
// string as shownText shows it. A string is the screen's own words or a read's failure,
// short; one that is long is cut before it is hidden, so it costs a render no more than
// SHOWN_CHARS does.
const drawn = (said) => (said && typeof said === "object" ? said.shown : shownText(said));

// Centered words for an empty, loading or not-a-repository state, or a read's failure (git's
// words, shown as scrollText shows them). t: the theme.
// "Loading…" is the shared loading word: it comes out in the screen's language whichever
// way the screen spells it (the English word or t("ui.loading")).
export function notice(text, t, { busy = false } = {}) {
  const said = text === "Loading…" ? words()("ui.loading") : text;
  return h_flex().size_full().min_h(0).items_center().justify_center().gap(8).p(16).text_color(t.dim)
    .when(busy, (el) => el.child(svg(icon("spinner")).size(14).flex_none().spin(900)))
    .child(div().min_w(0).child(drawn(said)));
}

// skeleton(t, specs, size) → faint rows in place of a list still being read: the screen's
// description of its rows (skeleton.js), or none for the plain shape.
// size: a skeletonSize(id) the screen keeps, one per list, where the list remembers its
// column's measured height, so it draws just the rows the column shows; the list redraws
// only when a new height changes the row count. Keep it in a field of the screen's own,
// never one main.js sets (this.wait is the copy's clock): anything else is an error here.
// Left out for a list of fixed rows (nothing to measure): a size watch makes its element
// a press target, which on the VCS widget's block would stop the window drag.
// The whole list pulses as one element, natively (no redraws), in the theme's muted text
// color kept faint, which shows on light and dark surfaces alike.
export { skeletonSize };
const PULSE = 1200;
export function skeleton(t, specs, size) {
  checkSize(size);
  const measured = Boolean(size) && skeletonFills(specs);
  return v_flex().size_full().min_w(0).min_h(0).overflow_hidden()
    .when(measured, (el) => el.id(size.id).on_size_change((box, cx) => {
      const before = skeletonCount(specs, size.height ?? SKELETON_HEIGHT);
      size.height = box.height;
      if (skeletonCount(specs, box.height) !== before) cx.notify();
    }))
    .loop("opacity", { from: 0.22, to: 0.45, period: PULSE })
    .children(skeletonRows(specs, { height: (measured && size.height) || SKELETON_HEIGHT })
      .map((r) => h_flex().flex_none().w_full().min_w(0).h(r.height).items_center().gap(r.gap).pl(r.left).pr(r.right)
        .children(r.pieces.map((p) => skeletonPiece(p, t)))));
}

function skeletonPiece(p, t) {
  let cell = div().flex().items_center().overflow_hidden()
    .map((el) => (p.grow ? el.flex_1().min_w(0) : p.shrink ? el.w(p.width).min_w(0) : el.w(p.width).flex_none()))
    .when(Boolean(p.room), (el) => el.pr(p.room))
    .when(p.center, (el) => el.justify_center());
  if (!p.shape) return cell;
  const s = p.shape, round = s.kind === "dot" ? s.width / 2 : s.kind === "box" ? 3 : s.height / 2;
  // A fixed-width bar longer than its cell is cut at the cell's content edge (max_w_full),
  // so a long bar keeps its room empty: overflow_hidden alone cuts at the padding's outer
  // edge, and the bar would run through the room into what follows.
  const shape = s.width === null ? div().w_full() : div().flex_none().w(s.width).max_w_full();
  return cell.child(shape.h(s.height).rounded(round).bg(t.muted));
}

// tr: a t (i18n.js), for a call outside the screen's own (see speakAs). gone: the folder
// itself isn't there (git-root.js repoRoot's gone).
export const notRepository = (folder, tr, { gone = false } = {}) => words(tr)(gone ? "ui.folderGone" : "ui.notRepository", { folder: folder || words(tr)("ui.thisFolder") });

// Text that is as tall as it needs, up to maxHeight, and scrolls past that: git's words in
// an error strip or a dialog, a prepared failure (failure) or a string (see drawn). The
// area that scrolls is a plain overflow_y_scroll()
// with its bar laid over it: overflow_y_scrollbar() wraps its element, and the area inside
// the wrapper, given only a maximum height, grows with its text and has nothing to scroll.
export function scrollText(id, text, t, { maxHeight, color } = {}) {
  return div().relative().w_full().min_w(0)
    .child(div().id(id).w_full().max_h(maxHeight).overflow_y_scroll().text_size(12).text_color(color ?? t.ansi1).child(drawn(text)))
    .child(Scrollbar.vertical(id).absolute().inset_0());
}

// showConsole(tr): Git Console and the strip's View in Console. In the git-tools layout the
// Git panel shows with the console in front (git-panel.js showSteps). Elsewhere (another
// layout, an older git-tools one) the shown space's console tab is picked, or one opened:
// one console per space, and a tab named Console | 콘솔 whose only pane is ours counts as
// it, since a tab doesn't tell which screen its pane shows. tr: the t to name a new tab in.
// The console brought forward is sent CONSOLE_END, naming it (the panel's in this window, by
// the window's active space, or the tab picked: git-panel.js consoleEndFor): it shows the whole log again, a Clear All on it let
// go of, read again and at its end, where the newest command is, even if it was scrolled up.
// The other consoles stay as they were. A console just opened shows its end anyway; it is
// opened as newTab opens every tab, with a claim, so after a restart its screen still finds
// its pane, and so its tab, when Herdr doesn't give the pane (focus-repo.js registerTab).
const CONSOLE_NAMES = new Set([consoleEn["console.title"], consoleKo["console.title"]]);
export const CONSOLE_END = "console-end";
export function showConsole(tr) {
  const steps = showSteps(layout(), "console");
  if (steps) {
    for (const s of steps) run(s.name, s.args);
    broadcast({ type: CONSOLE_END, panel: true, space: activeSpaceId() });
    return;
  }
  const space = spaces().find((s) => s.active);
  const ours = new Set(panes().filter((p) => p.mod === MOD).map((p) => p.tab));
  const found = space?.tabs?.find((tab) => tab.panes === 1 && ours.has(tab.id) && CONSOLE_NAMES.has(tab.name));
  if (found) { run("tab.select", { id: found.id }); broadcast({ type: CONSOLE_END, tab: found.id }); }
  else newTab(words(tr)("console.title"), { view: "console" });
}

// git's own words under a panel or inside a dialog, with a way to dismiss them.
// What was read before stays on screen above it. "View in Console" opens the Git
// console, where a failed write's whole command and output are kept, and shows only
// when the strip's failure says the console has it (failure: told once, where it came in,
// by the copy that ran git): it records no READ reads, so such a read's failure, a check
// made before git ran or the Files panel's own error would open it on older, unrelated
// lines. said: a prepared failure, or a string (the screen's own words, a read's failure),
// which has no link; scrollText draws either.
//   fit: as tall as its words, however narrow (for words known to be short): no height cap
//   and nothing to scroll. Without it the words scroll past 108px (git's output can be long).
export function errorStrip(id, said, t, onDismiss, { fit = false } = {}) {
  return h_flex().id(id).w_full().flex_none().when(!fit, (el) => el.max_h(120)).gap(8).px(10).py(6).items_start().border_t(1).border_color(t.border).bg(t.raised)
    .child(div().flex_1().min_w(0).child(fit ? div().w_full().min_w(0).text_size(12).text_color(t.ansi1).child(drawn(said)) : scrollText(`${id}-text`, said, t, { maxHeight: 108 })))
    .when(said?.inConsole === true, (el) => el.child(div().id(`${id}-console`).flex_none().text_size(12).text_color(t.accent).cursor_pointer().hover((s) => s.underline())
      .on_mouse_down("left", stop)
      .on_click((_e, cx) => { cx.stop_propagation(); showConsole(); })
      .child(words()("vcs-ops.viewInConsole"))))
    .when(Boolean(onDismiss), (el) => el.child(iconButton(`${id}-close`, "x", t, { title: words()("ui.dismiss"), size: 20, onClick: onDismiss })));
}

// notify(n, tr): Herdr's notification, its title and body as a screen shows git's words (a
// URL's credentials hidden, shared-text.js shownNote); a failure prepared already (failure)
// goes as its shown words. tr: the t its words were made in, for
// the gap's line: a notification after an await is made outside the screen's speakAs, where
// words() is English. The mod's screens notify through here: the lint stops an import of
// Herdr's notify anywhere else.
export function notify(n, tr) { herdrNotify(shownNote(n, (count) => omittedText(count, tr))); }

// noteBar(id, text, t, { action, onDismiss }): a one-line notice where the error strip
// goes (under a panel's body), in the ordinary text color: something that went right
// and can be taken back ("Rolled back 3 files." with Restore…). t: the theme.
//   action: { label, onClick(e, cx), busy?, disabled?, title? }: one button after the text.
//   onDismiss(e, cx): the x at the end; without it there is none.
// The screen keeps whether it shows (and drops it on the next write or a repository
// change); this only draws it.
export function noteBar(id, text, t, { action, onDismiss } = {}) {
  return h_flex().id(id).w_full().flex_none().gap(8).px(10).py(5).items_center().border_t(1).border_color(t.border).bg(t.raised).text_size(12.5)
    .child(div().flex_1().min_w(0).text_color(t.foreground).child(text))
    .when(Boolean(action), (el) => el.child(button(`${id}-action`, action.label, t, { busy: action.busy, disabled: action.disabled, title: action.title, onClick: action.onClick })))
    .when(Boolean(onDismiss), (el) => el.child(iconButton(`${id}-close`, "x", t, { title: words()("ui.dismiss"), size: 20, onClick: onDismiss })));
}

// The frame of a dialog: title and close, the body, the buttons. Esc is the screen's
// own to handle (track_focus + on_key_down on the element this returns).
//
// openDialog opens every dialog without Herdr's frame, and this draws it: a dialog's
// overlay keeps the height it was opened with, so with Herdr's frame a form shorter than
// that showed empty space under its buttons. A form's card is as tall as what it holds,
// centered in the overlay's room (the room around it is see-through and, the dialog
// being modal, takes no click). A dialog built around a list fills the room
// (ui-size.js dialogFills); the Merge Revisions dialog's questions ("mr-…") sit in a
// card of their own and draw no second one. `width` narrows a form's card: a question
// drawn over a larger dialog (its room is that dialog's whole overlay).
export function dialogFrame(id, title, t, { body, footer = [], note, onClose, width } = {}) {
  const fills = dialogFills(id), inner = String(id).startsWith("mr-");
  const frame = v_flex().id(id).min_h(0).when(width == null, (el) => el.w_full()).when(width != null, (el) => el.w(width).max_w_full()).bg(t.popover).text_color(t.foreground).text_size(13)
    .when(fills, (el) => el.h_full())
    .when(!inner, (el) => el.rounded(10).border_1().border_color(t.border).shadow_lg().overflow_hidden())
    .child(h_flex().h(40).flex_none().px(14).gap(8).items_center().border_b(1).border_color(t.border)
      .child(div().flex_1().min_w(0).truncate().font_semibold().child(title))
      .child(iconButton(`${id}-close`, "x", t, { title: words()("ui.close"), onClick: onClose ?? (() => {}) })))
    .child(fills ? div().flex_1().min_h(0).child(body) : div().w_full().flex_none().child(body))
    .child(h_flex().flex_none().px(14).py(10).gap(8).items_center().border_t(1).border_color(t.border)
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(note ?? ""))
      .children(footer));
  if (fills) return frame;
  return v_flex().id(`${id}-room`).size_full().min_h(0).items_center().justify_center().child(frame);
}

export const close = (overlay) => { if (overlay) closeOverlay(overlay); };

// takeEscape(el, onEscape) → el, taking Herdr's Esc for an inner menu or card. Herdr's Esc
// is its `overlay.close` action, bound to escape over an overlay: it comes before any
// on_key_down and closes the whole dialog or popup. An element on the keyboard's path that
// answers the action keeps the overlay open, as Herdr's own Settings does while its font
// list is open. Put it on the element that holds the keyboard, only while the inner part
// is open; onEscape(cx) closes that part.
export function takeEscape(el, onEscape) {
  return el.on_action("overlay.close", (_e, cx) => { cx.stop_propagation(); onEscape(cx); cx.notify(); });
}

// A framed multi-line text box around a TextareaState (make the state once, in init:
// TextareaState.new({ placeholder, rows })). The height comes from `rows` or .h().
export function textBox(id, state, t, { focused = false } = {}) {
  return div().id(id).w_full().min_w(0).px(8).py(6).rounded(6).border_1().border_color(focused ? t.accent : t.input).bg(t.background)
    .cursor_text().on_mouse_down("left", stop)
    .child(Textarea.new(state).w_full().text_size(13).text_color(t.foreground));
}

// ---- drawing lines

// A stroked path over its parent (which must be .relative()). `draw` gets a path builder
// and returns it: (p) => p.move_to(8, 0).line_to(8, 24). Coordinates are px inside the
// parent's box, or "50%" strings. This is how the commit graph draws its lanes.
export function strokePath(draw, color, width = 1.5) {
  return window.paint_path(draw(PathBuilder.stroke(width)).build(), color).absolute().top(0).left(0).size_full();
}

// ---- the windowed list

// A list that draws only the rows in view, with its own wheel handling and scroll
// thumb. Rows are ordinary elements, so a row can hold a checkbox, a chevron and its
// own click and right-click handlers (the virtual list can't).
// Keep one per list on the screen (not made in render):
//   this.list = new WindowedList("changes");
//   this.list.render(rows.length, (i) => rowFor(rows[i]), t)
// Every row must be `rowHeight` tall. Moving the selection: list.reveal(index, count).
// list.onWheel = (rows, cx) => …: called from the wheel handler for each whole row of
// wheel input, whether or not the list moved (rows > 0: down).
export class WindowedList {
  constructor(id, { rowHeight = ROW } = {}) {
    this.id = id;
    this.rowHeight = rowHeight;
    this.top = 0; // index of the first row drawn
    // Times scrollTo moved the list: wheel, thumb, reveal and scrollBy all go through it.
    // Setting top directly does not count. An owner compares it to tell a scroll since.
    this.moves = 0;
    this.fit = 1; // whole rows that fit
    this.height = 0;
    this.wheel = 0;
    this.drag = null;
  }

  limit(count) { return Math.max(0, count - this.fit); }

  scrollTo(top, count) {
    const next = Math.max(0, Math.min(Math.round(top), this.limit(count)));
    const moved = next !== this.top;
    this.top = next;
    if (moved) this.moves++;
    return moved;
  }

  scrollBy(rows, count) { return this.scrollTo(this.top + rows, count); }

  // Scrolls just enough to show a row (for arrow keys).
  reveal(index, count) {
    if (index < 0) return false;
    if (index < this.top) return this.scrollTo(index, count);
    if (index >= this.top + this.fit) return this.scrollTo(index - this.fit + 1, count);
    return false;
  }

  // Rows drawn from top: the whole ones that fit and one more, which fills the part-row gap
  // at the bottom (the box clips it).
  shown(count) { return Math.max(0, Math.min(count - this.top, this.fit + 1)); }

  // Rows in view from top, however many rows there are: the whole ones that fit, and the one
  // drawn in part below them when the height leaves part of a row (shown draws it either
  // way, clipped to nothing when the rows fit exactly). visible and want both count by it.
  inView() { return this.fit + (this.height > this.fit * this.rowHeight ? 1 : 0); }

  // Rows in view from top, of `count` rows.
  visible(count) { return Math.max(0, Math.min(count - this.top, this.inView())); }

  // Rows from the first the list wants held: those in view (the one in part too) and `margin`
  // below them. An owner that reads its rows again to this many lands where nearEnd is still
  // false.
  want(margin) { return this.top + this.inView() + margin; }

  // True when fewer rows are held than want(margin): the last rows are near, time to read the
  // next batch.
  nearEnd(count, margin = 50) { return count < this.want(margin); }

  render(count, renderRow, t) {
    const h = this.rowHeight;
    this.top = Math.max(0, Math.min(this.top, this.limit(count)));
    const shown = this.shown(count);
    const rows = [];
    for (let i = 0; i < shown; i++) rows.push(renderRow(this.top + i));
    const scrolls = count > this.fit && this.height > 0;
    const thumb = scrolls ? Math.max(24, (this.height * this.fit) / count) : 0;
    const travel = Math.max(1, this.height - thumb), limit = Math.max(1, this.limit(count));
    return div().id(this.id).relative().size_full().min_h(0).overflow_hidden()
      .on_size_change((size, cx) => {
        const fit = Math.max(1, Math.floor(size.height / h));
        if (fit === this.fit && size.height === this.height) return;
        this.fit = fit; this.height = size.height;
        cx.notify();
      })
      .on_scroll_wheel((e, cx) => {
        // Pixels from touchpads and wheels alike; rows move once a full row has built up.
        this.wheel -= e.delta.y;
        const steps = Math.trunc(this.wheel / h);
        if (!steps) return;
        this.wheel -= steps * h;
        if (this.scrollBy(steps, count)) cx.notify();
        // Told even when the list can't move (at its end): the owner may read on.
        this.onWheel?.(steps, cx);
      })
      // The thumb is dragged from the whole list's box: moves only arrive while hovered,
      // and a release outside the box never arrives. A move event doesn't say whether the
      // button is still down, so the drag ends at the release here or at the next press
      // anywhere (in the box but off the thumb, or outside it).
      .on_mouse_move((e, cx) => {
        if (!this.drag) return;
        if (this.scrollTo(this.drag.top + ((e.position.y - this.drag.y) * limit) / travel, count)) cx.notify();
      })
      .on_mouse_up("left", (_e, cx) => { if (this.drag) { this.drag = null; cx.notify(); } })
      .on_mouse_down("left", (_e, cx) => { if (this.drag) { this.drag = null; cx.notify(); } })
      .on_mouse_down_out((_e, cx) => { if (this.drag) { this.drag = null; cx.notify(); } })
      .child(v_flex().w_full().children(rows))
      .when(scrolls, (el) => el.child(
        div().id(`${this.id}-thumb`).absolute().right(1).w(6).rounded(3).h(thumb).top((travel * this.top) / limit)
          .bg(this.drag ? t.muted : t.border).hover((s) => s.bg(t.muted))
          .on_mouse_down("left", (e, cx) => { cx.stop_propagation(); this.drag = { y: e.position.y, top: this.top }; cx.notify(); })));
  }
}
