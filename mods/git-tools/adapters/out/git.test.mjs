// node git.test.mjs: the git runner against throwaway repositories (no app needed).
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, realpathSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { makeGit, recordWith, inConsole, vouchInConsole, PARALLEL } from "./git.js";
import { READ } from "../../core/ports/git-port.js";
import { remoteFailure } from "../../core/app/git-remote.js";
import { translator } from "../../core/i18n/i18n.js";
import { cutMiddle, hideCredentials } from "./git-console.js";

const root = realpathSync(mkdtempSync(`${tmpdir()}/git-tools-`));
// Same shape as herdr's exec: resolves with { code, stdout, stderr }, rejects when it can't start.
const exec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd }, (err, stdout, stderr) => {
    if (err && typeof err.code !== "number") return reject(err);
    resolve({ code: err ? err.code : 0, stdout, stderr });
  });
});
const sh = (cwd, cmd) => execFileSync("sh", ["-c", cmd], { cwd, encoding: "utf8" });

const repo = `${root}/repo`;
mkdirSync(`${repo}/src/deep`, { recursive: true });
sh(repo, `git init -q -b main && git config user.email t@t && git config user.name t
echo one > a.txt && echo two > "src/deep/b c.txt" && git add -A && git commit -q -m first`);

const git = makeGit(exec, null);

// A command that works: the output comes back as git wrote it.
{
  writeFileSync(`${repo}/a.txt`, "changed\n");
  const r = await git(repo, ["status", "--porcelain=v1", "-z"]);
  assert.equal(r.ok, true);
  assert.equal(r.code, 0);
  assert.equal(r.out, " M a.txt\0", "leading spaces and NULs survive");
  sh(repo, "git checkout -q -- a.txt");
}

// A command git refuses: a result, not an exception.
{
  const r = await git(repo, ["rev-parse", "--verify", "no-such-branch"]);
  assert.equal(r.ok, false);
  assert.notEqual(r.code, 0);
  assert.match(r.err, /Needed a single revision/);
}

// A program that can't start at all (no such folder, an unreachable machine): also a result.
{
  const r = await git(`${root}/gone`, ["status"]);
  assert.equal(r.ok, false);
  assert.equal(r.code, -1);
  assert.ok(r.err.length > 0);
  const down = makeGit(() => Promise.reject(new Error("machine vps is unreachable")), "vps");
  const d = await down(repo, ["status"]);
  assert.deepEqual({ ok: d.ok, code: d.code, out: d.out }, { ok: false, code: -1, out: "" });
  assert.match(d.err, /unreachable/);
}

// Where the command runs is handed on to exec: the folder, the machine, the time limit.
{
  const seen = [];
  const spy = makeGit((cmd, args, options) => { seen.push({ cmd, args, options }); return Promise.resolve({ code: 0, stdout: "", stderr: "" }); }, "vps");
  await spy("/repo", ["commit", "-m", "x"], { timeout: 600000 });
  assert.deepEqual(seen[0].options, { cwd: "/repo", on: "vps", timeout: 600000 });
  // A command that may write and names no time limit still waits up to exec's cap of
  // 10 min: a hook (reference-transaction, post-checkout) may run past exec's 30 s
  // default, and git stopped halfway may leave a ref half written or a lock behind.
  for (const args of [["checkout", "-b", "x", "--"], ["branch", "-D", "--", "x"], ["tag", "v1"], ["update-ref", "refs/x", "HEAD"]]) {
    seen.length = 0;
    await spy("/repo", args);
    assert.equal(seen[0].options.timeout, 600000, args.join(" "));
  }
  seen.length = 0;
  await spy("/repo", ["reset", "-q"], { timeout: 120000 });
  assert.equal(seen[0].options.timeout, 120000, "a write's own limit stands");
}

