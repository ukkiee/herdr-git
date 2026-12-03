// bun remotes-shown.test.mjs: what Git Remotes draws of a remote whose URL holds credentials,
// in its user part or its query, and what Edit's Define Remote dialog gets of it. The list
// shows each URL as the Git console does: no text in it holds the password or the token, and
// the host and an ssh login name still show. A quote in a URL is the URL's own: the list gets
// the URL whole, not in git's words, where a quote may end git's quotation. Define Remote's URL box gets the URL as git has
// it, since that box is what it writes back. Both read a real repository (git runs; Herdr's
// modules are stood in, as push-shown.test.mjs does) and the list is drawn.
import "../../../../../tools/test-env.mjs";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

if (typeof Bun === "undefined") {
  console.log("skip: the stand-ins for Herdr's modules need bun");
  process.exit(0);
}

const here = dirname(fileURLToPath(import.meta.url));
const MOD = join(here, "../../..");

// The person's own git config stays out: the test behaves the same on every machine.
const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
// Same shape as herdr's exec: resolves with { code, stdout, stderr }, rejects when it can't start.
const exec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd, env }, (err, stdout, stderr) => {
    if (err && typeof err.code !== "number") return reject(err);
    resolve({ code: err ? err.code : 0, stdout, stderr });
  });
});
const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" });

// Anything: each property and each call gives it back, so a chain of calls never throws.
const ANY = new Proxy(function () {}, {
  get: (_t, k) => (k === Symbol.toPrimitive ? (hint) => (hint === "number" ? 0 : "") : k === "then" ? undefined : k === Symbol.iterator ? function* () {} : ANY),
  apply: () => ANY,
  construct: () => ANY,
});
// Each element keeps the strings put in it, its tooltip and the elements put in it.
const nodes = new WeakMap();
function element() {
  const node = { texts: [], tips: [], kids: [] };
  const put = (c) => { if (typeof c === "string") node.texts.push(c); else if (nodes.has(c)) node.kids.push(nodes.get(c)); };
  const self = new Proxy({}, {
    get(_t, k) {
      if (k === "then" || typeof k === "symbol") return undefined;
      if (k === "when") return (on, fn) => (on ? fn(self) : self);
      if (k === "map") return (fn) => fn(self);
      if (k === "tooltip") return (text) => { node.tips.push(String(text)); return self; };
      if (k === "child") return (c) => { put(c); return self; };
      if (k === "children") return (list) => { for (const c of list ?? []) put(c); return self; };
      return () => self;
    },
  });
  nodes.set(self, node);
  return self;
}
// An input box keeps its value.
const InputState = { new: ({ value = "" } = {}) => { let now = value; return { value: () => now, set_value: (v) => { now = v; }, on: () => {}, focus: () => {} }; } };
const FAKES = {
  "gpui-kit": { div: element, svg: element, image: element, list: element, View: class {} },
  "gpui-base": { h_flex: element, v_flex: element, InputState },
  herdr: {
    exec, theme: () => new Proxy({}, { get: () => "#808080" }), settings: () => ({}), shared: () => null,
    spaces: () => [], panes: () => [], focused: () => null, layout: () => null, notify: () => {}, setShared: () => {},
    openOverlay: () => {}, closeOverlay: () => {},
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

const { default: Remotes } = await import("./view-remotes.js");
const { default: Remote } = await import("./view-remote.js");
const { translator } = await import("../../../core/i18n/i18n.js");

// The host's context: tasks run when a check settles them, timers never.
let tasks = [];
const cx = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(cx)); return ANY; } : k === "notify" ? () => {} : k === "then" ? undefined : ANY) });
async function settle() { while (tasks.length) { const now = tasks; tasks = []; await Promise.all(now); } }

async function open(View, props, lang) {
  const view = new View();
  // No write runs anywhere: no copy holds a repository's lock.
  view.bus = ANY; view.locks = { holder: () => null };
  view.lang = lang; view.t = translator(lang);
  view.init({ on: null, overlay: "o", ...props }, cx);
  await settle();
  return view;
}
// Every string the dialog draws, its tooltips too.
function drawn(view) {
  const out = [];
  const walk = (node) => { out.push(...node.texts, ...node.tips); node.kids.forEach(walk); };
  walk(nodes.get(view.render()));
  return out;
}
const SECRET = "s3cretTOKEN";
// A password in the user part (an ssh login name stays), and a token in the query.
const REMOTES = {
  origin: `https://person:${SECRET}@example.invalid/team/repo.git`,
  ssh: `ssh://git:${SECRET}@example.invalid/team/repo.git`,
  tokened: `https://example.invalid/team/repo.git?private_token=${SECRET}`,
  quoted: `https://example.invalid/it's/repo'.git?private_token=${SECRET}`,
};
const holds = (texts, s) => texts.filter((x) => x.includes(s));

const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-remotes-shown-")));
try {
  const root = join(base, "repo");
  git(base, "init", "-q", "-b", "main", root);
  for (const [name, url] of Object.entries(REMOTES)) git(root, "remote", "add", name, url);

  for (const lang of ["en", "ko"]) {
    const list = await open(Remotes, { view: "remotes", root }, lang);
    // Nothing measures the list here: it draws as many rows as fit ten.
    list.list.fit = 10;
    assert.equal(list.read, true);
    assert.deepEqual(list.remotes.map((r) => r.name), Object.keys(REMOTES).sort());
    const texts = drawn(list);
    assert.deepEqual(holds(texts, SECRET), [], `${lang}: the list hides each URL's password and token: ${texts.join(" | ")}`);
    for (const shown of ["https://***@example.invalid/team/repo.git", "ssh://git:***@example.invalid/team/repo.git", "https://example.invalid/team/repo.git?private_token=***", "https://example.invalid/it's/repo'.git?private_token=***"]) {
      assert.equal(holds(texts, shown).length, 1, `${lang}: the list shows ${shown}: ${texts.join(" | ")}`);
    }

    for (const [name, url] of Object.entries(REMOTES)) {
      const edit = await open(Remote, { view: "remote", mode: "edit", root, name }, lang);
      assert.equal(edit.urlInput.value(), url, `${lang}: Define Remote's URL box holds ${name}'s URL as git has it`);
    }
  }
} finally {
  rmSync(base, { recursive: true, force: true });
}
console.log("ok");
