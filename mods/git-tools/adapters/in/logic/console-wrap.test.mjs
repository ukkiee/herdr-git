// bun console-wrap.test.mjs: the console's soft wrap, cut by columns.
import "../../../../../tools/test-env.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { wrapText, textColumns, lastSpace, wrapRows, wrapJob, wrapSome, wrapTurn, SLICE, ROW_COST, TURN, firstOf, pieceAt, rowOf, recordAt, rowAtRecord, place, outputColumns, commandColumns, COLUMN, PAD, INDENT, GAP } from "./console-wrap.js";

const here = dirname(fileURLToPath(import.meta.url));

// ---- columns

for (const narrow of ["a", "é", "─", "…", "\t"]) assert.equal(textColumns(narrow), 1, narrow);
for (const wide of ["한", "漢", "か", "Ａ", "😀", "𠀀", "ᄀ", "✅", "☕", "⌛", "⭐", "❌"]) assert.equal(textColumns(wide), 2, wide);
for (const narrow of ["✓", "❤", "→"]) assert.equal(textColumns(narrow), 1, `${narrow}: text presentation`);
assert.equal(textColumns("❤\ufe0f"), 2, "made a picture by VS16: the selector's column makes two");
assert.equal(textColumns("abc"), 3);
assert.equal(textColumns("한글 ok"), 7);
assert.equal(textColumns("😀x"), 3, "a code point beyond 16 bits is one character");

// ---- cutting a line

assert.deepEqual(wrapText("", 10), [""]);
assert.deepEqual(wrapText("short", 10), ["short"]);
assert.deepEqual(wrapText("0123456789", 10), ["0123456789"], "exactly the width fits");
assert.deepEqual(wrapText("0123456789abcdefghij0123", 10), ["0123456789", "abcdefghij", "0123"], "no space: cut where the columns run out");
assert.deepEqual(wrapText("git push origin main", 10), ["git push ", "origin ", "main"], "after the last space that fits");
assert.deepEqual(wrapText("0123456789 next", 10), ["0123456789", "next"], "a space just past the end starts no piece");
assert.deepEqual(wrapText("0123456789 ", 10), ["0123456789"], "nor ends in an empty one");
assert.deepEqual(wrapText("a😀😀", 4), ["a😀", "😀"], "a pair cut in two moves whole to the next piece");
assert.deepEqual(wrapText("ab 0123456789xyz", 10), ["ab ", "0123456789", "xyz"]);
assert.deepEqual(wrapText(" lead", 3), [" le", "ad"], "a space at a piece's start is no place to cut");
// Wide characters count two columns.
assert.deepEqual(wrapText("한글한글한글", 4), ["한글", "한글", "한글"]);
assert.deepEqual(wrapText("a한글한", 4), ["a한", "글한"], "a wide character that would pass the end goes to the next piece");
assert.deepEqual(wrapText("오류: 원격 저장소", 8), ["오류: ", "원격 ", "저장소"]);
assert.deepEqual(wrapText("x 한글한글한", 6), ["x ", "한글한", "글한"], "carried over after a space, then cut again");
assert.deepEqual(wrapText("😀😀😀", 4), ["😀😀", "😀"], "surrogate pairs stay whole");
assert.deepEqual(wrapText("abcdefgh 한", 8), ["abcdefgh", "한"]);
assert.deepEqual(wrapText("한", 1), ["한"], "a piece holds one character at least");
assert.deepEqual(wrapText("✅✅✅✅✅✅✅✅", 8), ["✅✅✅✅", "✅✅✅✅"], "emoji below U+10000 drawn as pictures are wide");
// A space is looked for only inside the piece: one before its start is no place to cut.
assert.equal(lastSpace("a xxxx", 2, 6), -1);
assert.equal(lastSpace("ab cd", 0, 5), 2);
assert.deepEqual(wrapText("a bcdefgh", 4), ["a ", "bcde", "fgh"]);
// What draws as one character is never cut apart: a mark on its letter, a selector, a joined
// emoji, a skin tone, a flag's two letters.
assert.deepEqual(wrapText("1234567e\u0301x", 8), ["1234567", "e\u0301x"]);
assert.deepEqual(wrapText("ab❤\ufe0fcd", 3), ["ab", "❤\ufe0fc", "d"]);
assert.deepEqual(wrapText("x👨‍👩‍👧y", 3), ["x", "👨‍👩‍👧", "y"]);
assert.deepEqual(wrapText("👍🏽👍🏽", 2), ["👍🏽", "👍🏽"]);
assert.deepEqual(wrapText("🇰🇷🇯🇵🇺🇸", 4), ["🇰🇷", "🇯🇵", "🇺🇸"]);
assert.deepEqual(wrapText("a🇰🇷", 3), ["a", "🇰🇷"]);
// Any mark (Unicode category M) stays on its letter: a kana's voiced mark written apart, an
// Indic vowel sign, a mark beyond U+FFFF.
assert.deepEqual(wrapText("123456か\u3099z", 8), ["123456", "か\u3099z"]);
assert.deepEqual(wrapText("1234567कि", 8), ["1234567", "कि"]);
assert.deepEqual(wrapText("1234567a\u{1d167}", 8), ["1234567", "a\u{1d167}"]);
assert.deepEqual(wrapText("123456\u1112\u1161\u11abz", 8), ["123456", "\u1112\u1161\u11abz"], "a syllable in jamo written apart (NFD) stays whole");

