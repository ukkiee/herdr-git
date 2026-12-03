// Imported first by every test that starts a program (test-env.test.mjs checks it): takes out
// of the test's own environment what a git hook runs with that changes what git does in the
// test's own repositories. A test started from a hook (a pre-commit or pre-push check) would
// otherwise:
//   - read and write the hook's repository and index instead of its own temporary one: the
//     variables `git rev-parse --local-env-vars` lists (GIT_DIR, GIT_INDEX_FILE,
//     GIT_OBJECT_DIRECTORY, …), and GIT_QUARANTINE_PATH, which a receive hook (pre-receive)
//     runs with and under which git refuses every ref update;
//   - make its commits with the hook's author and date (git commit sets GIT_AUTHOR_NAME,
//     GIT_AUTHOR_EMAIL and GIT_AUTHOR_DATE for its hooks; the committer's are taken out too),
//     and log them in the name of the command that ran the hook (git pull sets
//     GIT_REFLOG_ACTION);
//   - have an editor that does nothing (git commit, git pull and git rebase set GIT_EDITOR, and
//     git rebase GIT_SEQUENCE_EDITOR, to ":" or "true").
// Out of process.env they reach no program the test starts: execFile with no env, an env
// copied from process.env, the mod's git runner. A test that sets one itself, after this
// import (a scratch GIT_INDEX_FILE, a fixed GIT_COMMITTER_DATE, GIT_EDITOR=false), still has it.
import { execFileSync } from "node:child_process";

let names = [];
try {
  names = execFileSync("git", ["rev-parse", "--local-env-vars"], { encoding: "utf8" }).split("\n").filter(Boolean);
} catch (e) {
  // Without git, nothing a test starts can be pointed at a repository.
  if (e.code !== "ENOENT") throw e;
}
const HOOK_VARS = [
  "GIT_QUARANTINE_PATH",
  "GIT_AUTHOR_NAME", "GIT_AUTHOR_EMAIL", "GIT_AUTHOR_DATE",
  "GIT_COMMITTER_NAME", "GIT_COMMITTER_EMAIL", "GIT_COMMITTER_DATE",
  "GIT_REFLOG_ACTION", "GIT_EDITOR", "GIT_SEQUENCE_EDITOR",
];
for (const name of HOOK_VARS) if (!names.includes(name)) names.push(name);
for (const name of names) delete process.env[name];

// The variables taken out.
export const TAKEN_OUT = names;
