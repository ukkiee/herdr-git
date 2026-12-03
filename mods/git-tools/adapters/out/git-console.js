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
// Counted SLICE units at a time, a slice never ending inside a pair (a first half with no second
// half after it may end one): what one count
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
    if (end < to && splitAt(s, end)) end++;
    const part = s.slice(at, end);
    if (NO_FIRST_HALF.exec(part)[0].length < part.length) halves += part.length - part.replace(PAIR_RUNS, "").length;
    at = end;
  }
  return to - from - halves / 2;
}

// The characters of the gap a cut leaves (keepEnds), for a text cut to several limits: one
// failure goes to a dialog's answer and an error strip one after another (4,000 and 100,000
// units, ui.js serveRequest), and counting a long gap again for each reads megabytes again. The
// first cut of a text counts its gap, as any cut does; a later cut of the same text, or of it
// with words before it (a strip's "repo: " when its screen moved to another repository, ui.js
// fromRepo), counts only what lies between its ends and the first's. That count lasts the run
// of code that made it and is let go when the run ends (a microtask): no long text stays in the
// heap all mods share after the step that cut it. A pair of halves split at either end is
// counted directly, as charsBetween counts it.
let counted = null;
const forget = () => { counted = null; };
const splitAt = (s, i) => firstHalf(s.charCodeAt(i - 1)) && secondHalf(s.charCodeAt(i));
const signed = (s, from, to) => (from <= to ? charsBetween(s, from, to) : -charsBetween(s, to, from));
function gapChars(s, from, to) {
  if (to - from < SLICE || splitAt(s, from) || splitAt(s, to)) return charsBetween(s, from, to);
  // How many units come before the counted text in s: s is it, or it with words before it.
  const before = counted && s.length >= counted.text.length && s.endsWith(counted.text) ? s.length - counted.text.length : -1;
  if (before >= 0 && from >= before) {
    const { text, from: f, to: t, chars } = counted;
    return chars + signed(text, from - before, f) + signed(text, t, to - before);
  }
  if (!counted) Promise.resolve().then(forget);
  counted = { text: s, from, to, chars: charsBetween(s, from, to) };
  return counted.chars;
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
  return { head: s.slice(0, end), tail: s.slice(start), omitted: gapChars(s, end, start) };
}

