// bun vcs-popup-keys.test.mjs: Enter in the VCS popup's search box with the keyboard on no
// row picks the first branch or tag that matches, and its menu opens beside that row and stays
// open through the next render, the keyboard on that row. Esc closes the menu, and Enter
// opens it again on the same row. The popup reads a real repository (git runs; Herdr's
// modules are stood in, as closed-dialogs.test.mjs does) and its key handler is the one
// render puts on the popup.
import "../../../../../tools/test-env.mjs";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

if (typeof Bun === "undefined") {
  console.log("skip: the stand-ins for Herdr's modules need bun");
  process.exit(0);
}

const here = dirname(fileURLToPath(import.meta.url));
const MOD = join(here, "../../..");

const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_ASKPASS: "", SSH_ASKPASS: "" };
const exec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd, env, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
    if (err && typeof err.code !== "number") return reject(err);
    resolve({ code: err ? err.code : 0, stdout, stderr });
  });
});
const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" });

const ANY = new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? (hint) => (hint === "number" ? 0 : "") : k === "then" ? undefined : k === Symbol.iterator ? function* () {} : ANY),
  apply: () => ANY,
  construct: () => ANY,
});
// Each element keeps its key handler and its action handlers.
const nodes = new WeakMap();
function element() {
  const node = { keyDown: null, actions: {} };
  const self = new Proxy({}, {
    get(_t, k) {
      if (k === "then" || typeof k === "symbol") return undefined;
      if (k === "when") return (on, fn) => (on ? fn(self) : self);
      if (k === "on_key_down") return (fn) => { node.keyDown = fn; return self; };
      if (k === "on_action") return (name, fn) => { node.actions[name] = fn; return self; };
      return () => self;
    },
  });
  nodes.set(self, node);
  return self;
}
// The search box's text, and its change handler: typing runs it (InputState's "change").
function inputState({ value = "" } = {}) {
  const changes = [];
  return { text: value, changes, value() { return this.text; }, on(name, fn) { if (name === "change") changes.push(fn); }, focus() {} };
}
const FAKES = {
  "gpui-kit": { div: element, svg: element, image: element, list: element, View: class {} },
  "gpui-base": { h_flex: element, v_flex: element, InputState: { new: inputState } },
  herdr: {
    exec, theme: () => new Proxy({}, { get: () => "#808080" }), settings: () => ({}), shared: () => null, setShared: () => {},
    spaces: () => [], panes: () => [], focused: () => null, layout: () => null, notify: () => {},
    openOverlay: () => {}, closeOverlay: () => {}, appHome: () => tmpdir(), home: async () => tmpdir(),
    readTextFile: async (path) => readFileSync(path, "utf8"),
  },
};
const imported = {};
for (const path of readdirSync(MOD, { recursive: true }).filter((p) => p.endsWith(".js") && !p.startsWith("icons/"))) {
  for (const m of readFileSync(join(MOD, path), "utf8").matchAll(/import \{([^}]+)\} from "(gpui-kit|gpui-base|herdr)"/g)) {
    for (const name of m[1].split(",").map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean)) (imported[m[2]] ??= new Set()).add(name);
  }
}
Bun.plugin({
  setup(build) {
    for (const [spec, names] of Object.entries(imported)) {
      build.module(spec, () => ({ loader: "object", exports: Object.fromEntries([...names].map((n) => [n, FAKES[spec]?.[n] ?? ANY])) }));
    }
  },
});

const { default: VcsPopup } = await import("./view-vcs-popup.js");
const { translator } = await import("../../../core/i18n/i18n.js");

// The host's context: tasks run when a check settles them, timers never.
let tasks = [];
const cx = new Proxy({}, {
  get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(cx)); return ANY; } : k === "notify" ? () => {} : k === "then" ? undefined : ANY),
});
async function settle() { while (tasks.length) { const now = tasks; tasks = []; await Promise.all(now); } }

// The popup's drawn root: its key handler and its actions (Herdr's Esc is overlay.close).
const drawn = (view) => nodes.get(view.render(cx));
const press = (view, key) => drawn(view).keyDown({ key }, cx);
function type(view, text) {
  view.input.text = text;
  for (const fn of view.input.changes) fn({}, cx);
}

const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-vcs-popup-keys-")));
try {
  const repo = join(base, "repo");
  git(base, "init", "-q", "-b", "main", repo);
  git(repo, "config", "user.email", "t@t");
  git(repo, "config", "user.name", "Test Person");
  writeFileSync(join(repo, "a.txt"), "1\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "first");
  for (const name of ["alpha", "zqx-one", "zqx-two", "omega"]) git(repo, "branch", name);
  for (const name of ["v1.0", "tagq-7", "v2.0"]) git(repo, "tag", name);

  const view = new VcsPopup();
  view.bus = ANY; view.locks = { holder: () => null };
  view.lang = "en"; view.t = translator("en");
  view.init({ overlay: "o", view: "vcs-popup", key: "k1", root: repo, on: null, side: "right" }, cx);
  view.reload(cx);
  await settle();
  assert.ok(view.read && view.heads, "the popup read the repository");

  // What a search for `query` finds first, as git lists the refs (no local branch holds a
  // tag's query, and no action's label holds either).
  const first = (query, refs) => git(repo, "for-each-ref", "--format=%(refname:short)", refs).split("\n").filter((n) => n.includes(query))[0];
  for (const [query, refs, scope] of [["zqx", "refs/heads/", "local"], ["tagq", "refs/tags/", "tag"]]) {
    const want = first(query, refs);
    assert.ok(want, `the repository has a ref holding ${query}`);
    type(view, query);
    assert.equal(view.at, -1, "typing leaves the keyboard on no row");
    press(view, "enter");
    drawn(view);
    const rows = view.rows(), on = rows.row(view.at);
    assert.deepEqual([on?.name, on?.scope], [want, scope], `${query}: Enter moves the keyboard to the first match`);
    assert.equal(view.sub?.row, view.at, `${query}: its menu stays open beside that row after a render`);
    assert.equal(view.sub?.target.name, want, `${query}: the menu is that ref's`);

    drawn(view).actions["overlay.close"]({}, cx);
    drawn(view);
    assert.equal(view.sub, null, `${query}: Esc closes the menu`);
    press(view, "enter");
    drawn(view);
    assert.deepEqual([view.sub?.row, view.sub?.target.name], [view.at, want], `${query}: Enter opens it again on the same row`);
    drawn(view).actions["overlay.close"]({}, cx);
  }
} finally {
  rmSync(base, { recursive: true, force: true });
}

console.log("vcs-popup-keys: ok");
