// Sizes and places the screens work out before they draw: how wide a popup menu must be
// for its labels, which of the Log panel's filter buttons fit in its toolbar beside the VCS
// widget there, and where the VCS widget's popup and a branch row's menu go.
// No `herdr` import: node tests it (ui-size.test.mjs).
//
// A popup overlay gets its width when it opens and can't measure its text first, so the
// width comes from an estimate of the text. It errs wide: a menu a little wider than its
// longest label reads fine, one a little narrower cuts the label's end, which is the part
// that names the action ("…에 리베이스").

// Hangul, CJK and full-width forms: one em each.
const WIDE = /[ᄀ-ᇿ⺀-鿿가-힯豈-﫿＀-￯]/;
const NARROW = new Set("iljt.,:;'|!()[]{} `fIr");
const BROAD = new Set("mwMW@%");

// textWidth(text, size) → about how many px `text` takes at font size `size`.
export function textWidth(text, size) {
  let em = 0;
  for (const ch of String(text ?? "")) {
    if (WIDE.test(ch)) em += 1;
    else if (ch.charCodeAt(0) > 0x7f) em += 0.9;
    else if (NARROW.has(ch)) em += 0.34;
    else if (BROAD.has(ch)) em += 0.86;
    else if (ch >= "A" && ch <= "Z") em += 0.7;
    else em += 0.6;
  }
  return em * size;
}

// The menu screen's (view-menu.js) row: the menu's padding on both sides, the row's own,
// and a little room so an estimate short by a few px still fits. MENU_GAP is the row's gap,
// both before a hint and after the check slot. MENU_CHECK is the check slot's width, the
// commit panel's checkbox's, so a menu's tick sits like the commit panel's.
export const MENU_TEXT = 12.8, HINT_TEXT = 11, MENU_GAP = 9, MENU_CHECK = 14;
const MENU_SIDES = 2 * 5 + 2 * 8 + 12;

// A menu has a check slot when any item says `checked` (true or false). In such a menu every
// item with `checked` gets the slot, ticked or empty, so their labels start in one place;
// an item without it (a group name) starts at the row's left edge.
export const menuChecks = (items) => (items ?? []).some((it) => typeof it?.checked === "boolean");

// menuStates(items, states, at) → { items, at }: the menu's rows with each row's on or off
// and tooltip from `states` ([{ disabled, title }], one per row; another number of rows
// changes nothing). at: the row the keyboard is on, moved to the first row that is on when
// it went off (-1: none is).
export function menuStates(items, states, at) {
  if (states?.length !== items.length) return { items, at };
  const next = items.map((it, i) => {
    const { title: _title, ...rest } = it;
    return { ...rest, disabled: Boolean(states[i].disabled), ...(states[i].title ? { title: states[i].title } : {}) };
  });
  return { items: next, at: next[at] && !next[at].disabled ? at : next.findIndex((it) => !it.disabled) };
}

// menuWidth(items, { min, max }) → the menu's width in whole px: the longest row's need
// ([{ label, hint?, checked? }]), at least `min` and at most `max` (past it the label is cut).
export function menuWidth(items, { min = 220, max = 560 } = {}) {
  let need = 0;
  const checks = menuChecks(items);
  for (const it of items ?? []) {
    const hint = it?.hint ? MENU_GAP + textWidth(it.hint, HINT_TEXT) : 0;
    const slot = checks && typeof it?.checked === "boolean" ? MENU_CHECK + MENU_GAP : 0;
    need = Math.max(need, slot + textWidth(it?.label ?? "", MENU_TEXT) + hint);
  }
  return Math.ceil(Math.min(max, Math.max(min, need + MENU_SIDES)));
}

// The Log panel's filter buttons, which log-filters.js draws with these px: 12px text, `left`
// padding, `gap` between their parts, the `arrow` of an unset one and the `right` padding
// after it, a set one's `rightSet` padding and the `clear` x beside it, and the name or value
// cut at `cut` (`cutNarrow` in a narrow list).
export const CHIP = { text: 12, left: 7, gap: 3, arrow: 16, right: 5, rightSet: 4, clear: 18, cut: 150, cutNarrow: 84 };

