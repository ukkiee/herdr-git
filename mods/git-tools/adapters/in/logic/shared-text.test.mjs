// node shared-text.test.mjs: what a failure's words become in a shared value (a dialog's
// answer, a failed push's text for other Commit panels): URL credentials hidden before any
// cut, and all of it within SHARED_CHARS, a msg's words included.
import assert from "node:assert/strict";
import { shareText, shareAnswer, shownText, shownNote, shownMemo, SHARED_CHARS } from "./shared-text.js";
import { sentence, translator } from "../../../core/i18n/i18n.js";

const en = translator("en"), ko = translator("ko");
const mark = (t) => (n) => t("ui.omitted", { n });
const hook = Array.from({ length: 80 }, (_, i) => `pre-push check ${i} of 80: still running the slow suite`).join("\n");
const leaks = (value) => /SECRET|s3cret/.test(JSON.stringify(value));
// Every string a msg carries, its cause's too.
const words = (msg) => [...Object.values(msg?.args ?? {}), ...(msg?.cause ? words(msg.cause) : [])].filter((v) => typeof v === "string");
const size = (r) => r.err.length + words(r.msg).reduce((n, s) => n + s.length, 0);

// shareText: a pre-push hook that prints the remote's URL (it gets it as $2) after a long
// output. The cut keeps the end, so the URL would travel whole: it is hidden first, as the
// Git console hides it. A short text is hidden too; ssh keeps its user.
{
  const long = `${hook}\npushing to https://ci-bot:ghp_SECRET123@example.com/r.git\nerror: failed to push some refs to 'origin'`;
  const s = shareText(long, mark(en));
  assert.ok(s.length <= SHARED_CHARS, String(s.length));
  assert.equal(leaks(s), false);
  assert.ok(s.includes("\npushing to https://***@example.com/r.git\n"));
  assert.ok(s.endsWith("\nerror: failed to push some refs to 'origin'"));
  assert.equal(shareText("fatal: https://me:s3cret@example.com/r.git not found", mark(en)), "fatal: https://***@example.com/r.git not found");
  assert.equal(shareText("ssh://git:s3cret@example.com/r.git", mark(en)), "ssh://git:***@example.com/r.git");
  // A password with a ' in it, at the end of a long output: hidden to its @.
  const quoted = shareText(`${hook}\npushing to https://user:ex'ample@example.invalid/repo\nerror: failed`, mark(en));
  assert.ok(quoted.length <= SHARED_CHARS && quoted.endsWith("\npushing to https://***@example.invalid/repo\nerror: failed") && !quoted.includes("ample@"));
  // A token as the user of a scheme other than http(s) and ssh's: the whole user part.
  assert.equal(shareText("fatal: git+https://ghp_TOKEN@example.com/r.git not found", mark(en)), "fatal: git+https://***@example.com/r.git not found");
  assert.equal(shareText("git+ssh://git@example.com/r.git", mark(en)), "git+ssh://git@example.com/r.git");
  const answer = shareAnswer("fatal: git+https://ghp_TOKEN@example.com/r.git", { key: "x", args: { err: "from git+https://ghp_TOKEN@example.com/r.git" } }, en, mark(en));
  assert.ok(!JSON.stringify(answer).includes("ghp_TOKEN"), JSON.stringify(answer));
  // A URL right where the start is cut: hidden before the cut, so no part of it is left.
  for (let at = 1960; at < 2010; at += 7) {
    const across = `${"x".repeat(at)}https://me:ghp_SECRET999@example.com/r.git${"y".repeat(5000)}`;
    assert.equal(leaks(shareText(across, mark(en))), false, String(at));
  }
}

// shareAnswer without a msg: err as shareText leaves it.
{
  const r = shareAnswer(`${hook}\nhttps://me:s3cret@example.com\nerror: last`, undefined, en, mark(en));
  assert.deepEqual(Object.keys(r), ["err"]);
  assert.ok(r.err.length <= SHARED_CHARS && r.err.endsWith("error: last") && !leaks(r));
  assert.deepEqual(shareAnswer("", undefined, en, mark(en)), { err: "" });
}

// A short msg goes as it came, its strings hidden like err; values that aren't strings stay.
{
  const msg = { key: "reset.notRecorded", args: { err: "fatal: https://me:s3cret@example.com/r.git", n: 3 } };
  const err = en(msg.key, msg.args);
  const r = shareAnswer(err, msg, en, mark(en));
  assert.equal(leaks(r), false);
  assert.equal(r.msg.key, "reset.notRecorded");
  assert.equal(r.msg.args.n, 3);
  assert.equal(r.msg.args.err, "fatal: https://***@example.com/r.git");
  assert.equal(r.err, err.replace("me:s3cret@", "***@"));
  assert.equal(msg.args.err.includes("s3cret"), true, "the msg given is not changed");
}

// A reset whose snapshot couldn't be recorded: its msg carries git's whole output (and the
// cause's msg may too). err and the msg's words together stay within SHARED_CHARS, the
// keys stay, git's last line stays in both, and the dialog's own wording of the msg (in
// another language here) holds it as well.
{
  const gitErr = `${hook}\nhttps://me:s3cret@example.com\nfatal: Unable to write new index file`;
  for (const cause of [undefined, { key: "restore.notRecorded", args: { err: gitErr } }]) {
    const msg = { key: "reset.notRecorded", args: { err: gitErr }, ...(cause ? { cause } : {}) };
    const r = shareAnswer(en(msg.key, msg.args), msg, en, mark(en));
    assert.ok(size(r) <= SHARED_CHARS, String(size(r)));
    assert.equal(leaks(r), false);
    assert.equal(r.msg.key, "reset.notRecorded");
    assert.equal(r.msg.cause?.key, cause?.key);
    assert.ok(r.msg.args.err.endsWith("fatal: Unable to write new index file"));
    assert.ok(r.err.endsWith("fatal: Unable to write new index file"));
    assert.ok(sentence(ko, r.msg, r.err).endsWith("fatal: Unable to write new index file"));
  }
}

