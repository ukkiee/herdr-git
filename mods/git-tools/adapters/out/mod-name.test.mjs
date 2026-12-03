// bun mods/git-tools/adapters/out/mod-name.test.mjs
// The mod's installed name (mod-name.js): read from the stack QuickJS gives, "git-tools" when
// that fails; under "git-tools" every name the mod gives Herdr is the one it always was; a
// copy of the mod in a folder of another name names itself, its children and its tabs by it.
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { modName, MOD, ASSETS, APP_FOLDER, sharedKey } from "./mod-name.js";

const modRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

// Frames as QuickJS writes them (herdr-app check, Herdr 0.1.18): this file made at its line 48
// in a mod folder, the path as the app gives it, `?v=<n>` after the file. The home folders
// are made up; the rest of each line is QuickJS's.
const quickjs = (path) => `    at <anonymous> (${path}?v=1:48:24)\n`;
const HOME = "/home/me/.config/herdr-app";
{
  assert.equal(modName(quickjs(`${HOME}/mods/git-tools/adapters/out/mod-name.js`)), "git-tools");
  assert.equal(modName(quickjs(`${HOME}/mods/git-tools-2/adapters/out/mod-name.js`)), "git-tools-2");
  // Spaces, brackets and Korean in the folders above the mod, and in the name itself.
  assert.equal(modName(quickjs("/home/홍 길동 (폴더)/.config/herdr-app/mods/git-tools-2/adapters/out/mod-name.js")), "git-tools-2");
  assert.equal(modName(quickjs(`${HOME}/mods/깃 도구 (2)/adapters/out/mod-name.js`)), "깃 도구 (2)");
  // A Windows path (made up: the same frame with its separators).
  assert.equal(modName(quickjs("C:\\Data\\홍 길동\\herdr-app\\mods\\git-tools-2\\adapters\\out\\mod-name.js")), "git-tools-2");
  // A frame without the function's name and brackets, as node and bun write one.
  assert.equal(modName(`Error\n    at ${HOME}/mods/git-tools-3/adapters/out/mod-name.js:40:24`), "git-tools-3");
  // A path given from the mods folder.
  assert.equal(modName("    at <anonymous> (git-tools-2/adapters/out/mod-name.js?v=1:48:24)"), "git-tools-2");
  // The first frame with this file's path counts: it is the one the module was made in.
  assert.equal(modName(quickjs(`${HOME}/mods/a/adapters/out/mod-name.js`) + quickjs(`${HOME}/mods/b/adapters/out/mod-name.js`)), "a");
  // No frame of this file, or nothing to read: the shipped name.
  assert.equal(modName(quickjs(`${HOME}/mods/git-tools-2/main.js`)), "git-tools");
  assert.equal(modName(quickjs(`${HOME}/mods/git-tools-2/adapters/out/mod-name.mjs`)), "git-tools");
  assert.equal(modName(quickjs("/adapters/out/mod-name.js")), "git-tools");
  assert.equal(modName(quickjs("/home/me/mods/../adapters/out/mod-name.js")), "git-tools");
  for (const empty of ["", undefined, null, 42]) assert.equal(modName(empty), "git-tools");
}

// Installed as "git-tools", every name is the one it always was, byte for byte: the person's
// shared state, console records and settings carry over.
{
  assert.equal(MOD, "git-tools");
  assert.equal(ASSETS, "mods/git-tools/");
  assert.equal(APP_FOLDER, "git-tools");
  assert.deepEqual(["lang", "bus", "copy", "tabs", "menu-rows", "menus"].map(sharedKey),
    ["git-tools.lang", "git-tools.bus", "git-tools.copy", "git-tools.tabs", "git-tools.menu-rows", "git-tools.menus"]);
}