// chipWidth(label, value, narrow) → about how many px a filter button takes, the x beside a
// set one included: unset, its name and the arrow; set, "Label:" (not in a narrow list) and
// the value. Estimated as menuWidth does, erring wide.
export function chipWidth(label, value, narrow) {
  const cut = narrow ? CHIP.cutNarrow : CHIP.cut;
  if (!value) return CHIP.left + Math.min(textWidth(label, CHIP.text), cut) + CHIP.gap + CHIP.arrow + CHIP.right;
  const named = narrow ? 0 : textWidth(`${label}:`, CHIP.text) + CHIP.gap;
  return CHIP.left + named + Math.min(textWidth(value, CHIP.text), cut) + CHIP.rightSet + CHIP.clear;
}

// foldFilters(room, { keep, least, chips, gap, more, tail, box }) → { shown, least, toggles,
// tail }: how many of the filter buttons stay in a filter row `room` px wide, the search
// box's least width there, and whether its toggles and the tail stay in the row. The row is
// the search box, the buttons (`chips`, their widths in order), then `tail` px (what follows
// them, its gap included). All stay when they fit beside a search box `keep` px wide. Else a
// `more` px button joins them and the first ones that still fit stay: the rest fold behind
// that button, from the last. With every one folded, the search box takes what the button and
// the tail leave; its input keeps `box.input` px beside its other parts (`box.bare` px) and
// its toggles (`box.toggles` px): with less, the toggles move behind the button, then the
// tail. Less still, the search box gives up its input's px before the button leaves the row.
export function foldFilters(room, { keep, least, chips, gap, more, tail = 0, box }) {
  const all = chips.reduce((sum, w) => sum + gap + w, 0);
  if (keep + all + tail <= room) return { shown: chips.length, least, toggles: true, tail: tail > 0 };
  let used = keep + gap + more + tail, shown = 0;
  while (shown < chips.length && used + gap + chips[shown] <= room) used += gap + chips[shown++];
  if (shown > 0) return { shown, least, toggles: true, tail: tail > 0 };
  const rest = room - gap - more, beside = rest - tail;
  const fits = (w) => Math.max(0, Math.min(least, w));
  if (beside >= box.bare + box.toggles + box.input) return { shown, least: fits(beside), toggles: true, tail: tail > 0 };
  if (beside >= box.bare + box.input || tail === 0) return { shown, least: fits(beside), toggles: false, tail: tail > 0 };
  return { shown, least: fits(rest), toggles: false, tail: false };
}

// The VCS widget's parts (view-vcs-widget.js render), in px: `pad` each side, `gap` between
// parts, the branch glyph or ⚠ and the chevron `glyph` wide, its name in `text` px type and
// the counts in `count` px type, and the two `button`s (with `buttonGap` before each) beside
// an operation in progress.
export const WIDGET = { pad: 8, gap: 5, glyph: 16, text: 12, count: 11, button: 24, buttonGap: 2 };

// The tab bar's row: Herdr's tab bar (the `sheet-tabs` mod) puts its tabs and its Files and
// Changes buttons in the row's bottom TAB_BAND px (its TAB_HEIGHT), and the blocks right of
// it (the VCS widget, the Git button) put theirs in its middle too, so the row reads as one.
export const TAB_BAND = 35;
// The Git button, drawn as the tab bar draws its Files and Changes buttons, and the row's
// padding right of it, the tab bar's own. layout.mjs gives its block BUTTON_WIDTH px, which
// must hold gitButtonWidth() (layout.test.mjs).
export const GIT_BUTTON = { height: 28, pad: 9, gap: 6, rounded: 7, text: 12.5, icon: 14, right: 12, label: "Git" };
export const gitButtonWidth = () => Math.ceil(GIT_BUTTON.pad * 2 + GIT_BUTTON.icon + GIT_BUTTON.gap + textWidth(GIT_BUTTON.label, GIT_BUTTON.text) + GIT_BUTTON.right);