// Shorter strings keep everything: a partial restore's short list stays whole beside a
// long git output, and its key, which picks how the dialog shows it, stays.
{
  const list = "a.txt: in the way\nb.txt: in the way";
  const msg = { key: "restore.failedNotAll", args: { err: `${hook}\nerror: last`, list } };
  const r = shareAnswer(en(msg.key, msg.args), msg, en, mark(en));
  assert.ok(size(r) <= SHARED_CHARS);
  assert.equal(r.msg.key, "restore.failedNotAll");
  assert.equal(r.msg.args.list, list);
}

// Many strings, each cut below the gap's words: each keeps its start and end joined by "…",
// and the key stays, all within the limit.
{
  const args = Object.fromEntries(Array.from({ length: 400 }, (_, i) => [`a${i}`, "z".repeat(100)]));
  const r = shareAnswer("x".repeat(50000), { key: "ui.gitFailed", args }, en, mark(en));
  assert.equal(r.msg.key, "ui.gitFailed");
  assert.equal(r.msg.args.a0, "zz…zz");
  assert.ok(size(r) <= SHARED_CHARS, String(size(r)));
}

// A limit smaller than the gap's words is kept all the same, with a msg or without.
{
  for (let max = 0; max <= 40; max++) {
    assert.ok(shareText("x".repeat(100), mark(en), max).length <= max, String(max));
    assert.ok(shareAnswer("x".repeat(100), undefined, en, mark(en), max).err.length <= max, String(max));
    const r = shareAnswer("x".repeat(100), { key: "reset.notRecorded", args: { err: "y".repeat(100) } }, en, mark(en), max);
    assert.ok(size(r) <= max, `${max}: ${size(r)}`);
  }
}

// shownText: what a screen shows of git's words, its own panel's whole ones too. Hidden
// words stay as they are, so a shared value's text shows as it came; ssh keeps its user.
{
  const raw = "pre-push: checking https://bot:tok123@example.invalid/r.git\nmirror git+https://ghp_TOKEN@example.invalid/r\nerror: failed to push";
  const shown = shownText(raw);
  assert.equal(shown, "pre-push: checking https://***@example.invalid/r.git\nmirror git+https://***@example.invalid/r\nerror: failed to push");
  for (const hidden of [shown, "ssh://git:***@example.com/r.git", "ssh://git@example.com/r.git", "fatal: no URL here", ""]) assert.equal(shownText(hidden), hidden);
  assert.equal(shownText(undefined), "");
}

// A color code right before a URL (a hook that colors its output) doesn't keep it from
// being hidden on its way into a shared value, nor on screen.
{
  const colored = `${hook}\n\x1b[31mhttps://ci:SECRET@example.invalid/r\x1b[0m\nerror: failed`;
  const s = shareText(colored, mark(en));
  assert.ok(s.endsWith("\n\x1b[31mhttps://***@example.invalid/r\x1b[0m\nerror: failed") && !leaks(s), JSON.stringify(s.slice(-80)));
  assert.equal(leaks(shownText(colored)), false);
}

// A Rollback's skipped list goes into the answer whole and is cut once there: its start and
// its end stay, and the gap's line counts what went.
{
  const paths = Array.from({ length: 180 }, (_, i) => `src/some/deeper/folder/file-${i + 1}.js: local changes would be overwritten`);
  const list = paths.join("\n");
  const r = shareAnswer(en("ui.gitFailed"), { key: "ui.gitFailed", args: { list } }, en, mark(en));
  const kept = r.msg.args.list.split("\n");
  assert.ok(size(r) <= SHARED_CHARS);
  assert.equal(kept[0], paths[0]);
  assert.equal(kept.at(-1), paths.at(-1));
  const gap = kept.find((line) => !line.startsWith("src/"));
  assert.ok(gap && /\d/.test(gap), String(gap));
}

// shownMemo: a long text is hidden once while it stays among the last two long ones; a
// short one each time, so it pushes no long one out.
{
  let calls = 0;
  const shown = shownMemo({ hide: (s) => { calls++; return shownText(s); } });
  const long = `${"x".repeat(SHARED_CHARS)}\nhttps://bot:tok@example.invalid/r`;
  const other = `${"y".repeat(SHARED_CHARS)}\nhttps://ci:tok@example.invalid/r`;
  for (let i = 0; i < 3; i++) {
    assert.equal(shown(long), shownText(long));
    assert.equal(shown("short https://a:b@example.invalid"), "short https://***@example.invalid");
    assert.equal(shown(other), shownText(other));
  }
  assert.equal(calls, 2 + 3, "each long text once, the short one each time");
  shown(`${"z".repeat(SHARED_CHARS)}`);
  calls = 0;
  shown(long);
  assert.equal(calls, 1, "a third long text pushed the oldest out");
  assert.equal(shown(undefined), "");
}

// shownNote: a notification's title and body hidden, the rest as given, the given one
// unchanged.
{
  const n = { title: "Push failed for https://me:s3cret@example.com", body: "fatal: https://ci:SECRET@example.com/r.git", level: "error" };
  const shown = shownNote(n);
  assert.deepEqual(shown, { title: "Push failed for https://***@example.com", body: "fatal: https://***@example.com/r.git", level: "error" });
  assert.equal(n.body.includes("SECRET"), true);
  assert.deepEqual(shownNote({ title: "Nothing to update", level: "info" }), { title: "Nothing to update", level: "info" });
}

console.log("shared-text: ok");
