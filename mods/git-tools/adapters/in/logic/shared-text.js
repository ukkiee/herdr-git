// A failure's words on their way into a shared value: a dialog's answer from the panel
// that ran its write (ui.js serveRequest) and a failed push's text for other Commit panels
// (view-push.js). A shared value is saved with the person's state and reaches every copy,
// so a URL's credentials are hidden as the Git console hides them, before any cut (a URL
// cut in two is no longer seen as one), and all its words stay within SHARED_CHARS.
// Also git's words as a screen shows them (shownText, shownNote): hidden the same way.
// Pure: no herdr import (shared-text.test.mjs).

import { cutMiddle, hideCredentials } from "../../out/git-console.js";
import { sentence } from "../../../core/i18n/i18n.js";

// The most UTF-16 units of words one answer or event carries, the gap's line included.
export const SHARED_CHARS = 4000;

// shareText(text, mark, max?) → `text` with its credentials hidden, then over `max` its
// start and end with the line mark(n) for the n characters between (git-console.js
// cutMiddle).
export const shareText = (text, mark, max = SHARED_CHARS) => cutMiddle(hideCredentials(text), max, mark);

// shownText(text) → git's words as a screen shows them: a URL's credentials hidden, as in
// the Git console (ui.js scrollText, which every error strip and dialog text goes through).
// A screen keeps the words whole and hides them only when it draws them, so what it decides
// by them (an error strip's link, git.js inConsole) is decided on git's own words. Hiding
// hidden words again changes nothing: a shared value's text shows as it came.
export const shownText = (text) => hideCredentials(text);

// shownNote(n) → Herdr notification `n` with its title and body as shownText shows them
// (ui.js notify).
export const shownNote = (n) => ({
  ...n,
  ...(typeof n?.title === "string" ? { title: shownText(n.title) } : {}),
  ...(typeof n?.body === "string" ? { body: shownText(n.body) } : {}),
});

const isMsg = (msg) => Boolean(msg) && typeof msg === "object" && !Array.isArray(msg);

// msg with each string in its args, and in its cause's, through fn. A cause holds git's
// words too (a Rollback's or a Restore's msg) and travels with the msg in the shared value.
function mapArgs(msg, fn) {
  const out = { ...msg };
  if (isMsg(msg.args)) {
    out.args = {};
    for (const [name, value] of Object.entries(msg.args)) out.args[name] = typeof value === "string" ? fn(value) : value;
  }
  if (isMsg(msg.cause)) out.cause = mapArgs(msg.cause, fn);
  return out;
}

// The strings in msg's args and its cause's.
function argTexts(msg, out = []) {
  if (isMsg(msg.args)) for (const value of Object.values(msg.args)) if (typeof value === "string") out.push(value);
  if (isMsg(msg.cause)) argTexts(msg.cause, out);
  return out;
}

const charsOf = (msg) => argTexts(msg).reduce((n, s) => n + s.length, 0);

// The one length every text longer than it is cut to so that all of them fit `budget`:
// shorter ones keep everything and leave the rest to the longer ones. Infinity when all
// fit as they are.
function evenCap(lengths, budget) {
  const sorted = [...lengths].sort((a, b) => a - b);
  let left = budget;
  for (let i = 0; i < sorted.length; i++) {
    const even = Math.floor(left / (sorted.length - i));
    if (sorted[i] > even) return even;
    left -= sorted[i];
  }
  return Infinity;
}

// shareAnswer(err, msg, t, mark, max?) → { err, msg? }: a failure's words for a shared
// value, `max` UTF-16 units in all. err comes worded in t, from msg when there is one
// (serveRequest words it so), and is the answer's text when the dialog has no msg to word.
// The dialog words msg in its own language and some keys pick how it shows (a partial
// restore lists what was left), so msg keeps its keys and only its strings change: hidden
// like err, and when err and they come to more than `max`, the longest cut to share half
// of it, then err worded again from them and cut to what is left.
export function shareAnswer(err, msg, t, mark, max = SHARED_CHARS) {
  const text = hideCredentials(err);
  if (!isMsg(msg)) return { err: cutMiddle(text, max, mark) };
  const hidden = mapArgs(msg, hideCredentials);
  if (text.length + charsOf(hidden) <= max) return { err: text, msg: hidden };
  const cap = evenCap(argTexts(hidden).map((s) => s.length), Math.floor(max / 2));
  const kept = cap === Infinity ? hidden : mapArgs(hidden, (s) => (s.length > cap ? cutMiddle(s, cap, mark) : s));
  const said = cap === Infinity ? text : hideCredentials(sentence(t, kept, text));
  return { err: cutMiddle(said, max - charsOf(kept), mark), msg: kept };
}
