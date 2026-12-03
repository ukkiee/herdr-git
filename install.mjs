// Installs or updates git-tools in the Herdr app's home, builds the git-tools layout from
// the current main layout and shows it. Run it again after `git pull` and after every
// Herdr update (the layout is a copy: it doesn't follow Herdr's main by itself).
// Herdr's own main layout is never changed; cmd-shift-l moves to the next layout, main among them.
// Keys: adds the ones in keys.json unless they're already bound to something else.
//
//   node install.mjs    into $HERDR_APP_HOME, else ~/.config/herdr-app

import { dirname } from "node:path";
import { readMain, writeLayout, writeWhole, copyChanged, copyReport, MOD } from "./layout.mjs";

const text = (action) => (typeof action === "string" ? action : JSON.stringify(action));

// mergeKeys(keys, wanted, file) → { keys, changed, lines }
//   Adds the bindings of `wanted` ({ section: { key: action } }) to `keys`, the parsed
//   app-home keys.json, which holds every key, the defaults included. A key already bound
//   to the same action is skipped. A key taken in its section, or in a section that
//   section would shadow (`global`, `terminal`), stays the person's and gets a line
//   saying so. `lines` are for the person; `file` is named in them. Pure: `keys` is
//   returned changed as a copy, the arguments are not modified.
export function mergeKeys(keys, wanted, file) {
  const out = structuredClone(keys), lines = [];
  let changed = false;
  for (const [section, binds] of Object.entries(wanted)) {
    for (const [key, action] of Object.entries(binds)) {
      if (text(out[section]?.[key]) === text(action)) continue;
      const taken = [section, "global", "terminal"].find((s) => out[s]?.[key] !== undefined);
      if (taken) {
        lines.push(`${key} is already ${text(out[taken][key])} (${taken}): left as it is. Bind ${text(action)} to another key in ${file}.`);
        continue;
      }
      (out[section] ??= {})[key] = action;
      changed = true;
      lines.push(`${key} → ${text(action)} (${section})`);
    }
  }
  return { keys: out, changed, lines };
}

// addKeys(fs, file, wantedFile, log): merges the keys of `wantedFile` into `file` with
// `mergeKeys` and logs its lines. The file is rewritten only when a key was added, and then
// whole (`writeWhole`): a write that fails halfway (a full disk) leaves the person's
// keys.json as it was. Throws as fs and JSON.parse do.
export function addKeys(fs, file, wantedFile, log) {
  const r = mergeKeys(JSON.parse(fs.readFileSync(file, "utf8")), JSON.parse(fs.readFileSync(wantedFile, "utf8")), file);
  for (const line of r.lines) log(line);
  if (r.changed) writeWhole(fs, file, JSON.stringify(r.keys, null, 2) + "\n");
}

// realPath(fs, p) → `p` with every link in it resolved, the parts not made yet (or under a file)
//   kept as they are, so walking up from it passes the folders that really hold it.
function realPath(fs, p) {
  const real = fs.realpathSync.native ?? fs.realpathSync;
  const rest = [];
  for (let at = p; ; ) {
    try {
      return [real(at), ...rest].join("/");
    } catch (error) {
      const cut = at.lastIndexOf("/");
      if ((error.code !== "ENOENT" && error.code !== "ENOTDIR") || cut <= 0) throw error;
      rest.unshift(at.slice(cut + 1));
      at = at.slice(0, cut);
    }
  }
}

// folderId(fs, p) → the device and inode of the folder at `p`, links followed, or null when
//   there is none (nothing there, a file, or a path through a file). Other errors throw: a
//   check that can't look must not read as "no folder". Paths name one folder exactly when their ids match, whatever their letters:
//   a case-only difference, a link, or a second name the volume gives the same place
//   (/System/Volumes/Data/… on macOS). bigint, as a Windows file id can pass 2^53.
function folderId(fs, p) {
  try {
    const s = fs.statSync(p, { bigint: true });
    return s.isDirectory() ? `${s.dev}:${s.ino}` : null;
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
    throw error;
  }
}

// isWithin(fs, a, b) → whether folder `a` is folder `b` or sits inside it: `a` or a folder
//   above it, walked up as written, has b's id.
function isWithin(fs, a, b) {
  const id = folderId(fs, b);
  if (id === null) return false;
  for (let at = a; ; at = dirname(at)) {
    if (folderId(fs, at) === id) return true;
    if (dirname(at) === at) return false;
  }
}