// Environment variables reach git (herdr's exec has no env option).
{
  const r = await git(repo, ["config", "--get", "user.name"], { env: { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "user.name", GIT_CONFIG_VALUE_0: "From Env" } });
  assert.equal(r.out, "From Env\n");
  const plain = await git(repo, ["config", "--get", "user.name"]);
  assert.equal(plain.out, "t\n");
}

// git.read leaves .git alone. A file whose timestamp changed but whose content didn't
// makes a plain `git status` rewrite the index; the panel's folder watch would see that
// and refresh forever.
{
  const index = `${repo}/.git/index`;
  const snapshot = () => ({ bytes: readFileSync(index).toString("hex"), mtime: statSync(index).mtimeMs });
  const later = new Date(Date.now() + 5000);
  utimesSync(`${repo}/a.txt`, later, later);
  const before = snapshot();
  const r = await git.read(repo, ["status", "--porcelain=v1", "-z"]);
  assert.equal(r.ok, true);
  assert.equal(r.out, "");
  assert.deepEqual(snapshot(), before, "a read does not rewrite the index");
  // The same status without the read flags does rewrite it, so the check above means something.
  await git(repo, ["status", "--porcelain=v1", "-z"]);
  assert.notEqual(snapshot().bytes, before.bytes);
}

// Every command that may write is handed to the recorder (the Git console), with where it
// ran and what came of it; reads (git.read, the READ flags) never are.
{
  const calls = [];
  const logged = makeGit(exec, null, { record: (call) => { calls.push(call); } });
  const before = Date.now();
  const made = await logged(repo, ["branch", "console-made"]);
  assert.equal(made.ok, true);
  const refused = await logged(repo, ["branch", "console-made"]);
  assert.equal(refused.ok, false);
  await logged.read(repo, ["status", "--porcelain=v1"]);
  await logged(repo, [...READ, "rev-parse", "HEAD"]);
  await logged(repo, ["commit", "--allow-empty", "-q", "-m", "from env"], { env: { GIT_AUTHOR_NAME: "Env" } });
  assert.deepEqual(calls.map((c) => c.args), [["branch", "console-made"], ["branch", "console-made"], ["commit", "--allow-empty", "-q", "-m", "from env"]]);
  const [first, second] = calls;
  assert.equal(first.cwd, repo);
  assert.equal(first.on, null);
  assert.equal(first.code, 0);
  assert.ok(first.at >= before && first.at <= Date.now());
  assert.equal(second.code, 128);
  assert.match(second.stderr, /already exists/);
  assert.equal(execFileSync("git", ["log", "-1", "--format=%an"], { cwd: repo, encoding: "utf8" }), "Env\n", "the env still reaches git");
  // A command that couldn't start is recorded too, as code -1 with the reason.
  const down = [];
  const gone = makeGit(() => Promise.reject(new Error("machine vps is unreachable")), "vps", { record: (c) => { down.push(c); } });
  await gone("/r", ["push"]);
  assert.equal(down.length, 1);
  assert.deepEqual({ on: down[0].on, code: down[0].code }, { on: "vps", code: -1 });
  assert.match(down[0].stderr, /unreachable/);
  // A recorder that fails never fails git.
  const broken = makeGit(exec, null, { record: () => { throw new Error("disk full"); } });
  assert.equal((await broken(repo, ["branch", "-D", "console-made"])).ok, true);
  const rejecting = makeGit(exec, null, { record: () => Promise.reject(new Error("disk full")) });
  assert.equal((await rejecting(repo, ["branch", "console-two"])).ok, true);
  sh(repo, "git branch -D console-two && git reset -q --hard HEAD~1");
}

// Without a recorder of its own, a runner hands writes to the one installed for every
// runner (main.js installs the Git console's); none installed, nothing is recorded.
{
  const calls = [];
  recordWith((call) => { calls.push(call); });
  try {
    await makeGit(exec, null)(repo, ["branch", "console-installed"]);
    await makeGit(exec, null).read(repo, ["status"]);
  } finally { recordWith(null); }
  await makeGit(exec, null)(repo, ["branch", "-D", "console-installed"]);
  assert.deepEqual(calls.map((c) => c.args), [["branch", "console-installed"]]);
}

