// node shared-text.test.mjs: what a failure's words become in a shared value (a dialog's
// answer, a failed push's text for other Commit panels) and on a screen (an error strip's
// prepared failure): URL credentials hidden, a long text cut first and what the cut leaves
// of a URL hidden too, and all of it within SHARED_CHARS or SHOWN_CHARS, a msg's words
// included.
import assert from "node:assert/strict";
import { shareText, shareAnswer, shownText, shownNote, prepared, SHARED_CHARS, SHOWN_CHARS } from "./shared-text.js";
import { hideCredentials, keepEnds } from "../../out/git-console.js";
import { rollbackAnswer } from "../../../core/app/git-rollback.js";
import { sentence, translator } from "../../../core/i18n/i18n.js";

const en = translator("en"), ko = translator("ko");
const mark = (t) => (n) => t("ui.omitted", { n });
const hook = Array.from({ length: 80 }, (_, i) => `pre-push check ${i} of 80: still running the slow suite`).join("\n");
const leaks = (value) => /SECRET|s3cret/.test(JSON.stringify(value));
// Every string a msg carries, its cause's too.
const words = (msg) => [...Object.values(msg?.args ?? {}), ...(msg?.cause ? words(msg.cause) : [])].filter((v) => typeof v === "string");
const size = (r) => r.err.length + words(r.msg).reduce((n, s) => n + s.length, 0);

// A text within max that hiding takes over it (a user part shorter than ***) is cut as a
// longer one is: the gap counts git's characters, not what hiding added.
{
  const gap = (n) => `<${n}>`;
  for (const [user, lines] of [["x", 200], ["x", 190], ["xy", 190], ["x", 195]]) {
    const text = Array.from({ length: lines }, () => `https://${user}@host/repo`).join("\n");
    assert.ok(text.length <= SHARED_CHARS && hideCredentials(text).length > SHARED_CHARS, JSON.stringify([user, lines]));
    const s = shareText(text, gap);
    assert.ok(s.length <= SHARED_CHARS, String(s.length));
    const [head, omitted, tail] = s.split(/\n<(\d+)>\n/);
    // Every kept line is whole, its user part hidden: *** stands for `user`.
    const kept = head.length + tail.length - (head.split("***").length + tail.split("***").length - 2) * (3 - user.length);
    assert.equal(Number(omitted), text.length - kept, JSON.stringify([user, lines]));
  }
  const text = Array.from({ length: 200 }, () => "https://x@host/repo").join("\n");
  assert.equal(text.length, 3999);
  assert.match(shareText(text, gap), /\n<401>\n/);
}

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
  const answer = shareAnswer("fatal: git+https://ghp_TOKEN@example.com/r.git", { key: "x", args: { err: "from git+https://ghp_TOKEN@example.com/r.git" } }, mark(en));
  assert.ok(!JSON.stringify(answer).includes("ghp_TOKEN"), JSON.stringify(answer));
  // A URL right where the start is cut: hidden before the cut, so no part of it is left.
  for (let at = 1960; at < 2010; at += 7) {
    const across = `${"x".repeat(at)}https://me:ghp_SECRET999@example.com/r.git${"y".repeat(5000)}`;
    assert.equal(leaks(shareText(across, mark(en))), false, String(at));
  }
}

// shareAnswer without a msg: err as shareText leaves it.
{
  const r = shareAnswer(`${hook}\nhttps://me:s3cret@example.com\nerror: last`, undefined, mark(en));
  assert.deepEqual(Object.keys(r), ["err"]);
  assert.ok(r.err.length <= SHARED_CHARS && r.err.endsWith("error: last") && !leaks(r));
  assert.deepEqual(shareAnswer("", undefined, mark(en)), { err: "" });
}

// A short msg goes as it came, its strings hidden like err; values that aren't strings stay.
{
  const msg = { key: "reset.notRecorded", args: { err: "fatal: https://me:s3cret@example.com/r.git", n: 3 } };
  const err = en(msg.key, msg.args);
  const r = shareAnswer(err, msg, mark(en));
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
    const r = shareAnswer(en(msg.key, msg.args), msg, mark(en));
    assert.ok(size(r) <= SHARED_CHARS, String(size(r)));
    assert.equal(leaks(r), false);
    assert.equal(r.msg.key, "reset.notRecorded");
    assert.equal(r.msg.cause?.key, cause?.key);
    assert.ok(r.msg.args.err.endsWith("fatal: Unable to write new index file"));
    assert.ok(r.err.endsWith("fatal: Unable to write new index file"));
    assert.ok(sentence(ko, r.msg, r.err).endsWith("fatal: Unable to write new index file"));
  }
}

