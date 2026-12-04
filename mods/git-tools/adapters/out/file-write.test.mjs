// node file-write.test.mjs: the File tab's save against real files, a real sh and a stand-in
// hc (no app). "Another machine" is this one: exec and readTextFile ignore `on` here, and
// the stand-in hc writes where the real one would write there. The real hc can't run: the
// stand-in comes first on the PATH and HOME is a scratch folder.
import "../../../../tools/test-env.mjs";
import { execFile } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, renameSync, rmSync, chmodSync, statSync, existsSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { writeFile, saveLock, refusalOf, SAVES } from "./file-write.js";

const base = realpathSync(mkdtempSync(`${tmpdir()}/git-tools-save-`));
const home = `${base}/app-home`, bin = `${base}/bin`, failing = `${base}/bin-failing`, log = `${base}/hc.log`;
for (const dir of [home, bin, failing, `${base}/files`]) mkdirSync(dir, { recursive: true });
// hc file write --on <machine> <path>, the text on stdin: the shape view-file.js hands it.
writeFileSync(`${bin}/hc`, `#!/bin/sh\n[ "$1 $2 $3" = "file write --on" ] || exit 9\necho "$4 $5" >> "${log}"\ncat > "$5"\n`);
writeFileSync(`${failing}/hc`, '#!/bin/sh\necho \'{"error":{"kind":"machine_unreachable","message":"the machine is unreachable"}}\' >&2\nexit 1\n');
chmodSync(`${bin}/hc`, 0o755); chmodSync(`${failing}/hc`, 0o755);

// Same shape as herdr's exec: resolves with { code, stdout, stderr }, rejects when it can't start.
const execWith = (path) => (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
  execFile(cmd, args, { cwd, env: { ...process.env, PATH: `${path}:${process.env.PATH}`, HOME: base } }, (err, stdout, stderr) => {
    if (err && typeof err.code !== "number") return reject(err);
    resolve({ code: err ? err.code : 0, stdout, stderr });
  });
});
// Herdr's readTextFile: the text, or null when there is no file. From another machine (`on`)
// it is null for any file it can't read there too: Herdr reads it with `test -f` and `head`,
// and any exit but 0 is null.
const readTextFile = async (path, { on = null } = {}) => {
  try { return readFileSync(path, "utf8"); }
  catch (error) {
    if (error.code === "ENOENT" || on) return null;
    throw new Error(`\`herdr.readTextFile\`: ${error.message}`);
  }
};
// Herdr's writeTextFile: writes only over `expected` (null: no file), replacing the file with a
// new one, and refuses in Rust's words.
const writeTextFile = async (path, text, expected) => {
  if (await readTextFile(path) !== expected) throw new Error("`herdr.writeTextFile`: The file changed since it was read");
  try {
    writeFileSync(`${path}.new`, text);
    renameSync(`${path}.new`, path);
  } catch (error) {
    throw new Error(`\`herdr.writeTextFile\`: ${error.code === "EACCES" ? "Permission denied (os error 13)" : error.message}`);
  }
  return null;
};
const hostWith = (path = bin) => ({ exec: execWith(path), readTextFile, writeTextFile, appHome: () => home });
const host = hostWith();
const file = (name, text) => { const p = `${base}/files/${name}`; if (text !== null) writeFileSync(p, text); return p; };
const hcCalls = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").filter(Boolean) : []);
const copies = () => (existsSync(`${home}/${SAVES}`) ? readdirSync(`${home}/${SAVES}`) : []);
const root = typeof process.getuid === "function" && process.getuid() === 0;

// This computer: written over what was read; a changed or deleted file is reported with what
// the disk holds now and left as it is; a new file is made only when none is expected.
{
  let p = file("a.txt", "old\n");
  assert.deepEqual(await writeFile(host, p, "new\n", "old\n"), { saved: true });
  assert.equal(readFileSync(p, "utf8"), "new\n");
  p = file("b.txt", "theirs\n");
  assert.deepEqual(await writeFile(host, p, "mine\n", "old\n"), { saved: false, disk: "theirs\n" });
  assert.equal(readFileSync(p, "utf8"), "theirs\n");
  p = file("c.txt", null);
  assert.deepEqual(await writeFile(host, p, "mine\n", "old\n"), { saved: false, disk: null });
  assert.equal(existsSync(p), false, "a deleted file isn't made again by a plain save");
  assert.deepEqual(await writeFile(host, p, "again\n", null), { saved: true });
  assert.equal(readFileSync(p, "utf8"), "again\n");
}

// This computer, a folder that can't be written: a failure for permission, nothing written.
if (!root) {
  mkdirSync(`${base}/files/locked`);
  const p = `${base}/files/locked/d.txt`;
  writeFileSync(p, "old\n");
  chmodSync(`${base}/files/locked`, 0o555);
  const r = await writeFile(host, p, "new\n", "old\n");
  chmodSync(`${base}/files/locked`, 0o755);
  assert.equal(r.saved, false);
  assert.equal(r.failure.reason, "permission");
  assert.equal(readFileSync(p, "utf8"), "old\n");
}

// This computer, a file that can't be written: writeTextFile would replace it with a new
// writable-looking copy of its own permissions, so the save stops first and the file stays
// the same file.
if (!root) {
  const p = file("ro.txt", "old\n");
  chmodSync(p, 0o444);
  const inode = statSync(p).ino;
  const r = await writeFile(host, p, "new\n", "old\n");
  chmodSync(p, 0o644);
  assert.deepEqual(r, { saved: false, failure: { reason: "permission", detail: "" } });
  assert.equal(readFileSync(p, "utf8"), "old\n");
  assert.equal(statSync(p).ino, inode, "not replaced");
}

