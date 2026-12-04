// What the Files panel shows and where its keys go, worked out from what files-data.js
// read. Pure: no git, no herdr, so node tests every decision and the screen only draws.
//
//   markLookup(marks) → { mark(path), dot(folder) }
//   rankSearch(files, query, { limit }) → { items: [{ path, name, dir }], limited }
//   visibleRows(entries, open, failed) → [{ path, name, folder, depth, open, loading? }]
//   keepPressed(read, now, open) → Map of folder path → readFolder's result
//   moveKey(rows, current, key) → { current, expand, collapse, open }
//   pressOf(row, press) → "toggle" | "popup" | "beside" | null
//   rowMenu({ folder, diff, beside, reveal }) → [{ key, value, rule? }]
//
// Paths are from the tree's root and use "/".

// The folders a path sits in, nearest first: "a/b/c" → ["a/b", "a"].
function ancestors(path) {
  const out = [];
  for (let at = path.lastIndexOf("/"); at > 0; at = path.lastIndexOf("/", at - 1)) out.push(path.slice(0, at));
  return out;
}

// markLookup: what a row shows, from readMarks' marks.
//   mark(path) → "modified" | "added" | "deleted" | "conflict" | "ignored" | null. A path
//   inside an ignored folder is "ignored", inside an untracked folder "added" (the nearest
//   such folder decides). A folder's own mark is that of the whole folder, if git gave one.
//   The key "" marks every path: the tree's root is inside such a folder.
//   dot(folder) → true when a changed file sits anywhere below it. Ignored files don't
//   count; deleted ones do.
//   Build it once per read: it indexes every mark.
export function markLookup(marks) {
  const changed = new Set();
  for (const [key, mark] of Object.entries(marks)) {
    if (mark === "ignored" || !key) continue;
    const path = key.endsWith("/") ? key.slice(0, -1) : key;
    if (key.endsWith("/")) changed.add(path);
    for (const folder of ancestors(path)) changed.add(folder);
  }
  const wide = (path) => {
    for (const folder of ancestors(path)) if (marks[`${folder}/`]) return marks[`${folder}/`];
    return marks[""] ?? null;
  };
  const mark = (path) => marks[path] ?? marks[`${path}/`] ?? wide(path);
  // A folder inside an untracked folder holds only new files, unless it is itself ignored.
  const dot = (folder) => changed.has(folder) || (mark(folder) ?? "ignored") !== "ignored";
  return { mark, dot };
}

export const SEARCH_SHOWN = 200;

// Case-insensitive first, then the raw compare, so the order is the same on every run.
function byPath(a, b) {
  const la = a.toLowerCase(), lb = b.toLowerCase();
  if (la !== lb) return la < lb ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

// rankSearch: the search box's results.
//   files: readSearchList's paths. query: what was typed; trimmed, and empty means no
//   results (the tree shows again).
//   → { items: [{ path, name, dir }], limited }. A file is in when the query is part of
//   its path, any case. Files whose name holds the query come first, then those that
//   match only through their folders; each group by path. At most `limit`
//   (SEARCH_SHOWN); limited says more matched. dir is the folder part ("" at the root).
export function rankSearch(files, query, { limit = SEARCH_SHOWN } = {}) {
  const q = query.trim().toLowerCase();
  if (!q) return { items: [], limited: false };
  const named = [], pathed = [];
  for (const path of files) {
    const lower = path.toLowerCase();
    if (!lower.includes(q)) continue;
    const at = path.lastIndexOf("/");
    (lower.slice(at + 1).includes(q) ? named : pathed).push(path);
  }
  const ranked = [...named.sort(byPath), ...pathed.sort(byPath)];
  const items = ranked.slice(0, Math.max(limit, 0)).map((path) => {
    const at = path.lastIndexOf("/");
    return { path, name: path.slice(at + 1), dir: at < 0 ? "" : path.slice(0, at) };
  });
  return { items, limited: ranked.length > items.length };
}

// Nesting deeper than this isn't drawn: a link back to a parent folder would otherwise
// open forever as someone keeps expanding it.
const MAX_DEPTH = 40;

// visibleRows: the tree as rows, top to bottom.
//   entries: Map of folder path ("" for the root) → readFolder's entries. open: Set of
//   folder paths shown open. failed: Set of open folders whose last read failed or found
//   them gone. A folder is drawn open only when it and every folder above it are open.
//   An open folder with no entries yet and not failed has one "reading" row under it:
//   { path: "<folder>/", name: "", folder: false, depth, open: false, loading: true }
//   (no real row's path ends in "/"). A failed folder has nothing under it.
//   → [{ path, name, folder, depth, open, loading? }]
export function visibleRows(entries, open, failed = new Set()) {
  const out = [];
  walkOpen("", 0, out, entries, open, failed);
  return out;
}

// Appends the rows of folder `prefix` and of the open folders under it to `out`. A
// function of the module, handed what it needs: a closure inside visibleRows that called
// itself would hold itself, and with it the rows and every folder's entries, in a cycle,
// and the app's JS engine frees no cycles.
function walkOpen(prefix, depth, out, entries, open, failed) {
  if (depth > MAX_DEPTH) return;
  for (const entry of entries.get(prefix) ?? []) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    const isOpen = entry.dir && open.has(path);
    out.push({ path, name: entry.name, folder: entry.dir, depth, open: isOpen });
    if (!isOpen) continue;
    if (entries.has(path)) walkOpen(path, depth + 1, out, entries, open, failed);
    else if (!failed.has(path) && depth < MAX_DEPTH) out.push({ path: `${path}/`, name: "", folder: false, depth: depth + 1, open: false, loading: true });
  }
}

