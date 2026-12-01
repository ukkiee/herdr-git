// Syntax colors for the Diff tab's rows, worked out here: the editor that colors the Files
// preview can't paint a row's background, and its tokens can't be read out. Pure: no herdr
// import (diff-syntax.test.mjs).
//
// A language is a family's rules (comment marks, string quotes, word lists), picked by the
// name editorLanguage gives the file; a name with no rules here stays in one color. Lines
// are read character by character and words looked up in sets: the app's engine refuses a
// regular expression with more than 255 groups and runs long alternations slowly.
//
// The two files are read the way they run: in each hunk from its first line, the old side
// (context and deleted lines) and the new side (context and added lines) each carry what a
// line leaves open (a block comment, a long string) to their own next line. A context line
// shows the new side's colors. A hunk that starts inside a block comment or a long string
// is read wrong until it ends there: the lines above the hunk aren't in the diff.

import { editorLanguage } from "./editor-language.js";

// The color kinds, in the order a piece numbers them. The names are the Files preview's
// syntax keys; "plain" is the text color.
export const KINDS = ["plain", "keyword", "string", "comment", "function", "type", "number", "constant"];
const PLAIN = 0, KEYWORD = 1, STRING = 2, COMMENT = 3, FUNCTION = 4, TYPE = 5, NUMBER = 6, CONSTANT = 7;

// A painted row is a flat list of numbers, one per piece: start * 8 + kind. A piece runs to
// the next one's start, the last to the line's end, and the first starts at 0. Spaces go
// with the piece after them, so only the last piece can end in a space: a piece drawn as an
// element of its own keeps its width whatever the text renderer does with trailing spaces.
export const pieceStart = (n) => n >> 3;
export const pieceKind = (n) => n & 7;

// Found with a regular expression: in the app's engine it is several times faster than a
// loop over the characters, and layers runs for every row on screen at every draw.
const NOT_ASCII = /[^\x20-\x7e]/g;

// layers(text, colors, from, to) → the columns from..to of a painted line as one text per
// kind ([{ kind, text }], in the order the kinds first show), each from column from with the
// other kinds' characters as spaces: drawn over each other from the same place, they show
// every character in its column, in its color. Only printable ASCII is known to be as wide
// as a space; any other character can be wider (Hangul, CJK, emoji) or have no width (a
// combining mark). So null, for drawing the pieces side by side instead, when the first such
// character in view isn't in the last piece in view: a later piece's layer would hold a
// space in its place. A comment or string at the end of the line may hold any character.
export function layers(text, colors, from, to) {
  if (to > text.length) to = text.length;
  NOT_ASCII.lastIndex = from;
  const found = NOT_ASCII.exec(text);
  const wide = found && found.index < to ? found.index : to;
  const kinds = [], texts = [], ends = [], at = [-1, -1, -1, -1, -1, -1, -1, -1];
  const count = colors.length;
  let k = 0;
  while (k + 1 < count && colors[k + 1] >> 3 <= from) k++;
  for (; k < count; k++) {
    const piece = colors[k];
    const s = Math.max(piece >> 3, from);
    if (s >= to) break;
    if (s > wide) return null;
    const e = k + 1 < count ? Math.min(colors[k + 1] >> 3, to) : to;
    const kind = piece & 7;
    let n = at[kind];
    if (n < 0) { n = at[kind] = kinds.length; kinds.push(kind); texts.push(""); ends.push(from); }
    const gap = s - ends[n];
    texts[n] += gap ? " ".repeat(gap) + text.slice(s, e) : text.slice(s, e);
    ends[n] = e;
  }
  const out = [];
  for (let n = 0; n < kinds.length; n++) out.push({ kind: kinds[n], text: texts[n] });
  return out;
}

// A line longer than this (a minified file, a data blob) is drawn in one color and leaves
// what its side carries as it was: reading it would hold up the rows around it.
export const LONG_LINE = 4000;
// Characters read in one part of a paint (paintSome): a part runs in one timer turn of the
// app, which draws nothing meanwhile. Each row also counts ROW_COST.
export const SLICE = 8000;
const ROW_COST = 16;

// diffSyntax(path) → the rules for the file's language, or null when there are none.
export function diffSyntax(path) {
  const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
  const dot = name.lastIndexOf(".");
  return (dot > 0 ? BY_EXTENSION.get(name.slice(dot + 1)) : undefined) ?? LANGUAGES.get(editorLanguage(path)) ?? null;
}

// paintJob(syntax, rows) → a paint of the Diff tab's rows ([{ kind, text }], text with its
// tabs already spaces), or null without a syntax. Every field is a plain value or an array,
// so let-go.js empties a closed screen's paint. colors[i]: row i's pieces, null for a row
// drawn in one color, undefined until it is painted. done: every row is.
export function paintJob(syntax, rows) {
  if (!syntax) return null;
  return { syntax, rows, colors: [], next: 0, old: START, new: START, marks: [], count: 0, done: rows.length === 0 };
}

// paintSome(job, budget) → true once every row is painted. Paints the next rows in order
// until about budget characters were read (whole rows: at most one LONG_LINE past it).
export function paintSome(job, budget = SLICE) {
  if (job.done) return true;
  const { rows, colors, syntax } = job;
  let i = job.next, spent = 0, old = job.old, now = job.new;
  while (i < rows.length && spent < budget) {
    const { kind, text } = rows[i];
    spent += text.length + ROW_COST;
    if (kind === "hunk") { old = now = START; colors.push(null); }
    else if (kind === "note" || text.length > LONG_LINE) colors.push(null);
    else if (kind === "add") { now = syntax.read(syntax, text, now, job); colors.push(pieces(text, job)); }
    else if (kind === "del") { old = syntax.read(syntax, text, old, job); colors.push(pieces(text, job)); }
    else if (same(old, now)) { now = old = syntax.read(syntax, text, now, job); colors.push(pieces(text, job)); }
    else {
      const after = syntax.read(syntax, text, now, job);
      colors.push(pieces(text, job));
      old = syntax.read(syntax, text, old, job);
      job.count = 0;
      now = after;
      spent += text.length;
    }
    i++;
  }
  job.next = i; job.old = old; job.new = now;
  if (i >= rows.length) { job.done = true; job.rows = []; job.marks = []; }
  return job.done;
}

// ---- what a line leaves open

// m: the mode, c: the text that closes it, e: a backslash escapes that text, d: brace depth
// (CSS) or the indent a block scalar's lines are deeper than (YAML).
const NORMAL = 0, BLOCK = 1, LONG_STRING = 2, HEREDOC = 3, TAG = 4, TAG_STRING = 5, RAW = 6, FENCE = 7, YAML_BLOCK = 8;
// In markup, x: the rules a <script> or <style> body is read by, s: what its last line left
// open (TAG and RAW only).
const START = Object.freeze({ m: NORMAL, c: "", e: false, d: 0 });
const state = (m, c = "", e = false, d = 0) => (m === NORMAL && d === 0 ? START : { m, c, e, d });
const same = (a, b) => a === b || (a.m === b.m && a.c === b.c && a.e === b.e && a.d === b.d && a.x === b.x && (a.s === b.s || (a.s !== undefined && b.s !== undefined && same(a.s, b.s))));

// A colored stretch of the line being read, kept in the job's own list (start, end, kind).
function mark(job, s, e, kind) {
  if (e <= s) return;
  const a = job.marks, n = job.count;
  a[n] = s; a[n + 1] = e; a[n + 2] = kind;
  job.count = n + 3;
}

// The marks of one line as its pieces (see pieceStart); null for a line with none.
function pieces(text, job) {
  const a = job.marks, n = job.count;
  job.count = 0;
  if (!n) return null;
  const list = [];
  let pos = 0, last = -1;
  for (let k = 0; k < n; k += 3) {
    const s = a[k], kind = a[k + 2];
    if (s < pos) continue;
    let from = s;
    while (from > pos && text.charCodeAt(from - 1) === 32) from--;
    if (from > pos) {
      if (last !== PLAIN) { list.push(pos * 8 + PLAIN); last = PLAIN; }
    } else from = pos;
    if (kind !== last) { list.push(from * 8 + kind); last = kind; }
    pos = a[k + 1];
  }
  let rest = pos;
  while (rest < text.length && text.charCodeAt(rest) === 32) rest++;
  if (rest < text.length && last !== PLAIN) list.push(pos * 8 + PLAIN);
  return list;
}

// ---- characters

const isDigit = (c) => c >= 48 && c <= 57;
const isLetter = (c) => (c >= 97 && c <= 122) || (c >= 65 && c <= 90);
const isUpper = (c) => c >= 65 && c <= 90;
const isLower = (c) => c >= 97 && c <= 122;
const isHex = (c) => isDigit(c) || ((c | 32) >= 97 && (c | 32) <= 102);

// Where a backslash-escaped close (a quote) is, from `from` on: the index after it, or -1.
function closeAt(text, from, close, escapes) {
  for (let j = from; ;) {
    const k = text.indexOf(close, j);
    if (k < 0) return -1;
    if (!escapes) return k + close.length;
    let b = k - 1;
    while (b >= from && text.charCodeAt(b) === 92) b--;
    if ((k - 1 - b) % 2 === 0) return k + close.length;
    j = k + 1;
  }
}