// An error strip offers the Git console only for a failure the console has (inConsole):
// the first line of a failed write's stderr or stdout that the recorder took, found
// anywhere in the strip's text (after the repository's name, inside a
// sentence of ours). A failed READ read, a write that worked and a record the recorder
// refused leave nothing to find.
{
  const kept = makeGit(exec, null, { record: () => {} });
  const failed = await kept(repo, ["checkout", "-q", "no-such-branch-for-console"]);
  assert.equal(failed.ok, false);
  const first = failed.err.split("\n")[0];
  assert.ok(first.includes("no-such-branch-for-console"), first);
  assert.equal(inConsole(failed.err), true);
  assert.equal(inConsole(`repo: ${failed.err}`), true, "with the repository's name before it");
  assert.equal(inConsole(`Couldn't check out: ${first}`), true, "inside a sentence");
  assert.equal(inConsole("No files to commit."), false, "a check's sentence");
  assert.equal(inConsole(""), false);
  assert.equal(inConsole(null), false);

  const read = await kept.read(repo, ["rev-parse", "--verify", "no-such-read-for-console"]);
  assert.equal(read.ok, false);
  assert.equal(inConsole(read.err), false, "reads aren't recorded");

  const refused = makeGit(exec, null, { record: () => { throw new Error("disk full"); } });
  const lost = await refused(repo, ["checkout", "-q", "no-such-lost-for-console"]);
  assert.equal(lost.ok, false);
  assert.equal(inConsole(lost.err), false, "a record the recorder refused");

  // A write that worked and printed (push's "To …") is recorded, not kept.
  const pushed = makeGit(() => Promise.resolve({ code: 0, stdout: "Everything up-to-date for console", stderr: "To origin-for-console\n   1111111..2222222  main -> main" }), null, { record: () => {} });
  assert.equal((await pushed(repo, ["push"])).ok, true);
  assert.equal(inConsole("To origin-for-console"), false, "a write that worked");
  assert.equal(inConsole("Everything up-to-date for console"), false, "a write that worked, its stdout");

  // A pre-push hook that printed at length: the push's words (remoteFailure: the hook's
  // stdout, then git's stderr), cut for a dialog to their start and end (ui.js clip), hold
  // the start of its stdout and git's stderr. Either first line finds it, also alone: a
  // strip may show only one of them.
  const hookLines = Array.from({ length: 80 }, (_, n) => `pre-push check ${n} of 80 for console: still running the slow suite`);
  const hooked = makeGit(() => Promise.resolve({ code: 1, stdout: hookLines.join("\n"), stderr: "error: failed to push some refs to 'origin-for-console'" }), null, { record: () => {} });
  const refusedPush = await hooked(repo, ["push"]);
  const en = translator("en");
  const dialogText = cutMiddle(remoteFailure(en, refusedPush, "push").err, 4000, (n) => en("ui.omitted", { n }));
  assert.ok(dialogText.length <= 4000 && !dialogText.includes(hookLines[40]), "the middle went");
  assert.ok(dialogText.includes(hookLines[0]) && dialogText.endsWith("error: failed to push some refs to 'origin-for-console'"));
  assert.equal(inConsole(dialogText), true);
  assert.equal(inConsole(hookLines[0]), true, "its stdout's first line");
  assert.equal(inConsole("error: failed to push some refs to 'origin-for-console'"), true, "its stderr's first line");
  assert.equal(inConsole(hookLines[1]), false, "only the first line of each");
  assert.equal(inConsole(hookLines[79]), false, "nor stdout's last");

  // A hook whose first line is too short to keep ("lint:"), with stdout and stderr both
  // long: the dialog's text keeps the start of stdout and the end of stderr, and stderr's
  // first line goes with the middle. The copy that ran the push tells by git's whole words
  // and says so with the shared value; the copy showing the cut text is told
  // (vouchInConsole), as no kept line is left in it. Lengths are stdout / stderr; in the
  // last, stderr fits in the end the text keeps.
  const policy = (p, n) => Array.from({ length: n }, (_, i) => `${p} ${i} ${"x".repeat(40)}`).join("\n");
  for (const [outN, errN, url, sizes] of [[50, 60, "a", [2645, 3568]], [70, 60, "b", [3705, 3568]], [40, 80, "c", [2115, 4748]], [90, 10, "d", [4765, 618]]]) {
    const stdout = `lint:\n${policy("hook out", outN)}`, stderr = `${policy("remote: policy", errN)}\nerror: failed to push some refs to '${url}'`;
    assert.deepEqual([stdout.length, stderr.length], sizes);
    const pushedLong = await makeGit(() => Promise.resolve({ code: 1, stdout, stderr }), null, { record: () => {} })(repo, ["push"]);
    const whole = remoteFailure(en, pushedLong, "push").err;
    const text = cutMiddle(whole, 4000, (n) => en("ui.omitted", { n }));
    assert.equal(text.includes(stderr.split("\n")[0]), url === "d", `stderr's first line in the text: ${sizes.join(" / ")}`);
    assert.equal(inConsole(whole), true, `told by the whole words: ${sizes.join(" / ")}`);
    assert.equal(inConsole(text), url === "d", `the cut text alone: ${sizes.join(" / ")}`);
    vouchInConsole(text);
    assert.equal(inConsole(text), true, `the cut text, told: ${sizes.join(" / ")}`);
  }

  // Many git errors end with the same advice. A failed write that ends so finds its own
  // words by their first line, while a read's failure (not in the console) that ends the
  // same way gets no link, also cut for a dialog after a long output: a cut says nothing
  // of which command the words are from.
  const usageWrite = await kept(repo, ["reset", "-q", "no-such-ref-for-usage"]);
  const usageRead = await kept.read(repo, ["log", "no-such-other-ref-for-usage"]);
  const lastOf = (text) => text.trim().split("\n").pop();
  assert.equal(usageWrite.ok || usageRead.ok, false);
  assert.ok(lastOf(usageWrite.err).includes("git <") && lastOf(usageWrite.err) === lastOf(usageRead.err), lastOf(usageRead.err));
  assert.equal(inConsole(usageWrite.err), true);
  assert.equal(inConsole(usageRead.err), false, "the advice alone");
  const longRead = cutMiddle(`${"read output ".repeat(400)}\n${usageRead.err}`, 4000, (n) => en("ui.omitted", { n }));
  assert.ok(longRead.length <= 4000 && lastOf(longRead) === lastOf(usageWrite.err));
  assert.equal(inConsole(longRead), false, "the advice alone, after a gap");

  // A URL's credentials are hidden in a shared value: a failure whose only kept line holds
  // one is no longer found in it by matching, and is found once told.
  const tokened = makeGit(() => Promise.resolve({ code: 128, stdout: "", stderr: "fatal: could not read from https://bot:tok123@example.invalid/r.git for console" }), null, { record: () => {} });
  const tokenFailure = await tokened(repo, ["push"]);
  const hidden = hideCredentials(tokenFailure.err);
  assert.ok(!hidden.includes("tok123"));
  assert.equal(inConsole(tokenFailure.err), true);
  assert.equal(inConsole(hidden), false);
  vouchInConsole(hidden);
  assert.equal(inConsole(hidden), true, "told");
  assert.equal(inConsole(`repo: ${hidden}`), false, "a text told of counts only as it is");
  // Two failures that read the same once hidden: a recorded write's and an unrecorded read's,
  // their URLs differing only in the user part. The last word on the text counts.
  const sameHidden = makeGit((cmd, args) => Promise.resolve({ code: 1, stdout: "", stderr: `fatal: unable to access 'https://${args.includes("push") ? "alice:t1" : "bob:t2"}@example.invalid/r.git/': denied for console` }), null, { record: () => {} });
  const hiddenWrite = await sameHidden(repo, ["push"]), hiddenRead = await sameHidden.read(repo, ["ls-remote"]);
  assert.equal(hideCredentials(hiddenWrite.err), hideCredentials(hiddenRead.err));
  assert.deepEqual([inConsole(hiddenWrite.err), inConsole(hiddenRead.err)], [true, false]);
  vouchInConsole(hideCredentials(hiddenWrite.err));
  assert.equal(inConsole(hideCredentials(hiddenRead.err)), true, "told of by the write's answer");
  vouchInConsole(hideCredentials(hiddenRead.err), false);
  assert.equal(inConsole(hideCredentials(hiddenRead.err)), false, "the read's answer said otherwise");

  // A long text (a panel's own strip after a hook printed much) is looked at in its first and
  // last 4,000 characters: a kept line there is found, one deep in the middle isn't, which
  // leaves the strip without its link, never with a wrong one.
  await makeGit(() => Promise.resolve({ code: 1, stdout: "", stderr: "fatal: a long strip's failure for console" }), null, { record: () => {} })(repo, ["push"]);
  const padding = "hook output for console\n".repeat(1000);
  assert.equal(inConsole(`fatal: a long strip's failure for console\n${padding}`), true, "at the start");
  assert.equal(inConsole(`${padding}fatal: a long strip's failure for console`), true, "at the end");
  assert.equal(inConsole(`${padding}fatal: a long strip's failure for console\n${padding}`), false, "deep in the middle");
  assert.equal(inConsole(`${"x".repeat(4000)}fatal: a long strip's failure for console${"y".repeat(3900)}`), true, "a text up to 8,000 is looked at whole");

  // Exec's own failure (the program couldn't start) counts: it is recorded with code -1.
  const down = makeGit(() => Promise.reject(new Error("cannot run env for console")), null, { record: () => {} });
  assert.equal(inConsole((await down(repo, ["fetch"])).err), true);
  assert.equal(inConsole((await down.read(repo, ["status"])).err), true, "the same words as a recorded failure");

  // A failure with no words is never kept: it would be found in every text. Nor is a first
  // line under 10 characters, found in most strips.
  const silent = makeGit(() => Promise.resolve({ code: 1, stdout: "", stderr: "" }), null, { record: () => {} });
  await silent(repo, ["update-ref", "-d", "refs/x"]);
  assert.equal(inConsole("anything at all"), false);
  const terse = makeGit(() => Promise.resolve({ code: 1, stdout: "FAILED", stderr: "error: no" }), null, { record: () => {} });
  await terse(repo, ["update-ref", "-d", "refs/x"]);
  assert.equal(inConsole("error: not a git repository; FAILED"), false, "nine characters and fewer");
  const ten = makeGit(() => Promise.resolve({ code: 1, stdout: "", stderr: "error: ten" }), null, { record: () => {} });
  await ten(repo, ["update-ref", "-d", "refs/x"]);
  assert.equal(inConsole("repo: error: ten"), true, "ten characters");

  // Each line is trimmed and the first with words counts; a long one keeps its first 200
  // characters.
  const padded = makeGit(() => Promise.resolve({ code: 1, stdout: "", stderr: "   \n   error: indented failure for console   \nmore" }), null, { record: () => {} });
  await padded(repo, ["update-ref", "-d", "refs/x"]);
  assert.equal(inConsole("repo: error: indented failure for console"), true, "trimmed");
  const longLine = `error: ${"long failure for console ".repeat(15)}`;
  const long = makeGit(() => Promise.resolve({ code: 1, stdout: "", stderr: longLine }), null, { record: () => {} });
  await long(repo, ["update-ref", "-d", "refs/x"]);
  assert.ok(longLine.length > 300, String(longLine.length));
  assert.equal(inConsole(`${longLine.slice(0, 200)}…`), true, "the first 200 characters");

  // The newest 20 are kept: the oldest goes first, one seen again moves to the end and
  // takes one place, however often it is seen.
  const many = (n) => makeGit(() => Promise.resolve({ code: 1, stdout: "", stderr: `error: failure number ${n} for console\nhint: more\nhint: end of failure ${n}` }), null, { record: () => {} });
  for (let n = 0; n < 20; n++) await many(n)(repo, ["merge", "x"]);
  assert.equal(inConsole("error: failure number 0 for console"), true);
  assert.equal(inConsole(failed.err), false, "pushed out by twenty newer");
  await many(0)(repo, ["merge", "x"]);
  await many(0)(repo, ["merge", "x"]);
  await many(0)(repo, ["merge", "x"]);
  assert.equal(inConsole("error: failure number 1 for console"), true, "one place for one seen again");
  await many(20)(repo, ["merge", "x"]);
  assert.equal(inConsole("error: failure number 0 for console"), true, "seen again, it stays");
  assert.equal(inConsole("error: failure number 1 for console"), false);
  assert.equal(inConsole("hint: more"), false, "not a middle line");
  assert.equal(inConsole("lint:\n… 1,234 characters left out …\nhint: end of failure 20"), false, "nor the last line");

  // Texts told of: the newest 20, one place for one seen again.
  for (let n = 0; n < 20; n++) vouchInConsole(`told failure ${n}`);
  assert.equal(inConsole("told failure 0"), true);
  assert.equal(inConsole(hidden), false, "pushed out by twenty newer");
  vouchInConsole("told failure 0");
  vouchInConsole("told failure 20");
  assert.equal(inConsole("told failure 0"), true, "told again, it stays");
  assert.equal(inConsole("told failure 1"), false);
  vouchInConsole("");
  assert.equal(inConsole(""), false, "an empty text is never told");
}