// Every piece fits and they make the line again (spaces at a cut aside).
for (const [line, cols] of [["fatal: unable to access 'https://example.com/repo.git/': Could not resolve host", 17], ["힌트: 업데이트가 거부되었습니다. 원격에 로컬에 없는 작업이 있기 때문입니다", 11], ["a\tb c\u0301d 漢字 xyz", 5]]) {
  const pieces = wrapText(line, cols);
  for (const p of pieces) assert.ok(textColumns(p) <= cols, `${JSON.stringify(p)} fits ${cols}`);
  assert.equal(pieces.join("").replace(/ /g, ""), line.replace(/ /g, ""), line);
}

// ---- rows

const day = { kind: "day", at: 0 };
const cmd = { kind: "command", id: "c1", at: 0, root: "/work/herdr-git", on: null, text: "git push origin feature/a-very-long-branch-name", failed: true };
const out1 = { kind: "output", text: "short" };
const out2 = { kind: "output", text: "x".repeat(50) };
const exit = { kind: "exit", code: 1 };
const rows = [day, cmd, out1, out2, exit];
assert.equal(place(cmd), "[herdr-git]");
assert.equal(place({ ...cmd, on: "server" }), "[herdr-git (server)]");

// Wide enough: the same rows, the same objects.
const wide = wrapRows(rows, 2000);
assert.deepEqual(wide.rows, rows);
assert.ok(wide.rows.every((r, i) => r === rows[i]));
assert.deepEqual(wide.from, [0, 1, 2, 3, 4]);
assert.deepEqual(wide.at, [0, 0, 0, 0, 0]);

// A list where the command's time ("hh:mm:ss") and place ("[herdr-git]") leave its text 12
// columns, and an output line of 50 columns takes a few rows.
const width = 2 * PAD + 2 * GAP + (8 + 11 + 13) * COLUMN;
const cols = commandColumns(cmd, width), oc = outputColumns(width);
assert.equal(cols, 12, "what the time and place leave, a column kept free");
assert.equal(oc, Math.floor((width - INDENT - PAD) / COLUMN) - 1);
const xs = [];
for (let s = 0; s < 50; s += oc) xs.push("x".repeat(Math.min(oc, 50 - s)));
const narrow = wrapRows(rows, width);
const command = narrow.rows.filter((r) => r.kind === "command");
assert.ok(command.length > 1, "the command is cut");
assert.deepEqual(command.map((r) => r.more), command.map((_r, i) => i > 0), "only its first piece draws the time and place");
assert.ok(command.every((r) => r.id === "c1" && r.failed && textColumns(r.text) <= cols));
assert.deepEqual(narrow.rows.filter((r) => r.kind === "output").map((r) => r.text), ["short", ...xs]);
assert.equal(narrow.rows[0], day);
assert.equal(narrow.rows.at(-1), exit);
assert.equal(narrow.from.length, narrow.rows.length);
assert.deepEqual(narrow.from.filter((i) => i === 3).length, xs.length);
assert.deepEqual(narrow.at.filter((_a, k) => narrow.from[k] === 3), xs.map((_x, k) => k * oc), "where in its text each piece starts");

