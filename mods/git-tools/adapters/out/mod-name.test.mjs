// bun mods/git-tools/adapters/out/mod-name.test.mjs
// The mod's installed name (mod-name.js): read from the stack QuickJS gives, "git-tools" when
// that fails; under "git-tools" every name the mod gives Herdr is the one it always was; a
// copy of the mod in a folder of another name names itself, its children and its tabs by it.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { modName, MOD, ASSETS, APP_FOLDER, appFolder, sharedKey, commonKey } from "./mod-name.js";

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
  assert.deepEqual(["lang", "bus", "copy", "menu-rows", "menus"].map(sharedKey),
    ["git-tools.lang", "git-tools.bus", "git-tools.copy", "git-tools.menu-rows", "git-tools.menus"]);
  assert.deepEqual(["lock", "tabs", "bus"].map(commonKey), ["git-tools.lock", "git-tools.tabs", "git-tools.bus"]);
}

// Under another name the folder in the app home is one of git-tools' own, never a folder of
// the app home itself: a mod installed as "layouts" would write its settings over a layout.
{
  assert.equal(appFolder("git-tools"), "git-tools");
  assert.equal(appFolder("git-tools-2"), "git-tools/installed-as/git-tools-2");
  for (const name of ["layouts", "mods", "data", "themes", "깃 도구 (2)"]) assert.equal(appFolder(name), `git-tools/installed-as/${name}`);
}

// A stand-in for the app's modules (herdr, gpui-kit, gpui-base), enough to load the screens'
// shared parts (ui.js): each name the mod imports from them is a function that takes anything
// and gives back the same, but the shared state, the panes, the focus, the spaces and the app
// home's files, which the test sets and reads (globalThis.fakeApp). One module for every
// installed copy, as Herdr's shared state is one for the app.
function fakeApp(root) {
  globalThis.fakeApp = { shared: new Map(), panes: [], focused: null, spaces: [], home: "/" };
  const names = { herdr: new Set(), "gpui-kit": new Set(), "gpui-base": new Set() };
  for (const f of readdirSync(modRoot, { recursive: true }).filter((f) => f.endsWith(".js"))) {
    for (const [, list, from] of readFileSync(join(modRoot, f), "utf8").matchAll(/import \{([^}]*)\} from "(herdr|gpui-kit|gpui-base)"/g)) {
      for (const one of list.split(",")) if (one.trim()) names[from].add(one.trim().split(/\s+as\s+/)[0]);
    }
  }
  const OWN = {
    shared: "(key) => app.shared.get(key)",
    setShared: "(key, value) => { app.shared.set(key, JSON.parse(JSON.stringify(value))); }",
    panes: "() => app.panes", focused: "() => app.focused", spaces: "() => app.spaces",
    machines: "() => []", appHome: "() => app.home", props: "() => ({})", settings: "() => ({})",
    readTextFile: "async (path) => (existsSync(path) ? readFileSync(path, \"utf8\") : null)",
    writeTextFile: "async (path, text) => { writeFileSync(path, text); }",
  };
  const head = [
    `import { existsSync, readFileSync, writeFileSync } from "node:fs";`,
    `const app = globalThis.fakeApp;`,
    `const any = new Proxy(function () {}, { get: (_, key) => (key === "then" ? undefined : key === "prototype" ? {} : any), apply: () => any, construct: () => any });`,
  ];
  for (const [name, list] of Object.entries(names)) {
    const dir = join(root, "node_modules", name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name, type: "module", main: "index.js" }));
    writeFileSync(join(dir, "index.js"), [...head, ...[...list].map((n) => `export const ${n} = ${OWN[n] ?? "any"};`)].join("\n"));
  }
}

