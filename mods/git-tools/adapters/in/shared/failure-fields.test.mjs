// node failure-fields.test.mjs: words that ui.js failure, failureOf, shownOnce or
// readFailure prepared reach the screen only through errorStrip, scrollText, notice or
// notify (no app, no git). Prepared words are an object ({ text, shown, inConsole }): handed to
// .child() they throw in render, and the window keeps its last picture under "could not be
// re-rendered"; put in a string (a tooltip, a template, a t(...) argument) they read
// "[object Object]", or their text with a URL's credentials. ui.js imports herdr, so no
// test draws every screen; this one reads the screens' code instead.
//
// A holder is a field or a local that may hold prepared words: a field of a class given one
// of those calls (or another holder), the same field of a host or screen
// (this.host.writeError), a local given a holder (said = this.error ?? writing), and the
// parameter of the file's own method a holder is passed to. Each place a holder is read must
// be one of: a test (if, !, a ?: condition, the left of &&, ===, !==); their shown or
// inConsole (a getter may give their text); or a value (as it is, or given on by ||, ??, &&
// or ?:) that is an argument of errorStrip, scrollText, notice, notify, failure, failureOf,
// shownOnce, reworded, writeFailed, fail, Boolean or the file's own method, or what another
// holder is given. Never in a string: a template's ${…} or beside a +.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const screens = join(here, "..");

const DRAWS = new Set(["errorStrip", "scrollText", "notice", "notify", "failure", "failureOf", "shownOnce", "reworded", "writeFailed", "fail", "Boolean", "if", "while"]);
const PREPARE = /\b(failure|failureOf|shownOnce|readFailure|reworded)\(/;
const comment = (line) => /^\s*\/\//.test(line);

// The line with what its strings say blanked out, so a word inside one ("branch-new-reason")
// is not read as a name; a template's ${…} stays.
export function blankStrings(line) {
  let out = "", quote = null, depth = 0;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote === null) {
      if (c === '"' || c === "'" || c === "`") quote = c;
      out += c;
    } else if (c === "\\") { out += "  "; i++; }
    else if (quote === "`" && c === "$" && line[i + 1] === "{") {
      // the expression runs to its closing brace
      let j = i + 2;
      for (depth = 1; j < line.length && depth > 0; j++) depth += line[j] === "{" ? 1 : line[j] === "}" ? -1 : 0;
      out += line.slice(i, j); i = j - 1;
    } else if (c === quote) { quote = null; out += c; }
    else out += " ";
  }
  return out;
}

// The call whose parentheses hold position `at` of `line`, skipping plain grouping ones:
// { name, own } (own: called on this), or null when the line holds none.
function callAround(line, at) {
  let depth = 0;
  for (let i = at - 1; i >= 0; i--) {
    const c = line[i];
    if (c === ")") depth++;
    else if (c === "(") {
      if (depth > 0) { depth--; continue; }
      const name = line.slice(0, i).match(/(\bthis\.)?([A-Za-z_$][\w$]*)\s*$/);
      if (name) return { name: name[2], own: Boolean(name[1]) };
    }
  }
  return null;
}

// Whether the end of `before` (a line, its strings blanked) is inside a template's ${…}.
function inTemplate(before) {
  for (let i = before.length - 1, depth = 0; i >= 0; i--) {
    if (before[i] === "}") depth++;
    else if (before[i] === "{") { if (depth === 0) return before[i - 1] === "$"; depth--; }
  }
  return false;
}