// An exec that takes a while and counts how many run at once, for everyone (`all`) and the
// most seen (`peak`). `refuseAt`: like herdr-core's limit, it refuses at once while that many
// are running ("N execs are running already"), without running anything.
const slowExec = ({ refuseAt = Infinity } = {}) => {
  const seen = { all: 0, peak: 0, calls: 0, refused: 0 };
  const exec = async (cmd, args) => {
    seen.calls++;
    if (seen.all >= refuseAt) { seen.refused++; throw new Error(`'herdr.exec': ${refuseAt} execs are running already`); }
    seen.all++; seen.peak = Math.max(seen.peak, seen.all);
    await new Promise((go) => setTimeout(go, 5));
    seen.all--;
    return { code: 0, stdout: args.at(-1), stderr: "" };
  };
  return { exec, seen };
};

// A screen reads several things side by side; one runner keeps at most PARALLEL of them
// going and queues the rest, each still answered with its own output.
{
  const { exec, seen } = slowExec();
  const git = makeGit(exec, null);
  const out = await Promise.all(Array.from({ length: 10 }, (_, i) => git(repo, ["x", `n${i}`])));
  assert.equal(PARALLEL, 4);
  assert.equal(seen.peak, PARALLEL);
  assert.deepEqual(out.map((r) => r.out), Array.from({ length: 10 }, (_, i) => `n${i}`));
}

