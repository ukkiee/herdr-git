// node tab-storage.test.mjs: a screen newTab or splitPane opens keeps nothing by its props
// (no app, no git). ui.js newTab and splitPane put a new claim in the props of the screen
// each time they open one (focus-repo.js registerTab), and Herdr keeps a copy's
// localStorage per props, so such a screen's localStorage is a new, empty one each time it
// opens. A scratch index id kept there (ui.js copyId) would be new each time too, and each
// id leaves its own file in the git folder of every repository it wrote to. So such a
// screen's file
// - never touches localStorage, and
// - takes its id from appCopyId (one for the app, in the shared values), never copyId.
// The screens: the views openTab and openSpaceTab are called with (newTab opens them), which
// include the two Keep Beside splits (a Diff popup opens in a tab too), found by their
// class in main.js VIEWS.
// And no copy's close writes the tab record (git-tools.tabs), so the entry outlives an app
// quit (see the last block).
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
// Every .js of the mod by file name, from all its folders but icons/: a name is unique in the mod.
const mod = join(here, "../../..");
const modPaths = readdirSync(mod, { recursive: true }).filter((p) => p.endsWith(".js") && !p.startsWith("icons/"));
const modFiles = new Map(modPaths.map((p) => [basename(p), join(mod, p)]));
assert.ok(modFiles.size > 0 && modFiles.size === modPaths.length, `${modPaths.length} files, ${modFiles.size} names`);
// A file's code without its whole-line comments.
const code = (text) => text.split("\n").filter((line) => !/^\s*\/\//.test(line)).join("\n");

// The views a tab is opened with: openTab("<view>", …) and openSpaceTab({ view: "<view>", … }).
export function tabViews(text) {
  const out = new Set();
  for (const [, view] of text.matchAll(/\bopenTab\(\s*"([\w-]+)"/g)) out.add(view);
  for (const [, view] of text.matchAll(/\bopenSpaceTab\(\s*\{\s*view:\s*"([\w-]+)"/g)) out.add(view);
  return out;
}

// main.js: view → the file its class comes from (VIEWS entries and the imports they name).
export function viewFiles(mainText) {
  const from = new Map();
  for (const [, names, path] of mainText.matchAll(/^import\s+([^;]+?)\s+from\s+"([^"]+)";/gm)) {
    for (const name of names.replace(/[{}]/g, " ").split(/[\s,]+/).filter(Boolean)) from.set(name, basename(path));
  }
  const out = new Map();
  const table = mainText.slice(mainText.indexOf("export const VIEWS = {"));
  for (const [, view, name] of table.slice(0, table.indexOf("\n};")).matchAll(/^\s*"([\w-]+)":\s*(\w+)/gm)) out.set(view, from.get(name) ?? null);
  return out;
}

// What a file does that keys a scratch index or anything else by the copy's props.
export const storageProblems = (text) => {
  const body = code(text);
  return [/\blocalStorage\b/.test(body) && "uses localStorage", /(?<![\w.])copyId\(/.test(body) && "calls copyId (use appCopyId)"].filter(Boolean);
};

{
  // The checks themselves.
  assert.deepEqual([...tabViews('openTab("diff", p, n); openSpaceTab({ view: "history", props }); openTab(view, p);')], ["diff", "history"]);
  const main = 'import A from "./x/view-a.js";\nimport B, { C } from "./x/view-b.js";\nexport const VIEWS = {\n  "a": A, // one\n  "c": C,\n};\n';
  assert.deepEqual([...viewFiles(main)], [["a", "view-a.js"], ["c", "view-b.js"]]);
  assert.deepEqual(storageProblems("const x = localStorage.getItem(k);\nconst id = copyId(KEY);"), ["uses localStorage", "calls copyId (use appCopyId)"]);
  assert.deepEqual(storageProblems("// localStorage, copyId(KEY): words only\nconst id = appCopyId();"), []);
}

const all = [...modFiles.values()].map((f) => code(readFileSync(f, "utf8"))).join("\n");
const views = tabViews(all);
const files = viewFiles(readFileSync(modFiles.get("main.js"), "utf8"));
// The Diff popup's ways out open these two as a tab and as a pane beside; the comparison tabs
// come from openSpaceTab.
for (const view of ["diff", "compare-diff", "compare-files", "history"]) assert.ok(views.has(view), `${view} opens as a tab`);
const problems = [];
for (const view of views) {
  const name = files.get(view);
  if (!name) { problems.push(`${view}: no class in main.js VIEWS`); continue; }
  for (const p of storageProblems(readFileSync(modFiles.get(name), "utf8"))) problems.push(`${name} (${view}): ${p}`);
}
assert.deepEqual(problems, [], "screens newTab or splitPane opens keep nothing by their props");

// appCopyId keeps its id in the shared values, not in localStorage.
{
  const ui = code(readFileSync(modFiles.get("ui.js"), "utf8"));
  const start = ui.indexOf("export function appCopyId(");
  assert.ok(start >= 0, "ui.js exports appCopyId");
  const fn = ui.slice(start, ui.indexOf("\n}", start) + 2);
  assert.match(fn, /\bshared\(APP_COPY\)/);
  assert.match(fn, /\bsetShared\(APP_COPY, /);
  assert.doesNotMatch(fn, /localStorage/);
}

// No copy's close writes the tab record (git-tools.tabs): Herdr calls close when the app
// quits too, and a copy started again finds its pane by the entry it left (focus-repo.js
// registerTab). A closed pane's entry goes at the next write.
{
  const ui = code(readFileSync(modFiles.get("ui.js"), "utf8"));
  const writers = [...ui.matchAll(/\n(?:export )?function (\w+)\(/g)]
    .map((m, i, all) => [m[1], ui.slice(m.index, all[i + 1]?.index ?? ui.length)])
    .filter(([, body]) => /\bsetShared\(TABS\b/.test(body)).map(([name]) => name);
  assert.ok(writers.includes("claimTab") && writers.includes("notePanes"), `ui.js writers of the record: ${writers}`);
  const main = code(readFileSync(modFiles.get("main.js"), "utf8"));
  const start = main.indexOf("async close(cx) {");
  assert.ok(start >= 0, "main.js has close");
  const close = main.slice(start, main.indexOf("\n  }\n", start));
  const calls = writers.filter((name) => new RegExp(`\\b${name}\\(`).test(close));
  assert.deepEqual(calls, [], "close leaves the tab record");
  assert.doesNotMatch(close, /setShared|git-tools\.tabs/);
}

console.log("ok");