// Whether the quote at i opens $'…': an odd run of "$" before it, $$ being the shell's PID
// ($$$' is the PID and then $'), and an escaped first "$" a plain character (\$'q').
function ansiQuote(text, i) {
  let b = i - 1;
  while (b >= 0 && text.charCodeAt(b) === 36) b--;
  return (i - 1 - b - (escaped(text, b + 1) ? 1 : 0)) % 2 === 1;
}

// Whether the character at i follows an odd run of backslashes.
function escaped(text, i) {
  let b = i - 1;
  while (b >= 0 && text.charCodeAt(b) === 92) b--;
  return (i - 1 - b) % 2 === 1;
}

// The index after the name that starts at i.
function nameEnd(L, text, i) {
  let j = i + 1;
  while (j < text.length) {
    const c = text.charCodeAt(j);
    if (c < 128 ? L.part[c] : 1) j++;
    else break;
  }
  return j;
}

// A CamelCase name (a type in most families) and an ALL_CAPS one (a constant).
function isCamel(text, i, j) {
  if (!isUpper(text.charCodeAt(i))) return false;
  for (let k = i + 1; k < j; k++) if (isLower(text.charCodeAt(k))) return true;
  return false;
}
function isCaps(text, i, j) {
  if (j - i < 2 || !isUpper(text.charCodeAt(i))) return false;
  for (let k = i + 1; k < j; k++) {
    const c = text.charCodeAt(k);
    if (!isUpper(c) && !isDigit(c) && c !== 95) return false;
  }
  return true;
}

// A soft keyword (async, type, get, match…) is one only when a space and something it can
// stand before follow it: "type Name =" but not "type = 1", "obj.type" or "type in obj".
// With brace, also a closing "}" (Swift's "{ get set }").
function softHere(text, j, brace) {
  if (brace && text.charCodeAt(j) === 125) return true;
  if (text.charCodeAt(j) !== 32) return false;
  let k = j + 1;
  while (text.charCodeAt(k) === 32) k++;
  const c = text.charCodeAt(k);
  if (brace && c === 125) return true;
  if (isLetter(c)) {
    let e = k + 1;
    while (isLetter(text.charCodeAt(e))) e++;
    return !(e - k <= 10 && OPERATOR_WORDS.has(text.slice(k, e)) && !isDigit(text.charCodeAt(e)) && text.charCodeAt(e) !== 95);
  }
  return c === 95 || c === 36 || c >= 128 || c === 123 || c === 91 || c === 42 || c === 34 || c === 39 || c === 96 || c === 40;
}

// Words that join two values: a soft keyword before one of them is a name.
const OPERATOR_WORDS = new Set(["in", "of", "instanceof", "is", "as", "and", "or", "not", "satisfies"]);

// After these a slash starts a regular expression, not a division; after ">" only as "=>".
// Not after "<", "}" or a lone ">": in JSX and TSX "</a>" closes a tag, and "{n}/{total}"
// or "<i>/</i>" is text, and a second slash on the line would end the "expression".
const BEFORE_REGEX = new Uint8Array(128);
for (const ch of "(,=:[!&|?{;+-*%>~^") BEFORE_REGEX[ch.charCodeAt(0)] = 1;

// ---- code: the families with comments, strings, numbers and words