// herdr-core is fuller than one runner's share (others hold most of it): a refusal ran
// nothing, so the runner tries again once one of its own execs ends, and every read gets
// its answer.
{
  const { exec, seen } = slowExec({ refuseAt: 2 });
  const git = makeGit(exec, null);
  const out = await Promise.all(Array.from({ length: 6 }, (_, i) => git(repo, ["x", `n${i}`])));
  assert.ok(seen.refused > 0, "some were refused");
  assert.deepEqual(out.map((r) => [r.ok, r.out]), Array.from({ length: 6 }, (_, i) => [true, `n${i}`]));
}

// With none of its own going there is nothing to wait for: the refusal is the answer, and
// a run of refusals ends (no loop), each a result like any exec failure.
{
  const { exec, seen } = slowExec({ refuseAt: 0 });
  const r = await makeGit(exec, null)(repo, ["x", "alone"]);
  assert.equal(seen.calls, 1);
  assert.deepEqual([r.ok, r.code], [false, -1]);
  assert.match(r.err, /execs are running already/);
  const all = await Promise.all(Array.from({ length: 4 }, (_, i) => makeGit(exec, null)(repo, ["x", `m${i}`])));
  assert.ok(all.every((x) => !x.ok));
  const many = slowExec({ refuseAt: 0 });
  const runner = makeGit(many.exec, null);
  const out = await Promise.all(Array.from({ length: 4 }, (_, i) => runner(repo, ["x", `k${i}`])));
  assert.ok(out.every((x) => !x.ok && /running already/.test(x.err)));
  assert.ok(many.seen.calls <= 4 * 5, `tries are bounded (${many.seen.calls})`);
}

