# Security policy

**English** | [한국어](SECURITY.ko.md)

## Supported versions

Only the latest `main` is supported. herdr-git has no tags or releases: a fix lands on
`main`. To get it, run `node install.mjs` from an up-to-date clone (`git pull` first).
That works even if you installed from Herdr's gallery: it rebuilds the layout from your
own `main`.

## Reporting a vulnerability

**Don't report a vulnerability in a public issue, pull request or discussion.** Report it
privately to the maintainers through GitHub: open the repository's **Security** tab and press
**Report a vulnerability**, or go straight to
[https://github.com/ukkiee/herdr-git/security/advisories/new](https://github.com/ukkiee/herdr-git/security/advisories/new).

Please include:

- what the problem is, and what someone could do with it (its impact);
- the steps to reproduce it, ideally from a repository anyone can set up;
- the Herdr version (`herdr-app --version`), the git version (`git --version`, on the
  machine the space runs on) and your OS;
- the herdr-git commit you tested, if you installed from a clone (`git rev-parse HEAD`
  there).

## What to expect

Replies and fixes are best effort, with no set deadline. The follow-up happens in the
private report.

## What the mod runs and writes

[What it runs and writes](README.md#what-it-runs-and-writes) in the README lists the
programs the mod runs, what goes over the network, and what it writes to your repositories
and to Herdr's app home.