function readCode(L, text, st, job) {
  const n = text.length;
  let i = 0, d = st.d, heredoc = "";
  if (st.m === BLOCK) {
    const end = text.indexOf(st.c);
    if (end < 0) { mark(job, 0, n, COMMENT); return st; }
    i = end + st.c.length;
    mark(job, 0, i, COMMENT);
  } else if (st.m === LONG_STRING) {
    const end = closeAt(text, 0, st.c, st.e);
    if (end < 0) { mark(job, 0, n, STRING); return st; }
    i = end;
    mark(job, 0, i, STRING);
  } else if (st.m === HEREDOC) {
    mark(job, 0, n, STRING);
    return text.trim() === st.c ? state(NORMAL, "", false, d) : st;
  }
  // A script's first line, #!/usr/bin/env node: a comment in every language (#![ in Rust is
  // an attribute).
  if (i === 0 && text.charCodeAt(0) === 35 && text.charCodeAt(1) === 33 && (text.charCodeAt(2) === 47 || text.charCodeAt(2) === 32)) {
    mark(job, 0, n, COMMENT);
    return state(NORMAL, "", false, d);
  }
  // prev: the last character that wasn't a space (0 at the start), for regular expressions
  // and member names. after: the kind the next name takes ("class" Name). first: no token
  // yet on this line.
  let prev = 0, prevKeyword = false, after = 0, first = i === 0, head = null;
  // Shell arithmetic, $(( )) and (( )), open on this line: "<<" in it is a shift.
  let arith = 0;
  // A CSS name before ":" is a property, unless a "{" follows on the line (a:hover {). After
  // ": " comes a value ($primary: #36f;) until the next "{", "}" or ";".
  // atRule: in an at-rule's prelude, where a selector may stand (@at-root .x {, @scope (.a)),
  // but a.b is a module's member (@include mq.up(md)) and #fff after an operator a color.
  const lastOpen = L.css ? blockOpen(text) : -1;
  let value = false, atRule = false;
  // No rule at the top holds a declaration ("color: red;"), so one there means the hunk
  // started inside a rule (its context lines usually do) and the depth read so far is short.
  // An SCSS map's "xs: 0," has no ";" and doesn't count.
  if (L.css && d === 0 && i === 0 && lastOpen < 0 && declaration(L, text)) d = 1;
  if (L.targets && i === 0) i = makeTarget(text, job);
  while (i < n) {
    const c = text.charCodeAt(i);
    if (c === 32) { i++; continue; }
    const f = c < 128 ? L.first[c] : 0;
    if (f) {
      let open = -1;
      if (f & 2) {
        for (let k = 0; k < L.block.length; k++) {
          const [o, close, atStart] = L.block[k];
          if ((!atStart || i === 0) && text.startsWith(o, i)) {
            const end = text.indexOf(close, i + o.length);
            if (end < 0) { mark(job, i, n, COMMENT); return state(BLOCK, close, false, d); }
            mark(job, i, end + close.length, COMMENT);
            i = end + close.length; open = k;
            break;
          }
        }
        if (open >= 0) continue;
      }
      if (f & 1 && lineCommentAt(L, text, i, first)) { mark(job, i, n, COMMENT); break; }
      if (f & 4) {
        // The shell's $'…' (ANSI-C quoting), where a backslash escapes, \' too.
        if (L.escapedQuotes && c === 39 && i > 0 && text.charCodeAt(i - 1) === 36 && ansiQuote(text, i)) {
          const end = closeAt(text, i + 1, "'", true);
          if (end < 0) { mark(job, i - 1, n, STRING); return state(LONG_STRING, "'", true, d); }
          mark(job, i - 1, end, STRING);
          i = end; prev = 34; prevKeyword = false; after = 0; first = false;
          continue;
        }
        // In the shell a quote after an odd run of backslashes is a character: echo \"hi\".
        if (L.escapedQuotes && i > 0 && text.charCodeAt(i - 1) === 92 && escaped(text, i)) { i++; prev = c; prevKeyword = false; after = 0; first = false; continue; }
        if (L.charQuote && c === 39) {
          // Julia's transpose: x', A[1]', (a)'.
          const before = i > 0 ? text.charCodeAt(i - 1) : 32;
          if (L.transpose && (L.part[before] || before === 41 || before === 93 || before === 125 || before === 39 || before === 46)) { i++; prev = 39; first = false; continue; }
          const end = charEnd(text, i);
          if (end > 0) { mark(job, i, end, STRING); i = end; prev = 39; prevKeyword = false; first = false; continue; }
          i++; prev = 39; first = false;
          continue;
        }
        for (let k = 0; k < L.strings.length; k++) {
          const s = L.strings[k];
          if (!text.startsWith(s.open, i)) continue;
          const end = closeAt(text, i + s.open.length, s.close, s.esc);
          if (end < 0) {
            mark(job, i, n, STRING);
            return s.multi ? state(LONG_STRING, s.close, s.esc, d) : (heredoc ? state(HEREDOC, heredoc, false, d) : state(NORMAL, "", false, d));
          }
          mark(job, i, end, L.keyStrings && colonNext(text, end) ? KEYWORD : STRING);
          i = end; open = k;
          break;
        }
        if (open >= 0) { prev = 34; prevKeyword = false; after = 0; first = false; continue; }
      }
    }
    // A C++ raw string: R"(…)", u8R"x(…)x", over lines.
    if (L.cppRaw && (c === 82 || c === 117 || c === 85 || c === 76) && !(i > 0 && L.part[text.charCodeAt(i - 1)])) {
      const end = cppRawAt(text, i, job, d);
      if (end) { if (typeof end === "object") return end; i = end; prev = 34; prevKeyword = false; first = false; continue; }
    }
    // A raw string: r"…", r#"…"#, br"…".
    if (L.rawStrings && (c === 114 || (c === 98 && text.charCodeAt(i + 1) === 114))) {
      const end = rawStringAt(text, i, job, d);
      if (end) { if (typeof end === "object") return end; i = end; prev = 34; first = false; continue; }
    }
    // \a, \", \newline: a character (the Lisps), not an escape.
    if (L.charSlash && c === 92 && i + 1 < n) {
      const end = isLetter(text.charCodeAt(i + 1)) ? nameEnd(L, text, i + 1) : i + 2;
      mark(job, i, end, STRING);
      i = end; prev = 34; first = false;
      continue;
    }
    if (L.preproc && c === 35 && first) { i = preprocessor(text, i, job); first = false; prev = 0; continue; }
    if (L.heredoc === "sh" && (c === 40 || c === 41) && text.charCodeAt(i + 1) === c) {
      if (c === 40) arith++;
      else if (arith > 0) arith--;
      i += 2; after = 0; prevKeyword = false; prev = c; first = false;
      continue;
    }
    if (L.heredoc && c === 60 && text.charCodeAt(i + 1) === 60 && arith === 0) {
      const h = heredocAt(text, i, L.heredoc === "sh");
      if (h) { heredoc = h.close; i = h.end; prev = 60; first = false; continue; }
    }
    if (L.dollar && c === 36) {
      const end = variableEnd(L, text, i);
      if (end > i + 1) { mark(job, i, end, CONSTANT); i = end; prev = 97; prevKeyword = false; first = false; continue; }
    }
    if (L.at && c === 64 && i + 1 < n && (L.start[text.charCodeAt(i + 1)] || text.charCodeAt(i + 1) >= 128)) {
      const end = nameEnd(L, text, i + 1);
      mark(job, i, end, L.at);
      if (L.css) atRule = true;
      i = end; prev = 97; first = false;
      continue;
    }
    if (L.symbols && c === 58 && prev !== 58 && text.charCodeAt(i + 1) !== 58 && L.start[text.charCodeAt(i + 1)] && !isDigit(text.charCodeAt(i + 1))) {
      const end = nameEnd(L, text, i + 1);
      mark(job, i, end, CONSTANT);
      i = end; prev = 97; first = false;
      continue;
    }
    // A selector's #id and .class are types, a value's #hex color a number.
    if (L.css) {
      // A selector: outside every rule, a line's start, or before the line's "{" (".a .b, .c {"
      // in @media).
      const beforeOpen = i < lastOpen;
      const selector = !value && prev !== 58 && (d === 0 || first || beforeOpen || atRule);
      if (c === 35 && L.part[text.charCodeAt(i + 1)]) {
        const end = nameEnd(L, text, i + 1);
        let hex = (value || prev === 58 || (atRule && prev !== 97) || (d > 0 && !beforeOpen)) && [4, 5, 7, 9].includes(end - i);
        for (let k = i + 1; hex && k < end; k++) hex = isHex(text.charCodeAt(k));
        if (hex || selector) mark(job, i, end, hex ? NUMBER : TYPE);
        i = end; prev = 97; first = false;
        continue;
      }
      if (c === 46 && selector && L.start[text.charCodeAt(i + 1)] && !(atRule && i > 0 && L.part[text.charCodeAt(i - 1)])) {
        const end = nameEnd(L, text, i + 1);
        mark(job, i, end, TYPE);
        i = end; prev = 97; first = false;
        continue;
      }
      if (c === 33 && text.startsWith("important", i + 1)) { mark(job, i, i + 10, KEYWORD); i += 10; continue; }
      if (c === 123) { d++; value = atRule = false; }
      else if (c === 125) { if (d > 0) d--; value = atRule = false; }
      else if (c === 59) value = atRule = false;
      else if (c === 58 && text.charCodeAt(i + 1) === 32) value = true;
    }
    if (isDigit(c) || (c === 46 && isDigit(text.charCodeAt(i + 1)) && prev !== 97) || (L.css && c === 45 && isDigit(text.charCodeAt(i + 1)) && prev !== 97)) {
      const end = numberEnd(text, i, L.digitQuotes);
      mark(job, i, end, NUMBER);
      i = end; prev = 48; prevKeyword = false; after = 0; first = false;
      continue;
    }
    if (c < 128 ? L.start[c] : true) {
      const j = nameEnd(L, text, i);
      const member = i > 0 && text.charCodeAt(i - 1) === 46 && text.charCodeAt(i - 2) !== 46;
      let kind = 0;
      const named = after;
      after = 0;
      if (!member && j - i <= L.longest) {
        const word = L.caseless ? text.slice(i, j).toLowerCase() : text.slice(i, j);
        if (first) head = L.lineKeywords.get(word) ?? null;
        if (L.keywords.has(word) || (head && head.has(word)) || (first && L.lead.has(word) && (j === n || text.charCodeAt(j) === 32 || text.charCodeAt(j) === 9)) || (L.soft.has(word) && softHere(text, j, L.softBrace))) {
          kind = KEYWORD;
          after = L.defs.get(word) ?? 0;
          if (after && !nameNext(L, text, j)) after = 0;
        } else if (named) kind = named;
        else if (L.constants.has(word)) kind = CONSTANT;
        else if (L.types.has(word)) kind = TYPE;
      } else if (named) kind = named;
      if (!kind) {
        const next = text.charCodeAt(j);
        if (L.calls && next === 40) kind = FUNCTION;
        else if (L.lispCalls && prev === 40) kind = FUNCTION;
        else if (L.macros && next === 33 && text.charCodeAt(j + 1) !== 61) kind = FUNCTION;
        else if (L.css && d > 0 && j > lastOpen && colonNext(text, j)) kind = KEYWORD;
        else if (L.symbols && next === 58 && text.charCodeAt(j + 1) === 32) kind = CONSTANT;
        else if (L.camel && isCamel(text, i, j)) kind = TYPE;
        else if (L.caps && isCaps(text, i, j)) kind = CONSTANT;
      }
      if (kind) mark(job, i, j, kind);
      prevKeyword = kind === KEYWORD;
      i = j; prev = 97; first = false;
      continue;
    }
    if (L.regex && c === 47 && (prev === 0 || prevKeyword || (prev < 128 && BEFORE_REGEX[prev] && (prev !== 62 || arrowBefore(text, i))))) {
      const end = regexEnd(text, i);
      if (end > 0) { mark(job, i, end, STRING); i = end; prev = 34; prevKeyword = false; first = false; continue; }
    }
    after = 0; prevKeyword = false; prev = c; first = false;
    i++;
  }
  return heredoc ? state(HEREDOC, heredoc, false, d) : state(NORMAL, "", false, d);
}

function lineCommentAt(L, text, i, first) {
  if (L.lineAt === START_ONLY && !first) return false;
  // PHP 8's #[Attribute] is code.
  if (L.hashAttributes && text.charCodeAt(i) === 35 && text.charCodeAt(i + 1) === 91) return false;
  const before = i > 0 ? text.charCodeAt(i - 1) : 32;
  if (before === 92) return false;
  if (L.lineAt === WORD && before !== 32 && before !== 59) return false;
  for (let k = 0; k < L.line.length; k++) if (text.startsWith(L.line[k], i)) return true;
  return false;
}

// The index after a character literal at i ('a', '\n', '\u{1F600}'), or 0 for a quote
// that starts none (a Rust lifetime or label).
function charEnd(text, i) {
  const c = text.charCodeAt(i + 1);
  if (c === 92) {
    const k = text.indexOf("'", i + 3);
    return k > 0 && k - i <= 12 ? k + 1 : 0;
  }
  if (text.charCodeAt(i + 2) === 39 && c !== 39) return i + 3;
  if (c >= 0xd800 && c <= 0xdbff && text.charCodeAt(i + 3) === 39) return i + 4;
  return 0;
}

// r"…", r#"…"#, br"…" at i: the index after it, a state when it runs past the line, or 0.
function rawStringAt(text, i, job, d) {
  let k = text.charCodeAt(i) === 98 ? i + 2 : i + 1;
  if (i > 0 && (isLetter(text.charCodeAt(i - 1)) || isDigit(text.charCodeAt(i - 1)) || text.charCodeAt(i - 1) === 95)) return 0;
  let hashes = 0;
  while (text.charCodeAt(k) === 35) { k++; hashes++; }
  if (text.charCodeAt(k) !== 34) return 0;
  const close = '"' + "#".repeat(hashes);
  const end = text.indexOf(close, k + 1);
  if (end < 0) { mark(job, i, text.length, STRING); return state(LONG_STRING, close, false, d); }
  mark(job, i, end + close.length, STRING);
  return end + close.length;
}

// R"delim(…)delim" with an optional u8, u, U or L before it: the index after it, its open
// state when it runs on, or 0 when none starts at i.
function cppRawAt(text, i, job, d) {
  let j = i;
  if (text.charCodeAt(j) === 117 && text.charCodeAt(j + 1) === 56) j += 2;
  else if (text.charCodeAt(j) !== 82) j++;
  if (text.charCodeAt(j) !== 82 || text.charCodeAt(j + 1) !== 34) return 0;
  const open = text.indexOf("(", j + 2);
  if (open < 0 || open - j - 2 > 16) return 0;
  for (let k = j + 2; k < open; k++) {
    const t = text.charCodeAt(k);
    if (t === 32 || t === 92 || t === 41 || t === 34) return 0;
  }
  const close = ")" + text.slice(j + 2, open) + '"';
  const end = text.indexOf(close, open + 1);
  if (end < 0) { mark(job, i, text.length, STRING); return state(LONG_STRING, close, false, d); }
  mark(job, i, end + close.length, STRING);
  return end + close.length;
}

