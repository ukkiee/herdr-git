// node first-reads.test.mjs: the screens that read as they open start that read where it
// gets an answer (no app, no git). In some new copies, a read init starts directly gets no
// answer and its clock never rings, while one started from a timer answers
// (docs/herdr-mod-platform.md): a tab space-tabs.js opens in place of the one before (it
// opens the new tab and closes the old one), and every panel of the git-tools layout when
// that layout is switched back to.
//
// Each screen openSpaceTab opens
// - starts no read straight from init: every `this.load(` in init sits inside the callback
//   of a `cx.timer.after(…)` call (one in the call's arguments runs at once),
// - starts its first read from `cx.timer.after(0, …)`: without it the tab shows its
//   skeleton until the FIRST_LOOK read, every time,
// - reads once more after FIRST_LOOK when nothing was read yet,
// - keeps its reads' turns with readTurns, and never lets a read that is going block the
//   next one (`if (this.loading) { this.again = true; return; }`): an unanswered read
//   would keep Refresh from doing anything.
// Only the screen class is held to it (the file's default export): a file may hold other
// screens that open their own tabs (openTab).
//
// Each panel (adapters/in/panels/view-*.js) whose init reads (calls a refresh or this.load)
// does so only from timers, one of them at 0: without it the panel shows its skeleton until
// its FIRST_LOOK read after such a switch, or for good where it has none.
//
// Reads are found by those names, in the screen's own init only: a read under another name,
// or one a part starts from its own init (the Log panel's parts), is not seen.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
// Every .js of the mod by file name, from all its folders but icons/: a name is unique in the mod.
const mod = join(here, "../../..");
// With "/" between folders on every system (Windows lists them with "\\").
const modPaths = readdirSync(mod, { recursive: true }).map((p) => p.replaceAll("\\", "/")).filter((p) => p.endsWith(".js") && !p.startsWith("icons/"));
const modFiles = new Map(modPaths.map((p) => [basename(p), join(mod, p)]));
assert.ok(modFiles.size > 0 && modFiles.size === modPaths.length, `${modPaths.length} files, ${modFiles.size} names`);
const lines = (text) => text.split("\n").filter((line) => !/^\s*\/\//.test(line));

// The default-exported class's text, up to the first `}` at the start of a line.
export function screenClass(text) {
  const start = text.search(/^export default class /m);
  if (start < 0) return "";
  const end = text.indexOf("\n}", start + 1);
  return text.slice(start, end < 0 ? text.length : end + 2);
}

// The body of the class's init(…, cx), up to the next `  }` at the method's indent.
export function initBody(classText) {
  const m = classText.match(/\n {2}init\([^)]*\)\s*\{\n/);
  if (!m) return "";
  const from = m.index + m[0].length;
  const end = classText.indexOf("\n  }", from);
  return classText.slice(from, end < 0 ? classText.length : end);
}

// Each `cx.timer.after(…)` or `cx.timer.every(…)` call in text, and each `peekHold(…)`
// (kind "peek": later.js, whose resume runs once a peek closes): where it is, its delay's
// text, the whole call, up to the `)` that closes it (parens counted, so a callback over
// several lines is whole), and its callback's body: what follows the first `=>` of its
// callback argument (from `bodyFrom`; a timer's after its delay, peekHold's its second
// argument), empty when it has none. Only that body runs later.
export function timerCalls(text) {
  const out = [];
  const re = /\bcx\.timer\.(after|every)\(|\bpeekHold\(/g;
  for (let m; (m = re.exec(text));) {
    let depth = 1, i = re.lastIndex;
    for (; i < text.length && depth > 0; i++) depth += text[i] === "(" ? 1 : text[i] === ")" ? -1 : 0;
    const call = text.slice(m.index, i);
    // The callback argument: after the first comma outside inner parens and brackets.
    let from = re.lastIndex;
    for (let d = 0; from < i - 1; from++) {
      const c = text[from];
      if (c === "(" || c === "[" || c === "{") d++;
      else if (c === ")" || c === "]" || c === "}") d--;
      else if (c === "," && d === 0) break;
    }
    const arrow = text.slice(from, i).indexOf("=>");
    const bodyFrom = arrow < 0 ? i : from + arrow + 2;
    out.push({ from: m.index, to: i, bodyFrom, kind: m[1] ?? "peek", delay: text.slice(re.lastIndex).match(/^\s*([\w.]*)/)[1], call, body: text.slice(bodyFrom, i) });
    re.lastIndex = i;
  }
  return out;
}

const reads = (text) => /\bthis\.load\(/.test(text);

// init without the timers' callback bodies: what runs as init runs.
const atOnce = (init, timers) => timers.reduceRight((text, t) => text.slice(0, t.bodyFrom) + text.slice(t.to), init);

// What a screen class does wrong, as short reasons.
export function readProblems(classText) {
  const init = lines(initBody(classText)).join("\n");
  const timers = timerCalls(init);
  const outside = atOnce(init, timers);
  const out = [];
  if (!init.trim()) out.push("no init");
  if (reads(outside)) out.push("init reads directly");
  const once = (delay) => timers.some((t) => t.kind === "after" && t.delay === delay && reads(t.body));
  if (!once("0")) out.push("no first read at timer 0");
  if (!once("FIRST_LOOK")) out.push("no FIRST_LOOK read");
  if (!/\bthis\.reads\s*=\s*readTurns\(/.test(classText) || !/\bthis\.reads\.start\(/.test(classText)) out.push("no readTurns");
  if (/if\s*\(\s*this\.loading\s*\)\s*\{\s*this\.again\s*=\s*true\s*;\s*return\s*;?\s*\}/.test(classText)) out.push("loading blocks the next read");
  return out;
}

// The checks themselves.
{
  const good = [
    "export default class A {",
    "  init(p, cx) {",
    "    this.x = 1; this.reads = readTurns();",
    "    cx.timer.after(0, (cx) => { this.load(cx); cx.notify(); });",
    "    cx.timer.after(FIRST_LOOK, (cx) => { if (this.x === null) this.load(cx); });",
    "  }",
    "  load(cx) { const turn = this.reads.start(); }",
    "}",
    "export class B {",
    "  load(cx) { if (this.loading) { this.again = true; return; } }",
    "}",
  ].join("\n");
  const text = `import x from "y";\n${good}\n`;
  assert.deepEqual(readProblems(screenClass(text)), []);
  // The same with the timers' callbacks over several lines.
  const spread = good
    .replace("cx.timer.after(0, (cx) => { this.load(cx); cx.notify(); });", "cx.timer.after(0, (cx) => {\n      this.load(cx);\n      cx.notify();\n    });")
    .replace("cx.timer.after(FIRST_LOOK, (cx) => { if (this.x === null) this.load(cx); });", "cx.timer.after(FIRST_LOOK, (cx) => {\n      if (this.x === null) this.load(cx);\n    });");
  assert.notEqual(spread, good);
  assert.deepEqual(readProblems(screenClass(`\n${spread}\n`)), []);
  // Without the timer 0 read, the first read waits for FIRST_LOOK.
  const late = good.replace("    cx.timer.after(0, (cx) => { this.load(cx); cx.notify(); });\n", "");
  assert.notEqual(late, good);
  assert.deepEqual(readProblems(screenClass(`\n${late}\n`)), ["no first read at timer 0"]);
  // A timer 0 that reads nothing does not count.
  const idle = good.replace("{ this.load(cx); cx.notify(); }", "{ cx.notify(); }");
  assert.deepEqual(readProblems(screenClass(`\n${idle}\n`)), ["no first read at timer 0"]);
  // A read in the timer's arguments, not in a callback, reads at once.
  const eager = good.replace("cx.timer.after(0, (cx) => { this.load(cx); cx.notify(); });", "cx.timer.after(0, this.load(cx));");
  assert.notEqual(eager, good);
  assert.deepEqual(readProblems(screenClass(`\n${eager}\n`)), ["init reads directly", "no first read at timer 0"]);
  // The class on the file's first line is found too.
  assert.deepEqual(readProblems(screenClass(late)), ["no first read at timer 0"]);
  const bad = [
    "export default class A {",
    "  init(p, cx) {",
    "    // this.load(cx) in a comment is fine",
    "    this.load(cx);",
    "  }",
    "  load(cx) {",
    "    if (this.loading) { this.again = true; return; }",
    "  }",
    "}",
  ].join("\n");
  assert.deepEqual(readProblems(screenClass(`\n${bad}\n`)), ["init reads directly", "no first read at timer 0", "no FIRST_LOOK read", "no readTurns", "loading blocks the next read"]);
  assert.equal(screenClass("export class A {}\n"), "");
}

// The view files that open their own screen with openSpaceTab.
const files = [...modFiles.keys()].filter((name) => name !== "space-tabs.js").sort()
  .filter((name) => /\bopenSpaceTab\(\s*\{\s*view\s*:/.test(readFileSync(modFiles.get(name), "utf8")));
// Five today; a sixth must hold to the same rules, and none may slip out unseen.
assert.ok(files.length >= 5, `space tab screens: ${files}`);

const problems = files.flatMap((name) => readProblems(screenClass(readFileSync(modFiles.get(name), "utf8"))).map((p) => `${name}: ${p}`));
assert.deepEqual(problems, []);

const panelReads = (text) => /\brefresh\(|\bthis\.load\(/.test(text);

// What a panel class does wrong, as short reasons; none for a panel whose init reads nothing.
export function panelProblems(classText) {
  const init = lines(initBody(classText)).join("\n");
  const refreshes = panelReads;
  if (!refreshes(init)) return [];
  const timers = timerCalls(init);
  const outside = atOnce(init, timers);
  const out = [];
  if (refreshes(outside)) out.push("init reads directly");
  if (!timers.some((t) => t.kind === "after" && t.delay === "0" && refreshes(t.body))) out.push("no first read at timer 0");
  return out;
}

// The panel checks themselves.
{
  const good = [
    "export default class P {",
    "  init(p, cx) {",
    "    this.widget.init(this);",
    "    // this.refresh(cx) in a comment is fine",
    "    cx.timer.after(0, (cx) => this.widget.refresh(cx));",
    "    cx.timer.every(POLL, (cx) => this.widget.refresh(cx));",
    "  }",
    "}",
  ].join("\n");
  assert.deepEqual(panelProblems(screenClass(`\n${good}\n`)), []);
  const direct = good.replace("cx.timer.after(0, (cx) => this.widget.refresh(cx));", "this.widget.refresh(cx);");
  assert.notEqual(direct, good);
  assert.deepEqual(panelProblems(screenClass(`\n${direct}\n`)), ["init reads directly", "no first read at timer 0"]);
  // Only the poll reads: the panel waits a whole POLL for its first look.
  const polled = good.replace("    cx.timer.after(0, (cx) => this.widget.refresh(cx));\n", "");
  assert.notEqual(polled, good);
  assert.deepEqual(panelProblems(screenClass(`\n${polled}\n`)), ["no first read at timer 0"]);
  // A read under the space tabs' name counts too.
  const loads = good.replace("    this.widget.init(this);\n", "    this.widget.init(this);\n    this.load(cx);\n");
  assert.notEqual(loads, good);
  assert.deepEqual(panelProblems(screenClass(`\n${loads}\n`)), ["init reads directly"]);
  const eager = good.replace("cx.timer.after(0, (cx) => this.widget.refresh(cx));", "cx.timer.after(0, this.widget.refresh(cx));");
  assert.notEqual(eager, good);
  assert.deepEqual(panelProblems(screenClass(`\n${eager}\n`)), ["init reads directly", "no first read at timer 0"]);
  assert.deepEqual(panelProblems(screenClass("\nexport default class B {\n  init() {}\n}\n")), []);
  // What a peek puts off runs once it closes, not as init runs; it is no first read either.
  const held = good.replace("    this.widget.init(this);\n", "    this.widget.init(this);\n    this.peek = peekHold(peeking, (cx) => this.refresh(cx));\n");
  assert.notEqual(held, good);
  assert.deepEqual(panelProblems(screenClass(`\n${held}\n`)), []);
  const heldOnly = held.replace("    cx.timer.after(0, (cx) => this.widget.refresh(cx));\n", "");
  assert.deepEqual(panelProblems(screenClass(`\n${heldOnly}\n`)), ["no first read at timer 0"]);
  // A read made in its arguments runs at once, behind an arrow before it too.
  const heldNow = held.replace("peekHold(peeking, (cx) => this.refresh(cx))", "peekHold(() => peeking(), this.refresh(cx))");
  assert.notEqual(heldNow, held);
  assert.deepEqual(panelProblems(screenClass(`\n${heldNow}\n`)), ["init reads directly"]);
}

// The panels: every view-*.js in adapters/in/panels/.
const panels = modPaths.filter((p) => /(^|\/)panels\/view-[^/]+\.js$/.test(p)).map((p) => basename(p)).sort();
const reading = panels.filter((name) => panelReads(lines(initBody(screenClass(readFileSync(modFiles.get(name), "utf8")))).join("\n")));
// Four today (Log, Commit, Files, the VCS widget block); none may slip out unseen.
assert.ok(reading.length >= 4, `panels that read as they open: ${reading}`);
const panelErrors = panels.flatMap((name) => panelProblems(screenClass(readFileSync(modFiles.get(name), "utf8"))).map((p) => `${name}: ${p}`));
assert.deepEqual(panelErrors, []);

console.log(`first-reads: ok (${files.length} space tab screens, ${reading.length} panels)`);