// An exec that rejects with no error object at all is still a failed result, recorded once.
for (const value of [undefined, null, 0, "", false]) {
  const calls = [];
  const r = await makeGit(() => Promise.reject(value), null, { record: (c) => calls.push(c) })(repo, ["commit", "-m", "x"]);
  assert.deepEqual([r.ok, r.code], [false, -1], `rejected with ${JSON.stringify(value)}`);
  assert.equal(calls.length, 1);
}

// A call refused every time stops after 5 runs, each retry woken by one of the runner's
// own execs that really ran, and runs no 6th time however many more of those end.
{
  const held = [];
  let targetRuns = 0;
  const exec = async (cmd, args) => {
    if (args.at(-1) === "target") { targetRuns++; throw new Error("'herdr.exec': 16 execs are running already"); }
    await new Promise((go) => held.push(go));
    return { code: 0, stdout: args.at(-1), stderr: "" };
  };
  const git = makeGit(exec, null);
  const settle = () => new Promise((go) => setImmediate(go));
  // Two of its own going and no queue; each round one ends (waking the target) and a new
  // one starts, so the runner always has something of its own to wait on.
  const others = [git(repo, ["x", "o0"]), git(repo, ["x", "o1"])];
  await settle();
  const target = git(repo, ["x", "target"]);
  for (let i = 0; i < 10; i++) {
    await settle();
    others.push(git(repo, ["x", `n${i}`]));
    await settle();
    held.shift()?.();
  }
  while (held.length) { await settle(); held.shift()(); }
  const r = await target;
  await Promise.all(others);
  assert.equal(targetRuns, 5);
  assert.deepEqual([r.ok, r.code], [false, -1]);
}