// #include <x.h>, #define, #pragma: the directive is a keyword, an include's <file> a string.
function preprocessor(text, i, job) {
  let j = i + 1;
  while (text.charCodeAt(j) === 32) j++;
  let k = j;
  while (k < text.length && isLetter(text.charCodeAt(k))) k++;
  if (k === j) return i + 1;
  mark(job, i, k, KEYWORD);
  const word = text.slice(j, k);
  if (word !== "include" && word !== "import") return k;
  let s = k;
  while (text.charCodeAt(s) === 32) s++;
  if (text.charCodeAt(s) !== 60) return k;
  const end = text.indexOf(">", s);
  if (end < 0) return k;
  mark(job, s, end + 1, STRING);
  return end + 1;
}

// <<EOF, <<-'EOF', <<~EOS: the word that ends the heredoc on a line of its own. Only the
// shell takes a space before the word; elsewhere "list << item" is an append, so the word
// follows at once and is quoted or starts with a capital.
function heredocAt(text, i, shell) {
  let j = i + 2;
  const c = text.charCodeAt(j);
  if (c === 60 || c === 61) return null;
  if (c === 45 || c === 126) j++;
  if (shell) while (text.charCodeAt(j) === 32) j++;
  const q = text.charCodeAt(j);
  if (q === 34 || q === 39) j++;
  let k = j;
  while (k < text.length && (isLetter(text.charCodeAt(k)) || isDigit(text.charCodeAt(k)) || text.charCodeAt(k) === 95)) k++;
  const lead = text.charCodeAt(j);
  if (k === j || !(isUpper(lead) || (isLower(lead) && (shell || q === 34 || q === 39)))) return null;
  const close = text.slice(j, k);
  if (q === 34 || q === 39) k++;
  return { close, end: k };
}

// $NAME, ${…}, $1, $@ (shell); $(VAR), ${VAR}, $@ (make); $name (SCSS). The index after it.
function variableEnd(L, text, i) {
  const c = text.charCodeAt(i + 1);
  if (c === 123) { const k = text.indexOf("}", i + 2); return k < 0 ? i + 1 : k + 1; }
  if (c === 40) {
    if (L.dollar !== "make") return i + 1;
    const k = text.indexOf(")", i + 2);
    return k < 0 ? i + 1 : k + 1;
  }
  if (c < 128 && L.start[c] && c !== 36) return nameEnd(L, text, i + 1);
  if (L.dollar === "scss") return i + 1;
  if (isDigit(c) || (c < 128 && "@*#?$!-<^%+|".includes(text[i + 1]))) return i + 2;
  return i + 1;
}

// A make target at the start of a line ("build: deps", ".PHONY: all"), not an assignment.
function makeTarget(text, job) {
  if (!text.length || text.charCodeAt(0) === 32 || text.charCodeAt(0) === 35) return 0;
  const k = text.indexOf(":");
  if (k <= 0 || text.charCodeAt(k + 1) === 61 || text.charCodeAt(k + 1) === 58) return 0;
  for (let j = 0; j < k; j++) { const c = text.charCodeAt(j); if (c === 61 || c === 36 || c === 40) return 0; }
  mark(job, 0, k, FUNCTION);
  return k;
}

function numberEnd(text, i, quotes) {
  const n = text.length;
  const hex = text.charCodeAt(i) === 48 && (text.charCodeAt(i + 1) | 32) === 120;
  let j = i + 1;
  while (j < n) {
    const c = text.charCodeAt(j);
    if (isLetter(c) || isDigit(c) || c === 95) j++;
    else if (c === 46 && isDigit(text.charCodeAt(j + 1))) j++;
    // C++14 and C23 digit separators: 1'000'000, 0xFF'FF. Not in the shell, where 1'2' is 12.
    else if (quotes && c === 39 && (hex ? isHex(text.charCodeAt(j + 1)) : isDigit(text.charCodeAt(j + 1)))) j++;
    else if ((c === 43 || c === 45) && !hex && (text.charCodeAt(j - 1) | 32) === 101 && isDigit(text.charCodeAt(j + 1))) j++;
    else break;
  }
  return j;
}

// Whether the ">" before i (spaces between) ends a "=>".
function arrowBefore(text, i) {
  let k = i - 1;
  while (k > 0 && text.charCodeAt(k) === 32) k--;
  return text.charCodeAt(k - 1) === 61;
}

// /…/flags on this line: the index after it, or 0 when the slash starts none.
function regexEnd(text, i) {
  const n = text.length;
  let j = i + 1, inClass = false;
  if (j >= n || text.charCodeAt(j) === 32) return 0;
  for (; j < n; j++) {
    const c = text.charCodeAt(j);
    if (c === 92) j++;
    else if (c === 91) inClass = true;
    else if (c === 93) inClass = false;
    else if (c === 47 && !inClass) break;
  }
  if (j >= n) return 0;
  j++;
  while (j < n && isLetter(text.charCodeAt(j))) j++;
  return j;
}

// The line's last "{" that opens a block: not one in a string or a comment, nor Sass's #{ }.
function blockOpen(text) {
  let last = -1, quote = 0;
  for (let k = 0; k < text.length; k++) {
    const t = text.charCodeAt(k);
    if (quote) {
      if (t === 92) k++;
      else if (t === quote) quote = 0;
    } else if (t === 34 || t === 39) quote = t;
    else if (t === 123) { if (text.charCodeAt(k - 1) !== 35) last = k; }
    else if (t === 47 && text.charCodeAt(k + 1) === 42) {
      const end = text.indexOf("*/", k + 2);
      if (end < 0) break;
      k = end + 1;
    } else if (t === 47 && text.charCodeAt(k + 1) === 47 && (k === 0 || text.charCodeAt(k - 1) === 32)) break;
  }
  return last;
}

// "name: value;" from the line's start: a CSS declaration. Not a selector ("a:hover,",
// "a::before"), nor an SCSS map's entry ("xs: 0," or its last, "lg: 1px) !default;").
function declaration(L, text) {
  let i = 0;
  while (text.charCodeAt(i) === 32) i++;
  const c = text.charCodeAt(i);
  if (!(c < 128 && L.start[c])) return false;
  let j = nameEnd(L, text, i);
  while (text.charCodeAt(j) === 32) j++;
  if (text.charCodeAt(j) !== 58 || text.charCodeAt(j + 1) === 58) return false;
  const semi = text.lastIndexOf(";");
  if (semi < j) return false;
  let depth = 0;
  for (let k = j + 1; k < semi; k++) {
    const t = text.charCodeAt(k);
    if (t === 40) depth++;
    else if (t === 41 && --depth < 0) return false;
  }
  let k = semi + 1;
  while (text.charCodeAt(k) === 32) k++;
  return k === text.length || text.charCodeAt(k) === 125 || text.startsWith("//", k) || text.startsWith("/*", k);
}

// Whether ":" follows (spaces between): a JSON key, a CSS property, a Ruby "key: value".
function colonNext(text, j) {
  while (text.charCodeAt(j) === 32) j++;
  return text.charCodeAt(j) === 58;
}

// Whether a name follows (after spaces): "class Name" yes, "func (r T) Name" no.
function nameNext(L, text, j) {
  while (text.charCodeAt(j) === 32) j++;
  const c = text.charCodeAt(j);
  return c < 128 ? L.start[c] === 1 : !Number.isNaN(c);
}

// ---- markup: HTML and XML

const NAME_STOP = new Uint8Array(128);
for (const ch of " =>/\"'<") NAME_STOP[ch.charCodeAt(0)] = 1;

