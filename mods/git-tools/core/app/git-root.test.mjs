// node git-root.test.mjs: finding a folder's repository against throwaway repositories (no app needed).
import "../../../../tools/test-env.mjs";
import { execFile, execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { makeGit } from "../../adapters/out/git.js";
import { repoRoot } from "./git-root.js";

const root = realpathSync(mkdtempSync(`${tmpdir()}/git-tools-`));
// Same shape as herdr's exec: resolves with { code, stdout, stderr }, rejects when it can't start.
const exec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd }, (err, stdout, stderr) => {
    if (err && typeof err.code !== "number") return reject(err);
    resolve({ code: err ? err.code : 0, stdout, stderr });
  });
});
const sh = (cwd, cmd) => execFileSync("sh", ["-c", cmd], { cwd, encoding: "utf8" });
// The same exec on a computer set to Korean: git's own words come in Korean when it has them.
const korean = () => {
  const env = { ...process.env, LANG: "ko_KR.UTF-8" };
  for (const k of ["LC_ALL", "LC_MESSAGES", "LANGUAGE"]) delete env[k];
  return env;
};
const inKorean = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd, env: korean() }, (err, stdout, stderr) => {
    if (err && typeof err.code !== "number") return reject(err);
    resolve({ code: err ? err.code : 0, stdout, stderr });
  });
});

const repo = `${root}/repo`;
mkdirSync(`${repo}/src/deep`, { recursive: true });
sh(repo, `git init -q -b main && git config user.email t@t && git config user.name t
echo one > a.txt && git add -A && git commit -q -m first`);
const outside = `${root}/plain`;
mkdirSync(outside);

const git = makeGit(exec, null);

// The repository a folder belongs to.
{
  const deep = await repoRoot(git, `${repo}/src/deep`);
  assert.deepEqual(deep, { ok: true, root: repo });
  assert.deepEqual(await repoRoot(git, repo), { ok: true, root: repo });
}

// A folder outside any repository says so, apart from other failures.
{
  const r = await repoRoot(git, outside);
  assert.equal(r.ok, false);
  assert.equal(r.notRepo, true);
  assert.equal(r.gone, false);
  assert.equal(r.root, undefined);
}

// herdr's exec as seen: a program started in a folder that isn't there can't start, and
// the rejection names the program, never the folder.
const herdrExec = (cmd, args = [], options = {}) => (options.cwd && !existsSync(options.cwd)
  ? Promise.reject(new Error(`\`herdr.exec\`: cannot run ${cmd}: No such file or directory (os error 2)`))
  : exec(cmd, args, options));
const asHerdr = makeGit(herdrExec, null);

// A folder that isn't there has no repository, and says why (gone): the panels show their
// notice for notRepo and put git's words in the error strip only for other failures, so it
// is never "cannot run env". A file standing in the path is no folder either.
{
  for (const missing of [`${root}/gone`, `${root}/gone/deeper`]) {
    const r = await repoRoot(asHerdr, missing);
    assert.deepEqual([r.ok, r.notRepo, r.gone], [false, true, true], missing);
    assert.doesNotMatch(r.err, /cannot run/);
  }
  writeFileSync(`${root}/a-file`, "x");
  const file = await repoRoot(asHerdr, `${root}/a-file/below`);
  assert.deepEqual([file.ok, file.notRepo, file.gone], [false, true, true]);
}

// A folder that is there but can't be entered is not gone: git's "Permission denied" stays a
// failure, for the error strip, and not the notice. root enters every folder, so it can't be
// tried as root.
if (process.getuid?.() === 0) console.log("skip: running as root, so a folder without permissions can't be tried");
else {
  const locked = `${root}/locked`;
  mkdirSync(locked);
  chmodSync(locked, 0o000);
  try {
    const r = await repoRoot(asHerdr, locked);
    assert.deepEqual([r.ok, r.notRepo, r.gone], [false, false, false]);
    assert.match(r.err, /Permission denied/);
  } finally {
    chmodSync(locked, 0o755);
  }
}

// A worktree removed while its folder is followed (a terminal still in it): found before,
// gone after, the worktree's own folder and one below it.
{
  sh(repo, `git worktree add -q -b wt "${root}/wt" && mkdir -p "${root}/wt/src"`);
  assert.deepEqual(await repoRoot(asHerdr, `${root}/wt/src`), { ok: true, root: `${root}/wt` });
  sh(repo, `git worktree remove --force "${root}/wt"`);
  for (const folder of [`${root}/wt`, `${root}/wt/src`]) {
    const r = await repoRoot(asHerdr, folder);
    assert.deepEqual([r.ok, r.notRepo, r.gone], [false, true, true], folder);
  }
}

// Not being able to ask at all (no git, no machine) is neither "no repository" nor "gone".
{
  const unreachable = () => Promise.reject(new Error("cannot reach far: ssh: connect to host far port 22: Operation timed out"));
  const r = await repoRoot(makeGit(unreachable, "far"), `${root}/gone`);
  assert.deepEqual([r.ok, r.notRepo, r.gone], [false, false, false]);
  assert.match(r.err, /cannot reach/);
}

// git says "not a git repository" in the person's language. Outside a repository with a
// Korean locale is still "not a repository", not a failure: with a git that has its
// translations, as here (no LC_ALL, LANG=ko_KR.UTF-8), and with one that answers in
// Korean unless asked in the C locale, for a git without them.
{
  const r = await repoRoot(makeGit(inKorean, null), outside);
  assert.deepEqual([r.ok, r.notRepo], [false, true]);
  const gone = await repoRoot(makeGit(inKorean, null), `${root}/gone`);
  assert.deepEqual([gone.ok, gone.notRepo, gone.gone], [false, true, true]);
  const translated = async (cmd, args) => {
    const c = cmd === "env" && args.includes("LC_ALL=C");
    return { code: 128, stdout: "", stderr: c ? "fatal: not a git repository (or any of the parent directories): .git\n" : "fatal: (현재 폴더 또는 상위 폴더 중 일부가) 깃 저장소가 아닙니다: .git\n" };
  };
  const t = await repoRoot(makeGit(translated, null), "/somewhere");
  assert.deepEqual([t.ok, t.notRepo], [false, true]);
}

// A clock the test rings by hand (git.test.mjs has the same): wait(ms, ring) → stop.
const handClock = () => {
  const alarms = [];
  const wait = (ms, ring) => {
    const alarm = { ms, ring };
    alarms.push(alarm);
    return () => { const at = alarms.indexOf(alarm); if (at >= 0) alarms.splice(at, 1); };
  };
  return { wait, ring: () => alarms.shift().ring() };
};
// An exec whose answer never comes (herdr's has been seen to lose one).
const losing = () => ({ exec: () => new Promise(() => {}) });
const settle = () => new Promise((go) => setImmediate(go));

// repoRoot on a machine whose answer never comes: a failure that is not "not a repository",
// so the screen shows git's words and asks again later.
{
  const clock = handClock(), x = losing();
  const found = repoRoot(makeGit(x.exec, "far", { wait: clock.wait }), "/somewhere");
  await settle(); clock.ring(); await settle(); clock.ring();
  const r = await found;
  assert.deepEqual([r.ok, r.notRepo], [false, false]);
  assert.match(r.err, /did not answer/);
}

console.log("ok");