// What a place that reads a holder does with it: "ok", or why not. methods: the file's own
// methods, whose parameters are checked as holders where a holder is passed.
export function readKind(line, at, length, methods = new Map()) {
  const before = line.slice(0, at), after = line.slice(at + length);
  if (inTemplate(before) || /^\s*\+(?!\+)/.test(after) || /(?<!\+)\+=?\s*$/.test(before)) return "used in a string";
  if (/^\s*(=(?![=>])|\?\?=)/.test(after)) return "ok";
  if (/^\??\.(shown|inConsole)\b/.test(after)) return "ok";
  // A getter may give the words as they came, for a comparison (view-log.js error).
  if (/^\??\.text\b/.test(after) && /^\s*get\s+[\w$]+\(\)/.test(line)) return "ok";
  // A test reads only whether it holds words. || and ?? give it on when it does, as does &&
  // after something else: the call around them takes it.
  if (/^\s*(&&|===|!==|\?(?![?.]))/.test(after) || /(!|===|!==)\s*$/.test(before)) return "ok";
  if (/^\s*\?\?/.test(after) && /\b(?:const|let)\s+[^=]*=\s*$/.test(before.replace(/,\s*[\w$]+\s*=\s*[^,]*$/, (m) => m))) return "ok";
  if (/(?:^|[\s,(])[\w$]+\s*=\s*$/.test(before) || /\bthis\.[\w$]+\s*=\s*$/.test(before)) return "ok";
  const decl = line.match(/^\s{2}(?:async\s+)?[\w$]+\(([^)]*)\)\s*\{/);
  if (decl && at < decl[0].length) return "ok";
  const call = callAround(line, at);
  if (call && (DRAWS.has(call.name) || (call.own && methods.has(call.name)))) return "ok";
  return call ? `passed to ${call.name}()` : "used as it is";
}

// Every class of a file with its methods, and the code outside classes as one more: each
// method is { name, params, lines }.
function blocks(text) {
  const out = [{ name: "(file)", methods: [{ name: "(top)", params: [], lines: [] }] }];
  text.split("\n").map(blankStrings).forEach((line, i) => {
    const cls = line.match(/^(?:export\s+(?:default\s+)?)?class\s+(\w+)/);
    if (cls) { out.push({ name: cls[1], methods: [{ name: "(fields)", params: [], lines: [] }] }); return; }
    const block = out.at(-1);
    const head = block.name === "(file)"
      ? line.match(/^(?:export\s+)?(?:async\s+)?function\s+([\w$]+)\s*\(([^)]*)\)/)
      : line.match(/^\s{2}(?:static\s+|async\s+|get\s+|set\s+)?([\w$]+)\s*\(([^)]*)\)\s*\{/);
    if (head) block.methods.push({ name: head[1], params: head[2].split(",").map((p) => p.trim().replace(/\s*=.*$/, "")), lines: [] });
    block.methods.at(-1).lines.push({ line, n: i + 1 });
  });
  return out;
}

// The fields given a prepared failure in some screen, by name: a host's or a screen's field of
// that name is read with the same care in every screen.
function preparedFields(texts) {
  const names = new Set();
  for (const text of texts) {
    for (const line of text.split("\n")) {
      if (comment(line)) continue;
      for (const m of line.matchAll(/\b(?:this|screen|host|panel)\.([\w$]+)\s*=(?![=>])([^;]*)/g)) if (PREPARE.test(m[2])) names.add(m[1]);
    }
  }
  return names;
}

function holderPattern(own, locals, shared) {
  const names = [...[...own].map((f) => `\\bthis\\.${f}`), ...[...shared].map((f) => `\\b(?:this\\.)?(?:host|screen|panel)\\.${f}`), ...[...locals].map((l) => `(?<![.\\w$])${l}`)];
  return names.length ? new RegExp(`(?:^|[^\\w$])((?:${names.join("|")})(?![\\w$]))`, "g") : null;
}

// Whether `value` (what is given to a name) may be a holder itself: a holder in it that no call
// takes and nothing tests (said = this.error ?? writing), or a prepared failure.
function givesHolder(value, holder) {
  if (PREPARE.test(value)) return true;
  if (!holder) return false;
  for (const m of value.matchAll(holder)) {
    const at = m.index + m[0].length - m[1].length, after = value.slice(at + m[1].length);
    if (!callAround(value, at) && !/^\s*(\?(?![?.])|&&|===|!==)/.test(after) && !/(!|===|!==)\s*$/.test(value.slice(0, at)) && !/^\??\./.test(after)) return true;
  }
  return false;
}