// Where a row's first piece is, for keeping a row at the top across a change of width.
assert.equal(firstOf(narrow, 0), 0);
assert.equal(firstOf(narrow, 1), 1);
assert.equal(firstOf(narrow, 2), 1 + command.length);
assert.equal(firstOf(narrow, 4), narrow.rows.length - 1);
assert.equal(firstOf(narrow, 5), narrow.rows.length, "past the end: the count");
// The piece holding a character: a row read part way down stays where it was read.
const third = firstOf(narrow, 3);
assert.equal(pieceAt(narrow, 3, 0), third);
assert.equal(pieceAt(narrow, 3, oc - 1), third);
assert.equal(pieceAt(narrow, 3, oc + 5), third + 1, "a character of the second piece");
assert.equal(pieceAt(narrow, 3, 49), third + xs.length - 1);
assert.equal(pieceAt(wide, 3, oc + 5), 3, "uncut: the row itself");
assert.equal(pieceAt(narrow, 2, 0), firstOf(narrow, 2));

// A command whose time and place leave too few columns: they take a row of their own, its
// text goes under them on rows cut as output is.
{
  const long = { ...cmd, root: "/work/a-really-long-repository-name-here", on: "server-with-long-name", text: "git push origin main", failed: false };
  assert.equal(commandColumns(long, 300), null);
  const w = wrapRows([long], 300);
  assert.deepEqual(w.rows.map((r) => [r.text, r.more ?? false, r.alone ?? false]), [["", false, false], ["git push origin main", true, true]]);
  assert.deepEqual(w.at, [-1, 0]);
  assert.equal(pieceAt(w, 0, -1), 0, "its own row of time and place");
  const narrower = wrapRows([long], 120);
  assert.ok(narrower.rows.slice(1).every((r) => r.alone && textColumns(r.text) <= outputColumns(120)), "the text cut to the output's columns");
}

// ---- a part at a time

// A full log (512 KiB, the most the console keeps): commands, then output lines of 10 to 300
// characters, a quarter of them Korean, as git prints in a Korean locale. Each output line
// starts with its number: a wrap cuts a text it has met once only.
function fullLog() {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const ko = "원격 저장소에 푸시하지 못했습니다 힌트: 업데이트가 거부되었습니다. 원격에 로컬에 없는 작업이 있습니다 ";
  const en = "remote: Enumerating objects: 15, done. fatal: unable to access 'https://example.com/org/repo.git/' ";
  const line = (n) => { const src = rnd() < 0.25 ? ko : en; let s = ""; while (s.length < n) s += src; return s.slice(0, n); };
  const out = [];
  for (let chars = 0, k = 0; chars < 512 * 1024; k++) {
    const text = "git -c core.quotepath=false push --porcelain origin refs/heads/feature/x:refs/heads/feature/x";
    out.push({ kind: "command", id: `c${k}`, at: k * 60000, root: "/work/herdr-git", on: k % 7 ? null : "server", text });
    chars += text.length;
    for (let n = 1 + Math.floor(rnd() * 40); n > 0; n--) { const l = `${out.length} ${line(10 + Math.floor(rnd() * 290))}`; out.push({ kind: "output", text: l }); chars += l.length; }
  }
  return out;
}

// A wrap's pieces as [row they came from, where in its text they start].
const placed = (w) => w.shown.map((_r, k) => [rowOf(w, k), w.at[k]]);

// What a row costs in a part: the characters it cut itself (none when lent), and ROW_COST
// for each row it shows.
function units(job, before) { return job.cutChars - before.cutChars + ROW_COST * (job.shown.length - before.shown); }

