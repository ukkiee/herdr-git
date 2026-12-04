// node commit-included.test.mjs: the Commit panel's Included files, checked paths and locked
// rows are worked out again when, and only when, a field they come from changes (no app, no
// git).
// - Each field of INCLUDED_FROM, given a new value, changes the answers as the new value says;
//   a field left out of INCLUDED_FROM would leave the answers of the old one.
// - An answer asked again with nothing changed is the one kept, the per-row answer too.
// - Closed (letGo), the cache holds none of the lists it read, so they are freed (seen in node).
// - view-commit.js and the panel's parts never change one of those fields in place, which the
//   answers kept would not see: the panel class imports gpui-kit, so its text is read.
import "../../../../../tools/test-env.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { INCLUDED_FROM, includedCache } from "./commit-included.js";
import { letGo } from "./let-go.js";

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

// Closed: letGo (main.js close) empties the panel's fields, and the cache is one of them. It
// keeps what it worked out in its own fields, so the emptied copy holds none of the old lists,
// sets or files: a closed screen is never freed, and a merge's lists are thousands of files.
function made() {
  const panel = { changes: [], unversioned: [file("u", "unversioned")], picked: new Set(), locked: new Set(), rows: [] };
  for (let i = 0; i < 2000; i++) panel.changes.push(file(`f${i}`));
  panel.picked = new Set(panel.changes.slice(0, 1000).map((f) => f.path));
  panel.locked = new Set(["f1500"]);
  panel.rows = [{ paths: ["f1500"] }];
  panel.including = includedCache();
  assert.equal(panel.including.included(panel).length, 1001);
  assert.equal(panel.including.on(panel).size, 1001);
  assert.equal(panel.including.isLocked(panel, panel.rows[0]), true);
  const kept = ["changes", "unversioned", "picked", "locked"].map((key) => new WeakRef(panel[key]));
  kept.push(new WeakRef(panel.including.included(panel)), new WeakRef(panel.including.on(panel)), new WeakRef(panel.changes[0]));
  return { panel, kept };
}
// What still runs in the moment after the close finds empty answers.
{
  const { panel } = made();
  letGo(panel);
  assert.deepEqual(panel.including.included(panel), []);
  assert.equal(panel.including.on(panel).size, 0);
}
// Freed or not is seen through WeakRefs, emptied by a collection that finds nothing holding
// their target. bun's Bun.gc(true) also scans the stack conservatively, so a list nothing holds
// can outlive it (about 1 run in 4) and the check would fail with no leak; node --expose-gc's
// collection empties them every time. So the check always runs in a node started here, from bun
// or node alike, and is judged by its exit code and what it prints; without node on the PATH,
// or with a "node" that is bun, it prints a skip line instead.
{
  const child = `
    import assert from "node:assert/strict";
    import { includedCache } from ${JSON.stringify(new URL("./commit-included.js", import.meta.url).href)};
    import { letGo } from ${JSON.stringify(new URL("./let-go.js", import.meta.url).href)};
    const file = ${file.toString()};
    ${made.toString()}
    const { panel, kept } = made();
    letGo(panel);
    // A WeakRef's target stays for the rest of the job that made or read it: wait a turn first.
    for (let i = 0; i < 3; i++) { await new Promise((r) => setTimeout(r, 0)); gc(); }
    const freed = kept.map((ref) => ref.deref() === undefined);
    // The closed panel is used after the collection, so it outlives it as a closed screen
    // does (only its lists may go): a panel collected with them would free them all.
    assert.deepEqual(panel.including.included(panel), []);
    console.log(JSON.stringify({ bun: typeof Bun !== "undefined", freed }));`;
  const node = process.versions.bun ? "node" : process.execPath;
  const r = spawnSync(node, ["--expose-gc", "--input-type=module", "-e", child], { encoding: "utf8" });
  if (r.error?.code === "ENOENT") console.log("skip: whether a closed panel's lists are freed needs node on the PATH");
  else {
    assert.equal(r.error, undefined);
    assert.equal(r.status, 0, r.stderr);
    const result = JSON.parse(r.stdout);
    if (result.bun) console.log("skip: whether a closed panel's lists are freed needs node, and node on the PATH is bun");
    else assert.deepEqual(result.freed, result.freed.map(() => true), "closed: the old lists, sets and files are freed");
  }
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
