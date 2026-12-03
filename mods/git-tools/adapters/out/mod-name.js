// The name Herdr knows this mod by: its folder under the app home's `mods/`. Herdr's gallery
// adds the mod under another name (git-tools-2) when `git-tools` is taken and changes the
// layout's `content.mod` to match, so whatever names this mod to Herdr goes by this name:
// the `mod` of openOverlay, tab.new and pane.split, the `mod` of the panes() and layout()
// nodes a screen looks for, and the paths image() and svg() take. So does what the mod keeps
// as its own in the app: its keys in Herdr's shared state and its folder in the app home,
// as Herdr keeps a mod's localStorage under `data/<mod>/`. What belongs to a repository
// (refs/git-tools/*, the scratch indexes, the write lock) stays under the shipped name: every
// installed copy of the mod works on the same repositories.
//
// Herdr has no call that tells a mod its own name, and `import.meta` is empty in a mod. An
// Error's stack names the file of the module it was made in, here
// `<app home>/mods/<name>/adapters/out/mod-name.js?v=<n>`, so the name is read from that once,
// when the module loads. No `herdr` import: bun tests it (mod-name.test.mjs).

const SHIPPED = "git-tools";
// This file's place in the mod folder. mod-name.test.mjs loads a copy of the mod under
// another name and fails when the file moves and this isn't changed with it.
const HERE = "/adapters/out/mod-name.js";

// modName(stack) → the name of the folder that holds this file in an Error's `stack`, or
// "git-tools" when no frame has its path. QuickJS writes a frame as
// `    at <anonymous> (<path>?v=1:16:21)`; a Windows path has `\`. The name is what
// follows the last "/" before this file's place (a name may hold spaces or brackets), or,
// for a path given without a folder, the last "(".
export function modName(stack) {
  const text = String(stack ?? "").replace(/\\/g, "/");
  const at = text.indexOf(HERE);
  if (at < 0) return SHIPPED;
  const before = text.slice(0, at);
  const cut = before.includes("/") ? before.lastIndexOf("/") : before.lastIndexOf("(");
  const name = before.slice(cut + 1);
  return name && name !== "." && name !== ".." && !name.includes("\n") ? name : SHIPPED;
}

export const MOD = modName(new Error().stack);

// Where image() and svg() find the mod's own files (paths from the app home).
export const ASSETS = `mods/${MOD}/`;

// The mod's folder in the app home (app-files.js): its console records, settings and
// staged merge results. Never the mod folder itself: a file saved there reloads every copy.
export const APP_FOLDER = MOD;

// sharedKey(key) → this mod's key `key` in Herdr's shared state: "<name>.<key>".
export const sharedKey = (key) => `${MOD}.${key}`;
