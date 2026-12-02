// Finding the repository a folder belongs to, asked through the git runner a screen hands in.

import { ASK_IN_C, outsideRepo, missingFolder } from "../ports/git-port.js";

// The repository a folder belongs to: { ok: true, root }, or { ok: false, notRepo, gone, err }.
// notRepo tells "there is no repository here" (show the notice) from "git could not be
// asked" (show the error and try again later). gone, one case of notRepo, says the folder
// itself isn't there, for the notice's words.
// git is told the folder with -C and starts where exec starts programs: started in a folder
// that isn't there, it couldn't say so (missingFolder).
export async function repoRoot(git, folder) {
  const r = await git.read(null, ["-C", folder, "rev-parse", "--show-toplevel"], { env: ASK_IN_C });
  const root = r.out.trim();
  if (r.ok && root) return { ok: true, root };
  const gone = missingFolder(r);
  return { ok: false, notRepo: gone || outsideRepo(r), gone, err: r.err };
}
