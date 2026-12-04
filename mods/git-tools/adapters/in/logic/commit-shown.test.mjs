// node commit-shown.test.mjs: a Commit panel read that finds what is drawn asks for no
// redraw, and one that changes anything drawn does (no app, no git).
// - same/sameShown compare by content: a read builds new lists and sets every time.
// - view-commit.js: render keeps shownOf(this) before it draws, and the read's only redraw
//   is the one sameShown lets through.
// - every field the read sets (refresh from its read on, and the methods of the file it
//   calls), and every field render and the rows read, is in SHOWN or in LEFT_OUT below with
//   the reason it may be: a field left out of both would be one a read changes and leaves
//   undrawn.
// The panel class imports gpui-kit, so node can't load it: its text is read.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SHOWN, shownOf, sameShown, same } from "./commit-shown.js";

// same: by content, Sets in any order, Maps by key, functions and instances by identity.
{
  const git = () => {};
  assert.equal(same([{ path: "a", status: "modified" }], [{ path: "a", status: "modified" }]), true);
  assert.equal(same([{ path: "a", status: "modified" }], [{ path: "a", status: "deleted" }]), false);
  assert.equal(same([{ path: "a" }], [{ path: "a" }, { path: "b" }]), false);
  assert.equal(same({ a: 1 }, { a: 1, b: undefined }), false, "a key more");
  assert.equal(same({ a: undefined }, { b: undefined }), false, "another key");
  assert.equal(same(new Set(["a", "b"]), new Set(["b", "a"])), true);
  assert.equal(same(new Set(["a", "b"]), new Set(["a", "c"])), false);
  assert.equal(same(new Map([["a", [1]]]), new Map([["a", [1]]])), true);
  assert.equal(same(new Map([["a", [1]]]), new Map([["a", [2]]])), false);
  assert.equal(same({ git, root: "/r" }, { git, root: "/r" }), true);
  assert.equal(same({ git, root: "/r" }, { git: () => {}, root: "/r" }), false, "another git runner");
  assert.equal(same([], {}), false);
  assert.equal(same(new Set(), []), false);
  assert.equal(same(null, {}), false);
  assert.equal(same(null, undefined), false);
  assert.equal(same(0, -0), false);
  assert.equal(same(Number.NaN, Number.NaN), true);
  class Box { constructor(v) { this.v = v; } }
  assert.equal(same(new Box(1), new Box(1)), false, "instances only equal themselves");
}

// sameShown: what a panel draws before and after a read that found the same files, and one
// that found one more; a busy read; nothing drawn yet.
{
  const status = () => ({ changes: [{ path: "src/a.js", status: "modified" }], unversioned: [] });
  const panel = (files, busy = false) => {
    const p = { reads: { busy: () => busy } };
    for (const key of SHOWN) p[key] = null;
    Object.assign(p, files, { picked: new Set(["src/a.js"]), rows: files.changes.map((f) => ({ id: `changes:${f.path}`, item: f })), read: true });
    return p;
  };
  const drawn = shownOf(panel(status()));
  assert.equal(sameShown(drawn, shownOf(panel(status()))), true);
  const more = status();
  more.unversioned.push({ path: "b.txt", status: "unversioned" });
  assert.equal(sameShown(drawn, shownOf(panel(more))), false);
  assert.equal(sameShown(shownOf(panel(status(), true)), shownOf(panel(status()))), false, "the refresh button stops turning");
  assert.equal(sameShown(null, drawn), false, "nothing drawn yet");
  for (const key of SHOWN) {
    const p = panel(status());
    p[key] = { changed: key };
    assert.equal(sameShown(drawn, shownOf(p)), false, `${key} changed`);
  }
}

