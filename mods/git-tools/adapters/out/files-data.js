// What the Files panel reads from disk and git: a folder's entries, each path's git mark,
// and the list the search box looks through. Takes `exec` as an argument instead of
// importing "herdr", so node can test it against real folders and repositories.
// Every function returns a result and never throws. Nothing here writes under .git.
//
//   readFolder(exec, folder, { on, platform, limit, room })
//     → { ok, entries: [{ name, dir }], limited, gone, denied, err }
//   readMarks(exec, folder, { on })
//     → { ok, repo: { root, prefix } | null, marks: { [path]: mark }, err }
//   readSearchList(exec, folder, { on, platform, limit })
//     → { ok, repo: boolean, files: [path], limited, err }
//   roomFor(loaded, path, total) → the `room` to pass readFolder
//
// `on`: the space's machine, null for this computer. `platform`: the window's platform
// ("windows" reads folders with PowerShell on this computer). Paths in results are
// relative to `folder` and use "/". What the marks mean for a row (ignored under an
// ignored folder, a folder's dot) is files-tree.js's job.
import { makeGit } from "./git.js";
import { chunks, ASK_IN_C, outsideRepo } from "../../core/ports/git-port.js";

export const PER_FOLDER = 500;
export const TOTAL = 5000;
export const SEARCH_LIMIT = 20000;

// roomFor(loaded, path, total?) → how many entries the folder at `path` may hold: `total`
// (TOTAL) less what every other loaded folder holds. loaded: Map of folder path → entries.
// Pass it as readFolder's `room`.
export function roomFor(loaded, path, total = TOTAL) {
  let used = 0;
  for (const [folder, entries] of loaded) if (folder !== path) used += entries.length;
  return Math.max(0, total - used);
}