// A copy of the mod in a folder of another name, as Herdr's gallery adds it when git-tools is
// taken, under folders with spaces, brackets and Korean: the screens' pure modules name it,
// and know its children and panes, by that name, and another installed copy's are not theirs.
{
  const home = mkdtempSync(join(tmpdir(), "mod-name-"));
  try {
    const root = join(home, "홍 길동 (폴더)");
    const install = (name) => cpSync(modRoot, join(root, "mods", name), { recursive: true, filter: (src) => !relative(modRoot, src).startsWith("icons") && !src.endsWith(".test.mjs") });
    // Made before any import from these folders: bun keeps what it found there.
    fakeApp(root);
    for (const name of ["git-tools-2", "git-tools", "layouts"]) install(name);
    const loadFrom = (name) => (path) => import(pathToFileURL(join(root, "mods", name, path)).href);
    const load = loadFrom("git-tools-2");
    const named = await load("adapters/out/mod-name.js");
    assert.equal(named.MOD, "git-tools-2");
    assert.equal(named.ASSETS, "mods/git-tools-2/");
    assert.equal(named.APP_FOLDER, "git-tools/installed-as/git-tools-2");
    assert.equal(named.sharedKey("menus"), "git-tools-2.menus");
    assert.equal(named.commonKey("tabs"), "git-tools.tabs");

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
    // A tab another installed copy opened stands for its repository here too: the entry names
    // its mod, or names none for "git-tools". Another mod's pane with an entry doesn't.
    const space = { id: "s", folder: "/r/space" };
    // The entry's mod decides, not the shape of the name: a copy named "my-git" counts, and
    // a "git-tools-3" pane with an entry of "git-tools-5" doesn't.
    const more = [...panes, { pane: "p3", mod: "git-tools-3", tab: "t3" }, { pane: "p4", mod: "files", tab: "t4" },
      { pane: "p5", mod: "my-git", tab: "t5" }, { pane: "p6", mod: "git-tools-3", tab: "t6" }];
    const all = { ...tabs, p3: { root: "/r/three", on: null, mod: "git-tools-3" }, p4: { root: "/r/four", on: null, mod: "git-tools-3" },
      p5: { root: "/r/five", on: null, mod: "my-git" }, p6: { root: "/r/six", on: null, mod: "git-tools-5" } };
    for (const [pane, folder] of [["p2", "/r/two"], ["p3", "/r/three"], ["p4", "/r/space"], ["p5", "/r/five"], ["p6", "/r/space"]]) {
      assert.equal(whereFocused({ space, focused: { pane }, panes: more, tabs: all }).folder, folder, pane);
    }
    // This copy's entries carry its name, and keep the others'.
    const { registerTab, rememberTab } = await load("adapters/in/logic/focus-repo.js");
    assert.deepEqual(registerTab({}, { props: { view: "diff", root: "/r/one", pane: "p1", claim: "c1" }, panes: more }).record,
      { p1: { root: "/r/one", on: null, claim: "c1", mod: "git-tools-2" } });
    assert.deepEqual(rememberTab(all, [], {}, more), all);

    const { popupOverlay, besideSplit } = await load("adapters/in/logic/diff-popup.js");
    assert.equal(popupOverlay("diff", { path: "a" }).mod, "git-tools-2");
    assert.equal(besideSplit({ anchor: "p9" }, [{ pane: "p9" }]).mod, "git-tools-2");

    const { THEME_ROOT } = await load("adapters/in/logic/icon-theme.js");
    assert.equal(THEME_ROOT, "mods/git-tools-2/icons/theme");
    const { iconShape, UI_ICONS } = await load("adapters/in/logic/ui-icons.js");
    for (const [name] of Object.entries(UI_ICONS)) assert.ok(iconShape(name).startsWith("mods/git-tools-2/icons/"), name);

    // Installed as "git-tools" and as "git-tools-2" side by side, through the screens'
    // shared parts (ui.js) on one app's shared state.
    const app = globalThis.fakeApp;
    const one = await loadFrom("git-tools")("adapters/in/shared/ui.js");
    const two = await load("adapters/in/shared/ui.js");
    assert.deepEqual([one.MOD, two.MOD], ["git-tools", "git-tools-2"]);

    // One write at a time to a repository, whichever installed copy starts it.
    const A = { on: null, root: "/repo/a" }, B = { on: null, root: "/repo/b" };
    assert.deepEqual(one.lockSide("one").take(A, "Committing…"), { ok: true });
    assert.deepEqual(two.lockSide("two").take(A, "Fetching…"), { ok: false, label: "Committing…" });
    assert.deepEqual(two.lockSide("two").take(B, "Fetching…"), { ok: true });
    assert.deepEqual(one.lockSide("one").take(B, "Committing…"), { ok: false, label: "Fetching…" });

    // A repository change reaches the screens of both; the rest stays with the installed copy
    // that posted it. A timer that runs right after stands for the copy's own; a side stopped
    // once its events are in still hands them out, then null.
    const cx = { timer: { after: (_, fire) => { queueMicrotask(fire); } } };
    const [first, second] = [one.subscribe(), two.subscribe()];
    two.broadcast({ type: "console" });
    one.broadcast({ type: "changed", root: "/repo/a" });
    two.broadcast({ type: "changed", root: "/repo/b" });
    one.broadcast({ type: "options" });
    const heard = async (side) => {
      side.pump(cx);
      await new Promise((resolve) => setTimeout(resolve, 0));
      side.stop();
      const got = [];
      for (let e; (e = await side.next());) got.push(JSON.stringify(e));
      return got.sort();
    };
    const changes = ['{"type":"changed","root":"/repo/a"}', '{"type":"changed","root":"/repo/b"}'];
    assert.deepEqual(await heard(first), [...changes, '{"type":"options"}']);
    assert.deepEqual(await heard(second), [...changes, '{"type":"console"}']);
    // Under "git-tools" the one bus is the one it always was.
    assert.deepEqual(app.shared.get("git-tools.bus").events.map((e) => e.type), ["changed", "changed", "options"]);
    assert.deepEqual(app.shared.get("git-tools-2.bus").events.map((e) => e.type), ["console"]);

    // The panels follow a tab's repository whichever installed copy opened it: a Diff tab on
    // B, opened before a layout switch, still stands for B in a space whose folder is A.
    app.spaces = [{ id: "s1", active: true, folder: "/repo/a", machine: null, tabs: [] }];
    app.panes = [{ pane: "pB", mod: "git-tools", tab: "t1" }, { pane: "pC", mod: "git-tools-2", tab: "t2" }, { pane: "pT", tab: "t3" }];
    assert.equal(one.claimTab({ view: "diff", root: "/repo/b", pane: "pB" }), "pB");
    assert.equal(two.claimTab({ view: "diff", root: "/repo/c", pane: "pC" }), "pC");
    assert.deepEqual(app.shared.get("git-tools.tabs"), { pB: { root: "/repo/b", on: null }, pC: { root: "/repo/c", on: null, mod: "git-tools-2" } });
    for (const [focus, folder] of [["pB", "/repo/b"], ["pC", "/repo/c"], ["pT", "/repo/a"]]) {
      app.focused = { pane: focus };
      assert.deepEqual([one.location().folder, two.location().folder], [folder, folder], focus);
    }

    // Each keeps its settings in its own folder, the app home's own folders untouched.
    app.home = join(home, "app home");
    mkdirSync(join(app.home, "layouts"), { recursive: true });
    writeFileSync(join(app.home, "layouts", "settings.json"), "{}\n");
    for (const name of ["git-tools", "git-tools-2", "layouts"]) {
      const files = await loadFrom(name)("adapters/out/app-files.js");
      assert.deepEqual(await files.saveAppSetting("by", name), { ok: true });
    }
    const saved = (path) => JSON.parse(readFileSync(join(app.home, path, "settings.json"), "utf8")).by;
    assert.equal(saved("git-tools"), "git-tools");
    assert.equal(saved("git-tools/installed-as/git-tools-2"), "git-tools-2");
    assert.equal(saved("git-tools/installed-as/layouts"), "layouts");
    assert.equal(readFileSync(join(app.home, "layouts", "settings.json"), "utf8"), "{}\n");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

// No module names the mod with a string of its own: a string with "git-tools" in it is one of
// these, none of which names the mod to Herdr or holds what the mod keeps per name. They
// belong to repositories (refs, scratch files, the author of the mod's own commits) or are
// words on screen.
{
  const ALLOWED = new Set([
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
    // A template literal may run over several lines.
    const strings = code.matchAll(/(["'])((?:\\.|(?!\1)[^\\\n])*)\1|`((?:\\.|[^\\`])*)`/g);
    for (const [, , quoted, template] of strings) {
      const text = quoted ?? template;
      if (!text.includes("git-tools")) continue;
      if (text === "git-tools" ? !BARE.has(f) : !ALLOWED.has(text)) found.push(`${f}: ${text}`);
    }
  }
  assert.deepEqual(found, [], "strings naming the mod outside mod-name.js (use MOD, ASSETS, APP_FOLDER, sharedKey or commonKey)");
}

console.log("mod-name ok");