// err is cut once, from the words as they came: its one gap counts the characters of them
// it leaves out, not those of a msg already cut and worded again.
{
  const msg = { key: "reset.notRecorded", args: { err: `${"x".repeat(6000)}\n${"y".repeat(6000)}` } };
  const raw = en(msg.key, msg.args);
  const r = shareAnswer(raw, msg, mark(en));
  const gaps = [...r.err.matchAll(/\n(… \d+ characters left out …)\n/g)];
  assert.equal(gaps.length, 1, r.err.slice(0, 200));
  const [head, tail] = r.err.split(gaps[0][0]);
  assert.equal(gaps[0][1], en("ui.omitted", { n: raw.length - head.length - tail.length }));
  assert.ok(raw.startsWith(head) && raw.endsWith(tail));
}

// Shorter strings keep everything: a partial restore's short list stays whole beside a
// long git output, and its key, which picks how the dialog shows it, stays.
{
  const list = "a.txt: in the way\nb.txt: in the way";
  const msg = { key: "restore.failedNotAll", args: { err: `${hook}\nerror: last`, list } };
  const r = shareAnswer(en(msg.key, msg.args), msg, mark(en));
  assert.ok(size(r) <= SHARED_CHARS);
  assert.equal(r.msg.key, "restore.failedNotAll");
  assert.equal(r.msg.args.list, list);
}

// Many strings, each cut below the gap's words: each keeps its start and end joined by "…",
// and the key stays, all within the limit.
{
  const args = Object.fromEntries(Array.from({ length: 400 }, (_, i) => [`a${i}`, "z".repeat(100)]));
  const r = shareAnswer("x".repeat(50000), { key: "ui.gitFailed", args }, mark(en));
  assert.equal(r.msg.key, "ui.gitFailed");
  assert.equal(r.msg.args.a0, "zz…zz");
  assert.ok(size(r) <= SHARED_CHARS, String(size(r)));
}

