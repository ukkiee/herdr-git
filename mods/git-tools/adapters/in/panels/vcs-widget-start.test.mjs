// node vcs-widget-start.test.mjs: the VCS widget when the app starts (no app, no git). Until
// Herdr has read the layout a folder would come from, no folder is no answer: the block keeps
// its waiting bar. Once that reading is over and no folder came, the next render's catchUp
// takes it up in a timer, and the widget concludes and asks to be drawn, with no poll needed:
// its context hasn't changed, so nothing else would redraw the waiting bar.
// One case reads a throwaway repository with real git: the widget's reads leave the tags out.
// The module imports gpui-kit and herdr, so node can't load it. Its text is run instead as a
// function of its imports: the modules node can load are given for real, the others as
// stand-ins that throw when called, so a path this test doesn't mean to take fails loudly.
import "../../../../../tools/test-env.mjs";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { widgetFace } from "../../../core/app/git-heads.js";

const here = dirname(fileURLToPath(import.meta.url));

// given: import source → the module to hand in its place ("herdr" → { exec }).
async function loadModule(file, given = {}) {
  // A checkout with CRLF line ends (git's autocrlf) reads as one with LF.
  const text = readFileSync(join(here, file), "utf8").replace(/\r\n/g, "\n");
  const names = [], values = [];
  const imports = [...text.matchAll(/^import \{([^}]*)\} from "([^"]+)";\n/gm)];
  for (const [, list, from] of imports) {
    let mod = given[from] ?? null;
    if (!mod && from.startsWith(".")) { try { mod = await import(pathToFileURL(join(here, from)).href); } catch { mod = null; } }
    for (const item of list.split(",").map((s) => s.trim()).filter(Boolean)) {
      const [name, local = name] = item.split(/\s+as\s+/);
      names.push(local);
      values.push(mod ? mod[name] : () => { throw new Error(`${local} (${from}) called: not part of this test`); });
    }
  }
  const body = text.replace(/^import \{[^}]*\} from "[^"]+";\n/gm, "")
    .replace(/^export default class /m, "class ")
    .replace(/^export (class|function|const) /gm, "$1 ");
  const classes = [...body.matchAll(/^class (\w+)/gm)].map((m) => m[1]);
  return new Function(...names, `"use strict";\n${body}\nreturn { ${classes.join(", ")} };`)(...values);
}

const { VcsWidget } = await loadModule("view-vcs-widget.js");

// A widget on a host whose where() is `at.now`. Timers wait in `timers` ({ ms, fn }) until
// ringNow() runs those set for 0 ms (and the 0 ms ones they set), or ring() runs them all;
// a periodic timer or a read (spawn) fails the test.
function start(at) {
  const timers = [];
  const cx = {
    notified: 0,
    notify() { this.notified++; },
    timer: {
      after(ms, fn) { timers.push({ ms, fn }); return { cancel() {} }; },
      every() { throw new Error("a periodic timer: not part of this test"); },
    },
    spawn() { throw new Error("a read: not part of this test"); },
  };
  const widget = new VcsWidget();
  widget.init({ where: () => at.now });
  const ring = () => { while (timers.length) timers.shift().fn(cx); };
  const ringNow = () => { for (let i; (i = timers.findIndex((t) => t.ms === 0)) >= 0;) timers.splice(i, 1)[0].fn(cx); };
  return { widget, cx, timers, ring, ringNow };
}

const startingUp = { folder: null, on: null, space: undefined, loading: true };

// Herdr still reading: no answer, and render asks for nothing more.
{
  const at = { now: startingUp };
  const { widget, cx, timers, ring } = start(at);
  widget.refresh(cx);
  assert.equal(widget.read, false, "no folder while Herdr reads is no answer: the waiting bar stays");
  assert.equal(widget.pending, true);
  widget.catchUp(cx);
  assert.equal(timers.length, 0, "a render while Herdr still reads sets no timer");
  ring();
  assert.equal(widget.read, false);
}