// A clock the test rings by hand, as a screen hands one to its runners (main.js, clock.js):
// wait(ms, ring) → stop; ring() comes when the test rings it, unless the call took it back
// (stop). `asked` lists the ms of each wait still held.
const handClock = () => {
  const alarms = [];
  const wait = (ms, ring) => {
    const alarm = { ms, ring };
    alarms.push(alarm);
    return () => { const at = alarms.indexOf(alarm); if (at >= 0) alarms.splice(at, 1); };
  };
  return { wait, asked: () => alarms.map((a) => a.ms), ring: () => alarms.shift().ring(), pending: () => alarms.length };
};
// An exec whose answer never comes (herdr's has been seen to lose one: no process, no
// answer, no rejection), except for commands whose last argument is "works".
const losing = () => {
  const calls = [];
  const exec = (cmd, args) => {
    calls.push(args.at(-1));
    return args.at(-1) === "works" ? Promise.resolve({ code: 0, stdout: "fine", stderr: "" }) : new Promise(() => {});
  };
  return { exec, calls };
};
const settle = () => new Promise((go) => setImmediate(go));

// A read whose answer never comes: past exec's own timeout (30 s unless given) and 5 s more
// the runner stops waiting, asks once more (a read changes nothing), and then answers with a
// failure instead of waiting forever.
{
  const clock = handClock(), x = losing();
  const git = makeGit(x.exec, "far", { wait: clock.wait });
  let r = null;
  git.read(repo, ["status"]).then((v) => { r = v; });
  await settle();
  assert.deepEqual(clock.asked(), [35000]);
  clock.ring();
  await settle();
  assert.equal(x.calls.length, 2, "asked once more");
  assert.equal(r, null);
  clock.ring();
  await settle();
  assert.deepEqual([r.ok, r.code], [false, -1]);
  assert.match(r.err, /did not answer/);
  assert.equal(x.calls.length, 2, "and no more");
}