// A copy of the mod in a folder of another name, as Herdr's gallery adds it when git-tools is
// taken, under folders with spaces, brackets and Korean: the screens' pure modules name it,
// and know its children and panes, by that name, and another installed copy's are not theirs.
{
  const home = mkdtempSync(join(tmpdir(), "mod-name-"));
  try {
    const copy = join(home, "홍 길동 (폴더)", "mods", "git-tools-2");
    cpSync(modRoot, copy, { recursive: true, filter: (src) => !relative(modRoot, src).startsWith("icons") && !src.endsWith(".test.mjs") });
    const load = (path) => import(pathToFileURL(join(copy, path)).href);
    const named = await load("adapters/out/mod-name.js");
    assert.equal(named.MOD, "git-tools-2");
    assert.equal(named.ASSETS, "mods/git-tools-2/");
    assert.equal(named.APP_FOLDER, "git-tools-2");
    assert.equal(named.sharedKey("tabs"), "git-tools-2.tabs");

    const { gitPanel, panelTabs, showSteps } = await load("adapters/in/logic/git-panel.js");
    const block = (id, view, mod, extra = {}) => ({ id, type: "block", content: { mod, props: { view, ...extra } } });
    const tree = (mod) => ({ id: "root", type: "row", children: [{
      id: "git-log", type: "stack", active: "git-log-panel",
      header: { content: { mod, props: { view: "panel-tabs" } }, height: 28 },
      children: [block("git-log-panel", "log", mod), block("git-console", "console", mod, { panel: true })],
    }] });
    assert.deepEqual(gitPanel(tree("git-tools-2")), { id: "git-log", stack: true, hidden: false, log: "git-log-panel", console: "git-console", active: "git-log-panel" });
    assert.deepEqual(panelTabs(tree("git-tools-2")).tabs.map((t) => t.view), ["log", "console"]);
    assert.deepEqual(showSteps(tree("git-tools-2"), "console").map((s) => s.name), ["layout.select", "layout.show"]);
    assert.equal(gitPanel(tree("git-tools")).console, null, "the other installed copy's children");

    const { newPanes, whereFocused } = await load("adapters/in/logic/focus-repo.js");
    const panes = [{ pane: "p1", mod: "git-tools-2", tab: "t1" }, { pane: "p2", mod: "git-tools", tab: "t2" }];
    assert.deepEqual(newPanes([], panes), ["p1"]);
    const tabs = { p1: { root: "/r/one", on: null }, p2: { root: "/r/two", on: null } };
    assert.equal(whereFocused({ focused: { pane: "p1" }, panes, tabs }).folder, "/r/one");
    assert.equal(whereFocused({ focused: { pane: "p2" }, panes, tabs }).folder, null);

    const { popupOverlay, besideSplit } = await load("adapters/in/logic/diff-popup.js");
    assert.equal(popupOverlay("diff", { path: "a" }).mod, "git-tools-2");
    assert.equal(besideSplit({ anchor: "p9" }, [{ pane: "p9" }]).mod, "git-tools-2");

    const { THEME_ROOT } = await load("adapters/in/logic/icon-theme.js");
    assert.equal(THEME_ROOT, "mods/git-tools-2/icons/theme");
    const { iconShape, UI_ICONS } = await load("adapters/in/logic/ui-icons.js");
    for (const [name] of Object.entries(UI_ICONS)) assert.ok(iconShape(name).startsWith("mods/git-tools-2/icons/"), name);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

// No module names the mod with a string of its own: a string with "git-tools" in it is one of
// these, none of which names the mod to Herdr or holds what the mod keeps per name. They
// belong to repositories (refs, scratch files, the author of the mod's own commits), to the
// write lock every installed copy shares, or are words on screen.
{
  const ALLOWED = new Set([
    "git-tools.lock",
    "refs/git-tools/deleted-branches", "refs/git-tools/rollback",
    "user.name=git-tools", "user.email=git-tools@localhost", "git-tools: deleted-branches",
    "${dir}/git-tools-changes-index", "${dir}/git-tools-rollback-index-${copy}", "git-tools-patch-index",
    "${path}.git-tools-${Math.random().toString(36).slice(2, 10)}.tmp",
    'd="${1:-${TMPDIR:-/tmp}}"; mkdir -p "$d" && mktemp "${d%/}/git-tools-result.XXXXXXXX"',
    "This copy of git-tools has no id to name its scratch index with.",
    "이 git-tools 사본에는 임시 인덱스의 이름에 쓸 식별자가 없습니다.",
    "git-tools has no screen called \\\"{view}\\\".", "git-tools에 \\\"{view}\\\" 화면이 없습니다.",
    "git-tools: no icon named \"${name}\"",
  ]);
  // A bare "git-tools": the shipped name in mod-name.js, and the name a shell script runs
  // under in git-conflict.js (its $0, in sh's own error words).
  const BARE = new Set([join("adapters", "out", "mod-name.js"), join("core", "app", "git-conflict.js")]);
  const found = [];
  const files = readdirSync(modRoot, { recursive: true }).filter((f) => f.endsWith(".js") && !f.startsWith(`icons${sep}`));
  for (const f of files) {
    const code = readFileSync(join(modRoot, f), "utf8").replace(/^\s*\/\/.*$/gm, "");
    for (const [, , text] of code.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
      if (!text.includes("git-tools")) continue;
      if (text === "git-tools" ? !BARE.has(f) : !ALLOWED.has(text)) found.push(`${f}: ${text}`);
    }
  }
  assert.deepEqual(found, [], "strings naming the mod outside mod-name.js (use MOD, ASSETS, APP_FOLDER or sharedKey)");
}

console.log("mod-name ok");
