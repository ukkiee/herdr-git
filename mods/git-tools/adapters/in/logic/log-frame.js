// What the Log panel draws while it looks for the shown folder's repository (view-log.js
// render, and its parts through host.frame). The columns stand from the first frame, as
// skeleton.js asks of a screen split into columns, so nothing moves once the repository is
// found: only a folder outside any repository puts the panel's own toolbar and the notice
// in their place. No `herdr` import: node tests it (log-frame.test.mjs).
//
// logFrame({ repo, notRepo, read, moved, checking }) → { columns, waiting, empty, moved,
// checking }, from the panel's state:
//   repo: the repository whose rows are drawn (found, recalled for the folder moved to, or
//         set aside while the folder is checked: view-log.js aside), or null
//   notRepo: the last search found the folder outside any repository (or not there)
//   read: the search for this folder ended; false until then, and while the folder moved
//         to waits its DWELL ms before it is read
//   moved: the folder shown is not the one the panel last took up. render sees a move
//          before refresh takes it up in a timer (view-log.js catchUp), while the folder
//          left's repository and rows are still in place
//   checking: the repository drawn is not yet known to hold the folder shown: a folder
//             inside it (inRepo below) the search hasn't looked up since the cd
// and what each means:
//   columns  the three columns stand; false only for a folder outside any repository
//   waiting  no repository to act on yet, or none of what the parts hold is this folder's:
//            the parts draw, and take through presses, keys and commands, nothing of a
//            repository (rows, picks, the branch limit, the filter values, the VCS
//            widget's face); what would act on one is off, the filters faded
//   empty    the search ended without a repository because git or the machine couldn't be
//            reached: the columns show nothing, not a skeleton, while the error strip says
//            why and the poll asks again
//   moved    a waiting too: the first frame on a folder moved to shows none of what the
//            parts hold, the folder left's, also when that folder is remembered (its view
//            comes with the next frame, once refresh recalls it). The panel's own strips
//            (an error, a write running, the Restore notice) read it, being the folder
//            left's then and this folder's while it is only waiting
//   checking the rows, picks, branch limit, filter values and strips stay, being the
//            repository's that holds the folder unless one nested there does (a
//            submodule). The panel has no repository to act on until the search says which
//            (view-log.js aside): every write finds none and does nothing, and what reads
//            waits for it. Drawn so: the write buttons and menu items off, the VCS widget
//            waiting. Only with a repository and no move
export function logFrame({ repo, notRepo, read, moved = false, checking = false }) {
  if (moved) return { columns: true, waiting: true, empty: false, moved: true, checking: false };
  if (repo) return { columns: true, waiting: false, empty: false, moved: false, checking: Boolean(checking) };
  if (notRepo) return { columns: false, waiting: true, empty: true, moved: false, checking: false };
  return { columns: true, waiting: true, empty: Boolean(read), moved: false, checking: false };
}

// inRepo({ folder, on }, repo) → whether the folder lies in the repository shown (`repo`:
// { root, on }, or null): its root or a folder below it, on the same machine. A cd there is
// no move for the Log panel (view-log.js movedAway): its rows stay, and the next search says
// whether a repository nested there holds the folder (`checking` above until then). Paths
// are compared as given, so one reached through a link (/tmp for /private/tmp) is a move.
// Windows paths are the exception: git writes C:/work/repo where the terminal says
// C:\work\repo\src, so a pair where either starts with a drive letter, \\ or // (a share)
// is compared with / for \ and in one case, as Windows matches names.
const WINDOWS = /^(?:[A-Za-z]:[\\/]|\\\\|\/\/)/;
// Two paths as the comparisons here read them: Windows ones as said above, and neither
// with a / at its end.
function pathPair(a, b) {
  const windows = WINDOWS.test(a) || WINDOWS.test(b);
  const key = (path) => {
    const p = windows ? path.replace(/\\/g, "/").toLowerCase() : path;
    return p.endsWith("/") ? p.slice(0, -1) : p;
  };
  return [key(a), key(b)];
}
export function inRepo({ folder, on } = {}, repo) {
  if (!repo?.root || typeof folder !== "string" || !folder) return false;
  if ((on ?? null) !== (repo.on ?? null)) return false;
  const [root, here] = pathPair(repo.root, folder);
  return here === root || here.startsWith(`${root}/`);
}

// sameRoot(a, b) → whether two repository records ({ root, on }, or null) are the same
// repository: the same machine, and roots that inRepo's rule reads as one folder. git's
// answer for a folder is compared with the repository drawn this way (view-log.js
// tookRoot), as is the VCS widget's.
export function sameRoot(a, b) {
  if (typeof a?.root !== "string" || typeof b?.root !== "string" || !a.root || !b.root) return false;
  if ((a.on ?? null) !== (b.on ?? null)) return false;
  const [x, y] = pathPair(a.root, b.root);
  return x === y;
}
