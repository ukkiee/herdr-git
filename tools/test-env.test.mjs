// node tools/test-env.test.mjs: a test started from a git hook writes only to its own
// repositories and makes its commits as its own author. test-env.mjs takes what a hook runs
// with out of the test's environment (tried here, with it and without it, on a bait
// repository, in a receive hook's quarantine and in a real pre-commit hook), and every test
// that starts a program imports it before anything else.
import { TAKEN_OUT } from "./test-env.mjs";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const HELPER = join(here, "test-env.mjs");

for (const name of ["GIT_DIR", "GIT_INDEX_FILE", "GIT_WORK_TREE", "GIT_OBJECT_DIRECTORY", "GIT_QUARANTINE_PATH", "GIT_AUTHOR_NAME", "GIT_AUTHOR_DATE", "GIT_EDITOR"]) {
  assert.ok(TAKEN_OUT.includes(name), name);
}

// A test as a hook starts it: it makes a repository of its own, commits there, and says the
// commit's author, subject and date (as the hook's own commit has it, or its own).
// - bait: GIT_DIR, GIT_INDEX_FILE and GIT_WORK_TREE name a bait repository. Without
//   test-env.mjs the commit goes to the bait.
// - quarantine: what a receive hook (pre-receive) runs with: GIT_DIR names the receiving
//   repository, the pushed objects wait in a quarantine directory (GIT_QUARANTINE_PATH,
//   GIT_OBJECT_DIRECTORY), and git refuses every ref update there (git-receive-pack's
//   QUARANTINE ENVIRONMENT). Without test-env.mjs the commit fails.
// - hook: a real pre-commit hook, of a commit made at a fixed date. Without test-env.mjs the
//   commit is the hook's author's, at the hook's date.
// With test-env.mjs first, each commit is made in the test's own repository, as its own author
// at its own date, and the bait keeps its refs and its config.
const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-test-env-")));
try {
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  const HOOK_DATE = "978307200";
  // The test as a file: what it says goes to `${name}.out`.
  const test = (name, first) => {
    const file = join(base, `${name}.mjs`), repo = join(base, name), out = join(base, `${name}.out`);
    writeFileSync(file, `${first ? `import ${JSON.stringify(pathToFileURL(HELPER).href)};\n` : ""}import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
const repo = ${JSON.stringify(repo)};
mkdirSync(repo);
const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let said;
try {
  git("init", "-q", "-b", "own");
  git("config", "user.name", "Test");
  git("config", "user.email", "t@t");
  git("commit", "-q", "--allow-empty", "-m", "own");
  said = git("log", "-1", "--format=%an <%ae> %s @%at");
} catch (e) {
  said = \`failed: \${String(e.stderr || e.message).trim()}\`;
}
writeFileSync(${JSON.stringify(out)}, said);
`);
    return { file, out };
  };
  const said = (out) => readFileSync(out, "utf8").replace(/@(\d+)$/, (_, at) => (at === HOOK_DATE ? "at the hook's date" : "at its own date"));
  const OWN = "Test <t@t> own at its own date";

  const bait = join(base, "bait-repo");
  git(base, "init", "-q", "-b", "main", bait);
  git(bait, "-c", "user.name=Bait", "-c", "user.email=b@b", "commit", "-q", "--allow-empty", "-m", "bait");
  const state = () => `${git(bait, "for-each-ref")}\n${readFileSync(join(bait, ".git", "config"), "utf8")}`;
  const before = state();
  const baitEnv = { ...env, GIT_DIR: join(bait, ".git"), GIT_INDEX_FILE: join(bait, ".git", "index"), GIT_WORK_TREE: bait };

  const receiving = join(base, "receiving.git"), quarantine = join(receiving, "objects", "incoming-test");
  git(base, "init", "-q", "--bare", receiving);
  mkdirSync(quarantine);
  const quarantineEnv = { ...env, GIT_DIR: receiving, GIT_QUARANTINE_PATH: quarantine, GIT_OBJECT_DIRECTORY: quarantine, GIT_ALTERNATE_OBJECT_DIRECTORIES: join(receiving, "objects") };

  // The hook runs the test, then fails, so the hooked repository's commit is not made.
  const hooked = join(base, "hooked"), hooks = join(base, "hooks");
  git(base, "init", "-q", "-b", "main", hooked);
  for (const [key, value] of [["user.name", "Hook"], ["user.email", "h@h"], ["core.hooksPath", hooks]]) git(hooked, "config", key, value);
  mkdirSync(hooks);
  writeFileSync(join(hooks, "pre-commit"), '#!/bin/sh\n"$TEST_RUNNER" "$TEST_FILE"\nexit 1\n', { mode: 0o755 });

  const run = (name, first) => {
    const { file, out } = test(`${name}-${first ? "with" : "without"}`, first);
    if (name === "hook") {
      spawnSync("git", ["commit", "-q", "--allow-empty", "-m", "hooked", `--date=@${HOOK_DATE} +0000`], { cwd: hooked, env: { ...env, TEST_RUNNER: process.execPath, TEST_FILE: file } });
    } else {
      execFileSync(process.execPath, [file], { env: name === "bait" ? baitEnv : quarantineEnv });
    }
    return said(out);
  };

  assert.deepEqual({ bait: run("bait", true), quarantine: run("quarantine", true), hook: run("hook", true) }, { bait: OWN, quarantine: OWN, hook: OWN });
  assert.equal(state(), before, "the bait repository is as it was");

  run("bait", false);
  assert.notEqual(state(), before, "without test-env.mjs the commit goes to the bait");
  assert.match(run("quarantine", false), /^failed: /, "without test-env.mjs no commit is made in a receive hook");
  assert.equal(run("hook", false), "Hook <h@h> own at the hook's date", "without test-env.mjs the commit is the hook's author's");
} finally {
  rmSync(base, { recursive: true, force: true });
}

