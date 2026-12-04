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
//     "unreachable" or "other". A save also fails as "unreadable": a file there it can't read.
//   saveLock(host, { on, platform }) → Promise of null, or why files there can't be saved:
//     "window" (this window is Windows: no `sh` here to hand a remote save to hc) or
//     "machine" (that machine has no `sh`: a Windows host).
//
// This computer's write is writeTextFile, which compares and writes in one step. Another
// machine's: writeTextFile has no `on`, so the file is read there just before, compared, and
// written by `hc file write --on`, which takes the text on stdin (exec has none, and an
// argument that long is refused). A change there in the moment between the read and the
// write is not seen.
//
// Both writes put a new file in the old one's place (Herdr writes a temporary file beside it
// and renames it over; hc likewise) and neither looks at the file's own permission: a file
// that can't be written is replaced all the same. So a save asks first (STATE), on this
// computer as there. Where no `sh` runs it can't ask, and a Windows rename over a read-only
// file is refused anyway.
import { APP_FOLDER } from "./mod-name.js";

// The folder, in git-tools' own folder of the app home (app-files.js), of the copies a
// remote save hands to hc: readable by the user alone, each copy removed once its write
// ends, and any a quit in the middle left behind removed by the next remote save after 10
// minutes.
export const SAVES = `${APP_FOLDER}/remote-saves`;

// Run here as `sh -c SAVES_FOLDER sh <folder>`.
const SAVES_FOLDER = 'umask 077; mkdir -p "$1" && chmod 700 "$1" && find "$1" -type f -mmin +10 -delete';
// Run where the file is as `sh -c STATE sh <path>`: exits 10 when nothing is there (a link to
// nothing is something), 11 when it can't be read, 12 when it can't be written, else 0.
const STATE = 'if [ -e "$1" ] || [ -L "$1" ]; then [ -r "$1" ] || exit 11; [ -w "$1" ] || exit 12; exit 0; fi; exit 10';
const STATES = { 0: "ok", 10: "absent", 11: "unreadable", 12: "locked" };
// Run here as `sh -c REMOTE_WRITE sh <machine> <path> <copy>`. hc may not be on the PATH
// Herdr's exec gets; its installer puts it in ~/.local/bin. The copy goes in the same shell:
// a File tab closed while hc runs never runs what follows its await.
const REMOTE_WRITE = 'hc=$(command -v hc) || hc="$HOME/.local/bin/hc"; "$hc" file write --on "$1" "$2" < "$3"; s=$?; rm -f "$3"; exit $s';

// refusalOf(message) → why a write wrote nothing, from Herdr's or hc's words: "large" (over
// writeTextFile's 1 MiB), "permission" (the file or its folder can't be written: Rust's
// io error numbers 1, 13, 30, Windows' 5, or their words), "machine" (no `sh` to run on that
// machine: a Windows host), "unreachable", or "other".
export function refusalOf(message) {
  const m = String(message ?? "");
  if (/exceeds 1 MiB/.test(m)) return "large";
  if (/\(os error (?:1|5|13|30)\)|permission denied|operation not permitted|read-only file system|access is denied/i.test(m)) return "permission";
  if (/cannot start sh\b/.test(m)) return "machine";
  if (/unreachable/i.test(m)) return "unreachable";
  return "other";
}

// Herdr's own words, without the "`herdr.<api>`: " it puts in front of every API error.
const words = (error) => String(error?.message ?? error ?? "").replace(/^`herdr\.[\w.]+`: /, "");

const failure = (detail) => ({ saved: false, failure: { reason: refusalOf(detail), detail } });
const refused = (reason) => ({ saved: false, failure: { reason, detail: "" } });

// stateOf(host, path, on) → Promise of "ok", "absent", "unreadable", "locked", or null when
// it can't be told (no `sh` there, or an answer STATE doesn't give); throws when the
// machine can't be reached.
async function stateOf(host, path, on) {
  let r;
  try {
    r = await host.exec("sh", ["-c", STATE, "sh", path], { on });
  } catch (error) {
    if (refusalOf(words(error)) === "machine") return null;
    throw error;
  }
  return STATES[r.code] ?? null;
}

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
  try {
    if (await stateOf(host, path, null) === "locked") return refused("permission");
  } catch {
    // No answer: writeTextFile still compares, and says what it can't do.
  }
  let said;
  try {
    await host.writeTextFile(path, text, expected);
    return { saved: true };
  } catch (error) {
    said = words(error);
  }
  let disk;
  try {
    disk = await host.readTextFile(path);
  } catch {
    return failure(said);
  }
  return disk === expected ? failure(said) : { saved: false, disk };
}

// Herdr's read from another machine is null for a file it can't read there as for no file:
// only STATE tells them apart, so a null is taken for gone only when nothing is there.
async function writeThere(host, path, text, expected, on) {
  let disk, state;
  try {
    disk = await host.readTextFile(path, { on });
    state = await stateOf(host, path, on);
  } catch (error) {
    return failure(words(error));
  }
  if (disk === null && state !== "absent") return refused(state === "locked" ? "permission" : "unreadable");
  if (disk !== expected) return { saved: false, disk };
  if (state === "locked") return refused("permission");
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