// installPlace(fs, mod, source) → { refused } or {}: whether the mod in `source` may be copied
//   to `mod` (<home>/mods/git-tools). The copy deletes the modules `mod` has and `source`
//   doesn't, tests among them, so `mod` may not be a link, and the folder it is, links above
//   it resolved, may not be `source`, hold it or sit inside it (compared as folders, so no
//   other path to the same place hides it). Throws as fs does.
function installPlace(fs, mod, source) {
  let link = false;
  try {
    link = fs.lstatSync(mod).isSymbolicLink();
  } catch (error) {
    if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
  }
  if (link) {
    const to = fs.readlinkSync(mod);
    if (folderId(fs, mod) !== null && folderId(fs, mod) === folderId(fs, source)) {
      return { refused: `${mod} is a link to this repository's mod (${source}), so Herdr already runs the mod from there, and a copy onto it would delete its tests. To install a copy instead, remove the link ${mod} and run this again.` };
    }
    return { refused: `${mod} is a link to ${to}: installing would write through it and delete the modules there that this repository's mod doesn't have. Remove the link ${mod} and run this again.` };
  }
  const at = realPath(fs, mod), from = realPath(fs, source);
  if (isWithin(fs, at, from) || isWithin(fs, from, at)) {
    return { refused: `${mod} and this repository's mod (${source}) are the same folder or one holds the other, and a copy there would delete the repository's tests. Keep them apart: use an app home outside this clone, and keep the clone out of ${mod}.` };
  }
  return {};
}

// herdrApp(spawnSync) → herdr(args, output) → exit code: runs `herdr-app <args>`.
//   output "quiet" shows nothing, "errors" only its stderr, "shown" all of it, and "read"
//   shows its stderr and gives { code, out } instead, out being what it printed.
//   A herdr-app that can't be started counts as failing (127, as a shell has it).
export const herdrApp = (spawnSync) => (args, output) => {
  const read = output === "read";
  const stdio = output === "quiet" ? "ignore" : output === "errors" ? ["ignore", "ignore", "inherit"] : read ? ["ignore", "pipe", "inherit"] : "inherit";
  const r = spawnSync("herdr-app", args, { stdio, encoding: "utf8" });
  if (r.error && output !== "quiet") console.error(`Cannot run herdr-app: ${r.error.message}`);
  const code = r.error ? 127 : r.status ?? 1;
  return read ? { code, out: r.stdout ?? "" } : code;
};

// layoutRefusal({ fs, herdr, home }) → why Herdr didn't apply layouts/git-tools.json, or null.
//   Herdr loads the layout during layout.switch. When it can't, it says
//   "layouts/git-tools.json was not applied: <why>" among `herdr-app status`'s errors, from
//   the app home's layout.error, which it removes once a layout applies. Both are read:
//   status is the documented place, the file answers when status can't be read. A line
//   about another layout is left alone: it was there before.
export function layoutRefusal({ fs, herdr, home }) {
  const said = `layouts/${MOD}.json was not applied: `;
  let errors = [];
  const status = herdr(["status"], "read");
  if (status.code === 0) {
    try { errors = JSON.parse(status.out).errors ?? []; } catch { errors = []; }
  }
  try { errors = [...errors, fs.readFileSync(`${home}/layout.error`, "utf8")]; } catch { /* none: nothing refused */ }
  const line = errors.map((e) => String(e).replace(/\n$/, "")).find((e) => e.startsWith(said));
  return line === undefined ? null : line.slice(said.length);
}

// lookProblem(reason) → whether a "was not applied" reason is Herdr's note on the look
//   settings rather than a refusal of the layout. A switch reads the layout, then checks the
//   look (the person's settings.json and the theme it names) and writes what is wrong there
//   in the same form, the problems joined by "; ", over the layout's own line: the layout is
//   applied. Only a reason whose every part has one of those forms is a look note. A form
//   this doesn't know stays a refusal, so the install stops rather than claim a layout that
//   didn't apply. serde's "at line N column M" tail can't tell them apart: a broken theme
//   file's part ends with it too.
const LOOK = /^(theme "|themes\/|colors\.|minimum_contrast |font_weight(_bold)? |font_size )/;
export const lookProblem = (reason) => lookParts(reason)?.every((part) => LOOK.test(part)) ?? false;

// lookParts(reason) → the parts Herdr joined with "; ", or null when a quote isn't closed.
//   Herdr quotes a value as Rust's {:?} writes it (\" for a quote in it), so a "; " inside
//   quotes is the value's: colors.accent: "#000; #fff" is one part.
export function lookParts(reason) {
  const parts = [];
  let at = 0, quoted = false;
  for (let i = 0; i < reason.length; i++) {
    const c = reason[i];
    if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; }
    else if (c === '"') quoted = true;
    else if (reason.startsWith("; ", i)) { parts.push(reason.slice(at, i)); at = i + 2; i++; }
  }
  if (quoted) return null;
  parts.push(reason.slice(at));
  return parts;
}