// Whether a test starts a program (it imports node:child_process, statically or not, or calls
// Bun.spawn) and, if so, whether its first import is test-env.mjs: an import before it may start
// one before the variables are out. Either quote counts.
const STARTS = /\bfrom\s*(["'])(?:node:)?child_process\1|\bimport\(\s*(["'])(?:node:)?child_process\2\s*\)|\bBun\.spawn/;
const FIRST_IMPORT = /^import\s*(?:[^"';]*?\bfrom\s*)?(["'])([^"']+)\1/m;
function helperFirst(text, file) {
  if (!STARTS.test(text)) return "starts nothing";
  const first = FIRST_IMPORT.exec(text);
  return first && resolve(dirname(file), first[2]) === HELPER ? "first" : "late";
}
{
  const file = join(root, "x", "a.test.mjs");
  const samples = [
    ['import "../tools/test-env.mjs";\nimport { execFile } from "node:child_process";', "first"],
    ["import '../tools/test-env.mjs';\nimport { execFile } from 'node:child_process';", "first"],
    ["import { execFile } from 'node:child_process';\nimport '../tools/test-env.mjs';", "late"],
    ['import {\n  execFile,\n} from "child_process";\nimport "../tools/test-env.mjs";', "late"],
    ['import assert from "node:assert/strict";\nconst { spawn } = await import("node:child_process");', "late"],
    ["import assert from 'node:assert/strict';\nBun.spawnSync(['git', 'status']);", "late"],
    ['import { readFileSync } from "node:fs";', "starts nothing"],
  ];
  for (const [text, want] of samples) assert.equal(helperFirst(text, file), want, text);
}

// Every test that starts a program imports test-env.mjs first.
{
  const SKIP_DIRS = new Set([".git", "node_modules", "icons"]);
  const tests = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name)); }
      else if (entry.name.endsWith(".test.mjs")) tests.push(join(dir, entry.name));
    }
  };
  walk(root);
  const missing = [];
  let starting = 0;
  for (const file of tests) {
    const found = helperFirst(readFileSync(file, "utf8"), file);
    if (found === "starts nothing") continue;
    starting++;
    if (found === "late") missing.push(relative(root, file));
  }
  assert.ok(starting > 40, String(starting));
  assert.deepEqual(missing, [], "tests that start a program without importing tools/test-env.mjs first");
}

console.log("test-env: ok");