function readMarkup(L, text, st, job) {
  const n = text.length;
  let i = 0, m = st.m, c = st.c, x = st.x ?? null, s = st.s ?? START, attr = "";
  while (i < n) {
    if (m === BLOCK || m === LONG_STRING) {
      const k = text.indexOf(c, i);
      const kind = m === BLOCK ? COMMENT : STRING;
      if (k < 0) { mark(job, i, n, kind); return state(m, c); }
      mark(job, i, k + c.length, kind);
      i = k + c.length; m = NORMAL;
      continue;
    }
    if (m === RAW) {
      const k = closeTag(text, i, c);
      const end = k < 0 ? n : k;
      if (x && end > i) s = embedded(x, text, i, end, s, job);
      if (k < 0) return { m: RAW, c, e: false, d: 0, x, s };
      i = k; m = NORMAL; x = null; s = START;
      continue;
    }
    if (m === TAG_STRING) {
      const k = text.indexOf(c, i);
      if (k < 0) { mark(job, i, n, STRING); return state(TAG_STRING, c); }
      mark(job, i, k + 1, STRING);
      i = k + 1; m = TAG; c = "";
      continue;
    }
    const ch = text.charCodeAt(i);
    if (m === TAG) {
      if (ch === 32 || ch === 61) { i++; continue; }
      if (ch === 62) { i++; m = c ? RAW : NORMAL; s = START; if (!c) x = null; continue; }
      if ((ch === 47 || ch === 63) && text.charCodeAt(i + 1) === 62) { i += 2; m = NORMAL; c = ""; x = null; continue; }
      if (ch === 34 || ch === 39) {
        const k = text.indexOf(text[i], i + 1);
        if (k < 0) { mark(job, i, n, STRING); return state(TAG_STRING, text[i]); }
        mark(job, i, k + 1, STRING);
        if (c && (attr === "lang" || attr === "type")) x = bodyRules(c, attr, text.slice(i + 1, k).toLowerCase(), x);
        i = k + 1; attr = "";
        continue;
      }
      let j = i + 1;
      while (j < n && !(text.charCodeAt(j) < 128 && NAME_STOP[text.charCodeAt(j)])) j++;
      mark(job, i, j, TYPE);
      if (c) attr = text.slice(i, j).toLowerCase();
      i = j;
      continue;
    }
    if (ch === 60) {
      if (text.startsWith("<!--", i)) { m = BLOCK; c = "-->"; mark(job, i, i + 4, COMMENT); i += 4; continue; }
      if (text.startsWith("<![CDATA[", i)) { m = LONG_STRING; c = "]]>"; mark(job, i, i + 9, STRING); i += 9; continue; }
      const next = text.charCodeAt(i + 1);
      const s = next === 47 || next === 33 || next === 63 ? i + 2 : i + 1;
      if (isLetter(text.charCodeAt(s))) {
        let j = s + 1;
        while (j < n && !(text.charCodeAt(j) < 128 && NAME_STOP[text.charCodeAt(j)])) j++;
        mark(job, s, j, KEYWORD);
        const name = next === 47 ? "" : text.slice(s, j).toLowerCase();
        c = L.bodies && (name === "script" || name === "style") ? "</" + name : "";
        x = c ? bodyRules(c, "", "", null) : null;
        m = TAG; i = j;
        continue;
      }
    } else if (ch === 38) {
      let k = i + 1;
      while (k < n && k - i < 12 && text.charCodeAt(k) !== 59 && text.charCodeAt(k) !== 32) k++;
      if (k > i + 1 && text.charCodeAt(k) === 59) { mark(job, i, k + 1, CONSTANT); i = k + 1; continue; }
    }
    i++;
  }
  if ((m === TAG || m === RAW) && c) return { m, c, e: false, d: 0, x, s };
  return m === NORMAL ? START : state(m, c);
}

// The index of the closing tag c ("</script") from i, in any case (</SCRIPT> too), or -1.
function closeTag(text, i, c) {
  for (let k = text.indexOf("</", i); k >= 0; k = text.indexOf("</", k + 2)) {
    if (text.slice(k, k + c.length).toLowerCase() === c) return k;
  }
  return -1;
}

// The rules a <script> or <style> body is read by, from the tag (close: "</script" or
// "</style") and its lang or type attribute: JavaScript (TypeScript and JSX too) or JSON for
// a script, CSS (SCSS and Less too) for a style; null for another language (a template, Sass,
// Stylus), drawn in one color. x: the rules so far, for an attribute that says nothing.
const SCRIPT_LANGS = new Set(["js", "jsx", "ts", "tsx", "javascript", "typescript"]);

function bodyRules(close, attr, value, x) {
  if (close === "</style") {
    if (attr !== "lang" || !value) return LANGUAGES.get("css");
    return value === "css" || value === "scss" || value === "less" || value === "postcss" ? LANGUAGES.get("css") : null;
  }
  if (!attr) return LANGUAGES.get("js");
  if (attr === "lang") return SCRIPT_LANGS.has(value) ? LANGUAGES.get("js") : null;
  if (value.includes("json")) return LANGUAGES.get("json");
  if (value === "module" || value.endsWith("javascript") || value.endsWith("ecmascript") || value.endsWith("babel") || value.endsWith("typescript")) return LANGUAGES.get("js");
  return value ? null : x;
}

// Reads text's columns from..to by the rules x after what state s left open, its marks
// moved to those columns; what it leaves open.
function embedded(x, text, from, to, s, job) {
  const count = job.count;
  const after = x.read(x, from === 0 && to === text.length ? text : text.slice(from, to), s, job);
  if (from) for (let k = count; k < job.count; k += 3) { job.marks[k] += from; job.marks[k + 1] += from; }
  return after;
}

// ---- Markdown

function readMarkdown(L, text, st, job) {
  const n = text.length;
  let i = 0;
  while (i < n && text.charCodeAt(i) === 32) i++;
  if (st.m === FENCE) {
    mark(job, 0, n, STRING);
    if (!text.startsWith(st.c, i)) return st;
    let j = i;
    while (text.charCodeAt(j) === st.c.charCodeAt(0)) j++;
    while (text.charCodeAt(j) === 32) j++;
    return j === n ? START : st;
  }
  if (st.m === BLOCK) {
    const k = text.indexOf("-->");
    if (k < 0) { mark(job, 0, n, COMMENT); return st; }
    mark(job, 0, k + 3, COMMENT);
    i = k + 3;
  } else {
    const c = text.charCodeAt(i);
    if ((c === 96 || c === 126) && text.charCodeAt(i + 1) === c && text.charCodeAt(i + 2) === c) {
      let j = i;
      while (text.charCodeAt(j) === c) j++;
      mark(job, 0, n, STRING);
      return state(FENCE, text.slice(i, j));
    }
    if (c === 35) {
      let j = i;
      while (text.charCodeAt(j) === 35) j++;
      if (j - i <= 6 && (j === n || text.charCodeAt(j) === 32)) { mark(job, i, n, KEYWORD); return START; }
    }
    if (c === 62) { mark(job, i, n, COMMENT); return START; }
    if ((c === 45 || c === 42 || c === 43) && text.charCodeAt(i + 1) === 32) { mark(job, i, i + 1, KEYWORD); i += 2; }
    else if (isDigit(c)) {
      let j = i;
      while (isDigit(text.charCodeAt(j))) j++;
      const p = text.charCodeAt(j);
      if ((p === 46 || p === 41) && text.charCodeAt(j + 1) === 32 && j - i <= 9) { mark(job, i, j + 1, KEYWORD); i = j + 2; }
    }
  }
  while (i < n) {
    const c = text.charCodeAt(i);
    if (c === 92) { i += 2; continue; }
    if (c === 96) {
      let j = i;
      while (text.charCodeAt(j) === 96) j++;
      const k = text.indexOf(text.slice(i, j), j);
      if (k < 0) { i = j; continue; }
      mark(job, i, k + (j - i), STRING);
      i = k + (j - i);
      continue;
    }
    if (c === 60 && text.startsWith("<!--", i)) {
      const k = text.indexOf("-->", i + 4);
      if (k < 0) { mark(job, i, n, COMMENT); return state(BLOCK, "-->"); }
      mark(job, i, k + 3, COMMENT);
      i = k + 3;
      continue;
    }
    if (c === 93 && text.charCodeAt(i + 1) === 40) {
      const k = text.indexOf(")", i + 2);
      if (k > 0) { mark(job, i + 2, k, FUNCTION); i = k + 1; continue; }
    }
    i++;
  }
  return START;
}

// ---- YAML (and TOML, which borrows it)

const YAML_CONSTANTS = new Set(["true", "false", "null", "yes", "no", "on", "off", "~", "True", "False", "Null", "NULL", "TRUE", "FALSE", "Yes", "No"]);

function readYaml(L, text, st, job) {
  const n = text.length;
  let i = 0;
  if (st.m === LONG_STRING) {
    const close = tomlClose(text, 0, st.c);
    if (close < 0) { mark(job, 0, n, STRING); return st; }
    mark(job, 0, close, STRING);
    return readValue(L, text, close, job, -1);
  }
  while (i < n && text.charCodeAt(i) === 32) i++;
  if (st.m === YAML_BLOCK) {
    if (i === n || i > st.d) { mark(job, 0, n, STRING); return st; }
  }
  if (i === n) return START;
  const c = text.charCodeAt(i);
  if (c === 35) { mark(job, i, n, COMMENT); return START; }
  if (c === 91 && text.charCodeAt(n - 1) === 93 && !text.includes(",")) { mark(job, i, n, TYPE); return START; }
  // A block scalar's lines are deeper than its key, or than the line when it has none: the
  // block of "- run: |" ends at the item's next key, two columns right of the dash.
  let indent = i;
  while ((text.charCodeAt(i) === 45 || text.charCodeAt(i) === 63) && (text.charCodeAt(i + 1) === 32 || i + 1 === n)) { i += 2; while (text.charCodeAt(i) === 32) i++; }
  const keyAt = i;
  // A key: up to ": " (or ":" at the end), or up to "=" in TOML; quoted or plain.
  const q = text.charCodeAt(i);
  const sep = L.toml ? 61 : 58;
  if (q === 34 || q === 39) {
    const end = closeAt(text, i + 1, text[i], q === 34);
    let j = end;
    while (j > 0 && text.charCodeAt(j) === 32) j++;
    if (end > 0 && text.charCodeAt(j) === sep) { mark(job, i, end, KEYWORD); i = j + 1; indent = keyAt; }
  } else if (i < n && q !== 123 && q !== 91 && q !== 38 && q !== 42 && q !== 33 && q !== 124 && q !== 62) {
    let j = i;
    for (; j < n; j++) {
      const k = text.charCodeAt(j);
      if (L.toml ? k === 61 : k === 58 && (j + 1 === n || text.charCodeAt(j + 1) === 32)) break;
      if (k === 61 && text.charCodeAt(j - 1) === 32) break;
      if (k === 35 && text.charCodeAt(j - 1) === 32) { j = n; break; }
    }
    if (j < n) {
      let e = j;
      while (e > i && text.charCodeAt(e - 1) === 32) e--;
      mark(job, i, e, KEYWORD);
      i = j + 1; indent = keyAt;
    }
  }
  return readValue(L, text, i, job, indent);
}

