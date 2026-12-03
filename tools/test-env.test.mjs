// node tools/test-env.test.mjs: a test started from a git hook writes only to its own
// repositories. test-env.mjs takes the variables a hook sets out of the test's environment
// (tried here on a bait repository, with it and without it), and every test that starts a
// program imports it before anything else.
import { REPOSITORY_VARS } from "./test-env.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = dirname(here);
const HELPER = join(here, "test-env.mjs");

for (const name of ["GIT_DIR", "GIT_INDEX_FILE", "GIT_WORK_TREE"]) assert.ok(REPOSITORY_VARS.includes(name), name);

// A test as a hook starts it: GIT_DIR, GIT_INDEX_FILE and GIT_WORK_TREE name a bait
// repository, and the test makes a repository of its own and commits there. With
// test-env.mjs first, the bait keeps its refs and its config and the commit is in the
// test's repository. Without it, the commit goes to the bait: the check can fail.
const base = realpathSync(mkdtempSync(join(tmpdir(), "git-tools-test-env-")));
try {
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  const git = (cwd, ...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  const bait = join(base, "bait");
  git(base, "init", "-q", "-b", "main", bait);
  git(bait, "-c", "user.name=Bait", "-c", "user.email=b@b", "commit", "-q", "--allow-empty", "-m", "bait");
  const state = () => `${git(bait, "for-each-ref")}\n${readFileSync(join(bait, ".git", "config"), "utf8")}`;
  const before = state();
  const run = (name, first) => {
    const file = join(base, `${name}.mjs`), repo = join(base, name);
    writeFileSync(file, `${first ? `import ${JSON.stringify(pathToFileURL(HELPER).href)};\n` : ""}import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
const repo = ${JSON.stringify(repo)};
mkdirSync(repo);
const git = (...args) => execFileSync("git", args, { cwd: repo, stdio: "ignore" });
git("init", "-q", "-b", "own");
git("config", "user.name", "Test");
git("config", "user.email", "t@t");
git("commit", "-q", "--allow-empty", "-m", "own");
`);
    execFileSync(process.execPath, [file], { env: { ...env, GIT_DIR: join(bait, ".git"), GIT_INDEX_FILE: join(bait, ".git", "index"), GIT_WORK_TREE: bait } });
    return repo;
  };
  const own = run("with", true);
  assert.equal(state(), before, "the bait repository is as it was");
  assert.equal(git(own, "log", "-1", "--format=%s"), "own", "the commit is in the test's own repository");
  run("without", false);
  assert.notEqual(state(), before, "without test-env.mjs the commit goes to the bait");
} finally {
  rmSync(base, { recursive: true, force: true });
}

// Every test that starts a program (it imports node:child_process) imports test-env.mjs
// first: an import before it may start one before the variables are out.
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
    const text = readFileSync(file, "utf8");
    if (!text.includes('from "node:child_process"')) continue;
    starting++;
    const first = /^import\s+(?:[^"]*?\sfrom\s+)?"([^"]+)"/m.exec(text);
    if (!first || resolve(dirname(file), first[1]) !== HELPER) missing.push(relative(root, file));
  }
  assert.ok(starting > 40, String(starting));
  assert.deepEqual(missing, [], "tests that start a program without importing tools/test-env.mjs first");
}

console.log("test-env: ok");
