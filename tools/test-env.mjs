// Imported first by every test that starts a program (test-env.test.mjs checks it): takes out
// of the test's own environment the variables that point git at a repository, as
// `git rev-parse --local-env-vars` lists them (GIT_DIR, GIT_INDEX_FILE, GIT_WORK_TREE, …). A
// git hook runs with them set, so a test started from one (a pre-commit or pre-push check)
// would read and write the hook's repository and index instead of its own temporary one. Out
// of process.env they reach no program the test starts: execFile with no env, an env copied
// from process.env, the mod's git runner. A test that sets one for a call (a scratch
// GIT_INDEX_FILE) still does.
import { execFileSync } from "node:child_process";

let names = [];
try {
  names = execFileSync("git", ["rev-parse", "--local-env-vars"], { encoding: "utf8" }).split("\n").filter(Boolean);
} catch (e) {
  // Without git, nothing a test starts can be pointed at a repository.
  if (e.code !== "ENOENT") throw e;
}
for (const name of names) delete process.env[name];

// The variables taken out.
export const REPOSITORY_VARS = names;
