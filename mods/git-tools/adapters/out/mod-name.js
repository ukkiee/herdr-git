// The name Herdr knows this mod by: its folder under the app home's `mods/`. Herdr's gallery
// adds the mod under another name (git-tools-2) when `git-tools` is taken and changes the
// layout's `content.mod` to match, so whatever names this mod to Herdr goes by this name:
// the `mod` of openOverlay, tab.new and pane.split, the `mod` of the panes() and layout()
// nodes a screen looks for, and the paths image() and svg() take. So does what the mod keeps
// as its own in the app, as Herdr keeps a mod's localStorage under `data/<mod>/`: its folder
// in the app home and most of its keys in Herdr's shared state. What belongs to a repository
// stays under the shipped name, since every installed copy of the mod works on the same
// repositories: refs/git-tools/*, the scratch indexes, and the shared keys of the write
// lock, of the record of which tab stands for which repository, and of the news that one
// changed (commonKey).
//
// Herdr has no call that tells a mod its own name, and `import.meta` is empty in a mod. An
// Error's stack names the file of the module it was made in, here
// `<app home>/mods/<name>/adapters/out/mod-name.js?v=<n>`, so the name is read from that once,
// when the module loads. The path has its links resolved: a mod folder that links to a
// folder of another name reads that folder's name, which Herdr doesn't know the mod by.
// No `herdr` import: bun tests it (mod-name.test.mjs).

// The name the mod ships under, and installs under unless the gallery finds it taken.
export const SHIPPED = "git-tools";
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

// appFolder(name) → the folder in the app home the mod installed as `name` keeps its files
// in: "git-tools", or under it for another name ("git-tools/installed-as/git-tools-2"). The
// app home's own folders (layouts, mods, …) are never taken: a mod installed as "layouts"
// would write its settings over a layout.
export const appFolder = (name) => (name === SHIPPED ? SHIPPED : `${SHIPPED}/installed-as/${name}`);

// The mod's folder in the app home (app-files.js): its console records, settings and
// staged merge results. Never the mod folder itself: a file saved there reloads every copy.
export const APP_FOLDER = appFolder(MOD);

// sharedKey(key) → this mod's key `key` in Herdr's shared state: "<name>.<key>".
export const sharedKey = (key) => `${MOD}.${key}`;

// commonKey(key) → the key `key` every installed copy of git-tools shares: "git-tools.<key>"
// whatever this one is installed as (the same as sharedKey under "git-tools").
export const commonKey = (key) => `${SHIPPED}.${key}`;