// Another machine: read there and compared, then handed to hc on stdin through a copy that is
// gone afterwards, in a folder only the user can read.
{
  const p = file("e.txt", "old\r\n");
  const text = "new \"quoted\" $HOME `x`\r\n".repeat(3);
  assert.deepEqual(await writeFile(host, p, text, "old\r\n", { on: "box" }), { saved: true });
  assert.equal(readFileSync(p, "utf8"), text, "the text went through byte for byte");
  assert.deepEqual(hcCalls(), [`box ${p}`]);
  assert.deepEqual(copies(), [], "the copy is removed");
  assert.equal(statSync(`${home}/${SAVES}`).mode & 0o777, 0o700);
}

// Another machine, the file changed there: nothing handed to hc, no copy made.
{
  rmSync(log, { force: true });
  const p = file("f.txt", "theirs\n");
  assert.deepEqual(await writeFile(host, p, "mine\n", "old\n", { on: "box" }), { saved: false, disk: "theirs\n" });
  assert.deepEqual(hcCalls(), []);
  assert.equal(readFileSync(p, "utf8"), "theirs\n");
}

// Another machine, a file there that can't be written: hc would replace it anyway, so the
// save stops first.
if (!root) {
  const p = file("g.txt", "old\n");
  chmodSync(p, 0o444);
  const r = await writeFile(host, p, "new\n", "old\n", { on: "box" });
  chmodSync(p, 0o644);
  assert.deepEqual(r, { saved: false, failure: { reason: "permission", detail: "" } });
  assert.deepEqual(hcCalls(), []);
  assert.equal(readFileSync(p, "utf8"), "old\n");
}

// Another machine, a file there that exists but can't be read: Herdr's read gives null as for
// no file, so neither a save that makes the file again nor a plain save may take it for gone.
if (!root) {
  rmSync(log, { force: true });
  const p = file("wo.txt", "theirs\n");
  chmodSync(p, 0o200);
  const again = await writeFile(host, p, "mine\n", null, { on: "box" });
  const plain = await writeFile(host, p, "mine\n", "old\n", { on: "box" });
  chmodSync(p, 0o644);
  assert.deepEqual(again, { saved: false, failure: { reason: "unreadable", detail: "" } });
  assert.deepEqual(plain, { saved: false, failure: { reason: "unreadable", detail: "" } });
  assert.deepEqual(hcCalls(), []);
  assert.equal(readFileSync(p, "utf8"), "theirs\n");
}

// Another machine, no file there and none expected: the save makes it.
{
  rmSync(log, { force: true });
  const p = file("new.txt", null);
  assert.deepEqual(await writeFile(host, p, "made\n", null, { on: "box" }), { saved: true });
  assert.equal(readFileSync(p, "utf8"), "made\n");
}

// Another machine, the copy goes with the write itself: a File tab closed while hc runs never
// runs the code after its await, so the shell that runs hc removes the copy.
{
  const unsweeping = { ...host, exec: (cmd, args, options) => (cmd === "rm" ? Promise.resolve({ code: 0, stdout: "", stderr: "" }) : host.exec(cmd, args, options)) };
  const p = file("k.txt", "old\n");
  assert.deepEqual(await writeFile(unsweeping, p, "new\n", "old\n", { on: "box" }), { saved: true });
  assert.deepEqual(copies(), []);
}

// Another machine, hc refuses: its own words, and the copy is still removed.
{
  const p = file("h.txt", "old\n");
  const r = await writeFile(hostWith(failing), p, "new\n", "old\n", { on: "box" });
  assert.deepEqual(r, { saved: false, failure: { reason: "unreachable", detail: "the machine is unreachable" } });
  assert.equal(readFileSync(p, "utf8"), "old\n");
  assert.deepEqual(copies(), []);
}

// Whether files there can be saved at all.
{
  assert.equal(await saveLock(host, { on: null, platform: "windows" }), null, "this computer: writeTextFile");
  assert.equal(await saveLock(host, { on: "box", platform: "macos" }), null);
  assert.equal(await saveLock(host, { on: "box", platform: "windows" }), "window");
  const refusing = (words) => ({ ...host, exec: async () => { throw new Error(words); } });
  assert.equal(await saveLock(refusing("`herdr.exec`: cannot start sh: program not found"), { on: "win", platform: "macos" }), "machine");
  assert.equal(await saveLock(refusing("`herdr.exec`: the machine is unreachable"), { on: "box", platform: "macos" }), null, "out of reach is no answer");
}

// Why a write wrote nothing, from the words Herdr, the OS and hc give.
{
  assert.equal(refusalOf("`herdr.writeTextFile`: Text file exceeds 1 MiB"), "large");
  assert.equal(refusalOf("`herdr.writeTextFile`: Permission denied (os error 13)"), "permission");
  assert.equal(refusalOf("Read-only file system (os error 30)"), "permission");
  assert.equal(refusalOf("Operation not permitted (os error 1)"), "permission");
  assert.equal(refusalOf("/w/a.txt: Permission denied"), "permission");
  assert.equal(refusalOf("Access is denied. (os error 5)"), "permission", "Windows");
  assert.equal(refusalOf("`herdr.exec`: cannot start sh: program not found"), "machine");
  assert.equal(refusalOf("the machine is unreachable"), "unreachable");
  assert.equal(refusalOf("disk full (os error 28)"), "other");
  assert.equal(refusalOf(undefined), "other");
}

rmSync(base, { recursive: true, force: true });
console.log("ok");