// The value: strings, comments, anchors and tags, words that are numbers or constants. A
// block indicator ("|", ">") ending the line opens a block deeper than indent.
function readValue(L, text, i, job, indent) {
  const n = text.length;
  // node: a node starts here, where an anchor (&a), alias (*a) or tag (!t) may stand; it
  // does at the value's start and after "[", "{", "," or ":" in a flow collection.
  let blockAt = -1, node = true, flow = 0;
  while (i < n) {
    const k = text.charCodeAt(i);
    if (k === 32) { i++; continue; }
    if (k === 44 || k === 91 || k === 93 || k === 123 || k === 125 || k === 58 || k === 61) {
      if (k === 91 || k === 123) flow++;
      else if ((k === 93 || k === 125) && flow > 0) flow--;
      node = flow > 0 && k !== 93 && k !== 125;
      i++;
      continue;
    }
    if (k === 35 && (i === 0 || text.charCodeAt(i - 1) === 32)) { mark(job, i, n, COMMENT); break; }
    if (k === 34 || k === 39) {
      if (L.toml && text.charCodeAt(i + 1) === k && text.charCodeAt(i + 2) === k) {
        const quotes = text.slice(i, i + 3);
        const close = tomlClose(text, i + 3, quotes);
        if (close < 0) { mark(job, i, n, STRING); return state(LONG_STRING, quotes, false, 0); }
        mark(job, i, close, STRING);
        i = close;
        continue;
      }
      const end = closeAt(text, i + 1, text[i], k === 34);
      const stop = end < 0 ? n : end;
      mark(job, i, stop, STRING);
      i = stop; node = false;
      continue;
    }
    let j = i + 1;
    while (j < n) {
      const t = text.charCodeAt(j);
      if (t === 32 || t === 44 || t === 93 || t === 125) break;
      j++;
    }
    const t = text.charCodeAt(i + 1);
    if (node && ((k === 38 || k === 42) ? isLetter(t) || isDigit(t) || t === 95 || t === 45 : k === 33 && (t === 33 || t === 60 || isLetter(t)))) {
      mark(job, i, j, TYPE);
      node = k !== 42;
    } else if ((k === 124 || k === 62) && blockAt < 0 && indent >= 0) blockAt = i;
    else {
      const word = text.slice(i, j);
      if (YAML_CONSTANTS.has(word)) mark(job, i, j, CONSTANT);
      else if (isNumber(word)) mark(job, i, j, NUMBER);
      node = false;
    }
    i = j;
  }
  if (blockAt >= 0) {
    let j = blockAt + 1;
    while (j < n && text.charCodeAt(j) !== 32 && text.charCodeAt(j) !== 35) j++;
    while (j < n && text.charCodeAt(j) === 32) j++;
    if (j === n || text.charCodeAt(j) === 35) return state(YAML_BLOCK, "", false, indent);
  }
  return START;
}

// The index after a TOML """ or ''' closing from i, or -1; a backslash escapes in """.
function tomlClose(text, i, quotes) {
  const escapes = quotes === '"""';
  for (let j = i; j < text.length; j++) {
    const c = text.charCodeAt(j);
    if (escapes && c === 92) j++;
    else if (text.startsWith(quotes, j)) {
      let e = j + 3;
      // Up to two quotes of the string's own may stand before the closing three.
      while (e < j + 5 && text.charCodeAt(e) === quotes.charCodeAt(0)) e++;
      return e;
    }
  }
  return -1;
}

// 12, -3.5, 1e9, 0x1f, 1_000, .5: a whole word that is a number.
function isNumber(word) {
  let i = word.charCodeAt(0) === 45 || word.charCodeAt(0) === 43 ? 1 : 0;
  if (i >= word.length) return false;
  if (!isDigit(word.charCodeAt(i)) && !(word.charCodeAt(i) === 46 && isDigit(word.charCodeAt(i + 1)))) return false;
  if (word.charCodeAt(i) === 48 && (word.charCodeAt(i + 1) | 32) === 120) {
    for (let k = i + 2; k < word.length; k++) if (!isHex(word.charCodeAt(k)) && word.charCodeAt(k) !== 95) return false;
    return word.length > i + 2;
  }
  let dots = 0, exp = false;
  for (let k = i; k < word.length; k++) {
    const c = word.charCodeAt(k);
    if (isDigit(c) || c === 95) continue;
    if (c === 46 && !exp && ++dots === 1) continue;
    if ((c | 32) === 101 && !exp && k > i) { exp = true; if (word.charCodeAt(k + 1) === 45 || word.charCodeAt(k + 1) === 43) k++; continue; }
    return false;
  }
  return true;
}

// ---- INI and Java properties

function readIni(L, text, st, job) {
  const n = text.length;
  let i = 0;
  while (i < n && text.charCodeAt(i) === 32) i++;
  if (i === n) return START;
  const c = text.charCodeAt(i);
  if (c === 35 || c === 59 || c === 33) { mark(job, i, n, COMMENT); return START; }
  if (c === 91) {
    const k = text.indexOf("]", i);
    mark(job, i, k < 0 ? n : k + 1, TYPE);
    return START;
  }
  let j = i;
  while (j < n) {
    const k = text.charCodeAt(j);
    if (k === 61 || k === 58) break;
    if (k === 32) {
      let s = j;
      while (text.charCodeAt(s) === 32) s++;
      const t = text.charCodeAt(s);
      if (t !== 61 && t !== 58) break;
      j = s;
      break;
    }
    j++;
  }
  let e = j;
  while (e > i && text.charCodeAt(e - 1) === 32) e--;
  mark(job, i, e, KEYWORD);
  i = j + 1;
  while (i < n && text.charCodeAt(i) === 32) i++;
  if (i >= n) return START;
  const v = text.charCodeAt(i);
  if (v === 34) {
    const end = closeAt(text, i + 1, '"', true);
    mark(job, i, end < 0 ? n : end, STRING);
    i = end < 0 ? n : end;
  } else {
    let k = i;
    while (k < n && text.charCodeAt(k) !== 32) k++;
    const word = text.slice(i, k);
    if (k === n || text.charCodeAt(k) === 32) {
      if (YAML_CONSTANTS.has(word)) mark(job, i, k, CONSTANT);
      else if (isNumber(word)) mark(job, i, k, NUMBER);
    }
    i = k;
  }
  for (; i < n; i++) {
    const k = text.charCodeAt(i);
    if ((k === 35 || k === 59) && text.charCodeAt(i - 1) === 32) { mark(job, i, n, COMMENT); break; }
  }
  return START;
}

// ---- the families

const ANY = 0, WORD = 1, START_ONLY = 2;
const DQ = { open: '"', close: '"', esc: true };
const SQ = { open: "'", close: "'", esc: true };
const DQ_LONG = { open: '"', close: '"', esc: true, multi: true };
const SQ_LONG = { open: "'", close: "'", esc: true, multi: true };
const SQ_RAW_LONG = { open: "'", close: "'", esc: false, multi: true };
const TRIPLE_DQ = { open: '"""', close: '"""', esc: true, multi: true };
const TRIPLE_SQ = { open: "'''", close: "'''", esc: true, multi: true };
const BACKTICK = { open: "\x60", close: "\x60", esc: true, multi: true };
const BACKTICK_RAW = { open: "\x60", close: "\x60", esc: false, multi: true };
const C_COMMENTS = { line: ["//"], block: [["/*", "*/"]] };

const C_KEYWORDS = "auto break case const continue default do else enum extern for goto if inline register restrict return sizeof static struct switch typedef union volatile while _Alignas _Alignof _Atomic _Generic _Noreturn _Static_assert _Thread_local";
const C_TYPES = "char double float int long short signed unsigned void bool _Bool _Complex size_t ssize_t ptrdiff_t intptr_t uintptr_t int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t wchar_t FILE";
const CPP_KEYWORDS = C_KEYWORDS + " alignas alignof and asm catch class concept consteval constexpr constinit const_cast co_await co_return co_yield decltype delete dynamic_cast explicit export friend mutable namespace new noexcept not operator or private protected public reinterpret_cast requires static_assert static_cast template this thread_local throw try typeid typename using virtual xor";
const JAVA_KEYWORDS = "abstract assert break case catch class continue default do else enum extends final finally for if implements import instanceof interface native new package private protected public return static strictfp super switch synchronized this throw throws transient try volatile while";
const JS_KEYWORDS = "break case catch class const continue debugger default delete do else enum export extends finally for function if implements import in instanceof interface let new private protected public return static super switch this throw try typeof var void while with yield await";

const SH = {
  line: ["#"], lineAt: WORD, strings: [DQ_LONG, SQ_RAW_LONG], heredoc: "sh", dollar: "sh", escapedQuotes: true, calls: true,
  keywords: "if then else elif fi case esac for select while until do done in function time coproc return exit break continue local export readonly declare typeset unset shift source alias eval exec set trap wait",
  // Dockerfile instructions, keywords as a line's first word with a space after it: not in
  // USER=$(whoami) or ENV=production, which assign shell variables.
  lead: "FROM RUN CMD LABEL EXPOSE ENV ADD COPY ENTRYPOINT VOLUME USER WORKDIR ARG ONBUILD STOPSIGNAL HEALTHCHECK SHELL MAINTAINER",
};

