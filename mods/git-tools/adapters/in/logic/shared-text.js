// A failure's words on their way to a person: into a shared value (a dialog's answer from
// the panel that ran its write, ui.js serveRequest, and a failed push's text for other
// Commit panels, view-push.js), which is saved with the person's state and reaches every
// copy, and onto a screen (prepared, shownText, shownUrl, shownNote). Either way a URL's credentials
// are hidden as the Git console hides them, and a text over its limit is cut to its start
// and end before it is hidden, so hiding costs what the limit keeps, not git's output
// (git-console.js hideEnds).
// Pure: no herdr import (shared-text.test.mjs).

import { cutMiddle, hideCredentials, hideEnds, hideUrl } from "../../out/git-console.js";

// The most UTF-16 units of words one answer or event carries, the gap's line included.
export const SHARED_CHARS = 4000;
// The most of git's words one error strip keeps, the gap's line included. A hook can print
// megabytes: a strip has no use for them whole (the Git console keeps 4,000 characters), and
// hiding all of them takes the app's engine longer than one task step may run (a token URL
// on every line: about 350 ms a megabyte, with about half a second to a step).
export const SHOWN_CHARS = 100000;

// shareText(text, mark, max?) → `text` with its credentials hidden, and over `max` its start
// and end with the line mark(n) for the n characters between (git-console.js cutMiddle),
// cut before it is hidden (hideEnds).
export function shareText(text, mark, max = SHARED_CHARS) {
  const s = String(text ?? "");
  if (s.length > max) return cutMiddle(s, max, mark, hideEnds);
  // Hiding lengthens a user part shorter than ***: a text it takes over max is cut as a
  // longer one is, its gap counted in git's characters.
  const hidden = hideCredentials(s);
  return hidden.length > max ? cutMiddle(s, max, mark, hideEnds, true) : hidden;
}

// shownText(text, mark) → git's words as a screen draws them: shareText within SHOWN_CHARS.
export const shownText = (text, mark) => shareText(text, mark, SHOWN_CHARS);

// shownUrl(url, mark) → a URL given whole (a remote's, from git's config) as a screen draws it:
// as shownText, with a quote in it read as the URL's own (git-console.js hideUrl).
export function shownUrl(url, mark) {
  const s = String(url ?? "");
  return s.length > SHOWN_CHARS ? shownText(s, mark) : hideUrl(s);
}

// prepared(text, inConsole, mark) → { text, shown, inConsole }: a failure for an error strip,
// made once, where it comes in, and kept by the screen with the strip, which draws only
// these (ui.js failure). text: git's words as they came, what the screen compares; shown:
// them as the strip shows them (shownText); inConsole: whether the Git console holds the
// failure, as told where it came in, so the strip links to it.
export function prepared(text, inConsole, mark) {
  const s = String(text ?? "");
  return { text: s, shown: shownText(s, mark), inConsole: inConsole === true };
}

// shownNote(n, mark) → Herdr notification `n` with its title and body as shownText shows
// them (ui.js notify). A failure prepared already (prepared) gives its shown words as they
// are: hiding them again would cost as much as the first time, in the same task step.
const noted = (said, mark) => (typeof said === "string" ? shownText(said, mark) : said.shown);
const notable = (said) => typeof said === "string" || typeof said?.shown === "string";
export const shownNote = (n, mark) => ({
  ...n,
  ...(notable(n?.title) ? { title: noted(n.title, mark) } : {}),
  ...(notable(n?.body) ? { body: noted(n.body, mark) } : {}),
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

// shareAnswer(err, msg, mark, max?) → { err, msg? }: a failure's words for a shared value,
// `max` UTF-16 units in all. err comes worded from msg when there is one (serveRequest
// words it so), and is the answer's text when the dialog has no msg to word.
// The dialog words msg in its own language and some keys pick how it shows (a partial
// restore lists what was left), so msg keeps its keys and only its strings change: hidden
// like err, and when err and they come to more than `max`, the longest cut to share half
// of it, and err cut to what is left. Each string, err too, is cut once, from the words as
// they came and before it is hidden (shareText), so its gap counts what it leaves out: a
// Rollback's skipped list keeps its first and last path.
export function shareAnswer(err, msg, mark, max = SHARED_CHARS) {
  if (!isMsg(msg)) return { err: shareText(err, mark, max) };
  const raw = String(err ?? "");
  const lengths = argTexts(msg).map((s) => s.length);
  if (raw.length + lengths.reduce((n, length) => n + length, 0) <= max) {
    const text = hideCredentials(raw), hidden = mapArgs(msg, hideCredentials);
    if (text.length + charsOf(hidden) <= max) return { err: text, msg: hidden };
  }
  const cap = evenCap(lengths, Math.floor(max / 2));
  const kept = mapArgs(msg, (s) => (s.length > cap ? shareText(s, mark, cap) : hideCredentials(s)));
  return { err: shareText(raw, mark, Math.max(0, max - charsOf(kept))), msg: kept };
}