// The limit follows the command's own timeout.
{
  const clock = handClock(), x = losing();
  makeGit(x.exec, null, { wait: clock.wait }).read(repo, ["log"], { timeout: 5000 });
  await settle();
  assert.deepEqual(clock.asked(), [10000]);
}

// A write that names no timeout runs up to WRITE_TIMEOUT, so the runner waits that long
// (and 5 s more) before it gives up: a slow hook is not cut off at a read's 35 s.
{
  const clock = handClock(), x = losing();
  makeGit(x.exec, null, { wait: clock.wait })(repo, ["checkout", "-b", "slow"]);
  await settle();
  assert.deepEqual(clock.asked(), [605000]);
}

// A command that may write is not run again: it may have done its work, only its answer
// went missing. The Git console still gets its line.
{
  const clock = handClock(), x = losing(), calls = [];
  const git = makeGit(x.exec, null, { wait: clock.wait, record: (c) => calls.push(c) });
  const made = git(repo, ["commit", "-m", "x"]);
  await settle();
  clock.ring();
  const r = await made;
  assert.deepEqual([r.ok, r.code, x.calls.length], [false, -1, 1]);
  assert.equal(calls.length, 1);
  assert.match(calls[0].stderr, /did not answer/);
}

// Answers lost on every place in line don't hold the line: once given up on, each gives its
// place to the next call, which runs and answers.
{
  const clock = handClock(), x = losing();
  const git = makeGit(x.exec, null, { wait: clock.wait });
  const lost = Array.from({ length: PARALLEL }, (_, i) => git(repo, ["x", `lost${i}`]));
  const next = git.read(repo, ["works"]);
  await settle();
  assert.equal(x.calls.length, PARALLEL, "the next one waits its turn");
  for (let i = 0; i < PARALLEL; i++) clock.ring();
  const out = await Promise.all(lost);
  assert.ok(out.every((r) => !r.ok && /did not answer/.test(r.err)));
  const r = await next;
  assert.deepEqual([r.ok, r.out], [true, "fine"]);
}

// An answer that comes in time is the answer, and the call takes its ring back from the
// clock: the clock holds nothing of it any more.
{
  const clock = handClock(), x = losing();
  const r = await makeGit(x.exec, null, { wait: clock.wait }).read(repo, ["works"]);
  assert.deepEqual([r.ok, r.out], [true, "fine"]);
  assert.equal(clock.pending(), 0);
}

// A clock that can't be used (the host refused its timer, or the copy that gave it closed:
// its context throws, or its timer never comes) counts as none: the runner waits for exec as
// without a clock.
for (const wait of [() => { throw new Error("stale context"); }, () => () => {}]) {
  const x = losing();
  const r = await makeGit(x.exec, null, { wait }).read(repo, ["works"]);
  assert.deepEqual([r.ok, r.out], [true, "fine"]);
}

console.log("ok");