// Cut a part at a time, a wrap is the same as cut at once, and a part stops once it spent its
// budget: the characters it read and the rows it made never go past it by more than its last
// row costs. At 120 px a row of output is many rows shown, which count too. Its own budget
// (SLICE, no budget given) holds the same way, and leaves a full log in more than 30 parts: a
// part is a small share of the log, whatever the machine (the speed below is measured).
{
  const log = fullLog();
  for (const budget of [4000, undefined]) for (const w of [1200, 400, 120, 0]) {
    const limit = budget ?? SLICE, what = `budget ${limit}, width ${w}`;
    const whole = wrapRows(log, w), job = wrapJob(log, w);
    let parts = 0, done = false;
    while (!done) {
      const before = { cutChars: job.cutChars, shown: job.shown.length }, first = job.next;
      done = wrapSome(job, budget);
      parts++;
      const spent = units(job, before);
      assert.equal(job.spent, spent, `${what}, part ${parts}: what it says it spent`);
      const lastUnits = job.next > first ? String(log[job.next - 1].text).length + ROW_COST * (job.shown.length - job.from.indexOf(job.next - 1)) : 0;
      assert.ok(spent - lastUnits < limit, `${what}, part ${parts}: ${spent} spent, the last row ${lastUnits}`);
      if (!done) assert.ok(spent >= limit, `${what}, part ${parts}: stops only at its budget (${spent})`);
    }
    assert.ok(parts > (budget ? 100 : 30), `${what}: ${parts} parts`);
    assert.deepEqual([job.shown, job.from, job.at], [whole.rows, whole.from, whole.at], what);
  }
  const none = wrapJob([], 400);
  assert.equal(none.done, true);
  assert.equal(wrapSome(none), true);
}

// A read again cuts only its new rows: an earlier wrap of the same width whose rows begin as
// these do gives its pieces, done or under way. One of another width, or of a log trimmed at
// its start or shown whole after a Clear All, gives none.
{
  const log = fullLog();
  const again = (rows) => rows.map((r) => ({ ...r }));
  const added = [{ kind: "command", id: "new", at: 1, root: "/work/herdr-git", on: null, text: "git commit -m 'a new one'" }, { kind: "output", text: "y".repeat(500) }];
  const done = wrapJob(log, 400);
  wrapSome(done, Infinity);
  const next = again(log).concat(added), job = wrapJob(next, 400, done);
  wrapSome(job, Infinity);
  assert.equal(job.cutChars, added.reduce((n, r) => n + r.text.length, 0), "only the new records are cut");
  assert.ok(job.shown.slice(0, done.shown.length).every((r, k) => r === done.shown[k]), "the pieces before are the same");
  const whole = wrapRows(next, 400);
  assert.deepEqual([job.shown, job.from, job.at], [whole.rows, whole.from, whole.at], "the same as cut anew");
  // Given while under way: what the first cut had reached is not cut again.
  const half = wrapJob(log, 400);
  for (let n = 0; n < 40; n++) wrapSome(half, 4000);
  const reached = half.cutChars, later = wrapJob(again(log), 400, null, half);
  wrapSome(later, Infinity);
  assert.ok(reached > 0 && later.cutChars === done.cutChars - reached, `${later.cutChars} cut of ${done.cutChars}, ${reached} given`);
  assert.deepEqual([later.shown, later.from, later.at], [done.shown, done.from, done.at]);
  const whole400 = done.cutChars;
  const other = wrapJob(again(log), 1200, done);
  wrapSome(other, Infinity);
  assert.equal(other.next, log.length);
  assert.equal(other.cutChars, whole400, "another width gives nothing: every row is cut");
  // A full log loses its oldest records as new ones come: what is left is given, moved up.
  const cmds = log.flatMap((r, i) => (r.kind === "command" ? [i] : []));
  const trimmed = [{ kind: "day", at: log[cmds[3]].at }, ...again(log.slice(cmds[3]))].concat(added);
  const moved = wrapJob(trimmed, 400, done);
  assert.ok(moved.next > 1, "given what is left");
  wrapSome(moved, Infinity);
  assert.equal(moved.cutChars, added.reduce((n, r) => n + r.text.length, 0), "only the new records are cut");
  const anew = wrapRows(trimmed, 400);
  assert.deepEqual([moved.shown, placed(moved)], [anew.rows, placed({ ...anew, shown: anew.rows })], "the same as cut anew");
  assert.equal(pieceAt(moved, 40, 0), pieceAt({ ...anew, shown: anew.rows }, 40, 0), "a row is found where it moved to");
  const shownAgain = log.slice(45), cut45 = wrapJob(shownAgain, 400);
  wrapSome(cut45, Infinity);
  assert.equal(wrapJob(again(log), 400, cut45).next, 0, "shown whole after a Clear All: nothing given");
}