const FAMILIES = {
  js: {
    ...C_COMMENTS, strings: [DQ, SQ, BACKTICK], regex: true, at: FUNCTION, camel: true, caps: true, calls: true, extra: "$", extraStart: "$",
    keywords: JS_KEYWORDS,
    soft: "async of get set from as type declare namespace module abstract readonly keyof infer is satisfies override asserts unique accessor",
    types: "string number boolean any unknown never object symbol bigint",
    constants: "true false null undefined NaN Infinity",
    defs: { function: FUNCTION, class: TYPE, interface: TYPE, type: TYPE, enum: TYPE },
  },
  json: { ...C_COMMENTS, strings: [DQ, SQ], keyStrings: true, constants: "true false null NaN Infinity" },
  c: {
    ...C_COMMENTS, strings: [DQ, SQ], preproc: true, digitQuotes: true, caps: true, calls: true,
    keywords: C_KEYWORDS, types: C_TYPES, constants: "NULL true false",
    defs: { struct: TYPE, enum: TYPE, union: TYPE },
  },
  cpp: {
    ...C_COMMENTS, strings: [DQ, SQ], preproc: true, digitQuotes: true, cppRaw: true, camel: true, caps: true, calls: true,
    keywords: CPP_KEYWORDS, soft: "override final import module", types: C_TYPES + " char8_t char16_t char32_t", constants: "NULL true false nullptr",
    defs: { struct: TYPE, enum: TYPE, union: TYPE, class: TYPE },
  },
  cs: {
    ...C_COMMENTS, strings: [DQ, SQ], preproc: true, camel: true, caps: true, calls: true,
    keywords: "abstract as base break case catch checked class const continue default delegate do else enum event explicit extern finally fixed for foreach goto if implicit in interface internal is lock namespace new operator out override params private protected public readonly ref return sealed sizeof stackalloc static struct switch this throw try typeof unchecked unsafe using virtual volatile while",
    soft: "var async await get set init value yield where when record required nameof dynamic global partial with",
    types: "bool byte char decimal double float int long object sbyte short string uint ulong ushort void nint nuint",
    constants: "true false null",
    defs: { class: TYPE, struct: TYPE, interface: TYPE, enum: TYPE, record: TYPE },
  },
  java: {
    ...C_COMMENTS, strings: [TRIPLE_DQ, DQ, SQ], at: FUNCTION, camel: true, caps: true, calls: true,
    keywords: JAVA_KEYWORDS,
    soft: "var record yield sealed permits async await late required dynamic mixin extension typedef factory covariant",
    types: "boolean byte char double float int long short void",
    constants: "true false null",
    defs: { class: TYPE, interface: TYPE, enum: TYPE, record: TYPE, mixin: TYPE },
  },
  scala: {
    ...C_COMMENTS, strings: [TRIPLE_DQ, DQ, SQ], at: FUNCTION, camel: true, caps: true, calls: true,
    keywords: "abstract case catch class def do else extends final finally for if implicit import lazy match new object override package private protected return sealed super this throw trait try type val var while with yield fun when is in as interface typealias",
    soft: "given using then enum export end companion data open internal suspend inline reified crossinline noinline vararg lateinit const init constructor by get set where out field annotation inner tailrec operator infix external actual expect value",
    constants: "true false null",
    defs: { def: FUNCTION, fun: FUNCTION, class: TYPE, object: TYPE, trait: TYPE, interface: TYPE, typealias: TYPE },
  },
  groovy: {
    ...C_COMMENTS, strings: [TRIPLE_DQ, TRIPLE_SQ, DQ, SQ], at: FUNCTION, camel: true, caps: true, calls: true,
    keywords: "abstract as assert break case catch class continue def default do else enum extends final finally for if implements import in instanceof interface new package private protected public return static super switch this throw throws trait try while",
    constants: "true false null",
    defs: { class: TYPE, interface: TYPE, enum: TYPE, trait: TYPE },
  },
  go: {
    ...C_COMMENTS, strings: [DQ, SQ, BACKTICK_RAW], calls: true,
    keywords: "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var",
    types: "bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr any comparable",
    constants: "true false nil iota",
    defs: { func: FUNCTION, type: TYPE },
  },
  swift: {
    ...C_COMMENTS, strings: [TRIPLE_DQ, DQ], at: FUNCTION, camel: true, caps: true, calls: true,
    keywords: "associatedtype class deinit enum extension fileprivate func import init inout internal let operator private precedencegroup protocol public rethrows static struct subscript typealias var break case catch continue default defer do else fallthrough for guard if in repeat return throw switch where while as is try await async throws actor self Self super",
    soft: "open mutating nonmutating override final lazy weak unowned required convenience dynamic indirect optional some any nonisolated get set willSet didSet", softBrace: true,
    constants: "true false nil",
    defs: { func: FUNCTION, class: TYPE, struct: TYPE, enum: TYPE, protocol: TYPE, extension: TYPE, actor: TYPE, typealias: TYPE },
  },
  proto: {
    ...C_COMMENTS, strings: [DQ, SQ], camel: true,
    keywords: "syntax edition package import public weak option message enum service rpc returns stream oneof map reserved repeated optional required extend extensions",
    // "reserved 9 to max;": words only after these, elsewhere field names.
    lineKeywords: { reserved: "to max", extensions: "to max" },
    types: "double float int32 int64 uint32 uint64 sint32 sint64 fixed32 fixed64 sfixed32 sfixed64 bool string bytes",
    constants: "true false",
    defs: { message: TYPE, enum: TYPE, service: TYPE, rpc: FUNCTION },
  },
  rs: {
    ...C_COMMENTS, strings: [DQ_LONG], charQuote: true, rawStrings: true, macros: true, camel: true, caps: true, calls: true,
    keywords: "as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while yield union",
    types: "i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str",
    constants: "true false",
    defs: { fn: FUNCTION, struct: TYPE, enum: TYPE, trait: TYPE, type: TYPE, union: TYPE },
  },
  zig: {
    ...C_COMMENTS, strings: [DQ], charQuote: true, at: FUNCTION, camel: true, caps: true, calls: true,
    keywords: "addrspace align allowzero and anyframe asm async await break callconv catch comptime const continue defer else enum errdefer error export extern fn for if inline linksection noalias noinline nosuspend opaque or orelse packed pub resume return struct suspend switch test threadlocal try union unreachable usingnamespace var volatile while",
    types: "i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f16 f32 f64 f80 f128 bool void noreturn type anyerror anyopaque anytype comptime_int comptime_float",
    constants: "true false null undefined",
    defs: { fn: FUNCTION },
  },
  py: {
    line: ["#"], strings: [TRIPLE_DQ, TRIPLE_SQ, DQ, SQ], at: FUNCTION, camel: true, caps: true, calls: true,
    keywords: "and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield",
    soft: "match case type",
    types: "int float str bool bytes bytearray list dict set frozenset tuple object complex",
    constants: "True False None NotImplemented Ellipsis",
    defs: { def: FUNCTION, class: TYPE },
  },
  rb: {
    line: ["#"], block: [["=begin", "=end", true]], strings: [DQ_LONG, SQ_LONG, BACKTICK],
    heredoc: "rb", symbols: true, regex: true, camel: true, caps: true, calls: true,
    keywords: "BEGIN END alias and begin break case class def defined do else elsif end ensure for if in module next not or redo rescue retry return self super then undef unless until when while yield require require_relative include extend attr_reader attr_writer attr_accessor private protected public raise defmodule defp defmacro defstruct defimpl defprotocol fn receive",
    constants: "true false nil",
    defs: { def: FUNCTION, defp: FUNCTION, defmacro: FUNCTION, class: TYPE, module: TYPE, defmodule: TYPE },
  },
  // HCL (Terraform) borrows Ruby's editor syntax: // and /* */ comments, no regular expressions.
  hcl: {
    line: ["#", "//"], block: [["/*", "*/"]], strings: [DQ], heredoc: "rb", calls: true,
    keywords: "for in if else endif endfor", constants: "true false null",
  },
  sh: SH,
  // PowerShell borrows the shell's editor syntax; <# #> is its block comment.
  ps: { ...SH, block: [["<#", "#>"]], escapedQuotes: false },
  make: {
    line: ["#"], strings: [DQ, SQ], dollar: "make", targets: true,
    lead: "include -include sinclude ifeq ifneq ifdef ifndef else endif define endef export unexport override undefine vpath set alias import mod",
  },
  css: {
    line: ["//"], lineAt: WORD, block: [["/*", "*/"]], strings: [DQ, SQ], css: true, dollar: "scss", at: KEYWORD, calls: true, extra: "-", extraStart: "-",
  },
  sql: {
    line: ["--"], block: [["/*", "*/"]], strings: [{ open: "'", close: "'", esc: false }, { open: '"', close: '"', esc: false }], caseless: true, calls: true,
    keywords: "select from where insert into values update set delete create table drop alter add column index primary key foreign references not null and or in is like ilike between join left right inner outer full cross on as group by order having limit offset union all distinct case when then else end exists default constraint unique check view trigger procedure function begin commit rollback transaction declare returns return if while loop grant revoke with recursive asc desc cascade database schema use show describe explain truncate replace merge using natural lateral window partition over rows range current row following preceding unbounded interval returning conflict do nothing language execute temporary temp sequence",
    types: "int integer bigint smallint tinyint serial bigserial varchar char character text boolean bool date time timestamp timestamptz numeric decimal real float double precision json jsonb uuid blob bytea",
    constants: "true false null",
  },
  lua: {
    line: ["--"], block: [["--[[", "]]"]], strings: [DQ, SQ, { open: "[[", close: "]]", esc: false, multi: true }], calls: true,
    keywords: "and break do else elseif end for function goto if in local not or repeat return then until while",
    constants: "true false nil", defs: { function: FUNCTION },
  },
  hs: {
    line: ["--"], block: [["{-", "-}"]], strings: [DQ], camel: true, extra: "'",
    keywords: "case class data default deriving do else foreign if import in infix infixl infixr instance let module newtype of then type where qualified as hiding forall",
    defs: { data: TYPE, newtype: TYPE, class: TYPE, type: TYPE },
  },
  ml: {
    line: ["//"], block: [["(*", "*)"]], strings: [DQ], camel: true, extra: "'",
    keywords: "abstract and as assert begin class default do done downto elif else end exception external finally for fun function if in include inherit inline interface lazy let match member method module mutable namespace new not object of open or override private public rec sig static struct then to try type use val virtual when while with yield",
    constants: "true false null",
  },
  lisp: {
    line: [";"], strings: [DQ_LONG], charSlash: true, symbols: true, lispCalls: true, extra: "-?!*<>=/+.", extraStart: "*",
    keywords: "def defn defn- defmacro defprotocol defrecord deftype defmulti defmethod defonce fn let letfn loop recur if if-not when when-not cond condp case do doseq dotimes for ns require import quote try catch finally throw binding lambda define defun defvar defparameter setq setf progn let* labels flet unless and or not",
    constants: "nil true false t",
  },
  erl: {
    line: ["%"], strings: [DQ], calls: true,
    keywords: "after and andalso band begin bnot bor bsl bsr bxor case catch cond div end fun if let not of or orelse receive rem try when xor",
    constants: "true false undefined",
  },
  r: {
    line: ["#"], strings: [DQ_LONG, SQ_LONG], calls: true,
    keywords: "if else repeat while function for in next break return",
    constants: "TRUE FALSE NULL NA NaN Inf NA_integer_ NA_real_ NA_character_",
  },
  pl: {
    // POD (=pod, =head1 … =cut at the start of lines) is documentation.
    line: ["#"], lineAt: WORD, block: ["=pod", "=head", "=over", "=item", "=begin", "=for", "=encoding"].map((o) => [o, "=cut", true]),
    strings: [DQ_LONG, SQ_LONG], heredoc: "rb", calls: true,
    keywords: "my our local sub if elsif else unless while until for foreach do last next redo return use no require package and or not eq ne lt gt le ge cmp",
    defs: { sub: FUNCTION },
  },
  // Julia borrows Ruby's editor syntax: #= =# blocks, characters, and ' after a value is a
  // transpose.
  jl: {
    line: ["#"], block: [["#=", "=#"]], strings: [TRIPLE_DQ, DQ_LONG, BACKTICK], charQuote: true, transpose: true, at: FUNCTION, camel: true, calls: true,
    keywords: "abstract baremodule begin break catch const continue do else elseif end export finally for function global if import in isa let local macro module mutable primitive quote return struct try using where while",
    soft: "type", constants: "true false nothing missing NaN Inf",
    defs: { function: FUNCTION, macro: FUNCTION, struct: TYPE, module: TYPE },
  },
  php: {
    line: ["//", "#"], hashAttributes: true, block: [["/*", "*/"]], strings: [DQ_LONG, SQ_LONG], camel: true, caps: true, calls: true, extra: "$", extraStart: "$",
    keywords: "abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile enum extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield",
    constants: "true false null TRUE FALSE NULL",
    defs: { function: FUNCTION, class: TYPE, interface: TYPE, trait: TYPE, enum: TYPE },
  },
  // HTML (and Vue, Svelte, Astro through it) and SVG read a <script> or <style> body by its
  // language; in XML they are elements like any other (an Android <style name="…">).
  markup: { read: readMarkup, bodies: true },
  xml: { read: readMarkup },
  md: { read: readMarkdown },
  yaml: { read: readYaml },
  // TOML borrows YAML's editor syntax: keys end at "=", strings in """ or ''' run over lines.
  toml: { read: readYaml, toml: true },
  properties: { read: readIni },
};