// The reading ends with no folder, and nothing else changes: the next render takes it up in a
// 0 ms timer (render starts no work itself), concludes and asks to be drawn, once.
{
  const at = { now: startingUp };
  const { widget, cx, ringNow } = start(at);
  widget.refresh(cx);
  at.now = { ...startingUp, loading: false };
  cx.notified = 0;
  widget.catchUp(cx);
  assert.equal(widget.read, false, "render itself concludes nothing");
  ringNow();
  assert.equal(widget.read, true, "no folder once Herdr is done is the answer: the block shrinks");
  assert.equal(widget.pending, false);
  assert.equal(cx.notified, 1, "drawn now: the context is unchanged, so nothing else would redraw it");
  // Later renders and polls neither ask again nor draw again.
  widget.catchUp(cx);
  ringNow();
  widget.refresh(cx);
  assert.equal(cx.notified, 1);
}

// A place without a folder once Herdr is done is answered at once.
{
  const at = { now: { ...startingUp, loading: false } };
  const { widget, cx } = start(at);
  widget.refresh(cx);
  assert.equal(widget.read, true);
  assert.equal(widget.pending, false);
  assert.ok(cx.notified >= 1);
}

// The folder comes: the wait is over, and the block shows its waiting bar until the folder's
// first answer (read once it has stayed DWELL ms, not here).
{
  const at = { now: startingUp };
  const { widget, cx, ringNow } = start(at);
  widget.refresh(cx);
  at.now = { folder: "/w/repo", on: null, space: "s1", loading: false };
  widget.catchUp(cx);
  ringNow();
  assert.equal(widget.pending, false);
  assert.equal(widget.read, false);
}

// The widget's reads, the POLL's included, never ask git for the tags: it shows none, and a
// big repository's tags are hundreds of KB every POLL (the popup reads its own). What it shows
// stays: the branch, and the commit of a HEAD detached at a tag.
{
  process.env.GIT_CONFIG_GLOBAL = "/dev/null";
  process.env.GIT_CONFIG_NOSYSTEM = "1";
  const repo = realpathSync(mkdtempSync(`${tmpdir()}/git-tools-widget-`));
  const raw = (args) => execFileSync("git", args, {
    cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" },
  }).trim();
  raw(["init", "-q", "-b", "main"]);
  writeFileSync(join(repo, "a.txt"), "a\n");
  raw(["add", "-A"]);
  raw(["commit", "-q", "-m", "a"]);
  raw(["tag", "v1.0"]);
  raw(["tag", "-a", "-m", "two", "v2.0"]);
  const asked = [];
  // herdr's exec: resolves with { code, stdout, stderr }, rejects when it can't start.
  const exec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
    asked.push(args);
    execFile(cmd, args, { cwd }, (err, stdout, stderr) => {
      if (err && typeof err.code !== "number") return reject(err);
      resolve({ code: err ? err.code : 0, stdout, stderr });
    });
  });
  const { VcsWidget: Reading } = await loadModule("view-vcs-widget.js", { herdr: { exec }, "../shared/ui.js": { readBlocked: () => false } });
  const spawned = [];
  const cx = {
    notify() {},
    timer: { after() { return { cancel() {} }; }, every() { throw new Error("a periodic timer: not part of this test"); } },
    spawn(fn) { spawned.push(fn(cx)); },
  };
  // once: no git folder watch, which this test doesn't stand in for.
  const widget = new Reading();
  widget.init({ where: () => ({ folder: repo, on: null }) }, { once: true });
  const read = async () => { widget.refresh(cx); await Promise.all(spawned.splice(0)); };
  const tagReads = () => asked.filter((args) => args.includes("refs/tags") || args.includes("tag"));

  await read();
  assert.deepEqual(widgetFace(widget.heads, widget.op), { kind: "branch", name: raw(["symbolic-ref", "--short", "HEAD"]), ahead: 0, behind: 0 });
  await read(); // a POLL: the folder is read again in place
  assert.ok(asked.length > 0, "the widget read with git");
  assert.deepEqual(tagReads(), [], "no tag read on the first read nor the POLL");

  raw(["checkout", "-q", "--detach", "v2.0"]);
  await read();
  assert.deepEqual(widgetFace(widget.heads, widget.op), { kind: "detached", name: raw(["rev-parse", "HEAD"]).slice(0, 7) });
  assert.deepEqual(tagReads(), [], "a HEAD detached at a tag shows its commit without reading the tags");
}

console.log("vcs-widget-start: ok");
