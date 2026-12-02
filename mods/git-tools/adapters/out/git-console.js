// The Git console's records: what one git write looked like, the log file that keeps
// them (one JSON record per line), its size limit, and writing that file when another
// copy may write it at the same time. No `herdr` import: node tests it
// (git-console.test.mjs). app-files.js binds it to Herdr's files; git.js hands it the calls.

// What is kept of git's output, and of a command line (a rollback's paths can fill 60 KB).
export const OUTPUT_CHARS = 4000;
// The log file's limit in UTF-8 bytes: past it the oldest records go.
export const LOG_BYTES = 512 * 1024;
// A longer argument (a commit message) shows as its first line cut to this.
const ARG_CHARS = 60;

const clip = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);

// The two UTF-16 halves of a character past U+FFFF (an emoji): a cut between them leaves
// half a character that no screen can draw.
const firstHalf = (code) => code >= 0xd800 && code <= 0xdbff;
const secondHalf = (code) => code >= 0xdc00 && code <= 0xdfff;

// The characters (code points) of s from `from` to `to`: a pair of UTF-16 halves is one.
// Native search and replace, not a loop over each unit: the app's engine has no JIT, and the
// gap of a long output can be megabytes (a JS loop over 5 MB runs past a view's init limit).
// Counted SLICE units at a time, a slice never ending between two halves: what one count
// holds at once stays that small, as every mod shares one heap. A run of pairs goes as one
// match, so a gap of emoji makes few.
const SLICE = 1 << 16;
// One anchored run over a slice, not a search: a search starts again at every unit, which
// takes the app's engine about twice as long over text with no pair in it.
const NO_FIRST_HALF = /^[^\ud800-\udbff]*/;
const PAIR_RUNS = /(?:[\ud800-\udbff][\udc00-\udfff])+/g;
function charsBetween(s, from, to) {
  let halves = 0;
  for (let at = from; at < to;) {
    let end = Math.min(to, at + SLICE);
    if (end < to && firstHalf(s.charCodeAt(end - 1))) end++;
    const part = s.slice(at, end);
    if (NO_FIRST_HALF.exec(part)[0].length < part.length) halves += part.length - part.replace(PAIR_RUNS, "").length;
    at = end;
  }
  return to - from - halves / 2;
}

// keepEnds(text, max) → { head, tail, omitted }: a text over `max` UTF-16 units (String
// length, what the limits count) as its start and its end, with the `omitted` characters
// between them left out, counted as a person would (an emoji is one); a text that fits is
// { head: text, tail: "", omitted: 0 }. git says what went wrong last (a push's "error:
// failed to push some refs" after a hook's long output), so the end is worth as much as
// the start, and each gets about half. Each part stops at a line break when there is one
// in the half of its share nearest the gap, so lines stay whole; past that it is cut
// inside a line, as dropping a long line would leave little. head and tail joined by a
// line break fit in `max`.
export function keepEnds(text, max) {
  const s = String(text ?? "");
  if (s.length <= max) return { head: s, tail: "", omitted: 0 };
  const share = Math.max(0, Math.floor((max - 1) / 2));
  let end = share;
  const before = s.lastIndexOf("\n", share);
  if (before >= share / 2) end = before;
  else if (end > 0 && firstHalf(s.charCodeAt(end - 1))) end--;
  let start = s.length - share;
  const after = s.indexOf("\n", start - 1);
  if (after >= 0 && after < start + share / 2) start = after + 1;
  else if (start < s.length && secondHalf(s.charCodeAt(start))) start++;
  return { head: s.slice(0, end), tail: s.slice(start), omitted: charsBetween(s, end, start) };
}

// cutMiddle(text, max, mark, ends?) → `text`, or when it is over `max` characters its
// start and end (ends: keepEnds, or hideEnds to hide them too) with the line mark(omitted)
// between them, all within `max`. mark words the gap in the caller's language; a longer
// count never makes it shorter. Where `max` has no room for that line and something on
// each side of it, a "…" joins the start and the end instead.
export function cutMiddle(text, max, mark, ends = keepEnds) {
  const s = String(text ?? "");
  if (s.length <= max) return s;
  if (!(max > 0)) return "";
  const room = max - String(mark(s.length)).length - 1;
  if (room < 3) {
    const { head, tail } = ends(s, max);
    return `${head}…${tail}`;
  }
  const { head, tail, omitted } = ends(s, room);
  return `${head}\n${mark(omitted)}\n${tail}`;
}

