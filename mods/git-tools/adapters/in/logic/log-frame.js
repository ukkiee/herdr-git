// What the Log panel draws while it looks for the shown folder's repository (view-log.js
// render, and its parts through host.frame). The columns stand from the first frame, as
// skeleton.js asks of a screen split into columns, so nothing moves once the repository is
// found: only a folder outside any repository puts the panel's own toolbar and the notice
// in their place. No `herdr` import: node tests it (log-frame.test.mjs).
//
// logFrame({ repo, notRepo, read }) → { columns, waiting, empty }, from the panel's state:
//   repo: the repository found (or recalled for the folder moved to), or null
//   notRepo: the last search found the folder outside any repository (or not there)
//   read: the search for this folder ended; false until then, and while the folder moved
//         to waits its DWELL ms before it is read
// and what each means:
//   columns  the three columns stand; false only for a folder outside any repository
//   waiting  no repository yet: the parts draw nothing of one (rows, picks, the branch
//            limit, the filter values) and take no keys or presses that would act on one;
//            what would act on one is off, the filters faded
//   empty    the search ended without a repository because git or the machine couldn't be
//            reached: the columns show nothing, not a skeleton, while the error strip says
//            why and the poll asks again
export function logFrame({ repo, notRepo, read }) {
  if (repo) return { columns: true, waiting: false, empty: false };
  if (notRepo) return { columns: false, waiting: true, empty: true };
  return { columns: true, waiting: true, empty: Boolean(read) };
}

// inRepo({ folder, on }, repo) → whether the folder lies in the repository shown (`repo`:
// { root, on }, or null): its root or a folder below it, on the same machine. A move there
// isn't drawn on its own account (view-log.js refresh): with nothing picked the window
// keeps its last frame until the search answers, which may find a repository nested there
// (a submodule). A move anywhere else is drawn at once. Paths are compared as given, so one
// reached through a link (/tmp for /private/tmp) is another folder. Windows paths are the
// exception: git writes C:/work/repo where the terminal says C:\work\repo\src, so a pair
// where either starts with a drive letter, \\ or // (a share) is compared with / for \ and
// in one case, as Windows matches names.
const WINDOWS = /^(?:[A-Za-z]:[\\/]|\\\\|\/\/)/;
export function inRepo({ folder, on } = {}, repo) {
  if (!repo?.root || typeof folder !== "string" || !folder) return false;
  if ((on ?? null) !== (repo.on ?? null)) return false;
  const windows = WINDOWS.test(repo.root) || WINDOWS.test(folder);
  const key = (path) => {
    const p = windows ? path.replace(/\\/g, "/").toLowerCase() : path;
    return p.endsWith("/") ? p.slice(0, -1) : p;
  };
  const root = key(repo.root), here = key(folder);
  return here === root || here.startsWith(`${root}/`);
}
