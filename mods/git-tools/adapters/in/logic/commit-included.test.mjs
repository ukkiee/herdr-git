// node commit-included.test.mjs: the Commit panel's Included files, checked paths and locked
// rows are worked out again when, and only when, a field they come from changes (no app, no
// git).
// - Each field of INCLUDED_FROM, given a new value, changes the answers as the new value says;
//   a field left out of INCLUDED_FROM would leave the answers of the old one.
// - An answer asked again with nothing changed is the one kept, the per-row answer too.
// - view-commit.js and the panel's parts never change one of those fields in place, which the
//   answers kept would not see: the panel class imports gpui-kit, so its text is read.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { INCLUDED_FROM, includedCache } from "./commit-included.js";

const file = (path, status = "modified") => ({ path, status });
const paths = (files) => files.map((f) => f.path);

// Every field, changed one at a time, with the answers expected after each change.
{
  const cache = includedCache();
  const p = { changes: [file("a"), file("b"), file("c")], unversioned: [file("d", "unversioned")], picked: new Set(["a"]), locked: new Set() };
  const rowB = { paths: ["b"] }, rowAB = { paths: ["a", "b"] }, group = { paths: ["a", "b", "c"] };
  const step = (what, { included, on, locked }) => {
    assert.deepEqual(paths(cache.included(p)), included, `${what}: included`);
    assert.deepEqual([...cache.on(p)].sort(), on, `${what}: checked paths`);
    assert.deepEqual([rowB, rowAB, group].map((r) => cache.isLocked(p, r)), locked, `${what}: locked rows (b, a+b, a+b+c)`);
  };
  step("a picked", { included: ["a"], on: ["a"], locked: [false, false, false] });
  p.picked = new Set(["a", "d"]);
  step("picked: a and d", { included: ["a", "d"], on: ["a", "d"], locked: [false, false, false] });
  p.locked = new Set(["b"]);
  step("locked: b", { included: ["a", "b", "d"], on: ["a", "b", "d"], locked: [true, false, false] });
  p.changes = [file("a"), file("c")];
  step("changes: b gone", { included: ["a", "d"], on: ["a", "b", "d"], locked: [true, false, false] });
  p.unversioned = [];
  step("unversioned: d gone", { included: ["a"], on: ["a", "b", "d"], locked: [true, false, false] });
  p.locked = new Set(["a", "b"]);
  step("locked: a and b", { included: ["a"], on: ["a", "b", "d"], locked: [true, true, false] });
  p.locked = new Set();
  step("locked: none", { included: ["a"], on: ["a", "d"], locked: [false, false, false] });
  assert.equal(cache.on(p), p.picked, "nothing locked: the picked Set itself");
}

// Asked again with nothing changed: the same list, and a row's paths aren't gone over again.
{
  const cache = includedCache();
  let looked = 0;
  const row = { get paths() { looked++; return ["a"]; } };
  const p = { changes: [file("a")], unversioned: [], picked: new Set(), locked: new Set(["a"]) };
  const first = cache.included(p);
  assert.equal(cache.included(p), first, "the list kept");
  assert.equal(cache.isLocked(p, row), true);
  const once = looked;
  assert.equal(cache.isLocked(p, row), true);
  assert.equal(looked, once, "the row's answer kept");
  p.picked = new Set(["a"]);
  assert.notEqual(cache.included(p), first, "a field changed: worked out again");
}

// No field of INCLUDED_FROM is changed in place, in the panel (this.<field>) or by a part
// given the panel as its host (host.<field>, panel.<field>).
const here = dirname(fileURLToPath(import.meta.url));
const MUTATE = "add|delete|clear|set|push|pop|shift|unshift|splice|sort|reverse|fill|copyWithin";
const fields = INCLUDED_FROM.join("|");
const inPlace = new RegExp(`\\b(?:this|host|panel)\\.(${fields})(?:\\.(?:${MUTATE})\\(|\\[[^\\]]*\\]\\s*=(?!=)|\\.length\\s*=(?!=))`);
const strip = (text) => text.split("\n").map((line, i) => [i + 1, line]).filter(([, line]) => !/^\s*\/\//.test(line));
function changedInPlace(name, text) {
  return strip(text).filter(([, line]) => inPlace.test(line)).map(([n, line]) => `${name}:${n}: ${line.trim()}`);
}
const panels = join(here, "../panels");
const found = [];
for (const name of readdirSync(panels).filter((f) => f.endsWith(".js"))) {
  const text = readFileSync(join(panels, name), "utf8");
  // Only the Commit panel and the parts it hosts hold these fields of the Commit panel.
  if (name !== "view-commit.js" && !/\bhost\.(?:included|picked|locked)\b/.test(text)) continue;
  found.push(...changedInPlace(name, text));
}
assert.deepEqual(found, []);
// The check finds a change in place.
assert.equal(changedInPlace("x.js", "    this.picked.add(path);\n    host.locked.clear();\n    this.changes[0] = f;\n    this.unversioned.length = 0;\n").length, 4);
assert.equal(changedInPlace("x.js", "    this.picked = new Set();\n    if (this.changes[0] === f) return;\n").length, 0);

console.log("commit-included: ok");