// widgetWidth({ name, behind, ahead, progress }) → about how many px the VCS widget takes:
// its name, the commits to pull and to push when there are any, and Continue and Abort beside
// an operation in progress. Estimated as chipWidth does, erring wide.
export function widgetWidth({ name, behind = 0, ahead = 0, progress = false }) {
  let px = WIDGET.pad * 2 + WIDGET.glyph + WIDGET.gap + textWidth(name, WIDGET.text) + WIDGET.gap + WIDGET.glyph;
  if (behind > 0) px += WIDGET.gap + textWidth(`↓${behind}`, WIDGET.count);
  if (ahead > 0) px += WIDGET.gap + textWidth(`↑${ahead}`, WIDGET.count);
  if (progress) px += 2 * (WIDGET.buttonGap + WIDGET.button);
  return Math.ceil(px);
}

// belowSpot({ position, local, height }, { width, right }) → { x, y }: where a popup of
// `width` opens right under the element that was pressed, its left edge on the element's.
//   position: the press in the window; local: the press inside the element (absent before
//   the element is measured: the popup then goes under the pointer); height: the element's.
//   right: the rightmost px the popup may reach, or none; the popup moves left to keep it.
// It opens 2 px below the element, so the element stays in sight.
export function belowSpot({ position, local, height = 0 }, { width = 0, right } = {}) {
  const x0 = position.x - (local?.x ?? 0), y0 = position.y - (local?.y ?? 0);
  let x = x0;
  if (Number.isFinite(right)) x = Math.min(x, right - width);
  return { x: Math.max(0, x), y: y0 + height + 2 };
}

// pressSpot(e, { width, right }) → belowSpot for a mouse press `e` on an element (its
// position, local_position and bounds), or undefined without a press (opened from a menu
// item): the popup then opens where Herdr last saw the pointer, as the VCS Operations
// popup does (Herdr has no call for the window's size, so no middle is worked out).
// right(origin): the rightmost px the popup may reach, given the element's top left
// corner in the window.
export function pressSpot(e, { width = 0, right } = {}) {
  if (!e?.position) return undefined;
  const local = e.local_position, height = e.bounds?.height ?? 26;
  const origin = local ? { x: e.position.x - local.x, y: e.position.y - local.y } : e.position;
  return belowSpot({ position: e.position, local, height }, { width, right: right?.(origin) });
}

// Dialogs built around a list or panes: they need the room they were opened with, since
// a list's height comes from its container. Every other dialog is a form.
const FILLING = new Set([
  "conflicts", "deleted-branches", "interactive-rebase", "merge-revisions", "restore", "push", "rollback", "smart",
  "create-patch", "apply-patch", "remotes",
]);

// dialogFills(id) → whether the dialog frame `id` (ui.js dialogFrame) fills the room it
// was opened with; false: it is as tall as what it holds. The Merge Revisions dialog's
// questions ("mr-…") sit in a card of their own inside it and fill that card.
export const dialogFills = (id) => FILLING.has(id) || String(id).startsWith("mr-");

// A form dialog's error text (git's words under its rows) is at most ERROR_BOX px tall and
// scrolls past that. The overlay can't grow once open, so the room a form opens with
// keeps ERROR_ROOM px for it: the box, the gap above it and padding. The card is drawn
// as tall as what it holds, so the spare room stays unseen until an error shows.
export const ERROR_BOX = 60, ERROR_ROOM = 80;

// dialogRoom(view, height) → the height to open dialog `view` with: `height` (px, what the
// form needs without an error) plus ERROR_ROOM; a filling dialog's height or a share of
// the window (up to 1) as given.
export function dialogRoom(view, height) {
  if (!Number.isFinite(height) || height <= 1 || dialogFills(view)) return height;
  return height + ERROR_ROOM;
}

// widgetBlockWidth(content, current, pad) → the px the VCS widget's layout block is
// resized to so it is as wide as the widget (`content`, measured) plus `pad` on each
// side, or null when it already is or nothing was measured: the resize then isn't asked
// for again.
export function widgetBlockWidth(content, current, pad) {
  if (!Number.isFinite(content)) return null;
  const px = Math.max(1, Math.ceil(content + 2 * pad));
  return px === current ? null : px;
}

// sideOf(side) → which side of the popup a branch row's menu opens on: "right" as the
// reference product does, or "left" when the popup sits at the window's right edge.
export const sideOf = (side) => (side === "left" ? "left" : "right");