// install({ fs, herdr, here, home, button, log, warn }) → exit code
//   here: this repository's folder. home: the Herdr app's home. herdr: `herdrApp` or a
//   stand-in. button: whether the layout gets the Git button (`toMainGit`). log and warn
//   print a line to stdout and stderr.
//   The first four steps only look: if one fails, nothing has been written.
export function install({ fs, herdr, here, home, button, log = console.log, warn = console.error }) {
  const main = `${home}/layouts/main.json`, out = `${home}/layouts/git-tools.json`;
  const isFile = (path) => { try { return fs.statSync(path).isFile(); } catch { return false; } };

  if (!isFile(main)) {
    log(`No ${main}: open Herdr once so it writes its layouts, then run this again. Nothing was changed.`);
    return 1;
  }
  // Check before writing anything: a main layout this wasn't built for stops here.
  const built = readMain(fs, main, { button });
  if (!built.ok) {
    warn(built.error);
    log("Nothing was changed.");
    return 1;
  }
  if (herdr(["status"], "quiet") !== 0) {
    log("Herdr isn't running (herdr-app status failed): open it, then run this again. Nothing was changed.");
    return 1;
  }

  const mod = `${home}/mods/${MOD}`, source = `${here}/mods/${MOD}`;
  let place;
  try { place = installPlace(fs, mod, source); }
  catch (e) { place = { refused: `Cannot check ${mod}: ${e.message}.` }; }
  if (place.refused) {
    warn(place.refused);
    log("Nothing was changed.");
    return 1;
  }

  // Only files that differ are written: Herdr reloads the mod each time a file in its
  // folder is saved, and the mod has thousands of files.
  try {
    fs.mkdirSync(mod, { recursive: true });
    log(copyReport(copyChanged(fs, source, mod)));
  } catch (e) {
    warn(`Cannot copy to ${mod}: ${e.message}. Files already there are whole.`);
    return 1;
  }
  const checked = herdr(["check", mod], "shown");
  if (checked !== 0) return checked;

  // The first time, let Herdr clone main so its clicks (sizes, theme pick) come along.
  // layout.clone refuses a name that exists, so after that the file is rebuilt in place:
  // layouts apply live, and a file edit wins over a click on the same field.
  if (!isFile(out)) {
    const cloned = herdr(["do", "layout.clone", JSON.stringify({ name: "main", as: MOD })], "errors");
    if (cloned !== 0) return cloned;
  }
  try { writeLayout(fs, built.layout, out); }
  catch (e) {
    warn(`Cannot write ${out}: ${e.message}. The old file is unchanged.`);
    return 1;
  }
  const switched = herdr(["do", "layout.switch", JSON.stringify({ name: MOD })], "errors");
  if (switched !== 0) return switched;
  const refused = layoutRefusal({ fs, herdr, home });
  if (refused !== null && !lookProblem(refused)) {
    log("Herdr refused the new layout:");
    log(refused);
    return 1;
  }
  log("Layout git-tools is shown. cmd-shift-l switches layouts; Herdr's main is unchanged.");
  if (refused !== null) {
    warn("Herdr says a look setting is wrong (this install adds none):");
    warn(refused);
    // A layout's own look wins over the person's, and this one is built from main's.
    warn("Look in Herdr's settings.json and the theme it names, and in the look settings of layouts/main.json (theme, colors, font_size…), which this layout copies.");
    warn("Fix it there. Until then that note would also hide a refusal of this layout: if the Git panel doesn't show, run this again once it's fixed.");
  }

  // keys.json holds every key, the defaults included, so it's only ever added to.
  const keys = `${home}/keys.json`;
  if (!isFile(keys)) {
    log(`No ${keys} yet: add the keys in keys.json by hand once Herdr has written one.`);
    return 0;
  }
  try { addKeys(fs, keys, `${here}/keys.json`, log); }
  catch (e) {
    warn(`Cannot add the keys to ${keys}: ${e.message}. It is unchanged.`);
    return 1;
  }
  return 0;
}

const invoked = typeof process !== "undefined" && process.argv[1] && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href;
if (invoked) {
  const fs = await import("node:fs");
  const { spawnSync } = await import("node:child_process");
  const { homedir } = await import("node:os");
  const { fileURLToPath } = await import("node:url");
  const here = fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "");
  const home = process.env.HERDR_APP_HOME || `${homedir()}/.config/herdr-app`;
  // Only on macOS: elsewhere the tab bar ends with the window's own buttons (minimize,
  // maximize, close), and a block right of it would sit outside them.
  process.exitCode = install({ fs, herdr: herdrApp(spawnSync), here, home, button: process.platform === "darwin" });
}