// The places in one file that read a holder for anything else: [] when it keeps the rule.
// shared: the field names preparedFields found.
export function misuses(text, shared = new Set()) {
  const found = [];
  const parts = blocks(text);
  // A field the code outside classes gives a prepared failure (screen.error = failureOf(…))
  // is one in every class of the file.
  const outside = new Set();
  for (const { line } of parts[0].methods.flatMap((m) => m.lines)) {
    for (const m of line.matchAll(/\b(?:screen|host|panel)\.([\w$]+)\s*=(?![=>])([^;]*)/g)) if (PREPARE.test(m[2])) outside.add(m[1]);
  }
  for (const part of parts) {
    const own = new Set(part.name === "(file)" ? [] : outside), locals = new Map(part.methods.map((m) => [m, new Set()]));
    const byName = new Map(part.methods.map((m) => [m.name, m]));
    // Grow the holders until nothing new is found: a field or local given one is one, and so is
    // a method's parameter one is passed to.
    for (let grown = true; grown;) {
      grown = false;
      for (const method of part.methods) {
        const mine = locals.get(method);
        for (const { line } of method.lines) {
          if (comment(line)) continue;
          const holder = holderPattern(own, mine, shared);
          for (const m of line.matchAll(/\bthis\.([\w$]+)\s*=(?![=>])([^;]*)/g)) {
            if (!own.has(m[1]) && givesHolder(m[2], holder)) { own.add(m[1]); grown = true; }
          }
          for (const m of line.matchAll(/(?:\b(?:const|let)\s+|,\s*)([\w$]+)\s*=(?![=>])([^,;]*)/g)) {
            if (!mine.has(m[1]) && givesHolder(m[2], holder)) { mine.add(m[1]); grown = true; }
          }
          if (!holder) continue;
          for (const m of line.matchAll(/\bthis\.([\w$]+)\(([^()]*)\)/g)) {
            const callee = byName.get(m[1]);
            if (!callee) continue;
            m[2].split(",").forEach((arg, i) => {
              const param = callee.params[i];
              if (param && givesHolder(arg, holder) && !locals.get(callee).has(param)) { locals.get(callee).add(param); grown = true; }
            });
          }
        }
      }
    }
    for (const method of part.methods) {
      const holder = holderPattern(own, locals.get(method), shared);
      if (!holder) continue;
      for (const { line, n } of method.lines) {
        if (comment(line)) continue;
        for (const m of line.matchAll(holder)) {
          const at = m.index + m[0].length - m[1].length;
          const kind = readKind(line, at, m[1].length, byName);
          if (kind !== "ok") found.push(`${part.name} ${n}: ${m[1]} ${kind}`);
        }
      }
    }
  }
  return found;
}

// The checks themselves.
{
  assert.equal(blankStrings('a("x-reason", reason, \'it\\\'s\', `t ${reason} u`)'), 'a("        ", reason, \'     \', `  ${reason}  `)');
  const bad = [
    "class A {",
    "  read(r) { this.error = failureOf(this.t, r); }",
    "  render() {",
    "    const t = theme(), reason = this.error ?? this.writing();",
    "    return div().child(div().child(reason));",
    "  }",
    "}",
  ].join("\n");
  assert.deepEqual(misuses(bad), ["A 5: reason passed to child()"]);
  const good = [
    "class A {",
    "  read(r) { const e = failureOf(this.t, r); this.error = e; }",
    "  part(t, said) { return el.child(scrollText(\"x\", said ?? \"\", t, { color: this.error ? 1 : 2 })); }",
    "  render() {",
    "    const t = theme(), said = this.error ?? this.writing();",
    "    if (this.error) return this.part(t, said);",
    "    return div().when(Boolean(said), (el) => el.child(errorStrip(\"e\", this.error ?? \"\", t, () => { this.error = null; })));",
    "  }",
    "}",
    "class B { render() { return div().child(this.error.err); } }",
  ].join("\n");
  assert.deepEqual(misuses(good), []);
  const tip = "class A {\n  read(r) { this.error = failure(r.err, this.t); }\n  render() { return tip(`${this.error}`); }\n}";
  assert.equal(misuses(tip).length, 1, String(misuses(tip)));
  const host = "class Part {\n  render() { return div().child(this.host.writeError); }\n}";
  assert.deepEqual(misuses(host, new Set(["writeError"])), ["Part 2: this.host.writeError passed to child()"]);
  // notify takes them in its body (shared-text.js shownNote); a bus event does not.
  const notify = "class A {\n  read(r) { this.error = failureOf(this.t, r); notify({ title: \"x\", body: this.error }); }\n}";
  assert.deepEqual(misuses(notify), []);
  const sent = "class A {\n  read(r) { this.error = failureOf(this.t, r); broadcast({ type: \"x\", text: this.error }); }\n}";
  assert.equal(misuses(sent).length, 1, String(misuses(sent)));
  // || gives the words on, ?: too: only a call that draws them may take what comes out.
  const either = (code) => misuses(`class A {\n  read(r) { this.error = failureOf(this.t, r); }\n  render(t) { ${code} }\n}`);
  assert.deepEqual(either('return div().child(this.error || "");'), ["A 3: this.error passed to child()"]);
  assert.deepEqual(either('return div().child(this.busy ? "" : this.error);'), ["A 3: this.error passed to child()"]);
  assert.deepEqual(either('const said = this.error || this.note; return div().child(said);'), ["A 3: said passed to child()"]);
  assert.deepEqual(either('return notice(`${this.error}`, t);'), ["A 3: this.error used in a string"]);
  assert.deepEqual(either('return notice("x" + this.error, t);'), ["A 3: this.error used in a string"]);
  assert.deepEqual(either('return notice(this.error + "x", t);'), ["A 3: this.error used in a string"]);
  assert.deepEqual(either('if (this.error || this.busy) return notice(this.error || "", t); return this.error && !this.busy ? errorStrip("e", this.error, t) : null;'), []);
}