// A log edited by hand keeps its records' ids: a line with a token taken out reads otherwise,
// and nothing cut of the old text is given.
{
  const log = fullLog();
  const done = wrapJob(log, 400);
  wrapSome(done, Infinity);
  const i = log.findIndex((r, k) => k > 40 && r.kind === "output" && String(r.text).length > 100);
  const edited = log.map((r, k) => (k === i ? { ...r, text: r.text.slice(0, 20) } : { ...r }));
  const job = wrapJob(edited, 400, done);
  wrapSome(job, Infinity);
  const anew = wrapRows(edited, 400);
  assert.deepEqual([job.shown.map((r) => r.text), placed(job)], [anew.rows.map((r) => r.text), placed({ ...anew, shown: anew.rows })], "the same as cut anew");
}

// Given the pieces before, a cut keeps no column counts for the places they had: a log whose
// records come and go, each of another repository, keeps them few.
{
  const rec = (k) => [{ kind: "command", id: `p${k}`, at: k, root: `/work/repo-${k}`, on: null, text: `git push origin topic-${k} ${"x".repeat(80)}` }, { kind: "output", text: "y".repeat(300) }];
  let prev = null;
  for (let k = 0; k < 100; k++) {
    const job = wrapJob([...rec(k), ...rec(k + 1)], 400, prev);
    wrapSome(job, Infinity);
    if (prev) assert.equal(job.cutChars, rec(k + 1).reduce((n, r) => n + r.text.length, 0), `read ${k}: only the new record cut`);
    prev = job;
  }
  assert.ok(prev.byPlace.size <= 2, `${prev.byPlace.size} places kept`);
}

// A row's place by its record: the command at or before it and how far after; found again in
// a read that lost the records before it, and not at all once its own record is gone.
{
  const day = { kind: "day", at: 0 }, a = { kind: "command", id: "a", text: "x" }, b = { kind: "command", id: "b", text: "y" };
  const rows = [day, a, { kind: "output", text: "1" }, b, { kind: "output", text: "2" }];
  assert.deepEqual(recordAt(rows, 0), [null, 0]);
  assert.deepEqual(recordAt(rows, 2), ["a", 1]);
  assert.deepEqual(recordAt(rows, 4), ["b", 1]);
  const later = [day, b, { kind: "output", text: "2" }];
  assert.equal(rowAtRecord(later, ["b", 1]), 2);
  assert.equal(rowAtRecord(later, ["a", 1]), -1);
  assert.equal(rowAtRecord(later, [null, 0]), 0);
}

// A turn cuts parts until TURN ms have passed, one part at least, and says when it is done.
{
  const log = fullLog();
  let clock = 0;
  const now = () => (clock += 3);
  const job = wrapJob(log, 400), twin = wrapJob(log, 400);
  assert.equal(wrapTurn(job, now), false);
  for (let n = 0; n < 3; n++) wrapSome(twin);
  assert.equal(job.next, twin.next, "3 ms a part: three parts reach 9 ms, past TURN");
  assert.equal(TURN, 8);
  const slow = wrapJob(log, 400), one = wrapJob(log, 400);
  wrapTurn(slow, () => (clock += 100));
  wrapSome(one);
  assert.equal(slow.next, one.next, "a part longer than a turn: still one part");
  const short = wrapJob(log.slice(0, 20), 400);
  assert.equal(wrapTurn(short, now), true, "a short log lands in its first turn");
}

// However narrow the list, an output row keeps some columns; a command's text keeps them
// under its time and place.
assert.equal(outputColumns(0), 8);
assert.equal(commandColumns(cmd, 0), null);

// ---- speed