// Extensions whose editor syntax is another language's (editor-language.js: Swift and
// Protocol Buffers take Go's, Zig Rust's, PowerShell the shell's, Julia and HCL Ruby's, TOML
// YAML's) but that read
// differently: their own family, so a Go variable named protocol or a Rust one named defer
// stays a name.
const EXTENSIONS = {
  swift: ["swift"], proto: ["proto"], zig: ["zig"], ps: ["ps1", "psm1", "psd1"], jl: ["jl"],
  hcl: ["tf", "tfvars", "hcl", "nomad"], toml: ["toml"],
};

// editorLanguage names → a family.
const NAMES = {
  js: ["js"], json: ["json"], c: ["c"], cpp: ["cpp", "cc", "cxx", "c++", "h", "hpp", "hh", "hxx", "h++", "inl"], cs: ["cs", "csx"],
  java: ["java"], scala: ["scala", "sc"], groovy: ["groovy", "gradle"], go: ["go"], rs: ["rs"], py: ["py", "pyw", "pyi"],
  rb: ["rb", "rake", "gemspec"], sh: ["sh", "bash", "zsh", "fish"], make: ["make", "mk", "mak"], css: ["css"], sql: ["sql"],
  lua: ["lua"], hs: ["hs"], ml: ["ml", "mli"], lisp: ["clj", "lisp", "el", "scm", "ss"], erl: ["erl", "hrl"], r: ["r"],
  pl: ["pl", "pm"], php: ["php", "phtml"], markup: ["html", "htm", "xhtml", "svg"], xml: ["xml", "xsd", "rss", "atom"],
  md: ["md", "markdown", "mdown"], yaml: ["yaml", "yml"], properties: ["properties"],
};

const words = (list) => new Set(list ? list.split(" ") : []);

function compile(spec) {
  const L = {
    read: spec.read ?? readCode,
    line: spec.line ?? [], lineAt: spec.lineAt ?? ANY, block: spec.block ?? [],
    strings: spec.strings ?? [],
    keywords: words(spec.keywords), soft: words(spec.soft), lead: words(spec.lead), types: words(spec.types), constants: words(spec.constants),
    defs: new Map(Object.entries(spec.defs ?? {})),
    caseless: Boolean(spec.caseless), camel: Boolean(spec.camel), caps: Boolean(spec.caps), calls: Boolean(spec.calls),
    lispCalls: Boolean(spec.lispCalls), macros: Boolean(spec.macros), regex: Boolean(spec.regex), at: spec.at ?? 0,
    symbols: Boolean(spec.symbols), keyStrings: Boolean(spec.keyStrings), preproc: Boolean(spec.preproc), heredoc: spec.heredoc ?? "",
    dollar: spec.dollar ?? "", css: Boolean(spec.css), targets: Boolean(spec.targets), charQuote: Boolean(spec.charQuote), rawStrings: Boolean(spec.rawStrings),
    transpose: Boolean(spec.transpose), charSlash: Boolean(spec.charSlash), hashAttributes: Boolean(spec.hashAttributes), toml: Boolean(spec.toml),
    digitQuotes: Boolean(spec.digitQuotes), softBrace: Boolean(spec.softBrace),
    escapedQuotes: Boolean(spec.escapedQuotes), cppRaw: Boolean(spec.cppRaw), bodies: Boolean(spec.bodies),
    lineKeywords: new Map(Object.entries(spec.lineKeywords ?? {}).map(([head, list]) => [head, words(list)])),
    first: new Uint8Array(128), start: new Uint8Array(128), part: new Uint8Array(128), longest: 0,
  };
  for (let c = 0; c < 128; c++) {
    const name = isLetter(c) || c === 95;
    L.start[c] = name ? 1 : 0;
    L.part[c] = name || isDigit(c) ? 1 : 0;
  }
  for (const ch of spec.extraStart ?? "") L.start[ch.charCodeAt(0)] = 1;
  for (const ch of spec.extra ?? "") L.part[ch.charCodeAt(0)] = 1;
  for (const m of L.line) L.first[m.charCodeAt(0)] |= 1;
  for (const [open] of L.block) L.first[open.charCodeAt(0)] |= 2;
  for (const s of L.strings) L.first[s.open.charCodeAt(0)] |= 4;
  if (L.charQuote) L.first[39] |= 4;
  for (const set of [L.keywords, L.soft, L.lead, L.types, L.constants]) for (const w of set) L.longest = Math.max(L.longest, w.length);
  return L;
}

const LANGUAGES = new Map(), BY_EXTENSION = new Map();
for (const [family, names] of Object.entries(NAMES)) {
  const syntax = compile(FAMILIES[family]);
  for (const name of names) LANGUAGES.set(name, syntax);
}
for (const [family, extensions] of Object.entries(EXTENSIONS)) {
  const syntax = compile(FAMILIES[family]);
  for (const extension of extensions) BY_EXTENSION.set(extension, syntax);
}
