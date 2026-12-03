// bun push-shown.test.mjs: what the Push dialog draws of a plan that holds a URL with its
// credentials, in its user part or its query. An upstream can be a URL instead of a remote's
// name (git config branch.<name>.remote), and git's words on a failed read can quote one. The dialog reads a
// real repository (git runs; Herdr's modules are stood in, as log-wait.test.mjs does) and is
// drawn: no text, tooltip or note in it holds the password, the URL's host still shows, and
// the plan keeps the URL as git gave it (Push compares it with the plan read before pushing).
// A plan Push can run is drawn too, idle and while git push runs. A failed push whose hook
// printed a long line is answered, told to the other Commit panels and shown on the panel's
// strip with the words hidden, reading git's words no more than those three need.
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

// The person's own git config stays out: the test behaves the same on every machine.
const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_ASKPASS: "", SSH_ASKPASS: "" };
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
// What screens post to each other (ui.js broadcast): the values written to Herdr's shared state.
const posted = [];
const FAKES = {
  "gpui-kit": { div: element, svg: element, image: element, list: element, View: class {} },
  "gpui-base": { h_flex: element, v_flex: element },
  herdr: {
    exec, theme: () => new Proxy({}, { get: () => "#808080" }), settings: () => ({}), shared: () => null,
    spaces: () => [], panes: () => [], focused: () => null, layout: () => null, notify: () => {}, setShared: (_key, value) => posted.push(value),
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

const { default: Push, servePush } = await import("./view-push.js");
const { readPushPlan } = await import("../../../core/app/git-push.js");
const { makeGit } = await import("../../out/git.js");
const { translator } = await import("../../../core/i18n/i18n.js");
const { shownText } = await import("../shared/ui.js");

// The host's context: tasks run when a check settles them, timers never.
let tasks = [];
const cx = new Proxy({}, { get: (_t, k) => (k === "spawn" ? (fn) => { tasks.push(fn(cx)); return ANY; } : k === "notify" ? () => {} : k === "then" ? undefined : ANY) });
async function settle() { while (tasks.length) { const now = tasks; tasks = []; await Promise.all(now); } }

async function open(root, lang) {
  const view = new Push();
  // No write runs anywhere: no copy holds a repository's lock.
  view.bus = ANY; view.locks = { holder: () => null };
  view.lang = lang; view.t = translator(lang);
  view.init({ view: "push", root, on: null, overlay: "o" }, cx);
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
// A password in the user part, and a token in the query.
const URLS = [`https://person:${SECRET}@example.invalid/team/repo.git`, `https://example.invalid/team/repo.git?private_token=${SECRET}`];
const holds = (texts, s) => texts.filter((x) => x.includes(s));

const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-push-shown-")));
try {
  // main tracks a URL with a password instead of a remote's name.
  const repo = join(base, "repo");
  git(base, "init", "-q", "-b", "main", repo);
  git(repo, "config", "user.email", "t@t");
  git(repo, "config", "user.name", "Test Person");
  writeFileSync(join(repo, "a.txt"), "1\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "first");
  git(base, "init", "-q", "--bare", join(base, "remote.git"));
  git(repo, "remote", "add", "origin", join(base, "remote.git"));
  for (const url of URLS) {
    git(repo, "config", "branch.main.remote", url);
    git(repo, "config", "branch.main.merge", "refs/heads/main");

    for (const lang of ["en", "ko"]) {
      const view = await open(repo, lang);
      assert.equal(view.plan?.ok, false, "a URL is not a remote the dialog pushes to");
      assert.equal(view.plan.msg?.key, "dialogs.push.upstreamUndefined");
      assert.equal(view.plan.remote, url, "the plan keeps the URL as git gave it");
      const texts = drawn(view);
      assert.deepEqual(holds(texts, SECRET), [], `${lang}: the target row, the plan's error and Push's tooltip hide the password`);
      assert.ok(holds(texts, "example.invalid").length >= 3, `${lang}: the target row, the plan's error and Push's tooltip show the URL: ${texts.join(" | ")}`);
      // The ▾ menu's Force Push item takes its tooltip from the same words.
      assert.ok(!view.forceBlocked().includes(SECRET) && view.forceBlocked().includes("example.invalid"));
    }

    // git's words on a failed read of the plan (git remote, git log) quote a URL.
    {
      const view = await open(repo, "en");
      view.takePlan({
        ok: false, err: `fatal: unable to access '${url}/': Could not resolve host: example.invalid`,
        branch: "main", remote: "origin", target: "main", tracked: true, protected: true, isNew: false, upTo: null, commits: [], more: false,
      });
      const texts = drawn(view);
      assert.deepEqual(holds(texts, SECRET), [], "git's words in the plan's error and Push's tooltip hide the password");
      assert.ok(holds(texts, "Could not resolve host").length >= 2, texts.join(" | "));
    }

    // A plan Push can run, with the URL as its remote: the target row, the active Push button's
    // tooltip (pushTo), the note for a branch not tracked yet (willTrack) and, while git push
    // runs, the note under the commits (pushingTo) name it hidden. readPushPlan answers ok only
    // for a remote's name, so the plan is made here, of the repository's own commit.
    {
      const [hash, parent, author, time, subject] = git(repo, "log", "-1", "--format=%H%x00%P%x00%an%x00%at%x00%s").trim().split("\0");
      const plan = (tracked) => ({
        ok: true, branch: "main", remote: url, target: "main", tracked, protected: false, isNew: !tracked, upTo: null,
        commits: [{ hash, parent: parent || null, author, time: Number(time), subject }], more: false,
      });
      for (const lang of ["en", "ko"]) {
        const view = await open(repo, lang);
        const t = translator(lang), hidden = shownText(url, t);
        assert.ok(!hidden.includes(SECRET) && hidden.includes("example.invalid"), hidden);
        const sees = (texts, text) => assert.ok(texts.includes(text), `${lang}: ${text} is drawn: ${texts.join(" | ")}`);

        view.takePlan(plan(true));
        await settle();
        assert.equal(view.blocked(), null, "Push can run");
        let texts = drawn(view);
        assert.deepEqual(holds(texts, SECRET), [], `${lang}: a plan Push can run hides the password`);
        sees(texts, t("dialogs.push.pushTo", { branch: "main", remote: hidden, target: "main" }));

        view.takePlan(plan(false));
        await settle();
        texts = drawn(view);
        assert.deepEqual(holds(texts, SECRET), [], `${lang}: a branch to track hides the password`);
        sees(texts, t("dialogs.push.willTrack", { branch: "main", remote: hidden, target: "main" }));

        view.pushing = "push";
        texts = drawn(view);
        assert.deepEqual(holds(texts, SECRET), [], `${lang}: the note while git push runs hides the password`);
        sees(texts, t("dialogs.push.pushingTo", { remote: hidden }));
        view.pushing = null;
      }
    }
  }

  // A push its pre-push hook refuses, after a line of a million characters with a token URL at
  // its start. The Commit panel runs it for the dialog (servePush): its answer, the push-failed
  // event for the other panels and its own strip hide the token. The event's words are the
  // answer's as they went (the same words in the panel's language, cut the same way). A panel
  // that moved to another repository meanwhile has the folder's name before its strip's words.
  // Reads: what native searches and regexes read in the step, a few times the line, where
  // cutting it once more for the event or counting it again for the named strip read the
  // whole line again (the app's engine has no JIT).
  {
    git(repo, "config", "branch.main.remote", "origin");
    const line = `hook: https://example.invalid/r?private_token=${SECRET} ${"x".repeat(1000000)}`;
    writeFileSync(join(base, "hook-out.txt"), line);
    writeFileSync(join(repo, ".git", "hooks", "pre-push"), `#!/bin/sh\ncat '${join(base, "hook-out.txt")}' >&2\nexit 1\n`, { mode: 0o755 });
    const plan = await readPushPlan(makeGit(exec, null), repo);
    const shown = { ok: Boolean(plan.ok), err: plan.err ?? "", branch: plan.branch ?? null, remote: plan.remote ?? null, target: plan.target ?? null, top: plan.commits?.[0]?.hash ?? null };
    assert.equal(plan.ok, true, plan.err);
    const reading = async (fn) => {
      const { indexOf, lastIndexOf } = String.prototype;
      let read = 0;
      String.prototype.indexOf = function (s, from = 0) { const r = indexOf.call(this, s, from); read += (r < 0 ? this.length : r) - Math.max(0, from); return r; };
      String.prototype.lastIndexOf = function (s, from = Infinity) { const r = lastIndexOf.call(this, s, from); read += Math.min(from, this.length - 1) - Math.max(r, 0); return r; };
      const { exec: run } = RegExp.prototype;
      RegExp.prototype.exec = function (s) {
        const text = String(s), start = this.global || this.sticky ? this.lastIndex : 0, m = run.call(this, text);
        read += (m ? m.index + m[0].length : this.sticky ? start : text.length) - start;
        return m;
      };
      try { await fn(); } finally { String.prototype.indexOf = indexOf; String.prototype.lastIndexOf = lastIndexOf; RegExp.prototype.exec = run; }
      return read;
    };
    for (const moved of [false, true]) {
      const answers = [], strips = [];
      const panel = {
        t: translator("en"), lang: "en", repo: { root: moved ? join(base, "elsewhere") : repo, on: null }, busy: null,
        bus: { id: "panel-1", answer: (_key, value) => answers.push(value), acked: () => true, drop: () => {} },
        setBusy: () => true, writeFailed: (said) => strips.push(said),
      };
      posted.length = 0;
      const read = await reading(async () => {
        servePush(panel, { key: `push-${moved}`, args: { root: repo, on: null, force: false, shown } }, cx);
        await settle();
      });
      const answer = answers.at(-1), strip = strips.at(-1);
      const events = [];
      const walk = (v) => { if (v && typeof v === "object") { if (v.type === "push-failed") events.push(v); for (const x of Object.values(v)) walk(x); } };
      posted.forEach(walk);
      assert.equal(answer?.ok, false, "the hook refused the push");
      assert.equal(events.length, 1, "one push-failed event");
      for (const said of [answer.err, events[0].text, strip.shown]) {
        assert.ok(!said.includes(SECRET) && said.includes("example.invalid/r?private_token=***"), said.slice(0, 120));
      }
      assert.equal(events[0].text, answer.err, "the event tells the answer's words");
      assert.equal(events[0].inConsole, answer.inConsole);
      assert.equal(strip.shown.startsWith("repo: "), moved, strip.shown.slice(0, 40));
      assert.ok(read < 6 * line.length, `moved ${moved}: ${read} read for ${line.length}`);
    }
  }
} finally {
  rmSync(base, { recursive: true, force: true });
}

console.log("push-shown: ok");