// A field that holds prepared words is given them prepared, never git's words as a string: a
// string draws, but loses the strip's link to the Git console and is hidden again at every
// render (a write's failure put in with sentence(…), r.err or an exception's message). A
// class with a setter for the field prepares there.
export function rawFailures(text) {
  const found = [];
  for (const part of blocks(text).slice(1)) {
    const lines = part.methods.flatMap((m) => m.lines);
    const held = new Set(), setters = new Set();
    for (const { line } of lines) {
      if (comment(line)) continue;
      const set = line.match(/^\s{2}set\s+([\w$]+)\(/);
      if (set) setters.add(set[1]);
      for (const m of line.matchAll(/\bthis\.([\w$]+)\s*=(?![=>])([^;]*)/g)) if (PREPARE.test(m[2])) held.add(m[1]);
    }
    for (const { line, n } of lines) {
      if (comment(line)) continue;
      for (const m of line.matchAll(/\bthis\.([\w$]+)\s*=(?![=>])([^;]*)/g)) {
        if (!held.has(m[1]) || setters.has(m[1]) || PREPARE.test(m[2])) continue;
        if (/\bsentence\(|\.err\b|\bString\(error/.test(m[2])) found.push(`${part.name} ${n}: this.${m[1]} given git's words unprepared`);
      }
    }
  }
  return found;
}
assert.deepEqual(rawFailures("class A {\n  a(r) { this.error = failureOf(this.t, r); }\n  b(r) { this.error = r.ok ? null : sentence(this.t, r.msg, r.err); }\n}"), ["A 3: this.error given git's words unprepared"]);
assert.deepEqual(rawFailures("class A {\n  set error(v) { this.strip = failure(v, this.t); }\n  b(r) { this.strip = null; this.error = r.err; }\n}"), []);

// A notification is made in the screen's language, its gap's line too: every call of ui.js
// notify passes, as its second argument, the t its words were made in (t, tr, this.t,
// host.t). After an await the screen's speakAs is over, and words() would give that line in
// English. A call may run over lines and end in a comma.
const T_ARG = /^(?:[\w$]+\.)*(?:t|tr)$/;
export function notifyWithoutT(text) {
  const found = [];
  const code = text.split("\n").map((line) => (comment(line) ? "" : blankStrings(line).replace(/\/\/.*$/, ""))).join("\n");
  for (const m of code.matchAll(/(?<![.\w$])notify\(/g)) {
    const args = [""];
    let depth = 0, closed = false;
    for (let j = m.index + 6; j < code.length && !closed; j++) {
      const c = code[j];
      if (c === "(" || c === "{" || c === "[") { if (depth++ === 0) continue; }
      else if (c === ")" || c === "}" || c === "]") { if (--depth === 0) { closed = true; continue; } }
      else if (c === "," && depth === 1) { args.push(""); continue; }
      args[args.length - 1] += c;
    }
    const given = args.map((a) => a.trim());
    if (given.at(-1) === "") given.pop();
    if (!closed || given.length < 2 || !T_ARG.test(given[1])) {
      const n = code.slice(0, m.index).split("\n").length;
      found.push(`${n}: ${text.split("\n")[n - 1].trim().slice(0, 80)}`);
    }
  }
  return found;
}
assert.deepEqual(notifyWithoutT('  if (r) notify({ title: t("a", { n }), body: "x, y" }, t);'), []);
assert.equal(notifyWithoutT('  if (r) notify({ title: t("a", { n }), body: "x, y" });').length, 1);
assert.deepEqual(notifyWithoutT('  notify(\n    { title: t("a"), level: "info" },\n    this.host.t,\n  );'), []);
assert.deepEqual(notifyWithoutT('  notify({ title: t("x") },);'), ['1: notify({ title: t("x") },);']);
assert.equal(notifyWithoutT('  notify(n, level);').length, 1);
assert.deepEqual(notifyWithoutT('  // notify({ title: "x" })\n  notify(noteText(host.t, n), host.t);'), []);

// A tab or a panel turns to the system's language after it opens (main.js spoke): a field it
// gives readFailure's words is given them again there (ui.js reworded), or they stay in the
// language they came in. Words kept elsewhere (in a Map's entry) need a spoke that rewords
// something. A class that extends another has its spoke. Dialogs keep the language they open
// in.
export function unreworded(text) {
  const found = [], heirs = new Set([...text.matchAll(/\bclass\s+(\w+)\s+extends\b/g)].map((m) => m[1]));
  for (const part of blocks(text).slice(1)) {
    if (heirs.has(part.name)) continue;
    const given = new Set(), again = new Set();
    let elsewhere = false;
    for (const { line } of part.methods.flatMap((m) => m.lines)) {
      if (comment(line)) continue;
      for (const m of line.matchAll(/\bthis\.([\w$]+)\s*=(?![=>])([^;]*)/g)) {
        if (/\breadFailure\(/.test(m[2])) given.add(m[1]);
        if (/^\s*reworded\(this\.([\w$]+)\b/.exec(m[2])?.[1] === m[1]) again.add(m[1]);
      }
      if (/\breadFailure\(/.test(line.replace(/\bthis\.[\w$]+\s*=(?![=>])[^;]*/g, ""))) elsewhere = true;
    }
    for (const name of given) if (!again.has(name)) found.push(`${part.name}: this.${name} is not reworded`);
    const spoke = part.methods.find((m) => m.name === "spoke")?.lines.filter(({ line }) => !comment(line)) ?? [];
    if (elsewhere && !spoke.some(({ line }) => /\breworded\(/.test(line))) found.push(`${part.name}: readFailure's words kept outside a field are not reworded`);
  }
  return found;
}
assert.deepEqual(unreworded("class A {\n  spoke() { this.error = reworded(this.error, this.t); }\n  read(r) { this.error = readFailure(this.t, r); this.info = readFailure(this.t, r); }\n}"), ["A: this.info is not reworded"]);
assert.deepEqual(unreworded("class B extends A {\n  read(r) { this.error = readFailure(this.t, r); }\n}"), []);
assert.deepEqual(unreworded("class C {\n  spoke() {}\n  read(h, r) { this.files.set(h, { ...r, err: readFailure(this.t, r) }); }\n}"), ["C: readFailure's words kept outside a field are not reworded"]);
assert.deepEqual(unreworded("class C {\n  read(h, r) { this.files.set(h, { ...r, err: readFailure(this.t, r) }); }\n}"), ["C: readFailure's words kept outside a field are not reworded"]);
assert.deepEqual(unreworded("class C {\n  spoke() { for (const [h, r] of this.files) if (r && !r.ok) this.files.set(h, { ...r, err: reworded(r.err, this.t) }); }\n  read(h, r) { this.files.set(h, { ...r, err: readFailure(this.t, r) }); }\n}"), []);

// Paths with "/" on every system: the tabs/ and panels/ checks below read them.
const files = readdirSync(screens, { recursive: true }).map((p) => p.replaceAll("\\", "/")).filter((p) => p.endsWith(".js") && p !== "shared/ui.js");
const texts = new Map(files.map((p) => [p, readFileSync(join(screens, p), "utf8")]));
const shared = preparedFields(texts.values());
assert.ok(shared.has("error") && shared.has("writeError"), [...shared].join(", "));
// Prepared failures are made in this many screens; if none were, this test would check nothing.
const makers = [...texts].filter(([, text]) => PREPARE.test(text)).length;
assert.ok(makers >= 20, String(makers));
{
  const all = [...texts].flatMap(([p, text]) => misuses(text, shared).map((m) => `${p} ${m}`));
  assert.deepEqual(all, []);
}

assert.deepEqual([...texts].flatMap(([p, text]) => rawFailures(text).map((m) => `${p} ${m}`)), []);

{
  const turning = [...texts].filter(([p]) => /^(tabs|panels)\//.test(p));
  assert.ok(turning.filter(([, text]) => /\breadFailure\(/.test(text)).length >= 8);
  assert.deepEqual(turning.flatMap(([p, text]) => unreworded(text).map((m) => `${p} ${m}`)), []);
}

{
  const users = [...texts].filter(([, text]) => /import \{[^}]*\bnotify\b[^}]*\} from "[./]*shared\/ui\.js"/.test(text));
  assert.ok(users.length >= 10, String(users.length));
  assert.deepEqual(users.flatMap(([p, text]) => notifyWithoutT(text).map((m) => `${p} ${m}`)), []);
}

console.log("failure-fields: ok");