// cutMiddle(text, max, mark, ends?, over?) → `text`, or when it is over `max` characters
// (or `over`: hiding makes it longer than `max`) its start and end (ends: keepEnds, or
// hideEnds to hide them too) with the line mark(omitted) between them, all within `max`. mark words the gap in the caller's language; a longer
// count never makes it shorter. Where `max` has no room for that line and something on
// each side of it, a "…" joins the start and the end instead.
export function cutMiddle(text, max, mark, ends = keepEnds, over = false) {
  const s = String(text ?? "");
  if (s.length <= max && !over) return s;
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

// hideCredentials(text) → `text` with a URL's credentials as "***", in its user part and in
// its query (SECRET_PARAM). In the user part: over ssh (a scheme with an ssh part: ssh,
// git+ssh) only the password, as its user is a login name (ssh://git@… keeps it); over any
// other scheme the whole user part, as a token often stands as the user (https://tok@…,
// git+https://tok@…). The user part runs to the last @ before a space, a slash, a double
// quote, or the ? or # that starts a query or a fragment (an @ after them is a parameter's,
// an email's): a password may hold a ' or an @ (a hook prints what it was given), and hiding a
// little more is safer than leaving the rest. The scheme starts after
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
// A user part: up to a space, a slash, a double quote, a ? or a #. Sticky, so its lastIndex
// says where the run from "://" ends. A ? or # after a : in it (USER_COLON stops at the first
// :), with no @ before them and an @ after them, is the password's (user:pa?ss@host): the run
// goes on to a space, a slash or a double quote (PASSWORD_RUN). A port before a query that holds
// an @ (host:8443?email=a@b) is then hidden as a user part: more than it needs to.
const USER_RUN = /[^\s/"?#]*/y;
const USER_COLON = /[^\s/"?#:]*/y;
const PASSWORD_RUN = /[^\s/"]*/y;

// A URL's query hides the value of each parameter whose name holds a word for a secret, in any
// case (token, private_token, X-Amz-Security-Token, client_secret, api_key, password, sig): a
// known list, not every value, as the links a remote prints carry a query that must still
// open (a merge request's new?merge_request[source_branch]=…); a name that holds such a word
// for something else (author, keyword) is hidden too. The query starts at the first
// ? after the user part and runs to the URL's end or to the next "://", where a URL of its own
// starts. When that URL's run goes on to where the outer one's would end, it sits in the outer
// query, and the outer query goes on in it: its parameters are read from its host, up to its
// own ? and after it (?redirect=https://x/done&access_token=…&next=/p?q=1). Parameters part at & ; ? and #, so a fragment's
// are read too. A secret's value runs to the next & or #, or to a ; or ? that starts a
// parameter (a name and =): a password may hold a ? or a ;. A / goes with it, as git adds one
// to a URL it quotes. A name is told with its %XX decoded (%74oken), and kept as it was. One
// regex goes over a query, finding only the secret parameters, their value captured, and the
// names that hold a % (no value captured), which are decoded and told by SECRET_NAME, their
// value read by SECRET_VALUE: a hook may print a URL on each of thousands of lines, and a
// regex call costs the app's engine more than the few characters it reads. A short word that
// is a secret only as a whole name (sig, pass, pw) is told only as one: bypass and swipe are
// not. The lookahead finds the name's = and the value's first character first: without it, a
// name of thousands of characters with a word for a secret all through it and no value after
// it (no =, an empty value, a & or a parameter right after the =; a remote may print one) is
// read again from each word, and the app's engine stops the task. A name with a % is found
// from its first %, so a run of them is read once.
const SECRET_PARAM = /[&;?#](?:(?=[^&;?#=]*=(?:[^&;?#]|[;?](?![^&;?#=]*=)))(?:[^&;?#=]*(?:token|secret|passw|pwd|key|signature|credential|auth)[^&;?#=]*|sig|pass|pw)=((?:[^&;?#]|[;?](?![^&;?#=]*=))[^&;?#]*(?:[;?](?![^&;?#=]*=)[^&;?#]*)*)|(?=[^&;?#=%]*%[^&;?#=]*=))/gi;
const SECRET_NAME = /token|secret|passw|pwd|key|signature|credential|auth|^(?:sig|pass|pw)$/i;
const SECRET_VALUE = /[^&;?#]*(?:[;?](?![^&;?#=]*=)[^&;?#]*)*/y;
const PERCENT = /%([0-9A-Fa-f]{2})/g;
const decoded = (name) => name.replace(PERCENT, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
// Where the next secret value in query from `pos` starts, or -1; it ends at valueEnd.
let valueEnd = 0;
function nextSecret(query, pos) {
  SECRET_PARAM.lastIndex = pos;
  for (let m = SECRET_PARAM.exec(query); m; m = SECRET_PARAM.exec(query)) {
    if (m[1] !== undefined) {
      valueEnd = SECRET_PARAM.lastIndex;
      return valueEnd - m[1].length;
    }
    const eq = query.indexOf("=", m.index);
    if (!SECRET_NAME.test(decoded(query.slice(m.index + 1, eq)))) continue;
    SECRET_VALUE.lastIndex = eq + 1;
    SECRET_VALUE.test(query);
    if (SECRET_VALUE.lastIndex === eq + 1) continue;
    valueEnd = SECRET_VALUE.lastIndex;
    return eq + 1;
  }
  return -1;
}
// A URL's run after its user part: up to a space, a control character (a hook's color code),
// a double quote, an angle bracket, or the next "://" (a URL of its own: a run that read on
// would read each later URL's run again). A single quote goes on (O'Brien in a path) unless
// what follows it ends git's quotation of the URL ('…/': …): the text's end, a space, a
// control character, a quote, an angle bracket, or : , . ; ) ] }. Sticky, as USER_RUN. Written
// as a run of plain characters, then each : or ' that goes on with the run after it: the app's
// engine reads a run of one class quickly, and a choice at every character about eight times
// slower (a 100,000-unit line). WHOLE_RUN and the secret's value are written the same way.
const URL_RUN = /[^\s\p{Cc}"'<>:]*(?:(?::(?!\/\/)|'(?![\s\p{Cc}"'<>:,.;)\]}]|$))[^\s\p{Cc}"'<>:]*)*/uy;
// The run of a URL given whole (hideUrl): a quote ends nothing.
const WHOLE_RUN = /[^\s\p{Cc}"<>:]*(?::(?!\/\/)[^\s\p{Cc}"<>:]*)*/uy;
// Each URL with credentials in text hidden, and each one hidden put in edits (hideCredentials).
// Found from its "://", not by a regex: one that tries a scheme at every letter after a digit
// reads a long hexadecimal word (a hash, a key) once for each of its letters, and the app's
// engine has no JIT. Each part of the text is read about once: the user part from its "://"
// to a space, a slash or a quote, and its @ looked for there only (the next @ and the next ?
// are found once and kept while the URLs before them go by; looked for back from each URL, a
// line of URLs with no @ and one at its end was read again for each). The scheme is read back
// from the "://" once, over the scheme's characters before it: it starts at their first
// letter, which has no letter before it (the run would go on), and a URL found before ends in
// its @. https is told without a regex: a hook may print thousands of URLs.
// next and ask: where the first @ and ? after the first "://" are, when the caller has found
// them (-1: none); 0 looks for them. whole: text is one URL (hideUrl).
function hideIn(text, edits, base, next = 0, ask = 0, whole = false) {
  const run = whole ? WHOLE_RUN : URL_RUN;
  // open: the URL before this one has a query, and its run goes on to this one's "://".
  let out = "", from = 0, at = text.indexOf("://"), open = false;
  while (at >= 0) {
    const after = text.indexOf("://", at + 3);
    if (next >= 0 && next < at + 3) next = text.indexOf("@", at + 3);
    // past: the user part was taken on past a ? or #, where a query may have started.
    let sign = -1, past = false;
    if (next >= 0) {
      USER_RUN.lastIndex = at + 3;
      USER_RUN.test(text);
      let stop = USER_RUN.lastIndex;
      const c = text.charCodeAt(stop);
      if (next > stop && (c === 63 || c === 35)) {
        USER_COLON.lastIndex = at + 3;
        USER_COLON.test(text);
        if (USER_COLON.lastIndex < stop) {
          PASSWORD_RUN.lastIndex = stop;
          PASSWORD_RUN.test(text);
          if (next < PASSWORD_RUN.lastIndex) { stop = PASSWORD_RUN.lastIndex; past = true; }
        }
      }
      if (next < stop) sign = text.lastIndexOf("@", stop - 1);
    }
    let start = -1;
    if (sign > at + 3) {
      for (let i = at - 1, c = text.charCodeAt(i); isSchemeChar(c); c = text.charCodeAt(--i)) if (isLetter(c)) start = i;
    }
    if (start >= 0) {
      const scheme = text.slice(start, at);
      if (scheme === "https" || !SSH.test(scheme)) { out += `${text.slice(from, at)}://***@`; from = sign + 1; edits?.push([base + at, base + from, 7]); }
      else {
        // Over ssh the user is a login name: only a password after it is hidden.
        const colon = text.indexOf(":", at + 3);
        if (colon > 0 && colon < sign) { out += `${text.slice(from, colon)}:***@`; from = sign + 1; edits?.push([base + colon, base + from, 5]); }
      }
    }
    const host = sign >= 0 ? sign + 1 : at + 3;
    if (ask >= 0 && ask < host) ask = text.indexOf("?", host);
    const own = ask >= 0 && (after < 0 || ask < after);
    if (own || open || past) {
      run.lastIndex = host;
      run.test(text);
      // In an outer query, its parameters may come before this URL's own ?, and after a user part
      // taken on past a ? or # (host:8443?email=a@b&token=…) its query may have started in it:
      // read from the host.
      const end = run.lastIndex, q = open || past || !own ? host : ask;
      open = end === after;
      if (end > q) {
        const query = text.slice(q, end);
        for (let v = nextSecret(query, 0); v >= 0; v = nextSecret(query, valueEnd)) {
          out += `${text.slice(from, q + v)}***`; from = q + valueEnd; edits?.push([base + q + v, base + from, 3]);
        }
      }
    }
    at = after;
  }
  return from === 0 ? text : out + text.slice(from);
}

// Lines put through the regex one at a time cost more than one pass over the text when they
// come close together (a hook that prints a URL with an @ on each line): past LINE_PASSES
// of them, come every DENSE UTF-16 units or closer, the text from there to the last @'s
// line goes in one pass.
const LINE_PASSES = 64;
const DENSE = 128;
// edits, when given, gets [from, to, length] for each part of text that was hidden: text's
// units from `from` to `to` came out as `length` units, in order, `base` added to each.
// hideEnds maps a cut in the hidden text back to the text with them. whole: text is one URL
// (hideUrl).
export function hideCredentials(text, edits, base = 0, whole = false) {
  const s = String(text ?? "");
  // A URL never spans lines, and one with credentials has an @ or a ? after its "://" on its
  // line: only such lines go through the regex. Found natively, they spare a long output (a
  // first commit's "create mode" lines, a hook's warnings full of links) a regex pass in an
  // engine without a JIT. A text with nothing to hide comes back as it is.
  let out = "", from = 0, at = s.indexOf("://"), passes = 0, sign = 0, ask = 0;
  while (at >= 0) {
    if (sign >= 0 && sign < at + 3) sign = s.indexOf("@", at + 3);
    if (ask >= 0 && ask < at + 3) ask = s.indexOf("?", at + 3);
    const mark = ask < 0 || (sign >= 0 && sign < ask) ? sign : ask;
    if (mark < 0) break;
    const start = s.lastIndexOf("\n", mark) + 1;
    // The next @ or ? is on a later line: no line before that one has one after its "://".
    if (start > at) { at = s.indexOf("://", start); continue; }
    if (++passes > LINE_PASSES && start < passes * DENSE) {
      let stop = s.indexOf("\n", Math.max(sign < 0 ? -1 : s.lastIndexOf("@"), ask < 0 ? -1 : s.lastIndexOf("?")));
      if (stop < 0) stop = s.length;
      const part = s.slice(start, stop), hidden = hideIn(part, edits, base + start, sign < 0 ? -1 : sign - start, ask < 0 ? -1 : ask - start, whole);
      if (hidden === part) return from === 0 ? s : out + s.slice(from);
      return out + s.slice(from, start) + hidden + s.slice(stop);
    }
    let end = s.indexOf("\n", mark);
    if (end < 0) end = s.length;
    const line = s.slice(start, end), hidden = hideIn(line, edits, base + start, sign < 0 || sign > end ? -1 : sign - start, ask < 0 || ask > end ? -1 : ask - start, whole);
    if (hidden !== line) { out += s.slice(from, start) + hidden; from = end; }
    at = s.indexOf("://", end);
  }
  return from === 0 ? s : out + s.slice(from);
}

// hideUrl(url) → hideCredentials for a URL given whole (a remote's, from git's config): a
// single quote in it is the URL's own, where in git's words one may end git's quotation.
export const hideUrl = (url) => hideCredentials(url, undefined, 0, true);

// What a cut inside a line leaves of a URL with credentials: the start of its user part at
// the end of the part before the cut ("https://bot:to"), or the rest of it, up to its @, at
// the start of the part after ("ken@example.com"). hideCredentials sees neither as a URL, so
// each is hidden as a whole user part is; a cut through a plain URL or a mail address hides
// a little more than it needs to. A cut inside a scheme leaves the part after it a scheme
// that may not be the URL's ("foossh" cut to "ssh", which would keep its user): when a
// scheme's character comes right before the cut, the URL's whole user part is hidden. A user
// part with a : before a ? or # runs on past them, as in hideIn: a cut leaves no part of a
// password that holds them (IN_PASSWORD: the cut falls after such a : and before any @).
const CUT_USER_END = /:\/\/(?:[^\s/"?#]+|[^\s/"?#:@]*:[^\s/"@]*)$/;
const CUT_USER_START = /^(:?\/{0,2})(?:[^\s/"?#]+|[^\s/"?#:@]*:[^\s/"]*)@/;
const CUT_SCHEME = /^([A-Za-z0-9+.-]*:\/\/)(?:[^\s/"?#]+|[^\s/"?#:@]*:[^\s/"]*)@/;
const IN_PASSWORD = /^:\/\/[^\s/"?#:@]*:[^\s/"@]*$/;
const CUT_PASSWORD = /^()[^\s/"]+@/;
// A user part taken on past a ? or # may hold the start of a query (host:8443?email=a@b&token=…):
// what follows its @ is read as the rest of a query's value, as hideIn reads it from the host.
const QUERY_MARK = /[?#]/;
const IN_QUERY = "://x/?a=";
// What came before a cut, from its URL's "://" (urlBefore), when the cut is past the user part:
// a space, a slash, a double quote, a ? or a # came first. An @ after the cut is then a
// parameter's (an email's), not the end of a user part.
const PAST_USER = /^:\/\/[^\s/"?#]*[\s/"?#]/;

// The start of s up to `end` hidden: { text, edits } (hideCredentials). A cut at `end` inside
// a line hides what it left of a user part too.
function hiddenHead(s, end) {
  const edits = [];
  let body = s.slice(0, end), cut = "";
  if (end < s.length && s.charAt(end) !== "\n") {
    const m = CUT_USER_END.exec(body);
    if (m) { body = body.slice(0, m.index); cut = "://***"; }
  }
  const text = hideCredentials(body, edits) + cut;
  if (cut) edits.push([body.length, end, cut.length]);
  return { text, edits };
}

// How far back from a cut inside a line hiddenTail reads the URL the cut may fall in. Past it,
// when nothing there ends a URL, the cut is taken as inside a secret's value.
const LOOK = 4096;
// What ends a URL's run in git's words (URL_RUN), for reading back from a cut.
const URL_ENDS = /[\s\p{Cc}"<>]|'(?=[\s\p{Cc}"'<>:,.;)\]}])/gu;

// What came before a cut at `start` of the URL the cut may fall in: the units the URL's query
// is read from (hideIn), from the first "://" after the last character that ends a URL's run,
// so a URL in another's query is read with the outer one (its query goes on after it). A
// "://" the cut falls in counts. null when no "://" comes before the cut on its line.
function urlBefore(s, start) {
  const line = s.lastIndexOf("\n", start - 1) + 1, lo = Math.max(line, start - LOOK);
  const seen = s.slice(lo, start + 2);
  let from = 0;
  for (const m of seen.slice(0, start - lo).matchAll(URL_ENDS)) from = m.index + 1;
  // A run that goes back past LOOK from a "://": the cut is taken as inside a secret's value.
  if (from === 0 && lo > line && s.lastIndexOf("://", lo) >= line) return "://x/?token=";
  const at = seen.indexOf("://", from);
  return at >= 0 && lo + at < start ? s.slice(lo + at, start) : null;
}

// hideCredentials(prefix + text) without prefix's part: text hidden as it is after what came
// before it, a hidden part that began in prefix kept whole at its start. Its edits go in
// edits, base added to each.
function hiddenAfter(prefix, text, edits, base) {
  const all = [], hidden = hideCredentials(prefix + text, all), p = prefix.length;
  let h = 0, o = 0, cut = -1;
  for (const [from, to, length] of all) {
    if (to <= p) { h += from - o + length; o = to; continue; }
    if (cut < 0) {
      if (from < p) { cut = h + from - o; edits.push([base, base + to - p, length]); continue; }
      cut = h + p - o;
    }
    edits.push([base + from - p, base + to - p, length]);
  }
  return hidden.slice(cut < 0 ? h + p - o : cut);
}

// The end of s from `start` hidden: { text, edits }, from `start` on. A cut at `start` inside a
// line hides what it left of a user part, and a cut inside a scheme the whole user part. What
// follows a user part, or a cut after one, is read with the start of its URL before it, so a
// secret in the URL's query is hidden as it is with the URL whole.
function hiddenTail(s, start) {
  const tail = s.slice(start), edits = [], inLine = s.charAt(start - 1) !== "\n";
  const before = inLine ? urlBefore(s, start) : null;
  let m = null, inPassword = false;
  if (inLine && before !== null && IN_PASSWORD.test(before)) { inPassword = true; m = CUT_PASSWORD.exec(tail); }
  else if (inLine && !(before !== null && PAST_USER.test(before))) {
    m = CUT_USER_START.exec(tail);
    if (!m && isSchemeChar(s.charCodeAt(start - 1))) m = CUT_SCHEME.exec(tail);
  }
  if (m) {
    edits.push([m[1].length, m[0].length, 4]);
    const past = QUERY_MARK.test(m[0]) || (inPassword && QUERY_MARK.test(before));
    return { text: `${m[1]}***@${hiddenAfter(past ? IN_QUERY : "://", tail.slice(m[0].length), edits, m[0].length)}`, edits };
  }
  return { text: before === null ? hideCredentials(tail, edits) : hiddenAfter(before, tail, edits, 0), edits };
}

// Where the hidden start cut to `room` units ends, in it and in the text it came from:
// [units, end]. A hidden part is kept whole or left out whole.
function keptStart(edits, room) {
  let h = 0, o = 0;
  for (const [from, to, length] of edits) {
    if (h + from - o >= room) break;
    h += from - o; o = from;
    if (h + length > room) return [h, o];
    h += length; o = to;
  }
  return [room, o + room - h];
}

// Where the hidden end without at least its first `drop` units starts, in it and in the text
// it came from: [units dropped, start].
function keptEnd(edits, drop) {
  let h = 0, o = 0;
  for (const [from, to, length] of edits) {
    if (h + from - o >= drop) break;
    h += from - o; h += length; o = to;
    if (h >= drop) return [h, o];
  }
  return [drop, o + drop - h];
}

// hideEnds(text, max) → keepEnds(text, max) with each part's credentials hidden. Cut first,
// so hiding costs what is kept, not git's whole output: a hook that prints a token URL on
// every line takes the app's engine about 350 ms a megabyte to hide, and one task step gets
// about half a second. A part cut inside a line has what the cut left of a URL hidden too
// (CUT_USER_END, CUT_USER_START, CUT_SCHEME). Hiding lengthens a user part shorter than
// ***: a part that grew past its share gives up its end (the start) or its start (the end),
// a hidden user part whole, and omitted counts git's characters between where the two parts
// end in git's text.
export function hideEnds(text, max) {
  const s = String(text ?? "");
  let kept = keepEnds(s, max);
  if (!kept.omitted) {
    const hidden = hideCredentials(s);
    if (hidden.length <= max) return { head: hidden, tail: "", omitted: 0 };
    kept = keepEnds(s, max - (hidden.length - s.length));
  }
  let end = kept.head.length, start = s.length - kept.tail.length, omitted = kept.omitted;
  let { text: head, edits } = hiddenHead(s, end);
  if (head.length > kept.head.length) {
    let [units, at] = keptStart(edits, kept.head.length);
    if (at > 0 && firstHalf(s.charCodeAt(at - 1)) && secondHalf(s.charCodeAt(at))) { units--; at--; }
    head = head.slice(0, units); omitted += charsBetween(s, at, end); end = at;
  }
  const hiddenEnd = hiddenTail(s, start);
  let tail = hiddenEnd.text;
  if (tail.length > kept.tail.length) {
    let [units, at] = keptEnd(hiddenEnd.edits, tail.length - kept.tail.length);
    if (secondHalf(s.charCodeAt(start + at)) && firstHalf(s.charCodeAt(start + at - 1))) { units++; at++; }
    tail = tail.slice(units); omitted += charsBetween(s, start, start + at);
  }
  return { head, tail, omitted };
}

// A longer argument (a commit message) shows as its first line cut to ARG_CHARS. Only the
// start of that line, up to OUTPUT_CHARS, is hidden: an argument may be megabytes.
function shortened(arg) {
  const s = String(arg ?? ""), line = s.indexOf("\n");
  const end = Math.min(line < 0 ? s.length : line, OUTPUT_CHARS), first = hiddenHead(s, end).text;
  if (first.length > ARG_CHARS) return `${first.slice(0, ARG_CHARS)}…`;
  return end === s.length ? first : `${first}…`;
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

// afterClear(entries, last) → the records a console shows after its Clear All: those after
// `last`, the id of the last record it had read when it was pressed, in the log's order.
// That is the order records were added (appendEntries), not their time: a record's time is
// when its command started, so one that started earlier and ended later still shows. `last`
// gone from the log (the oldest were dropped to keep it within LOG_BYTES, it among them):
// all of them. last null: all of them.
export function afterClear(entries, last) {
  if (last == null) return entries;
  const i = entries.findIndex((e) => e.id === last);
  return i < 0 ? entries : entries.slice(i + 1);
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