// A limit smaller than the gap's words is kept all the same, with a msg or without.
{
  for (let max = 0; max <= 40; max++) {
    assert.ok(shareText("x".repeat(100), mark(en), max).length <= max, String(max));
    assert.ok(shareAnswer("x".repeat(100), undefined, mark(en), max).err.length <= max, String(max));
    const r = shareAnswer("x".repeat(100), { key: "reset.notRecorded", args: { err: "y".repeat(100) } }, mark(en), max);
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

// A Rollback's skipped list goes into the answer whole (rollbackAnswer, what the panel
// serves) and is cut once there: its first and last path stay, one gap line between them
// counts what went, every character of the paths left out.
{
  const paths = Array.from({ length: 180 }, (_, i) => `src/some/deeper/folder/file-${i + 1}.js`);
  const skipped = paths.map((path) => ({ path, reason: "local changes would be overwritten" }));
  const list = skipped.map((s) => `${s.path}: ${s.reason}`).join("\n");
  const served = rollbackAnswer(en, { ok: false, err: `Not rolled back:\n${list}`, msg: { key: "dialogs.rollback.notRolledBack", args: { list } }, skipped });
  assert.equal(served.msg.args.list, list, "the panel serves the list whole");
  assert.equal(served.changed, true);
  const r = shareAnswer(served.err, served.msg, mark(en));
  const kept = r.msg.args.list.split("\n");
  assert.ok(size(r) <= SHARED_CHARS);
  assert.equal(kept[0], `${paths[0]}: local changes would be overwritten`);
  assert.equal(kept.at(-1), `${paths.at(-1)}: local changes would be overwritten`);
  const gaps = kept.filter((line) => !line.startsWith("src/"));
  assert.equal(gaps.length, 1, String(gaps));
  const left = kept.filter((line) => line.startsWith("src/")).join("\n").length - 1;
  assert.equal(gaps[0], en("ui.omitted", { n: list.length - left }));
}

// What is not a letter right before the scheme doesn't keep a URL at the end of a long output
// from being hidden: in a shared value, on screen and in a strip's prepared failure.
for (const before of ["_", "1", "\x1b7", "\x9b31m", "\x1b[31m"]) {
  const text = `${hook}\n${before}https://u:SECRET@example.invalid/r_`;
  for (const shown of [shareText(text, mark(en)), shownText(text, mark(en)), prepared(text, true, mark(en)).shown, shareText(`${"z".repeat(SHOWN_CHARS)}\n${text}`, mark(en), SHOWN_CHARS)]) {
    assert.ok(shown.endsWith(`\n${before}https://***@example.invalid/r_`) && !leaks(shown), JSON.stringify(shown.slice(-60)));
  }
}

// A cut that falls inside a URL's credentials leaves none of them, in a shared value and on
// screen.
{
  const line = `${"x".repeat(9000)}https://bot:${"S3CRET".repeat(500)}@example.invalid/r${"y".repeat(9000)}`;
  for (let max = 3000; max < 30000; max += 211) {
    const s = shareText(line, mark(en), max);
    assert.ok(s.length <= max && !/S3CRET|bot:/.test(s), `${max}: ${JSON.stringify(s.slice(0, 80))}`);
  }
  // And one inside a secret in its query, before it or in its name.
  const query = `${"x".repeat(9000)}https://example.invalid/${"p".repeat(3000)}?private_token=${"S3CRET".repeat(500)}&x=1 ${"y".repeat(9000)}`;
  for (let max = 3000; max < 30000; max += 211) {
    const s = shareText(query, mark(en), max);
    assert.ok(s.length <= max && !/S3CRET|S3C|RET/.test(s), `${max}: ${JSON.stringify(s.slice(0, 80))}`);
  }
}

// prepared: an error strip's failure, made once where it comes in. Its words kept whole, its
// shown words hidden and within SHOWN_CHARS, and its link as told: a text that reads the
// same as one the console has says no when told so.
{
  const big = `fatal: push refused\n${"remote: mirror https://bot:tok@example.invalid/r.git done\n".repeat(40000)}error: last line`;
  const f = prepared(big, true, mark(en));
  assert.equal(f.text, big);
  assert.equal(f.inConsole, true);
  assert.ok(f.shown.length <= SHOWN_CHARS && !f.shown.includes("tok@") && f.shown.startsWith("fatal: push refused\n") && f.shown.endsWith("\nerror: last line"));
  assert.equal(prepared(big, false, mark(en)).inConsole, false);
  assert.equal(prepared("short", undefined, mark(en)).inConsole, false);
  assert.deepEqual(prepared("https://a:b@example.invalid", true, mark(en)), { text: "https://a:b@example.invalid", shown: "https://***@example.invalid", inConsole: true });
  assert.deepEqual(prepared("https://example.invalid/r?token=abc", true, mark(en)), { text: "https://example.invalid/r?token=abc", shown: "https://example.invalid/r?token=***", inConsole: true });
}

// shownNote: a notification's title and body hidden, the rest as given, the given one
// unchanged.
{
  const n = { title: "Push failed for https://me:s3cret@example.com", body: "fatal: https://ci:SECRET@example.com/r.git", level: "error" };
  const shown = shownNote(n);
  assert.deepEqual(shown, { title: "Push failed for https://***@example.com", body: "fatal: https://***@example.com/r.git", level: "error" });
  assert.equal(n.body.includes("SECRET"), true);
  assert.deepEqual(shownNote({ title: "Nothing to update", level: "info" }), { title: "Nothing to update", level: "info" });
  // A failure prepared already gives its shown words as they are: prepared hid them, and
  // hiding them again costs a step as much as the first time (a hook's 100,000 units).
  const failed = prepared("fatal: https://example.invalid/r?private_token=SECRET", false, mark(en));
  assert.deepEqual(shownNote({ title: "Git failed", body: failed, level: "error" }), { title: "Git failed", body: "fatal: https://example.invalid/r?private_token=***", level: "error" });
  assert.deepEqual(shownNote({ title: "Git failed", body: { text: "", shown: "taken as https://a:b@example.invalid", inConsole: false } }).body, "taken as https://a:b@example.invalid");
}

// One failure goes to several places in one task step, each cut to its limit (a failed push:
// the event for other Commit panels and the dialog's answer, SHARED_CHARS each, and the panel's
// error strip, SHOWN_CHARS). What each cut gives does not hang on what was cut before it: a
// text cut right after another long text and one cut again after its own other cuts come out
// the same, and a gap counts the characters git's text has there (a pair of halves, an emoji,
// is one; a lone half is one).
{
  const gap = (n) => `<${n}>`;
  const chars = (s) => s.length - (s.match(/[\ud800-\udbff][\udc00-\udfff]/g)?.length ?? 0);
  const texts = {
    qsecret: "GET 200 https://ci.example.com/build?id=1&private_token=glpat-AbCdEf123456 3ms\n".repeat(13000),
    emoji: "a\u{1F600}b \u{1F680}\n".repeat(60000),
    // A pair across each 65,536-unit slice a count reads at once.
    slices: `${"x".repeat(65535)}\u{1F600}`.repeat(6),
    lone: "\ud83d x \ude00 y\n".repeat(30000),
    line: `https://bot:tok@example.com/r?${"key".repeat(200000)}`,
    // A lone first half right before an emoji, at the end of the first 65,536 units a count reads.
    lone65536: `${"x".repeat(65535)}\ud800\u{1F600}${"x".repeat(65536)}`,
  };
  const other = "z".repeat(300000);
  for (const [name, text] of Object.entries(texts)) {
    for (const max of [SHARED_CHARS, SHOWN_CHARS, 4001, 70000]) {
      shareText(other, gap, max);
      const cold = shareText(text, gap, max), coldEnds = keepEnds(text, max);
      shareText(text, gap, max === SHARED_CHARS ? SHOWN_CHARS : SHARED_CHARS);
      assert.equal(shareText(text, gap, max), cold, `${name} ${max}`);
      const ends = keepEnds(text, max);
      assert.deepEqual(ends, coldEnds, `${name} ${max}`);
      assert.equal(ends.omitted, chars(text.slice(ends.head.length, text.length - ends.tail.length)), `${name} ${max}`);
    }
    // A failure with no msg is answered as shareText cuts it: a failed push's event tells the
    // answer's words as they went (view-push.js failedAt).
    assert.equal(shareAnswer(text, undefined, gap).err, shareText(text, gap), name);
    shareText(other, gap);
    const answer = shareAnswer(text, { key: "ui.gitFailed", args: { err: text } }, gap);
    shareText(text, gap);
    assert.deepEqual(shareAnswer(text, { key: "ui.gitFailed", args: { err: text } }, gap), answer, name);
    assert.deepEqual(prepared(text, false, gap), { text, shown: shownText(text, gap), inConsole: false }, name);
  }
}

// The same failure's cuts read git's words through about once in all: what a cut leaves out
// is counted from one count of the whole text, not read again for each place (the app's
// engine has no JIT, and a hook can print megabytes).
{
  const counted = (fn) => {
    const { indexOf, lastIndexOf } = String.prototype;
    let read = 0;
    String.prototype.indexOf = function (s, from = 0) { const r = indexOf.call(this, s, from); read += (r < 0 ? this.length : r) - Math.max(0, from); return r; };
    String.prototype.lastIndexOf = function (s, from = Infinity) { const r = lastIndexOf.call(this, s, from); read += Math.min(from, this.length - 1) - Math.max(r, 0); return r; };
    const { exec } = RegExp.prototype;
    RegExp.prototype.exec = function (s) {
      const text = String(s), start = this.global || this.sticky ? this.lastIndex : 0, m = exec.call(this, text);
      read += (m ? m.index + m[0].length : this.sticky ? start : text.length) - start;
      return m;
    };
    try { fn(); } finally { String.prototype.indexOf = indexOf; String.prototype.lastIndexOf = lastIndexOf; RegExp.prototype.exec = exec; }
    return read;
  };
  const texts = {
    qsecret: "GET 200 https://ci.example.com/build?id=2&private_token=glpat-AbCdEf123456 3ms\n".repeat(13000),
    git: "remote: Counting objects: 100% (15/15), done.\nTo https://gitlab.example.com/team/repo.git\n".repeat(11000),
  };
  for (const [name, text] of Object.entries(texts)) {
    const read = counted(() => {
      shareText(text, mark(en));
      shareAnswer(text, undefined, mark(en));
      prepared(text, false, mark(en));
    });
    assert.ok(read < 2 * text.length, `${name}: ${read} read for ${text.length}`);
  }
  // The count lasts only the run of code that cut (the answer, the event and the strip are cut
  // one after another): once that run ends, the same text is counted again, nothing kept of it.
  const last = texts.git;
  assert.ok(counted(() => shareText(last, mark(en))) < last.length / 4);
  await Promise.resolve();
  assert.ok(counted(() => shareText(last, mark(en))) > last.length);
  await Promise.resolve();
  // A text cut once (a read's failure, the console's record) reads its gap once and the start and
  // end it keeps, as when nothing else cuts it: no count of the whole for a second cut that never
  // comes.
  const log = Array.from({ length: 3400 }, (_, i) => `remote: step ${i} of the slow suite, still running\n`).join("");
  assert.ok(counted(() => shownText(log, mark(en))) < 1.25 * log.length);
  await Promise.resolve();
  // The strip of a write whose screen moved to another repository has the folder's name before
  // git's words (ui.js fromRepo). Cut after the answer in the same run, it counts only what lies
  // between its ends and the answer's, not the whole again.
  const text = texts.qsecret;
  counted(() => shareAnswer(text, undefined, mark(en)));
  assert.ok(counted(() => prepared(`repo: ${text}`, false, mark(en))) < 0.7 * text.length);
}

console.log("shared-text: ok");
