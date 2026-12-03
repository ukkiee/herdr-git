// node merge-revisions-model.test.mjs: what the Merge Revisions dialog shows and allows for
// one conflicted file, with no app: the pane titles, the aligned rows of the picture, the
// chunk buttons, the toolbar, the count, the edit round trip, the save request.
import "../../../../../tools/test-env.mjs";
import { execFile, execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { paneTitles, openFile, layoutRows, chunkButtons, toolbar, countWords, seekConflict, nextFile, leftToDecide, saveQuestion, leaveQuestion, stageSave, saveRequest, keepRequest } from "./merge-revisions-model.js";
import { localPlacer, remotePlacer, readVersions } from "../../../core/app/git-conflict.js";
import { columns } from "./conflicts-model.js";
import { decide, resultText, edit } from "../../../core/domain/merge-chunks.js";
import { translator } from "../../../core/i18n/i18n.js";
import { makeGit } from "../../out/git.js";

const en = translator("en"), ko = translator("ko");
const say = (t, w) => t(w.key, w.args);
const NONE = { kind: null, target: null, rebasing: null, current: null, step: null, sequence: false, message: "", conflicts: [], staged: [], canContinue: false, canSkip: false };
const op = (extra) => ({ ok: true, ...NONE, head: "h".repeat(40), ...extra });
const picked = { hash: "0acda529c3f0e1d2b3a4958677a8b9c0d1e2f3a4", subject: "feature: alpha line two", author: "practice" };
const versions = (base, ours, theirs, extra = {}) => ({ ok: true, path: "src/alpha.txt", binary: false, has: { base: base !== null, ours: ours !== null, theirs: theirs !== null }, base, ours, theirs, ...extra });

// Pane titles by operation: the left pane is the person's side, the right the other one.
{
  const titles = (o, extra = {}) => {
    const p = paneTitles(o, extra);
    return { en: [say(en, p.left), say(en, p.right)], ko: [say(ko, p.left), say(ko, p.right)] };
  };
  const merge = titles(op({ kind: "merge", target: "feature" }), { branch: "main" });
  assert.deepEqual(merge.en, ["Your version, branch main", "Changes from feature"]);
  assert.deepEqual(merge.ko, ["현재 버전, 브랜치 main", "feature의 변경 내용"]);

  const pick = titles(op({ kind: "cherry-pick", current: picked }), { branch: "main" });
  assert.deepEqual(pick.en, ["Local Changes", "Changes from cherry-pick 0acda529"]);
  assert.deepEqual(pick.ko, ["로컬 변경 내용", "0acda529 체리픽의 변경 내용"]);

  const rebase = titles(op({ kind: "rebase", target: "main", rebasing: "feature", current: picked }));
  assert.deepEqual(rebase.en, ["Rebasing 0acda529 from feature", "Already rebased commits and commits from main"]);

  const unstash = titles(op({ conflicts: [{ path: "a" }] }), { branch: "main", stash: "stash@{0}" });
  assert.deepEqual(unstash.en, ["Local changes", "Changes from stash"]);

  const plain = titles(op({}), { branch: "main" });
  assert.deepEqual(plain.en, ["Your version", "Their version"]);
  assert.deepEqual(plain.ko, ["내 버전", "상대 버전"]);
}

// A file opens as text with the person's side on the left: in a rebase that is git's
// theirs (the commit being replayed). The result starts as the base.
{
  const v = versions("a\nb\nc\n", "a\nOURS\nc\n", "a\nTHEIRS\nc\n");
  const merge = openFile(v, columns(op({ kind: "merge", target: "feature" }), { branch: "main" }));
  assert.equal(merge.mode, "text");
  assert.equal(resultText(merge.state), "a\nb\nc\n");
  assert.equal(merge.state.chunks[1].ours.join(""), "OURS\n");

  const rebase = openFile(v, columns(op({ kind: "rebase", target: "main", rebasing: "feature" }), {}));
  assert.equal(rebase.state.chunks[1].ours.join(""), "THEIRS\n", "left is the replayed commit in a rebase");
  assert.equal(rebase.state.chunks[1].theirs.join(""), "OURS\n");

  // A binary file, or one a side deleted, gets no panes: only the two Accept buttons.
  const cols = columns(op({ kind: "merge", target: "feature" }), { branch: "main" });
  assert.equal(openFile(versions(null, null, null, { binary: true }), cols).mode, "binary");
  assert.equal(openFile(versions("k\n", "km\n", null), cols).mode, "deleted");
  assert.equal(openFile(versions("k\n", null, "kf\n"), cols).mode, "deleted");
  // No common base (both added the file): the base is empty.
  const added = openFile(versions(null, "x\n", "y\n"), cols);
  assert.equal(added.mode, "text");
  assert.equal(resultText(added.state), "");
}

// The picture: one row per line, chunks aligned across the three panes (a chunk is as tall
// as its tallest side), each cell with its line number and its color.
//   conflict: red in all three; a change one side made: that side and the result, colored by
//   what it does (blue modified, green inserted, gray deleted); a decided chunk: plain.
{
  const v = versions("a\nb\nc\nd\n", "a\nB1\nB2\nc\nd\n", "a\nb\nc\nd\nE\n");
  // Left changed b (to two lines), right added E at the end.
  const { state } = openFile(v, columns(op({ kind: "merge", target: "f" }), { branch: "main" }));
  const { rows, starts } = layoutRows(state);
  const cell = (r, side) => (r[side] ? `${r[side].no}:${r[side].text.replace("\n", "")}:${r[side].color ?? "-"}` : ".");
  assert.deepEqual(rows.map((r) => [cell(r, "left"), cell(r, "result"), cell(r, "right")]), [
    ["1:a:-", "1:a:-", "1:a:-"],
    ["2:B1:modified", "2:b:modified", "2:b:-"],
    ["3:B2:modified", ".", "."],
    ["4:c:-", "3:c:-", "3:c:-"],
    ["5:d:-", "4:d:-", "4:d:-"],
    [".", ".", "5:E:inserted"],
  ]);
  assert.deepEqual(starts, [0, 1, 3, 5], "the row each chunk starts on");
  assert.equal(rows[1].first, true);
  assert.equal(rows[2].first, false);
  assert.equal(rows[1].chunk, 1);

  // Accepting the left change: the result takes its lines and the chunk turns plain.
  const after = layoutRows(decide(state, 1, "ours", "accept")).rows;
  assert.deepEqual(after.slice(1, 3).map((r) => [cell(r, "left"), cell(r, "result")]), [["2:B1:-", "2:B1:-"], ["3:B2:-", "3:B2:-"]]);

  // A conflict is red on all three panes; a deletion on one side is gray.
  const c = openFile(versions("x\ny\n", "X\ny\n", "Z\n"), columns(op({ kind: "merge", target: "f" }), {})).state;
  assert.deepEqual(layoutRows(c).rows.map((r) => [cell(r, "left"), cell(r, "result"), cell(r, "right")]), [
    ["1:X:conflict", "1:x:conflict", "1:Z:conflict"],
    ["2:y:conflict", "2:y:conflict", "."],
  ]);
  const d = openFile(versions("x\ny\n", "x\n", "x\ny\n"), columns(op({ kind: "merge", target: "f" }), {})).state;
  assert.deepEqual(layoutRows(d).rows.map((r) => [cell(r, "left"), cell(r, "result")]), [["1:x:-", "1:x:-"], [".", "2:y:deleted"]]);
}

// Chunk buttons: Accept and Ignore on each side that changed the chunk; on a conflict whose
// other side was accepted, that side's arrow appends instead. A decided side has none.
{
  const cols = columns(op({ kind: "merge", target: "f" }), {});
  // chunks: 0 same, 1 conflict (x), 2 same, 3 left-only change (q).
  const s = openFile(versions("x\nm\nq\n", "X\nm\nQ\n", "Z\nm\nq\n"), cols).state;
  assert.deepEqual(s.chunks.map((c) => c.kind), ["conflict", "same", "ours"]);
  assert.deepEqual(chunkButtons(s, 0), { ours: { apply: "accept", ignore: true }, theirs: { apply: "accept", ignore: true } });
  assert.deepEqual(chunkButtons(s, 1), { ours: null, theirs: null });
  assert.deepEqual(chunkButtons(s, 2), { ours: { apply: "accept", ignore: true }, theirs: null });

  const one = decide(s, 0, "ours", "accept");
  assert.deepEqual(chunkButtons(one, 0), { ours: null, theirs: { apply: "add", ignore: true } });
  const ignored = decide(s, 0, "ours", "ignore");
  assert.deepEqual(chunkButtons(ignored, 0), { ours: null, theirs: { apply: "accept", ignore: true } });
  const both = decide(one, 0, "theirs", "add");
  assert.deepEqual(chunkButtons(both, 0), { ours: null, theirs: null });
  assert.equal(resultText(both), "X\nZ\nm\nq\n");

  // Toolbar and count: one conflict and one change open; then the change applied; then the
  // conflict's two sides decided.
  assert.deepEqual(toolbar(s), { applyLeft: true, applyAll: true, applyRight: false, resolveSimple: false, conflicts: 1 });
  assert.deepEqual(countWords(s).map((w) => say(en, w)), ["1 change", "1 conflict"]);
  assert.deepEqual(countWords(s).map((w) => say(ko, w)), ["변경 내용 1개", "충돌 1개"]);
  const applied = decide(s, 2, "ours", "accept");
  assert.deepEqual(countWords(applied).map((w) => say(ko, w)), ["변경 내용 없음", "충돌 1개"]);
  assert.equal(leftToDecide(applied), 1);
  // One side of a conflict taken still leaves the conflict open (the reference counts it).
  assert.equal(leftToDecide(decide(applied, 0, "ours", "accept")), 1);
  const done = decide(decide(applied, 0, "ours", "accept"), 0, "theirs", "ignore");
  assert.deepEqual(countWords(done).map((w) => say(ko, w)), ["모든 충돌이 해결되었습니다"]);
  assert.equal(leftToDecide(done), 0);
  assert.deepEqual(toolbar(done), { applyLeft: false, applyAll: false, applyRight: false, resolveSimple: false, conflicts: 0 });

  // Before Apply Changes or Save and Close: something left to decide asks first, then a
  // working file changed on disk since the dialog read it. A question already answered
  // (passed) isn't asked again; a file that couldn't be read either time counts as the same.
  const disk = "<<<<<<< ours\nX\n=======\nY\n>>>>>>> theirs\n";
  assert.equal(saveQuestion(applied, { opened: disk, now: disk }), "unresolved");
  assert.equal(saveQuestion(applied, { opened: disk, now: disk, passed: ["unresolved"] }), null);
  assert.equal(saveQuestion(applied, { opened: disk, now: "mine\n", passed: ["unresolved"] }), "overwrite");
  assert.equal(saveQuestion(done, { opened: disk, now: "mine\n" }), "overwrite");
  assert.equal(saveQuestion(done, { opened: disk, now: disk.replace(/\n/g, "\r\n") }), "overwrite");
  assert.equal(saveQuestion(done, { opened: disk, now: "mine\n", passed: ["overwrite"] }), null);
  assert.equal(saveQuestion(done, { opened: disk, now: disk }), null);
  assert.equal(saveQuestion(done, { opened: null, now: null }), null);
  assert.equal(saveQuestion(done, { opened: disk, now: null }), "overwrite");

  // × and Esc keep a changed result without asking about what is left to decide, but a
  // working file changed on disk since the dialog read it (a line end too, or gone) asks
  // before the result is written over it; answered yes, it isn't asked again.
  assert.equal(leaveQuestion({ opened: disk, now: disk }), null);
  assert.equal(leaveQuestion({ opened: disk, now: "mine\n" }), "overwrite");
  assert.equal(leaveQuestion({ opened: disk, now: disk.replace(/\n/g, "\r\n") }), "overwrite");
  assert.equal(leaveQuestion({ opened: disk, now: null }), "overwrite");
  assert.equal(leaveQuestion({ opened: disk, now: "mine\n", passed: ["overwrite"] }), null);
  assert.equal(leaveQuestion({ opened: null, now: null }), null);

  // A simple conflict (the sides change different lines) turns the wand on.
  const simple = openFile(versions("a\nb\nc\n", "A\nb\nc\n", "a\nb\nC\n"), cols).state;
  // merge-chunks cuts it as two one-side changes when a same line sits between them:
  // build one where the changed lines touch.
  const touching = openFile(versions("a\nb\n", "A\nb\n", "a\nB\n"), cols).state;
  assert.deepEqual(touching.chunks.map((c) => [c.kind, c.simple]), [["conflict", true]]);
  assert.equal(toolbar(touching).resolveSimple, true);
  assert.equal(toolbar(simple).resolveSimple, false);
  assert.deepEqual(toolbar(simple), { applyLeft: true, applyAll: true, applyRight: true, resolveSimple: false, conflicts: 0 });
}

// Previous and Next Conflict walk the open conflicts by chunk; decided ones are skipped.
{
  const cols = columns(op({ kind: "merge", target: "f" }), {});
  const s = openFile(versions("1\n-\n2\n-\n3\n", "1o\n-\n2o\n-\n3o\n", "1t\n-\n2t\n-\n3t\n"), cols).state;
  assert.deepEqual(s.chunks.map((c) => c.kind), ["conflict", "same", "conflict", "same", "conflict"]);
  assert.equal(seekConflict(s, -1, 1), 0);
  assert.equal(seekConflict(s, 0, 1), 2);
  assert.equal(seekConflict(s, 4, 1), -1);
  assert.equal(seekConflict(s, 4, -1), 2);
  const two = decide(decide(s, 2, "ours", "accept"), 2, "theirs", "ignore");
  assert.equal(seekConflict(two, 0, 1), 4);
  assert.equal(seekConflict(two, 4, -1), 0);
}

// Edit Result Directly and back: the edited text is cut into chunks again, the hand-edited
// conflict counts as decided, and the picture shows what was written.
{
  const cols = columns(op({ kind: "merge", target: "f" }), {});
  const s = openFile(versions("a\nx\nb\n", "a\nX\nb\n", "a\nZ\nb\n"), cols).state;
  const back = edit(s, "a\nmine\nb\n");
  assert.equal(leftToDecide(back), 0);
  assert.equal(resultText(back), "a\nmine\nb\n");
  assert.deepEqual(layoutRows(back).rows.map((r) => r.result?.text), ["a\n", "mine\n", "b\n"]);
  // Untouched: the conflict is still open.
  assert.equal(leftToDecide(edit(s, resultText(s))), 1);
}

// After a file is resolved the dialog goes on to the next conflicted one by path.
{
  const c = (path) => ({ path });
  assert.equal(nextFile([c("a"), c("c"), c("b")], "b"), "c");
  assert.equal(nextFile([c("a"), c("c")], "c"), "a");
  assert.equal(nextFile([c("b")], "b"), null);
  assert.equal(nextFile([], "b"), null);
  // The file just saved is gone from git's list: the next after its place.
  assert.equal(nextFile([c("a"), c("d")], "b"), "d");
}

// Save request, on a real merge conflict. The dialog puts the result in a staged file and
// the request carries only its path, however big the text: the request goes through the
// shared value every screen redraws on. The panel moves the staged file into place byte
// for byte (this computer's way and another machine's), marks the file resolved and
// removes the staged file. A request without a path, or whose file isn't a staged
// result, is refused and touches nothing.
{
  const base = realpathSync(mkdtempSync(`${tmpdir()}/git-tools-merge-revisions-`));
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_EDITOR: "true" };
  const exec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, env, maxBuffer: 64 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err && typeof err.code !== "number") return reject(err);
      resolve({ code: err ? err.code : 0, stdout, stderr });
    });
  });
  const git = makeGit(exec, null);
  const sh = (cwd, cmd) => { try { return execFileSync("sh", ["-c", cmd], { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return e.stdout; } };
  const conflicted = (name) => {
    const repo = `${base}/${name}`;
    mkdirSync(`${repo}/src`, { recursive: true });
    sh(repo, "git init -q -b main && git config user.email t@t && git config user.name t");
    writeFileSync(`${repo}/src/alpha.txt`, "a\nb\n");
    sh(repo, "git add -A && git commit -qm base && git checkout -qb feature");
    writeFileSync(`${repo}/src/alpha.txt`, "a\nF\n");
    sh(repo, "git commit -qam f && git checkout -q main");
    writeFileSync(`${repo}/src/alpha.txt`, "a\nM\n");
    sh(repo, "git commit -qam m && git merge feature");
    assert.match(sh(repo, "git ls-files -u"), /src\/alpha\.txt/);
    return repo;
  };
  // A big result with multi-byte letters, CRLF and shell characters.
  const line = "가나다 abc \"$x\" `y` \\ 'q' %s\r\n";
  let big = "";
  while (Buffer.byteLength(big) < 300 * 1024) big += line;
  big += "끝";

  // This computer: staged under the app's own folder, placed the way a local space writes.
  const local = conflicted("local");
  const dir = `${base}/app-home/git-tools`;
  const staged = await stageSave(exec, null, { path: "src/alpha.txt", text: big, dir });
  assert.equal(staged.ok, true, staged.err);
  assert.deepEqual(Object.keys(staged.args).sort(), ["file", "path"]);
  assert.equal(staged.args.path, "src/alpha.txt");
  assert.ok(staged.args.file.startsWith(`${dir}/`), staged.args.file);
  assert.ok(JSON.stringify(staged.args).length < 512, "the request carries no text");
  assert.ok(readFileSync(staged.args.file).equals(Buffer.from(big, "utf8")));
  const here = localPlacer({
    read: async (p) => readFileSync(p, "utf8"),
    write: async (p, text) => writeFileSync(p, text),
    remove: async (p) => rmSync(p, { force: true }),
  });
  const r = await saveRequest(git, local, staged.args, here);
  assert.equal(r.ok, true, r.err);
  assert.ok(readFileSync(`${local}/src/alpha.txt`).equals(Buffer.from(big, "utf8")));
  assert.equal(sh(local, "git ls-files -u"), "");
  assert.equal(sh(local, "git show :src/alpha.txt"), big);
  assert.equal(existsSync(staged.args.file), false, "the staged file is removed");

  // Another machine: staged in that machine's temporary folder and placed with sh there
  // (run here with this computer's sh). Every call carries at most 100 KB.
  const far = conflicted("far");
  chmodSync(`${far}/src/alpha.txt`, 0o755);
  const calls = [];
  const spy = async (cmd, args, options) => { calls.push({ cmd, args, options }); return exec(cmd, args, options); };
  const there = await stageSave(spy, "far-away", { path: "src/alpha.txt", text: big });
  assert.equal(there.ok, true, there.err);
  assert.ok(JSON.stringify(there.args).length < 512, "the request carries no text");
  const placed = await saveRequest(git, far, there.args, remotePlacer(spy, "far-away"));
  assert.equal(placed.ok, true, placed.err);
  assert.ok(readFileSync(`${far}/src/alpha.txt`).equals(Buffer.from(big, "utf8")));
  assert.equal(statSync(`${far}/src/alpha.txt`).mode & 0o777, 0o755);
  assert.equal(sh(far, "git show :src/alpha.txt"), big);
  assert.equal(existsSync(there.args.file), false, "the staged file is removed");
  for (const call of calls) {
    assert.equal(call.options.on, "far-away");
    for (const arg of call.args) assert.ok(Buffer.byteLength(arg) <= 100 * 1024, `${Buffer.byteLength(arg)} bytes`);
  }

  // Refused: no path, no staged file, a file that isn't a staged result.
  const left = conflicted("refused");
  const victim = `${base}/keep.txt`;
  writeFileSync(victim, "mine\n");
  for (const args of [{ file: staged.args.file }, { path: "src/alpha.txt" }, { path: "src/alpha.txt", text: "x" }, { path: "src/alpha.txt", file: victim }]) {
    const refused = await saveRequest(git, left, args, here);
    assert.equal(refused.ok, false, JSON.stringify(args));
    assert.equal(refused.msg.key, "conflicts.badRequest");
  }
  assert.equal(readFileSync(victim, "utf8"), "mine\n");
  assert.match(sh(left, "git ls-files -u"), /src\/alpha\.txt/);

  // A staged file the panel can't use (the file is no longer in conflict) is removed too.
  const late = await stageSave(exec, null, { path: "src/alpha.txt", text: "x\n", dir });
  const notNow = await saveRequest(git, local, late.args, here);
  assert.equal(notNow.ok, false);
  assert.equal(existsSync(late.args.file), false);

  // Closing the dialog with a changed result keeps it (keepRequest): the text goes into
  // the working file and nothing else changes. The file stays in conflict, its index
  // entries (the three stages) are as git left them, and the staged file is removed.
  const kept = conflicted("kept");
  const stagesBefore = sh(kept, "git ls-files -s");
  const stagedKeep = await stageSave(exec, null, { path: "src/alpha.txt", text: "a\nM and F\n", dir });
  const keptR = await keepRequest(git, kept, stagedKeep.args, here);
  assert.equal(keptR.ok, true, keptR.err);
  assert.equal(readFileSync(`${kept}/src/alpha.txt`, "utf8"), "a\nM and F\n");
  assert.equal(sh(kept, "git ls-files -s"), stagesBefore);
  assert.match(sh(kept, "git ls-files -u"), /src\/alpha\.txt/);
  assert.equal(existsSync(stagedKeep.args.file), false, "the staged file is removed");
  // Opened again, the dialog goes on from that text: no conflict marks in the working
  // file, so it is the result. With git's marks still in it, the result is worked out
  // from the three versions as at first.
  const cols = columns(op({ kind: "merge", target: "feature" }), { branch: "main" });
  const again = await readVersions(git, kept, "src/alpha.txt", { read: async (p) => readFileSync(p, "utf8") });
  assert.equal(resultText(openFile(again, cols).state), "a\nM and F\n");
  const fresh = conflicted("fresh");
  const marked = await readVersions(git, fresh, "src/alpha.txt", { read: async (p) => readFileSync(p, "utf8") });
  assert.match(marked.worktree, /^<{7} /m);
  assert.equal(resultText(openFile(marked, cols).state), "a\nb\n");
  // Refused like a save: a file that isn't a staged result is left alone.
  assert.equal((await keepRequest(git, kept, { path: "src/alpha.txt", file: victim }, here)).msg.key, "conflicts.badRequest");
  assert.equal(readFileSync(victim, "utf8"), "mine\n");
}