const here = dirname(fileURLToPath(import.meta.url));
const panelText = readFileSync(join(here, "../panels/view-commit.js"), "utf8").split("\n").filter((line) => !/^\s*\/\//.test(line)).join("\n");

// The body of the class method `name(` at two spaces' indent, up to the next `  }` there,
// or of a method written on one line.
function methodBody(text, name) {
  const m = text.match(new RegExp(`\\n {2}${name}\\(.*\\) \\{\\n`));
  if (!m) return text.match(new RegExp(`\\n {2}${name}\\([^)]*\\) \\{ (.*) \\}\\n`))?.[1] ?? "";
  const from = m.index + m[0].length;
  const end = text.indexOf("\n  }", from);
  return text.slice(from, end < 0 ? text.length : end);
}

// The fields a body sets (`this.x =`, `this.x.clear(`…) and reads (`this.x` not called).
const sets = (body) => new Set([...body.matchAll(/\bthis\.(\w+)\s*=(?!=)/g), ...body.matchAll(/\bthis\.(\w+)\.(?:clear|add|delete|set|splice|push)\(/g)].map((m) => m[1]));
const reads = (body) => new Set([...body.matchAll(/\bthis\.(\w+)\b(?!\s*\()/g)].map((m) => m[1]));
// The methods of the file a body calls, and the ones they call, `skip` left out.
function reached(body, skip) {
  const seen = new Map(), todo = [body];
  while (todo.length) {
    for (const m of todo.pop().matchAll(/\bthis\.(\w+)\(/g)) {
      const name = m[1];
      if (skip.includes(name) || seen.has(name)) continue;
      const inner = methodBody(panelText, name);
      if (!inner) continue;
      seen.set(name, inner);
      todo.push(inner);
    }
  }
  return seen;
}

// What the panel holds that SHOWN may leave out, and why.
const LEFT_OUT = {
  again: "whether another read waits for this one; nothing draws it",
  lost: "whether the next read asks for the root again; nothing draws it",
  watching: "the watches' handles",
  checks: "the checkbox states worked out from rows, picked and locked, which are in SHOWN",
  including: "worked out from changes, unversioned, picked and locked, which are in SHOWN (commit-included.js)",
  reads: "drawn as `reading`, which shownOf adds",
  drawn: "what the last frame drew",
  context: "the folder taken up; a move redraws itself (refresh, render)",
  parted: "a move not read yet; render takes it up, it isn't drawn",
  stay: "the wait before a folder moved to is read",
  moving: "render's timer",
  stashTab: "the Stash tab redraws what it reads itself (commit-stash-tab.js)",
  form: "the commit form redraws what it changes itself (commit-form.js)",
  dark: "set by render from the theme",
  listSize: "the skeleton's size, measured by render",
  list: "the list's scroll place, moved by presses that redraw",
  handle: "the focus handle",
  progress: "the progress strip's measured width",
  t: "the language: a change of it redraws every copy (main.js)",
  bare: "set once, by init",
};

const problems = [];
const refresh = methodBody(panelText, "refresh");
const start = refresh.indexOf("this.reads.start()");
if (start < 0) problems.push("refresh: no this.reads.start()");
const read = refresh.slice(start);
const readPath = [read, ...reached(read, ["refresh"]).values()];
const setByRead = new Set(readPath.flatMap((body) => [...sets(body)]));
const render = methodBody(panelText, "render");
const drawing = [render, ...["renderRow", "check", "isLocked", "current"].map((name) => methodBody(panelText, name))];
if (drawing.some((body) => !body)) problems.push("render, renderRow, check, isLocked or current not found");
const readByRender = new Set(drawing.flatMap((body) => [...reads(body)]));
// → the fields read or drawn that `shown` misses, one line each.
function missing(shown) {
  const out = [];
  for (const key of setByRead) if (!shown.includes(key) && !(key in LEFT_OUT)) out.push(`the read sets ${key}, which is neither in SHOWN nor left out`);
  for (const key of readByRender) if (!shown.includes(key) && !(key in LEFT_OUT)) out.push(`render reads ${key}, which is neither in SHOWN nor left out`);
  for (const key of shown) if (key in LEFT_OUT) out.push(`${key} is both in SHOWN and left out`);
  return out;
}
problems.push(...missing(SHOWN));
// render keeps what it draws before it draws anything, the Stash tab included.
const kept = render.indexOf("this.drawn = shownOf(this)");
if (kept < 0) problems.push("render doesn't keep shownOf(this) in this.drawn");
for (const mark of ["return ", "panelFrame("]) { const at = render.indexOf(mark); if (at >= 0 && at < kept) problems.push(`render: ${mark.trim()} before this.drawn`); }
// The read's redraws, after the read starts: only the one that compares.
const notifies = [...read.matchAll(/^.*cx\.notify\(\).*$/gm)].map((m) => m[0].trim());
assert.ok(notifies.length > 0, "the read redraws somewhere");
for (const line of notifies) if (line !== "if (!sameShown(this.drawn, shownOf(this))) cx.notify();") problems.push(`refresh: a redraw that doesn't compare: ${line}`);
assert.deepEqual(problems, []);

// The check finds a field left out: one the read sets (op), one only render reads (note).
assert.deepEqual(missing(SHOWN.filter((key) => key !== "op")), ["the read sets op, which is neither in SHOWN nor left out"]);
assert.deepEqual(missing(SHOWN.filter((key) => key !== "note")), ["render reads note, which is neither in SHOWN nor left out"]);
if (process.env.SHOW_FIELDS) console.log(JSON.stringify({ setByRead: [...setByRead].sort(), readByRender: [...readByRender].sort() }));

console.log("commit-shown: ok");
