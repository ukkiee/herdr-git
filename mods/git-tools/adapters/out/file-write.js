// Writing the File tab's file, on this computer or on the space's machine. Takes Herdr's
// calls as an argument (`host`: { exec, readTextFile, writeTextFile, appHome }) instead of
// importing "herdr", so node tests it with real files, a real `sh` and a stand-in `hc`.
// What an outcome means for the edits is file-edit.js's (savedAs).
//
//   writeFile(host, path, text, expected, { on }) → Promise of { saved: true },
//     { saved: false, disk } (the file no longer held `expected`: disk is its text now, null
//     when gone; nothing written) or { saved: false, failure: { reason, detail } }. Never
//     rejects.
//   refusalOf(message) → why a write wrote nothing: "large", "permission", "machine",
//     "unreachable" or "other".
//   saveLock(host, { on, platform }) → Promise of null, or why files there can't be saved:
//     "window" (this window is Windows: no `sh` here to hand a remote save to hc) or
//     "machine" (that machine has no `sh`: a Windows host).
//
// This computer's write is writeTextFile, which compares and writes in one step. Another
// machine's: writeTextFile has no `on`, so the file is read there just before, compared, and
// written by `hc file write --on`, which takes the text on stdin (exec has none, and an
// argument that long is refused). A change there in the moment between the read and the
// write is not seen.
import { APP_FOLDER } from "./mod-name.js";

// The folder, in git-tools' own folder of the app home (app-files.js), of the copies a
// remote save hands to hc: readable by the user alone, each copy removed once its write
// ends, and any a quit in the middle left behind removed by the next remote save after 10
// minutes.
export const SAVES = `${APP_FOLDER}/remote-saves`;

// Run here as `sh -c SAVES_FOLDER sh <folder>`.
const SAVES_FOLDER = 'umask 077; mkdir -p "$1" && chmod 700 "$1" && find "$1" -type f -mmin +10 -delete';
// Run there as `sh -c NOT_WRITABLE sh <path>`: exits 0 when the file is there and can't be
// written. hc file write would replace it anyway (it writes a new file in its place).
const NOT_WRITABLE = 'test -e "$1" && ! test -w "$1"';
// Run here as `sh -c REMOTE_WRITE sh <machine> <path> <copy>`. hc may not be on the PATH
// Herdr's exec gets; its installer puts it in ~/.local/bin.
const REMOTE_WRITE = 'hc=$(command -v hc) || hc="$HOME/.local/bin/hc"; exec "$hc" file write --on "$1" "$2" < "$3"';

// refusalOf(message) → why a write wrote nothing, from Herdr's or hc's words: "large" (over
// writeTextFile's 1 MiB), "permission" (the file or its folder can't be written: Rust's
// io error numbers 1, 13, 30 or their words), "machine" (no `sh` to run on that machine: a
// Windows host), "unreachable", or "other".
export function refusalOf(message) {
  const m = String(message ?? "");
  if (/exceeds 1 MiB/.test(m)) return "large";
  if (/\(os error (?:1|13|30)\)|permission denied|operation not permitted|read-only file system/i.test(m)) return "permission";
  if (/cannot start sh\b/.test(m)) return "machine";
  if (/unreachable/i.test(m)) return "unreachable";
  return "other";
}

// Herdr's own words, without the "`herdr.<api>`: " it puts in front of every API error.
const words = (error) => String(error?.message ?? error ?? "").replace(/^`herdr\.[\w.]+`: /, "");

const failure = (detail) => ({ saved: false, failure: { reason: refusalOf(detail), detail } });

// What a failed exec said: hc's JSON error ({ error: { message } }) when it gave one, else
// the shell's words.
function execWords(answer) {
  const said = String(answer?.stderr ?? "").trim();
  try {
    const message = JSON.parse(said)?.error?.message;
    if (typeof message === "string") return message;
  } catch {
    // Not hc's JSON: the shell's own words, as when hc can't start.
  }
  return said || String(answer?.stdout ?? "").trim() || `exit ${answer?.code}`;
}

export async function writeFile(host, path, text, expected, { on = null } = {}) {
  return on ? writeThere(host, path, text, expected, on) : writeHere(host, path, text, expected);
}

// writeTextFile refuses a stale `expected` with the same kind of words as any other refusal,
// and a file gone counts as changed: so after any refusal the file is read again, and only
// a disk that still holds `expected` makes it a failure of the write itself.
async function writeHere(host, path, text, expected) {
  let refused;
  try {
    await host.writeTextFile(path, text, expected);
    return { saved: true };
  } catch (error) {
    refused = words(error);
  }
  let disk;
  try {
    disk = await host.readTextFile(path);
  } catch {
    return failure(refused);
  }
  return disk === expected ? failure(refused) : { saved: false, disk };
}

async function writeThere(host, path, text, expected, on) {
  let disk;
  try {
    disk = await host.readTextFile(path, { on });
  } catch (error) {
    return failure(words(error));
  }
  if (disk !== expected) return { saved: false, disk };
  try {
    const locked = await host.exec("sh", ["-c", NOT_WRITABLE, "sh", path], { on });
    if (locked.code === 0) return { saved: false, failure: { reason: "permission", detail: "" } };
  } catch (error) {
    return failure(words(error));
  }
  const folder = `${host.appHome()}/${SAVES}`;
  const copy = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.txt`;
  let made = false;
  try {
    const ready = await host.exec("sh", ["-c", SAVES_FOLDER, "sh", folder]);
    if (ready.code !== 0) return failure(execWords(ready));
    await host.writeTextFile(copy, text, null);
    made = true;
    const answer = await host.exec("sh", ["-c", REMOTE_WRITE, "sh", on, path, copy]);
    return answer.code === 0 ? { saved: true } : failure(execWords(answer));
  } catch (error) {
    return failure(words(error));
  } finally {
    if (made) await host.exec("rm", ["-f", copy]).catch(() => {});
  }
}

export async function saveLock(host, { on = null, platform = null } = {}) {
  if (!on) return null;
  if (platform === "windows") return "window";
  try {
    await host.exec("sh", ["-c", "exit 0"], { on });
    return null;
  } catch (error) {
    // Out of reach now is no answer: the save says so when it is tried.
    return refusalOf(words(error)) === "machine" ? "machine" : null;
  }
}
