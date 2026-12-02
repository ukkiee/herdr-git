// What the Log panel draws while it looks for the shown folder's repository (view-log.js
// render, and its parts through host.frame). The columns stand from the first frame, as
// skeleton.js asks of a screen split into columns, so nothing moves once the repository is
// found: only a folder outside any repository puts the panel's own toolbar and the notice
// in their place. No `herdr` import: node tests it (log-frame.test.mjs).
//
// logFrame({ repo, notRepo, read, moved }) → { columns, waiting, empty, moved }, from the
// panel's state:
//   repo: the repository shown (found, or recalled for the folder moved to), or null
//   notRepo: the last search found the folder outside any repository (or not there)
//   read: the search for this folder ended; false until then, and while the folder moved
//         to waits its DWELL ms before it is read
//   moved: the folder shown is not the one the panel last took up. render sees a move
//          before refresh takes it up in a timer (view-log.js catchUp), while the folder
//          left's repository and rows are still in place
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
export function logFrame({ repo, notRepo, read, moved = false }) {
  if (moved) return { columns: true, waiting: true, empty: false, moved: true };
  if (repo) return { columns: true, waiting: false, empty: false, moved: false };
  if (notRepo) return { columns: false, waiting: true, empty: true, moved: false };
  return { columns: true, waiting: true, empty: Boolean(read), moved: false };
}

// inRepo({ folder, on }, repo) → whether the folder lies in the repository shown (`repo`:
// { root, on }, or null): its root or a folder below it, on the same machine. A cd there is
// no move for the Log panel (view-log.js movedAway): its rows are still that repository's,
// and the next search says whether a repository nested there holds the folder. Paths are
// compared as given, so one reached through a link (/tmp for /private/tmp) is a move.
export function inRepo({ folder, on } = {}, repo) {
  if (!repo?.root || typeof folder !== "string" || !folder) return false;
  if ((on ?? null) !== (repo.on ?? null)) return false;
  const root = repo.root.endsWith("/") ? repo.root.slice(0, -1) : repo.root;
  return folder === root || folder.startsWith(`${root}/`);
}