// keepPressed: what a finished refresh leaves, per folder.
//   read: Map of folder path → readFolder's result, for the folders the refresh read.
//   now: Map of folder path → readFolder's result the panel holds as the refresh ends;
//   a press may have read a folder into it while the refresh ran. open: the folders open
//   now.
//   → Map: the refresh's reads, plus what `now` has for folders the refresh didn't read,
//   keeping only open folders and the root (""), and only those whose every parent folder
//   is kept and read fine: below a failed folder nothing is shown, so an older read there
//   must not count toward the cut or the room left. Taken with no wait between it and
//   putting the result in place, so no press lands in between and is lost.
export function keepPressed(read, now, open) {
  const out = new Map();
  const kept = (path) => !path || open.has(path);
  for (const [path, folder] of read) if (kept(path)) out.set(path, folder);
  for (const [path, folder] of now) if (!read.has(path) && kept(path)) out.set(path, folder);
  for (const path of out.keys()) if (!parentsRead(out, path)) out.delete(path);
  return out;
}

// parentsRead: every folder above `path` (the root included) is in `folders` and read fine.
function parentsRead(folders, path) {
  if (!path) return true;
  const parent = path.slice(0, Math.max(0, path.lastIndexOf("/")));
  return folders.get(parent)?.ok === true && parentsRead(folders, parent);
}

// pressLands: whether a press's read of `path`, arriving now, goes into `folders` (the
//   panel's Map of folder path → readFolder's result) with `open` the folders open now.
//   → true only while `path` is open and every folder above it is read fine: a refresh
//   that ended while the press read may have failed a folder above it (or the root), and
//   a read put there would count toward the cut and the room left without being shown.
export function pressLands(folders, open, path) {
  return open.has(path) && parentsRead(folders, path);
}

// failureKey: one folder read failure as a string, the same for the same folder failing
//   the same way. failure: { folder, error }, error being the reader's words or a note.
export function failureKey({ folder, error }) {
  return JSON.stringify([folder, error]);
}

// stripFailure: which folder read failure a refresh puts in the error strip.
//   failures: [{ folder, error }] the refresh met, in the order it read the folders.
//   closed: Set of failureKey()s whose strip was closed by hand.
//   → { show, closed }: the first failure not closed (or null), and `closed` less the
//   failures this refresh didn't meet. A folder left open without permission would
//   otherwise bring the strip back every 10 s; a failure that clears and comes back is
//   new news and shows again.
export function stripFailure(failures, closed) {
  const met = new Set(failures.map(failureKey));
  const still = new Set([...closed].filter((key) => met.has(key)));
  return { show: failures.find((f) => !still.has(failureKey(f))) ?? null, closed: still };
}

// pressFailure: the error strip after a folder unfolded by hand failed to read.
//   failure: { folder, error }. closed: as for stripFailure.
//   → { show, closed }: the failure, and `closed` without it (a new Set). Unfolding the
//   folder asks to see it again, so the refreshes after keep it until it is closed again.
export function pressFailure(failure, closed) {
  const key = failureKey(failure);
  return { show: failure, closed: new Set([...closed].filter((k) => k !== key)) };
}