// A turn of parts runs in one timer turn of the app, which draws nothing meanwhile. Measured
// without the JIT on a full log, as a ratio to a plain loop of 2,000,000 steps measured in the
// same run, as diff-syntax.test.mjs does for the Diff tab's paint: the app's engine took
// 100–120 ms for that loop, and a median part is aimed at a twentieth of it, near 5 ms there.
// The loop and the cut, which makes many small strings and objects, don't keep one ratio across
// machines: a median part has measured from 0.4 to 1.0 of that twentieth, so it is held to a
// tenth. Five rounds each measure the loop and every width's parts; the fastest loop and each
// width's fastest median part are compared, as other work on the machine slows a round at
// random, the loop more often, being one long stretch. The longest part isn't held, for the
// same reason.
// What bounds a part's size is its budget, checked above; this catches a part that got slow
// many times over (with no budget a part is the whole log, 39 to 106 parts' worth). A read
// again at the cap (the oldest record gone, one new), given the pieces before, is printed: it
// should land in one turn. The measure always runs in node --jitless; without node on the
// PATH, or with a "node" that is bun, it prints a skip line instead.
{
  const code = `
    import { wrapJob, wrapSome, SLICE } from ${JSON.stringify(pathToFileURL(join(here, "console-wrap.js")).href)};
    ${fullLog.toString()}
    const log = fullLog();
    const median = (xs) => xs.slice().sort((a, b) => a - b)[xs.length >> 1];
    const best = new Map();
    let loop = Infinity;
    for (let round = 0; round < 5; round++) {
      const t = performance.now();
      let s = 0;
      for (let i = 0; i < 2000000; i++) s += i;
      loop = Math.min(loop, performance.now() - t);
      for (const width of [1200, 400, 120]) {
        const parts = [], job = wrapJob(log, width), t0 = performance.now();
        for (let done = false; !done;) { const t1 = performance.now(); done = wrapSome(job); parts.push(performance.now() - t1); }
        const c = { width, total: performance.now() - t0, median: median(parts), worst: Math.max(...parts), parts: parts.length };
        if (!(best.get(width)?.median <= c.median)) best.set(width, c);
      }
    }
    const out = { loop, bun: typeof Bun !== "undefined", cases: [] };
    for (const c of best.values()) {
      const width = c.width, done = wrapJob(log, width);
      wrapSome(done, Infinity);
      // At the cap: the oldest record goes as a new one comes.
      const second = log.findIndex((r, i) => i > 0 && r.kind === "command");
      const next = [{ kind: "day", at: log[second].at }, ...log.slice(second).map((r) => ({ ...r }))].concat([{ kind: "command", id: "new", at: 1, root: "/work/herdr-git", on: null, text: "git commit" }, { kind: "output", text: "a new line ".repeat(20) }]);
      const t2 = performance.now(), again = wrapJob(next, width, done);
      wrapSome(again, Infinity);
      out.cases.push({ ...c, again: performance.now() - t2 });
    }
    console.log(JSON.stringify(out));`;
  const node = process.versions.bun ? "node" : process.execPath;
  let measured;
  try {
    measured = execFileSync(node, ["--jitless", "--input-type=module", "-e", code], { encoding: "utf8" });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    console.log("skip: cutting without the JIT needs node on the PATH");
  }
  const result = measured && JSON.parse(measured);
  if (result?.bun) console.log("skip: cutting without the JIT needs node, and node on the PATH is bun");
  else if (result) {
    for (const c of result.cases) {
      console.log(`cutting without the JIT, width ${c.width} (${c.parts} parts of ${SLICE}): ${c.total.toFixed(1)} ms, a part ${c.median.toFixed(2)} ms (worst ${c.worst.toFixed(2)}), read again ${c.again.toFixed(1)} ms, the loop ${result.loop.toFixed(1)} ms (${(20 * c.median / result.loop).toFixed(2)} of a twentieth), the fastest of 5 rounds`);
      assert.ok(c.median <= result.loop / 10, `width ${c.width}: a part took ${c.median} ms, the loop ${result.loop} ms`);
    }
  }
}

console.log("console-wrap: ok");
