// What the Log panel draws while it looks for the shown folder's repository (view-log.js
// render, and its parts through host.frame). The columns stand from the first frame, as
// skeleton.js asks of a screen split into columns, so nothing moves once the repository is
// found: only a folder outside any repository puts the panel's own toolbar and the notice
// in their place. No `herdr` import: node tests it (log-frame.test.mjs).
//
// logFrame({ repo, notRepo, read }) → { columns, waiting, empty }, from the panel's state:
//   repo: the repository shown (found, or recalled for the folder moved to), or null
//   notRepo: the last search found the folder outside any repository (or not there)
//   read: the search for this folder ended; false until then, and while the folder moved
//         to waits its DWELL ms before it is read
// and what each means:
//   columns  the three columns stand; false only for a folder outside any repository
//   waiting  no repository to act on yet: what would act on one is off, the filters faded
//            and taking no presses
//   empty    the search ended without a repository because git or the machine couldn't be
//            reached: the columns show nothing, not a skeleton, while the error strip says
//            why and the poll asks again
export function logFrame({ repo, notRepo, read }) {
  if (repo) return { columns: true, waiting: false, empty: false };
  if (notRepo) return { columns: false, waiting: true, empty: true };
  return { columns: true, waiting: true, empty: Boolean(read) };
}