// moveKey: what a key does in the tree or the search results.
//   rows: visibleRows' rows, or rankSearch's items (rows without `folder` are files).
//   current: the chosen row's path, or null. key: "up" | "down" | "left" | "right" | "enter".
//   → { current, expand, collapse, open }: the row to choose next, and the folder to
//   unfold, the folder to fold or the file to open in a File popup (null when none). Up and
//   down stop at the ends. Right unfolds a folded folder, or goes to an unfolded one's first
//   child. Left folds an unfolded folder, or goes to the parent folder; a row at the root
//   stays. Enter folds or unfolds a folder and opens a file. With no chosen row (or one no longer
//   shown) an arrow chooses the first row; another key changes nothing. "Reading" rows
//   (visibleRows) are passed over as if not there.
export function moveKey(shown, current, key) {
  const rows = shown.filter((r) => !r.loading);
  const result = (path, more = {}) => ({ current: path, expand: null, collapse: null, open: null, ...more });
  const at = rows.findIndex((r) => r.path === current);
  const arrow = key === "up" || key === "down" || key === "left" || key === "right";
  if (at < 0) return result(arrow && rows.length ? rows[0].path : null);
  const row = rows[at];
  if (key === "up") return result(rows[Math.max(0, at - 1)].path);
  if (key === "down") return result(rows[Math.min(rows.length - 1, at + 1)].path);
  if (key === "right") {
    if (!row.folder) return result(row.path);
    if (!row.open) return result(row.path, { expand: row.path });
    const next = rows[at + 1];
    return result(next && next.depth === row.depth + 1 ? next.path : row.path);
  }
  if (key === "left") {
    if (row.folder && row.open) return result(row.path, { collapse: row.path });
    const parent = row.path.slice(0, Math.max(0, row.path.lastIndexOf("/")));
    return result(parent && rows.some((r) => r.path === parent) ? parent : row.path);
  }
  if (key === "enter") {
    if (!row.folder) return result(row.path, { open: row.path });
    return result(row.path, row.open ? { collapse: row.path } : { expand: row.path });
  }
  return result(row.path);
}

// pressOf: what a press on a tree row or a search result does.
//   row: visibleRows' row or rankSearch's item (no `folder`: a file). press: the click's
//   { click_count, modifiers }. platform: the window's (window().platform: "macos",
//   "windows", "linux"; anything else is taken for macOS). popupOpen: a File popup this panel
//   opened is open.
//   → "toggle" (a folder folds or unfolds, the key held or not), "popup" (a file opens in a
//   File popup), "beside" (a file with the open-beside key held opens editable beside the
//   focused pane), or null: a "reading" row, or a file's second press of a double-click
//   while the popup the first press opened is open (it neither opens a second popup nor
//   closes the first). With no popup open the second press opens: the first one went to
//   Herdr closing another popup, and opened nothing.
//   The open-beside key is Cmd on macOS and Ctrl elsewhere: `modifiers.platform` is the
//   Windows or Super key there.
export function pressOf(row, press, { platform = null, popupOpen = false } = {}) {
  if (!row || row.loading) return null;
  if (row.folder) return "toggle";
  if ((press?.click_count ?? 1) > 1 && popupOpen) return null;
  const held = platform === "windows" || platform === "linux" ? press?.modifiers?.control : press?.modifiers?.platform;
  return held ? "beside" : "popup";
}

// The letter a row shows for each git mark (Files panel), and the marks Show Diff opens: an
// ignored file has nothing to compare.
export const LETTER = { modified: "M", added: "A", deleted: "D", conflict: "U" };

// diffTarget({ repoRoot, prefix, on, path, mark }) → the Diff tab a file with a git mark opens
// (the working file against HEAD, as the Commit panel opens it: view-diff.js openDiff's
// argument), or null. repoRoot: the repository's root (null: not in one). prefix: the Files
// root's path from it, with a trailing "/". path: the file's from the Files root. mark:
// readMarks' (files-data.js).
export function diffTarget({ repoRoot, prefix = "", on = null, path, mark }) {
  if (!repoRoot || !LETTER[mark]) return null;
  return { root: repoRoot, on, path: `${prefix}${path}`, status: mark };
}

// rowMenu: the items of a tree row's or a search result's menu, in order.
//   folder: the row is a folder. diff: the file has a git mark Show Diff can show.
//   beside: a pane has the focus to open beside (diff-popup.js anchorPane). reveal: Finder
//   can show the file (a macOS window, a space on this computer).
//   → [{ key, value, rule? }]: key the label's message key, value what a pick returns, rule
//   a line above the item. A file: Open Beside (only with a pane to open beside, as a popup
//   shows Keep Beside), Open in New Tab, Show Diff; then, for any row, Copy Path, Copy
//   Relative Path and Reveal in Finder.
export function rowMenu({ folder = false, diff = false, beside = false, reveal = false } = {}) {
  const items = [];
  if (!folder) {
    if (beside) items.push({ key: "files.openBeside", value: "beside" });
    items.push({ key: "files.openInNewTab", value: "tab" });
    if (diff) items.push({ key: "files.showDiff", value: "diff" });
  }
  items.push({ key: "files.copyPath", value: "path", rule: true });
  items.push({ key: "files.copyRelativePath", value: "relative" });
  if (reveal) items.push({ key: "files.revealInFinder", value: "reveal" });
  return items;
}
