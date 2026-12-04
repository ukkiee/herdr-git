# Contributing to herdr-git

**English** | [한국어](CONTRIBUTING.ko.md)

Bug reports, ideas and pull requests are welcome. Write issues and pull requests in English
or Korean.

- A security problem doesn't go in a public issue: [SECURITY.md](SECURITY.md) says how to
  report it privately.
- Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Before you start

- **A big change starts with an issue.** For a new screen, a new git operation or a change to
  how something works, open a feature request first, so the idea is agreed on before you
  write the code. A small fix can go straight to a pull request.
- **Keep a pull request small**: one change, with its tests and docs.

## Set up

You need:

- the [Herdr](https://herdr.dev) desktop app, 0.1.19 or later, to try the mod;
- `node`, which runs `install.mjs`;
- `git` 2.37 or later;
- `bun`, which runs the tests and the lint.

Then run `bun install` once in your clone. It installs oxlint, the repository's only
dependency (a dev one).

## How the code is laid out

- **The mod is plain JS** under `mods/git-tools/`: no dependencies and no build step. Herdr
  runs it in QuickJS, which lacks some of what bun and node have. The lint blocks the globals
  `setTimeout`, `setInterval`, `Intl`, `navigator` and `process`, and `Promise.race`, in
  `mods/git-tools/`. Tests run in bun or node and are outside these limits.
- **Ports and adapters.** `core/` (`domain/`, `app/`, `ports/`, `i18n/`) holds the git
  logic, `adapters/in/` the Herdr screens and `adapters/out/` the git runner and other I/O;
  `main.js`, `mod.json` and `icons/` stay at the mod root. Imports go `adapters/in` →
  `core` ← `adapters/out`: the lint fails a `core/` import of `herdr`, `gpui-*` or
  `adapters/`, and any import cycle. Screens may import out adapters directly.
- **Screens notify through `ui.js` `notify(n, t)`**, which hides a URL's credentials in
  git's words as error strips do and words the omitted line in the screen's language: the
  lint fails an import of Herdr's `notify` anywhere else, and `failure-fields.test.mjs` a
  call without the `t`.
- **Decisions go in the git and pure modules** (`core/`, `adapters/in/logic`), not in the
  screens, because what the screens look like and do has no automated tests (four tests run
  screen modules, each in a few set scenes: one draws the Log panel and starts the other
  panels that follow the focus under a peek, one starts the VCS widget, one runs the Git
  console, one draws the Push dialog).
- **Before writing mod code**, read Herdr's mod authoring guide, `AGENTS.md` in Herdr's app
  home (`~/.config/herdr-app`).

The docs say more:

- [`docs/design.md`](docs/design.md) (in Korean): how the mod is built, its structure, rules
  and their reasons, test boundaries and known limits.
- [`docs/herdr-mod-platform.md`](docs/herdr-mod-platform.md) (in Korean): observed limits of
  the Herdr mod platform that the design relies on.
- [`docs/adr/`](docs/adr) (in Korean): decisions that are hard to reverse.
- [`RECIPE.md`](RECIPE.md): what the build does, screen by screen.
- [`GLOSSARY.md`](GLOSSARY.md) (in Korean, with the English terms): the project's words. Use
  them in code and docs.

## Test and check

- `bun run lint`: oxlint with the rules in `.oxlintrc.json`. Warnings fail too.
- `bun tools/check.mjs`: every `*.test.mjs` in the repository, then
  `herdr-app check mods/git-tools` (reported as skipped when `herdr-app` isn't on your
  `PATH`).
- `bun run check`: the lint, then `bun tools/check.mjs`. Run it before you push.
- A test sits beside its module, `x.test.mjs` next to `x.js`. Run one with
  `bun <file>.test.mjs`.
- Git logic takes `exec` as an argument. Its tests run it against a real temporary repository
  and read the repository's state back with git (the files in commits, the index, the working
  tree, refs, remotes), not which git commands ran. The exception is the rule that a bare
  `--force` is never built: its test records the arguments git runs with.
- A test that starts a program (it imports `node:child_process` or calls `Bun.spawn`) imports
  `tools/test-env.mjs` before anything else. It takes out of the test's environment the
  variables a git hook runs with that change what git does in the test's own repositories
  (`GIT_DIR`, `GIT_INDEX_FILE`, `GIT_QUARANTINE_PATH`, `GIT_AUTHOR_NAME`, `GIT_EDITOR`, …), so
  a test run from a hook writes only to its own temporary repositories and commits as its
  own author. `tools/test-env.test.mjs` fails a test that doesn't.
- CI runs the lint and `bun tools/check.mjs` on every push to `main` and every pull request,
  then `node layout.test.mjs` and `node install.test.mjs`: people install with `node`, so
  the install side has to pass under node too.

## Try it in Herdr

What the screens look like and do has no automated tests, so look at what you changed in
the app.
[RECIPE.md](RECIPE.md)'s "Done when" lists what to check.

1. With Herdr running, run `node install.mjs` in your clone. It copies only the files that
   differ from what is installed, rebuilds the `git-tools` layout and switches to it.
2. `herdr-app check mods/git-tools` loads the mod once and reports what's wrong.
   `herdr-app status` shows what the window shows, and any errors.
3. Each install that changes files reloads the mod, and what a reload holds in memory stays
   until Herdr restarts ([`docs/design.md`](docs/design.md) §5). If the screens show a
   `Null"null"` strip, restart Herdr.

`layouts/git-tools.json`, the layout Herdr's gallery copies, is generated. After a Herdr
update, make it again from your `main` layout (in `$HERDR_APP_HOME` if you set it):

```sh
node layout.mjs --portable ~/.config/herdr-app/layouts/main.json layouts/git-tools.json
```

`layout.test.mjs` compares the file with your Herdr's `main` layout when the app home has
one (CI has none and skips it), and fails when they differ. If it fails on a pull request
that doesn't change the layout, because your Herdr version differs from the one in the
file's `cloned_from`, don't rebuild the file in that pull request: say so in the pull
request, and a maintainer brings it up to date separately.

## Keep the docs in step

When what the mod does changes, change the docs in the same pull request:

- **README.md and README.ko.md, both.** `tools/docs.test.mjs` fails when they don't have the
  same number of sections, or when a section holds other numbers than the section in the
  same place in the other file.
- **RECIPE.md.** The same test checks facts it copies from the code, such as the modules'
  exports and the shared-state keys.
- **GLOSSARY.md**, for a new term.
- **docs/design.md**, when the structure or a rule changes.

## Pull requests

- Fill in the pull request template: what and why, how you checked it, and screenshots for
  a change on screen.
- Commit titles follow the history: a type, a colon and what the commit does, in English or
  Korean, such as `fix: …`. The types in use are `feat:`, `fix:`, `docs:`, `refactor:`,
  `test:` and `chore:` (CI and tools), and a scope may follow the type, as in `fix(git): …`.
