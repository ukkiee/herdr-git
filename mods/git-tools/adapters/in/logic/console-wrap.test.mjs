// bun console-wrap.test.mjs: the console's soft wrap, cut by columns.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { wrapText, textColumns, wrapRows, wrapJob, wrapSome, SLICE, firstOf, place, outputColumns, commandColumns, COLUMN, PAD, INDENT, GAP } from "./console-wrap.js";

const here = dirname(fileURLToPath(import.meta.url));

// ---- columns

for (const narrow of ["a", "é", "─", "…", "\t"]) assert.equal(textColumns(narrow), 1, narrow);
for (const wide of ["한", "漢", "か", "Ａ", "😀", "𠀀", "ᄀ"]) assert.equal(textColumns(wide), 2, wide);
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

// An output line of 50 columns in a list whose output rows hold 20: three pieces.
const width = INDENT + PAD + 21 * COLUMN;
assert.equal(outputColumns(width), 20);
const cols = commandColumns(cmd, width);
assert.equal(cols, Math.max(8, Math.floor((width - 2 * PAD - 2 * GAP - (8 + 11) * COLUMN) / COLUMN) - 1), "what the time and place leave");
const narrow = wrapRows(rows, width);
const command = narrow.rows.filter((r) => r.kind === "command");
assert.ok(command.length > 1, "the command is cut");
assert.deepEqual(command.map((r) => r.more), command.map((_r, i) => i > 0), "only its first piece draws the time and place");
assert.ok(command.every((r) => r.id === "c1" && r.failed && textColumns(r.text) <= cols));
assert.deepEqual(narrow.rows.filter((r) => r.kind === "output").map((r) => r.text), ["short", "x".repeat(20), "x".repeat(20), "x".repeat(10)]);
assert.equal(narrow.rows[0], day);
assert.equal(narrow.rows.at(-1), exit);
assert.equal(narrow.from.length, narrow.rows.length);
assert.deepEqual(narrow.from.filter((i) => i === 3).length, 3);

// Where a row's first piece is, for keeping a row at the top across a change of width.
assert.equal(firstOf(narrow.from, 0), 0);
assert.equal(firstOf(narrow.from, 1), 1);
assert.equal(firstOf(narrow.from, 2), 1 + command.length);
assert.equal(firstOf(narrow.from, 4), narrow.rows.length - 1);
assert.equal(firstOf(narrow.from, 5), narrow.rows.length, "past the end: the count");

// ---- a part at a time

// A full log (512 KiB, the most the console keeps): commands, then output lines of 10 to 300
// characters, a quarter of them Korean, as git prints in a Korean locale.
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
    for (let n = 1 + Math.floor(rnd() * 40); n > 0; n--) { const l = line(10 + Math.floor(rnd() * 290)); out.push({ kind: "output", text: l }); chars += l.length; }
  }
  return out;
}

// Cut a part at a time, a wrap is the same as cut at once, and each part stops at its budget.
{
  const log = fullLog();
  for (const w of [1200, 400]) {
    const whole = wrapRows(log, w), job = wrapJob(log, w);
    let parts = 0;
    for (let at = job.next; !wrapSome(job, 4000); at = job.next) {
      parts++;
      const read = log.slice(at, job.next).reduce((n, r) => n + r.text.length + 16, 0);
      const last = log[job.next - 1];
      assert.ok(read >= 4000 && read - last.text.length - 16 < 4000, `part ${parts}: ${read} characters`);
    }
    assert.ok(parts > 100, `${parts} parts`);
    assert.deepEqual([job.shown, job.from], [whole.rows, whole.from], `width ${w}`);
  }
  const none = wrapJob([], 400);
  assert.equal(none.done, true);
  assert.equal(wrapSome(none), true);
}

// However narrow the list, a row keeps some columns.
assert.equal(outputColumns(0), 8);
assert.equal(commandColumns(cmd, 0), 8);

// ---- speed

// A part runs in one timer turn of the app, which draws nothing meanwhile. Measured without the
// JIT on a full log, as a ratio to a plain loop of 2,000,000 steps measured in the same run, as
// diff-syntax.test.mjs does for the Diff tab's paint: the app's engine took 100–120 ms for that
// loop, so a median part stays near 5 ms there and the longest near 10. The measure always runs in node --jitless;
// without node on the PATH, or with a "node" that is bun, it prints a skip line instead.
{
  const code = `
    import { wrapJob, wrapSome, SLICE } from ${JSON.stringify(pathToFileURL(join(here, "console-wrap.js")).href)};
    ${fullLog.toString()}
    const log = fullLog();
    const median = (xs) => xs.slice().sort((a, b) => a - b)[xs.length >> 1];
    const t = performance.now();
    let s = 0;
    for (let i = 0; i < 2000000; i++) s += i;
    const loop = performance.now() - t;
    const out = { loop, bun: typeof Bun !== "undefined", cases: [] };
    for (const width of [1200, 400]) {
      const parts = [];
      let total = Infinity;
      for (let round = 0; round < 3; round++) {
        const job = wrapJob(log, width), t0 = performance.now();
        for (let done = false; !done;) { const t1 = performance.now(); done = wrapSome(job); parts.push(performance.now() - t1); }
        total = Math.min(total, performance.now() - t0);
      }
      out.cases.push({ width, total, median: median(parts), worst: Math.max(...parts), parts: parts.length / 3 });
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
      console.log(`cutting without the JIT, width ${c.width} (${c.parts} parts of ${SLICE}): ${c.total.toFixed(1)} ms, a part ${c.median.toFixed(2)} ms (worst ${c.worst.toFixed(2)}), the loop ${result.loop.toFixed(1)} ms`);
      assert.ok(c.median <= result.loop / 20 && c.worst <= result.loop / 10, `width ${c.width}: a part took ${c.median} ms (worst ${c.worst}), the loop ${result.loop} ms`);
    }
  }
}

console.log("console-wrap: ok");