// Case-insensitive first so "README.md" sits among the r's; the raw compare after it keeps
// the order the same on every run.
function byName(a, b) {
  const la = a.toLowerCase(), lb = b.toLowerCase();
  if (la !== lb) return la < lb ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

// Prints "d\0name\0" or "f\0name\0" per entry and stops one past the limit, so a huge
// folder costs no more than the limit. `[ -d ]` follows links: a link to a folder is a
// folder, a dangling link is a file. Exit 3: the folder isn't there. Exit 4: it can't be
// listed or entered, which would otherwise read as an empty folder.
const LIST = '[ -d "$1" ] || exit 3; [ -r "$1" ] && [ -x "$1" ] || exit 4; n=0; for p in "$1"/* "$1"/.[!.]* "$1"/..?*; do [ -e "$p" ] || [ -L "$p" ] || continue; name=${p##*/}; [ "$name" = .git ] && continue; if [ -d "$p" ]; then kind=d; else kind=f; fi; printf "%s\\0%s\\0" "$kind" "$name"; n=$((n+1)); [ "$n" -gt "$2" ] && break; done; exit 0';

// PowerShell's single-quoted string doubles its quotes, and it reads the curly ones as
// quotes too.
const psQuote = (text) => "'" + text.replace(/['‘’‚‛]/g, "$&$&") + "'";

// Windows PowerShell otherwise writes in the console code page; exec decodes UTF-8.
// Links keep folder attributes even when dangling, so their target is checked. Other
// reparse points (OneDrive's folders) have no LinkType and are folders.
async function windowsFolder(exec, folder, on, count) {
  const command = "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); & { param($p) if (-not (Test-Path -LiteralPath $p -PathType Container)) { exit 3 }; @(Get-ChildItem -LiteralPath $p -Force -ErrorAction Stop | Where-Object Name -ne '.git' | Select-Object -First " + count + " | ForEach-Object { @{ name=$_.Name; dir=($_.PSIsContainer -and (-not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -or -not $_.LinkType -or ($_.Target -and [IO.Directory]::Exists(([IO.Path]::Combine([IO.Path]::GetDirectoryName($_.FullName), $_.Target[0])))))) } }) | ConvertTo-Json -Compress } " + psQuote(folder);
  const r = await exec("powershell", ["-NoProfile", "-Command", command], { on });
  if (r.code !== 0) return { code: r.code, err: (r.stderr ?? "").trim() };
  const parsed = JSON.parse(r.stdout || "[]");
  return { code: 0, entries: (Array.isArray(parsed) ? parsed : [parsed]).map((e) => ({ name: String(e.name), dir: Boolean(e.dir) })) };
}

async function shFolder(exec, folder, on, count) {
  const r = await exec("sh", ["-c", LIST, "files", folder, String(count - 1)], { on });
  if (r.code !== 0) return { code: r.code, err: (r.stderr ?? "").trim() };
  const fields = r.stdout.split("\0"), entries = [];
  for (let i = 0; i + 1 < fields.length; i += 2) entries.push({ name: fields[i + 1], dir: fields[i] === "d" });
  return { code: 0, entries };
}

// readFolder: one folder's entries, folders first and then by name, .git left out.
//   limit: entries kept from this folder (PER_FOLDER). room: entries the whole tree can
//   still take (TOTAL minus what other open folders hold; files-tree.js roomFor).
//   limited: the folder had more than min(limit, room). Which entries survive a cut is
//   the folder's own listing order, not the sorted order: the read stops early so a huge
//   folder stays cheap.
//   gone: the folder isn't there (deleted, or the root moved). denied: it is there but
//   can't be read (no permission; sh only). err: the reader's words, often empty.
//   A machine without `sh` (a Windows host over ssh) is read with PowerShell.
// Runs the sh reader, or the PowerShell one on a Windows window (this computer) and on a
// machine where sh can't start (a Windows host over ssh). → { code, err } | the reader's
// result; a throw becomes { code: -1, err }.
async function readWith(on, platform, unix, windows) {
  const why = (error) => String(error?.message ?? error);
  try {
    if (!on && platform === "windows") return await windows();
    try { return await unix(); }
    catch (error) {
      if (on && why(error).includes("cannot start sh: program not found")) return await windows();
      throw error;
    }
  } catch (error) { return { code: -1, err: why(error) }; }
}

export async function readFolder(exec, folder, { on = null, platform = null, limit = PER_FOLDER, room = TOTAL } = {}) {
  const keep = Math.max(0, Math.min(limit, room));
  const count = Math.max(limit, 0) + 1;
  const r = await readWith(on, platform, () => shFolder(exec, folder, on, count), () => windowsFolder(exec, folder, on, count));
  if (r.code !== 0) return { ok: false, entries: [], limited: false, gone: r.code === 3, denied: r.code === 4, err: r.err };
  const entries = r.entries.slice(0, keep).sort((a, b) => Number(b.dir) - Number(a.dir) || byName(a.name, b.name));
  return { ok: true, entries, limited: r.entries.length > keep, gone: false, denied: false, err: "" };
}

// The repository `folder` is in: { ok, repo: { root, prefix } | null, err }. prefix is the
// folder's path from root with a trailing "/" ("" at the root). Not being in a repository
// is ok with repo null; a git that can't run or answers otherwise is not ok.
async function repoOf(git, folder) {
  const r = await git.read(folder, ["rev-parse", "--show-toplevel", "--show-prefix"], { env: ASK_IN_C });
  if (r.ok) {
    const [root, prefix = ""] = r.out.split("\n");
    if (root) return { ok: true, repo: { root, prefix }, err: "" };
  }
  if (outsideRepo(r)) return { ok: true, repo: null, err: "" };
  return { ok: false, repo: null, err: r.err };
}

// One porcelain v2 entry's path: the text after `fields` space-separated fields (a path
// may itself hold spaces, so it can't be split off the end).
function pathAfter(entry, fields) {
  let at = 0;
  for (let i = 0; i < fields; i++) at = entry.indexOf(" ", at) + 1;
  return entry.slice(at);
}

// X is HEAD → index, Y is index → work tree; the same reading as the Commit panel.
function changeOf(xy) {
  if (xy.includes("A")) return "added";
  if (xy.includes("D")) return "deleted";
  return "modified";
}

// One entry of `git status --porcelain=v2 -z` → { path, mark } (the path from the repository's
// root; a whole untracked or ignored folder ends in "/"), or null for another kind of line.
function entryMark(entry) {
  const kind = entry[0];
  if (kind === "1") return { path: pathAfter(entry, 8), mark: changeOf(entry.slice(2, 4)) };
  if (kind === "u") return { path: pathAfter(entry, 10), mark: "conflict" };
  if (kind === "?") return { path: entry.slice(2), mark: "added" };
  if (kind === "!") return { path: entry.slice(2), mark: "ignored" };
  return null;
}

// readMarks: the git mark of every changed or ignored path under `folder`.
//   marks: { [path]: "modified" | "added" | "deleted" | "conflict" | "ignored" }, paths
//   from `folder`. Untracked files are "added". A key ending in "/" is a whole folder:
//   an untracked folder ("added") or an ignored one ("ignored"); what's inside it isn't
//   listed, so a node_modules costs one line. The key "" is the folder read itself, when
//   it sits inside an untracked or ignored folder. Deleted files are marked though they are
//   no longer on disk (a folder's dot counts them). Paths elsewhere in the repository
//   are left out.
//   repo: { root, prefix }, or null outside a repository (marks is empty, ok is true).
//   Reads only: nothing under .git is written, so the folder watch isn't set off again.
export async function readMarks(exec, folder, { on = null } = {}) {
  const git = makeGit(exec, on);
  const where = await repoOf(git, folder);
  if (!where.ok || !where.repo) return { ok: where.ok, repo: null, marks: {}, err: where.err };
  const { prefix } = where.repo;
  const r = await git.read(folder, ["status", "--porcelain=v2", "-z", "--no-renames", "--ignored=matching", "--untracked-files=normal", "--", "."]);
  if (!r.ok) return { ok: false, repo: where.repo, marks: {}, err: r.err };
  const marks = {};
  // Read from inside an untracked or ignored folder, git gives only that folder's line
  // ("? newdir/"): it holds the folder read, so it marks all of it.
  const put = (path, mark) => {
    if (path.startsWith(prefix) && path.length > prefix.length) marks[path.slice(prefix.length)] = mark;
    else if (path.endsWith("/") && prefix.startsWith(path)) marks[""] = mark;
  };
  for (const entry of r.out.split("\0")) {
    const got = entryMark(entry);
    if (got) put(got.path, got.mark);
  }
  return { ok: true, repo: where.repo, marks, err: "" };
}

// readMark(exec, root, path, { on }) → { ok, mark, err }: the git mark of one file, as readMarks
// marks it, for the File popup's Show Diff. root: the repository's root; path: the file's
// from there, with "/". mark: "modified", "added", "deleted" or "conflict", or null (clean,
// ignored: nothing to compare, or not a file of the repository). Not ok when git can't read
// the repository there.
export async function readMark(exec, root, path, { on = null } = {}) {
  const git = makeGit(exec, on);
  const r = await git.read(root, ["status", "--porcelain=v2", "-z", "--no-renames", "--untracked-files=normal", "--", path]);
  if (!r.ok) return { ok: false, mark: null, err: r.err };
  for (const entry of r.out.split("\0")) {
    const got = entryMark(entry);
    // An untracked folder comes as one line ("? fresh/") for every file inside it.
    if (got && (got.path === path || (got.path.endsWith("/") && path.startsWith(got.path)))) return { ok: true, mark: got.mark, err: "" };
  }
  return { ok: true, mark: null, err: "" };
}

// Every file below the current folder as "./path\0", .git skipped, links to folders not
// followed (a loop would never end), stopping one past the limit. Exit 3: no such folder.
const WALK = 'cd "$1" 2>/dev/null || exit 3; limit=$2; n=0; walk() { for p in "$1"/* "$1"/.[!.]* "$1"/..?*; do [ -e "$p" ] || [ -L "$p" ] || continue; [ "${p##*/}" = .git ] && continue; if [ -d "$p" ] && [ ! -L "$p" ]; then walk "$p"; elif [ ! -d "$p" ]; then printf "%s\\0" "$p"; n=$((n+1)); [ "$n" -gt "$limit" ] && exit 0; fi; done; }; walk .';

async function shWalk(exec, folder, on, count) {
  const r = await exec("sh", ["-c", WALK, "files", folder, String(count - 1)], { on });
  if (r.code !== 0) return { code: r.code, err: (r.stderr ?? "").trim() };
  return { code: 0, files: r.stdout.split("\0").filter(Boolean).map((p) => p.slice(2)) };
}

async function windowsWalk(exec, folder, on, count) {
  const command = "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); & { param($p) if (-not (Test-Path -LiteralPath $p -PathType Container)) { exit 3 }; $root = (Get-Item -LiteralPath $p).FullName.TrimEnd('\\') + '\\'; @(Get-ChildItem -LiteralPath $p -Recurse -File -Force -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName.Substring($root.Length) } | Where-Object { $_ -notmatch '(^|\\\\)\\.git(\\\\|$)' } | Select-Object -First " + count + " | ForEach-Object { $_.Replace('\\', '/') }) | ConvertTo-Json -Compress } " + psQuote(folder);
  const r = await exec("powershell", ["-NoProfile", "-Command", command], { on });
  if (r.code !== 0) return { code: r.code, err: (r.stderr ?? "").trim() };
  const parsed = JSON.parse(r.stdout || "[]");
  return { code: 0, files: (Array.isArray(parsed) ? parsed : [parsed]).map(String) };
}

// The submodules among the tracked paths, as paths from the folder `repo.prefix` names. A
// submodule is an index entry of mode 160000 ("160000 <sha> 0\tpath"), but reading every
// entry's mode reads the whole index again in a larger form, which a big repository's
// output limit can't hold. So only the paths .gitmodules names are looked up. A nested
// repository added without .gitmodules isn't caught and shows as a file.
async function submodulesOf(git, { root, prefix }) {
  // Exit 1: no .gitmodules or no path in it. Another failure (a broken .gitmodules) only
  // costs the filter, so the search still works.
  const named = await git.read(root, ["config", "-z", "-f", ".gitmodules", "--get-regexp", "^submodule\\..*\\.path$"]);
  if (!named.ok) return { ok: true, paths: [] };
  const candidates = named.out.split("\0").map((entry) => entry.slice(entry.indexOf("\n") + 1)).filter(Boolean);
  const paths = [];
  for (const part of chunks(candidates, (path) => path.length * 3 + 12)) {
    const staged = await git.read(root, ["ls-files", "-z", "--stage", "--", ...part.map((path) => `:(literal)${path}`)]);
    if (!staged.ok) return { ok: false, paths: [], err: staged.err };
    for (const entry of staged.out.split("\0")) {
      const path = entry.slice(entry.indexOf("\t") + 1);
      if (entry.startsWith("160000 ") && path.startsWith(prefix)) paths.push(path.slice(prefix.length));
    }
  }
  return { ok: true, paths };
}

// readSearchList: the files the search box looks through, paths from `folder`, in no
// particular order (files-tree.js rankSearch sorts).
//   In a repository (repo: true): tracked files and untracked ones, not ignored ones, not
//   tracked files already deleted from disk and not submodules.
//   Outside one (repo: false): the folder walked, .git skipped.
//   Either way at most `limit` files (SEARCH_LIMIT); limited says there were more. In a
//   repository git's whole list is still read and then cut (tracked files in path order
//   first); outside one the walk stops at the limit, so a folder with hundreds of
//   thousands of files takes as long as the walk up to it.
//   Reads only: nothing under .git is written.
export async function readSearchList(exec, folder, { on = null, platform = null, limit = SEARCH_LIMIT } = {}) {
  const git = makeGit(exec, on);
  const where = await repoOf(git, folder);
  if (where.ok && where.repo) {
    // Read apart, not as one `--cached --others` call: that one prints the new files first,
    // so a cut would keep them and drop tracked files.
    const tracked = await git.read(folder, ["ls-files", "-z", "--cached"]);
    if (!tracked.ok) return { ok: false, repo: true, files: [], limited: false, err: tracked.err };
    const untracked = await git.read(folder, ["ls-files", "-z", "--others", "--exclude-standard"]);
    if (!untracked.ok) return { ok: false, repo: true, files: [], limited: false, err: untracked.err };
    const deleted = await git.read(folder, ["ls-files", "-z", "--deleted"]);
    if (!deleted.ok) return { ok: false, repo: true, files: [], limited: false, err: deleted.err };
    const skip = new Set(deleted.out.split("\0"));
    const subs = await submodulesOf(git, where.repo);
    if (!subs.ok) return { ok: false, repo: true, files: [], limited: false, err: subs.err };
    for (const path of subs.paths) skip.add(path);
    // A conflicted path is listed once per stage; an untracked nested repository as "dir/".
    const files = [...new Set([...tracked.out.split("\0"), ...untracked.out.split("\0")])].filter((p) => p && !p.endsWith("/") && !skip.has(p));
    const keep = Math.max(limit, 0);
    return { ok: true, repo: true, files: files.slice(0, keep), limited: files.length > keep, err: "" };
  }
  const count = Math.max(limit, 0) + 1;
  const r = await readWith(on, platform, () => shWalk(exec, folder, on, count), () => windowsWalk(exec, folder, on, count));
  if (r.code !== 0) return { ok: false, repo: false, files: [], limited: false, err: r.err };
  return { ok: true, repo: false, files: r.files.slice(0, Math.max(limit, 0)), limited: r.files.length > limit, err: "" };
}