// An argument as a shell would take it back: bare when nothing in it needs quoting.
const SAFE = /^[A-Za-z0-9_@%+=:,./-]+$/;
const quote = (arg) => (SAFE.test(arg) ? arg : `'${arg.replace(/'/g, "'\\''")}'`);

// hideCredentials(text) → `text` with a URL's credentials as "***": over ssh (a scheme with
// an ssh part: ssh, git+ssh) only the password, as its user is a login name (ssh://git@…
// keeps it); over any other scheme the whole user part, as a token often stands as the user
// (https://tok@…, git+https://tok@…). The user part runs to the last @ before a space, a
// slash or a double quote: a password may hold a ' or an @ (a hook prints what it was
// given), and hiding a little more is safer than leaving the rest. The scheme starts after
// anything but a letter: a digit, an underscore or a terminal code (a hook that colors its
// output, ESC[31m, or saves the cursor, ESC 7) may come right before it, with no word
// boundary there. A code that ends in a letter is taken as the scheme's start ("mhttps"),
// and the scheme is given back as it was, so the text reads the same (over ssh such a
// scheme hides the user too). A text cut in its middle goes through hideEnds, which hides
// what a cut leaves of a URL.
const SSH = /(^|\+)ssh(\+|$)/i;
// A scheme's characters: letters, digits, + . and -.
const isLetter = (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
const isSchemeChar = (c) => isLetter(c) || (c >= 48 && c <= 57) || c === 43 || c === 45 || c === 46;
// A user part: up to a space, a slash or a double quote. Sticky, so its lastIndex says where
// the run from "://" ends.
const USER_RUN = /[^\s/"]*/y;

// Each URL with credentials in text hidden. Found from its "://", not by a regex: one that
// tries a scheme at every letter after a digit reads a long hexadecimal word (a hash, a key)
// once for each of its letters, and the app's engine has no JIT. The scheme is read back from
// the "://" once, over the scheme's characters before it: it starts at their first letter,
// which has no letter before it (the run would go on), and a URL found before ends in its @.
// https is told without a regex: a hook may print thousands of URLs.
function hideIn(text) {
  let out = "", from = 0, at = text.indexOf("://");
  while (at >= 0) {
    USER_RUN.lastIndex = at + 3;
    USER_RUN.test(text);
    const sign = text.lastIndexOf("@", USER_RUN.lastIndex - 1);
    let start = -1;
    if (sign > at + 3) {
      for (let i = at - 1, c = text.charCodeAt(i); isSchemeChar(c); c = text.charCodeAt(--i)) if (isLetter(c)) start = i;
    }
    if (start < 0) { at = text.indexOf("://", at + 1); continue; }
    const scheme = text.slice(start, at);
    if (scheme === "https" || !SSH.test(scheme)) { out += `${text.slice(from, at)}://***@`; from = sign + 1; }
    else {
      // Over ssh the user is a login name: only a password after it is hidden.
      const colon = text.indexOf(":", at + 3);
      if (colon > 0 && colon < sign) { out += `${text.slice(from, colon)}:***@`; from = sign + 1; }
    }
    at = text.indexOf("://", sign + 1);
  }
  return from === 0 ? text : out + text.slice(from);
}

// Lines put through the regex one at a time cost more than one pass over the text when they
// come close together (a hook that prints a URL with an @ on each line): past LINE_PASSES
// of them, come every DENSE UTF-16 units or closer, the text from there to the last @'s
// line goes in one pass.
const LINE_PASSES = 64;
const DENSE = 128;
export function hideCredentials(text) {
  const s = String(text ?? "");
  // A URL never spans lines, and one with credentials has an @ after its "://" on its line:
  // only such lines go through the regex. Found natively, they spare a long output (a first
  // commit's "create mode" lines, a hook's warnings full of links) a regex pass in an engine
  // without a JIT. A text with nothing to hide comes back as it is.
  let out = "", from = 0, at = s.indexOf("://"), passes = 0;
  while (at >= 0) {
    const sign = s.indexOf("@", at + 3);
    if (sign < 0) break;
    const start = s.lastIndexOf("\n", sign) + 1;
    // The next @ is on a later line: no line before that one has an @ after its "://".
    if (start > at) { at = s.indexOf("://", start); continue; }
    if (++passes > LINE_PASSES && start < passes * DENSE) {
      let stop = s.indexOf("\n", s.lastIndexOf("@"));
      if (stop < 0) stop = s.length;
      const part = s.slice(start, stop), hidden = hideIn(part);
      if (hidden === part) return from === 0 ? s : out + s.slice(from);
      return out + s.slice(from, start) + hidden + s.slice(stop);
    }
    let end = s.indexOf("\n", sign);
    if (end < 0) end = s.length;
    const line = s.slice(start, end), hidden = hideIn(line);
    if (hidden !== line) { out += s.slice(from, start) + hidden; from = end; }
    at = s.indexOf("://", end);
  }
  return from === 0 ? s : out + s.slice(from);
}

// What a cut inside a line leaves of a URL with credentials: the start of its user part at
// the end of the part before the cut ("https://bot:to"), or the rest of it, up to its @, at
// the start of the part after ("ken@example.com"). hideCredentials sees neither as a URL, so
// each is hidden as a whole user part is; a cut through a plain URL or a mail address hides
// a little more than it needs to. A cut inside a scheme leaves the part after it a scheme
// that may not be the URL's ("foossh" cut to "ssh", which would keep its user): when a
// scheme's character comes right before the cut, the URL's whole user part is hidden.
const CUT_USER_END = /:\/\/[^\s/"]+$/;
const CUT_USER_START = /^(:?\/{0,2})[^\s/"]+@/;
const CUT_SCHEME = /^([A-Za-z0-9+.-]*:\/\/)[^\s/"]+@/;
function cutTail(s, start, tail) {
  if (s.charAt(start - 1) === "\n") return tail;
  const hidden = tail.replace(CUT_USER_START, "$1***@");
  return hidden === tail && isSchemeChar(s.charCodeAt(start - 1)) ? tail.replace(CUT_SCHEME, "$1***@") : hidden;
}

// s without its last n UTF-16 units (dropEnd) or its first n (dropStart), never half of a
// pair, and the characters that went.
function dropEnd(s, n) {
  let end = s.length - n;
  if (end > 0 && firstHalf(s.charCodeAt(end - 1))) end--;
  return [s.slice(0, end), charsBetween(s, end, s.length)];
}
function dropStart(s, n) {
  let start = n;
  if (start < s.length && secondHalf(s.charCodeAt(start))) start++;
  return [s.slice(start), charsBetween(s, 0, start)];
}

// hideEnds(text, max) → keepEnds(text, max) with each part's credentials hidden. Cut first,
// so hiding costs what is kept, not git's whole output: a hook that prints a token URL on
// every line takes the app's engine about 350 ms a megabyte to hide, and one task step gets
// about half a second. A part cut inside a line has what the cut left of a URL hidden too
// (CUT_USER_END, CUT_USER_START). omitted counts git's characters in the gap, and the ones
// hiding pushed out: a user part shorter than *** grows, and the parts stay within max.
export function hideEnds(text, max) {
  const s = String(text ?? "");
  const kept = keepEnds(s, max);
  if (!kept.omitted) {
    const hidden = hideCredentials(s);
    return hidden.length <= max ? { head: hidden, tail: "", omitted: 0 } : keepEnds(hidden, max);
  }
  const start = s.length - kept.tail.length;
  let head = hideCredentials(s.charAt(kept.head.length) === "\n" ? kept.head : kept.head.replace(CUT_USER_END, "://***"));
  let tail = hideCredentials(cutTail(s, start, kept.tail));
  let omitted = kept.omitted;
  if (head.length > kept.head.length) { const [rest, n] = dropEnd(head, head.length - kept.head.length); head = rest; omitted += n; }
  if (tail.length > kept.tail.length) { const [rest, n] = dropStart(tail, tail.length - kept.tail.length); tail = rest; omitted += n; }
  return { head, tail, omitted };
}

function shortened(arg) {
  const s = hideCredentials(arg), first = s.split("\n")[0];
  if (first.length > ARG_CHARS) return `${first.slice(0, ARG_CHARS)}…`;
  return first === s ? s : `${first}…`;
}

const newId = (at) => `${Number(at).toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

// consoleEntry(call) → { id, at, root, on, command, code, output, omitted? }: a record of
// one git command. call: what git.js hands its recorder ({ at, cwd, on, args, code,
// stdout, stderr }). command: "git …" with long arguments shortened, its start kept up to
// OUTPUT_CHARS. output: stdout then stderr, trimmed, a URL's credentials hidden; over
// OUTPUT_CHARS, its start and its end (hideEnds) on either side of a line break, and omitted: { after, chars } says the
// gap comes after the output's first `after` lines and `chars` characters went. The
// record holds no words for the gap: the console words it when it draws.
export function consoleEntry(call) {
  const command = clip(["git", ...(call.args ?? []).map((arg) => quote(shortened(arg)))].join(" "), OUTPUT_CHARS);
  const said = [call.stdout, call.stderr].map((s) => String(s ?? "").trim()).filter(Boolean).join("\n");
  const { head, tail, omitted } = hideEnds(said, OUTPUT_CHARS);
  const entry = { id: newId(call.at), at: call.at, root: call.cwd ?? null, on: call.on ?? null, command, code: call.code, output: omitted ? `${head}\n${tail}` : head };
  if (omitted) entry.omitted = { after: head.split("\n").length, chars: omitted };
  return entry;
}

const isEntry = (e) => e && typeof e === "object" && !Array.isArray(e) && typeof e.id === "string"
  && Number.isFinite(e.at) && typeof e.command === "string";

// readEntries(text) → the records in the log file's text, oldest first. A line that isn't
// one (cut off by a crash, edited by hand) is skipped. null (no file yet) → [].
export function readEntries(text) {
  const out = [];
  for (const line of String(text ?? "").split("\n")) {
    if (!line.trim()) continue;
    try { const e = JSON.parse(line); if (isEntry(e)) out.push(e); } catch { /* not a record */ }
  }
  return out;
}

// UTF-8 length without TextEncoder (the app's runtime may not have it).
function utf8Bytes(s) {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

// appendEntries(text, entries, limit?) → the log file's next text: the records already
// there, then `entries` (one already there by id is not added again), then the oldest
// dropped until the text fits `limit` bytes.
export function appendEntries(text, entries, limit = LOG_BYTES) {
  const kept = readEntries(text), ids = new Set(kept.map((e) => e.id));
  for (const e of entries) if (!ids.has(e.id)) { kept.push(e); ids.add(e.id); }
  const lines = kept.map((e) => `${JSON.stringify(e)}\n`);
  const sizes = lines.map(utf8Bytes);
  let total = sizes.reduce((a, b) => a + b, 0), from = 0;
  while (total > limit && from < lines.length - 1) total -= sizes[from++];
  return lines.slice(from).join("");
}

// A record's local day, to tell where the day changes.
const dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

// A record's gap (consoleEntry's omitted) when it fits an output of `lines` lines, else
// null: a whole output has none, nor has a record an older version of the mod wrote (its
// output's end cut with "…"), and one edited by hand may not fit.
function gapOf(e, lines) {
  const o = e.omitted;
  const fits = o && typeof o === "object" && Number.isInteger(o.after) && o.after > 0 && o.after < lines
    && Number.isInteger(o.chars) && o.chars > 0;
  return fits ? o : null;
}

// consoleRows(entries) → the console's rows, one per drawn line: { kind: "day", at }
// before a record whose local day isn't the record's before it, then for each record its
// { kind: "command", id, at, root, on, text, failed }, its output lines
// { kind: "output", text } with { kind: "omitted", chars } where a long output's middle
// was left out, and { kind: "exit", code } when it didn't end with 0.
// A day row holds the time, not its words: "Today" depends on when it is drawn.
export function consoleRows(entries) {
  const rows = [];
  let day = null;
  for (const e of entries) {
    const failed = e.code !== 0, d = dayOf(e.at);
    if (d !== day) { rows.push({ kind: "day", at: e.at }); day = d; }
    rows.push({ kind: "command", id: e.id, at: e.at, root: e.root ?? null, on: e.on ?? null, text: e.command, failed });
    if (e.output) {
      const lines = String(e.output).split("\n"), gap = gapOf(e, lines.length);
      for (let i = 0; i < lines.length; i++) {
        if (gap && i === gap.after) rows.push({ kind: "omitted", chars: gap.chars });
        rows.push({ kind: "output", text: lines[i] });
      }
    }
    if (failed) rows.push({ kind: "exit", code: e.code });
  }
  return rows;
}

// updateText(io, change, { tries? }) → { ok: true, text } | { ok: false, err }: writes
// change(text) over the file's text. io: { read() → text | null, write(text, expected) }
// where write refuses (rejects) when the file no longer holds `expected` (Herdr's
// writeTextFile). Refused, it reads again and applies `change` to what another copy
// wrote, `tries` writes at most. A change that returns the text as it was writes nothing.
export async function updateText(io, change, { tries = 3 } = {}) {
  let err = "";
  for (let i = 0; i < tries; i++) {
    let current;
    try { current = await io.read(); } catch (error) { return { ok: false, err: String(error?.message ?? error) }; }
    const next = change(current ?? null);
    if (next === current) return { ok: true, text: current };
    try { await io.write(next, current ?? null); return { ok: true, text: next }; }
    catch (error) { err = String(error?.message ?? error); }
  }
  return { ok: false, err };
}
