// node git-console.test.mjs: the Git console's record lines, the log file's limit, two
// copies writing the same file, and the record of a real push a hook refused (no app needed).
import "../../../../tools/test-env.mjs";
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { consoleEntry, readEntries, appendEntries, consoleRows, afterClear, updateText, keepEnds, cutMiddle, hideCredentials, hideUrl, hideEnds, OUTPUT_CHARS, LOG_BYTES } from "./git-console.js";
import { makeGit, inConsole } from "./git.js";
import { push } from "../../core/app/git-push.js";
import { remoteFailure } from "../../core/app/git-remote.js";
import { LANGS, translator } from "../../core/i18n/i18n.js";

const call = (over = {}) => ({ at: 1762990000000, cwd: "/work/app", on: null, args: ["commit", "-m", "fix"], code: 0, stdout: "", stderr: "", ...over });
const bytes = (s) => Buffer.byteLength(s, "utf8");

// A record line: when, where, the command as git would be typed, the exit code and
// what git printed (stdout, then stderr).
{
  const e = consoleEntry(call({ on: "vps", code: 1, stdout: "[main 1a2b3c4] fix\n", stderr: "warning: x\n" }));
  assert.equal(e.at, 1762990000000);
  assert.equal(e.root, "/work/app");
  assert.equal(e.on, "vps");
  assert.equal(e.command, "git commit -m fix");
  assert.equal(e.code, 1);
  assert.equal(e.output, "[main 1a2b3c4] fix\nwarning: x");
  assert.equal(typeof e.id, "string");
  assert.notEqual(consoleEntry(call()).id, consoleEntry(call()).id, "two records at the same time stay two");
  assert.equal(consoleEntry(call()).on, null);
}

// Arguments with spaces or quotes are quoted the way a shell takes them back.
{
  assert.equal(consoleEntry(call({ args: ["commit", "-m", "two words", "--", "a b.txt", "it's"] })).command,
    `git commit -m 'two words' -- 'a b.txt' 'it'\\''s'`);
  assert.equal(consoleEntry(call({ args: ["add", ""] })).command, "git add ''");
}

// A long argument (a commit message) is shown shortened: its first line, cut at 60
// characters, with "…". Short one-line arguments stay whole.
{
  const message = `${"m".repeat(70)}\n\nbody`;
  assert.equal(consoleEntry(call({ args: ["commit", "-m", message] })).command, `git commit -m '${"m".repeat(60)}…'`);
  assert.equal(consoleEntry(call({ args: ["commit", "-m", "subject\n\nbody"] })).command, "git commit -m 'subject…'");
  assert.equal(consoleEntry(call({ args: ["checkout", "x".repeat(60)] })).command, `git checkout ${"x".repeat(60)}`);
}

// A password or token in a URL never reaches the log, in the command or in git's output.
// Over ssh a user name without a password stays (ssh://git@…); over any other scheme the
// whole user part goes, since a token is often given as the user (git+https://tok@…).
{
  const e = consoleEntry(call({
    args: ["remote", "set-url", "origin", "https://me:s3cret@example.com/r.git"],
    stderr: "fatal: unable to access 'https://ghp_TOKEN@example.com/r.git/': error\n",
  }));
  assert.equal(e.command, "git remote set-url origin 'https://***@example.com/r.git'");
  assert.equal(e.output, "fatal: unable to access 'https://***@example.com/r.git/': error");
  assert.equal(consoleEntry(call({ args: ["remote", "add", "o", "ssh://git:pw@example.com/r.git"] })).command, "git remote add o 'ssh://git:***@example.com/r.git'");
  assert.equal(consoleEntry(call({ args: ["clone", "git+https://ghp_TOKEN@example.com/r.git"] })).command, "git clone 'git+https://***@example.com/r.git'");
  assert.equal(consoleEntry(call({ stderr: "from git+https://ghp_TOKEN@example.com/r.git and svn+https://u:pw@example.com/r" })).output, "from git+https://***@example.com/r.git and svn+https://***@example.com/r");
  assert.equal(consoleEntry(call({ stderr: "git+ssh://git@example.com/r.git, ssh+git://git:pw@example.com/r.git" })).output, "git+ssh://git@example.com/r.git, ssh+git://git:***@example.com/r.git");
  assert.equal(consoleEntry(call({ args: ["remote", "add", "o", "ssh://git@example.com/r.git"] })).command, "git remote add o ssh://git@example.com/r.git");
  assert.equal(consoleEntry(call({ args: ["remote", "add", "o", "git@example.com:r.git"] })).command, "git remote add o git@example.com:r.git");
  // The user part runs to the last @: a password may hold a ' or an @.
  const said = (stderr) => consoleEntry(call({ stderr })).output;
  assert.equal(said("https://user:ex'ample@example.invalid/repo"), "https://***@example.invalid/repo");
  assert.equal(said("https://u:p@ss@example.com/r.git"), "https://***@example.com/r.git");
  assert.equal(said("ssh://git:pa'ss@example.com/r.git"), "ssh://git:***@example.com/r.git");
  assert.equal(said("fatal: unable to access 'https://example.com/r.git/': error"), "fatal: unable to access 'https://example.com/r.git/': error");
  assert.equal(said("'https://a:b@one.example' and 'https://c:d@two.example'"), "'https://***@one.example' and 'https://***@two.example'");
  // Only the lines holding "://" go through the regex: a URL on the first, a middle and the
  // last line is hidden, the lines between stay as they were.
  assert.equal(said("https://a:b@one.example/r\r\nplain: line\nmid ssh://git:pw@two.example/r\nlast https://t@three.example"),
    "https://***@one.example/r\r\nplain: line\nmid ssh://git:***@two.example/r\nlast https://***@three.example");
  // At the end of a long output, the part a record keeps whole.
  const hook = Array.from({ length: 120 }, (_, n) => `hook line ${n} still printing its slow output`).join("\n");
  const cut = consoleEntry(call({ stderr: `${hook}\npushing to https://user:ex'ample@example.invalid/repo\nerror: failed` }));
  assert.ok(cut.omitted, "cut");
  const long = cut.output;
  assert.ok(long.endsWith("\npushing to https://***@example.invalid/repo\nerror: failed") && !long.includes("ample@"), long.slice(-80));
  // A color code right before the URL (a hook that colors its output) doesn't hide where
  // the scheme starts: the URL is hidden and the code kept. A code that ends in a letter
  // joins the scheme ("mssh"), so ssh's user is hidden too.
  const colored = consoleEntry(call({ stderr: `${hook}\n\x1b[31mhttps://ci:tokANSI@example.invalid/r\x1b[0m\nerror: failed` }));
  assert.ok(colored.output.endsWith("\n\x1b[31mhttps://***@example.invalid/r\x1b[0m\nerror: failed"), JSON.stringify(colored.output.slice(-80)));
  assert.equal(said("\x1b[1;32mssh://git:pw@example.com/r\x1b[m and \x1b[2Kgit+https://tok@example.com/r"), "\x1b[1;32mssh://***@example.com/r\x1b[m and \x1b[2Kgit+https://***@example.com/r");
  // Nor anything else that isn't a letter right before the scheme, where no word boundary
  // is: a terminal code ending in a digit (ESC 7), an 8-bit color code, an underscore (a
  // URL in Markdown's _…_), a digit. At the end of a long output too.
  for (const before of ["\x1b7", "\x9b31m", "_", "1"]) {
    assert.equal(said(`${before}https://u:SECRET@example.com/r_`), `${before}https://***@example.com/r_`, JSON.stringify(before));
    const end = consoleEntry(call({ stderr: `${hook}\n${before}https://u:SECRET@example.com/r_` }));
    assert.ok(end.omitted && end.output.endsWith(`\n${before}https://***@example.com/r_`), JSON.stringify(end.output.slice(-60)));
  }
  // A line with a URL but no @ is passed over for the next line with one: that line is
  // still hidden.
  assert.equal(hideCredentials("https://example.com/r\nhttps://a:SECRET@example.com/r"), "https://example.com/r\nhttps://***@example.com/r");
  // A text with nothing to hide comes back as it is; so does one whose @ comes before its
  // "://" or on another line. Past 64 lines with an @ after a "://", the rest is hidden in
  // one pass: every line still is.
  for (const plain of ["no URL", "mail a@b.example, see https://example.com/r", "https://example.com/r\nby a@b.example"]) assert.equal(said(plain), plain);
  const many = Array.from({ length: 200 }, (_, n) => `remote: ${n} https://bot:tok${n}@example.com/r and a@b`).join("\n");
  const allHidden = hideCredentials(many);
  assert.equal(allHidden, many.replace(/bot:tok\d+@/g, "***@"));
  assert.equal(hideCredentials(`https://a:b@x.example\n${many}`).startsWith("https://***@x.example\nremote: 0 https://***@"), true);
}

// A secret in a URL's query is hidden too: the value of a parameter whose name holds token,
// secret, passw, pwd, key, signature, credential or auth, or is sig, in any case. Other
// parameters stay, so a link a remote prints (a merge request's) still opens.
{
  const said = (stderr) => consoleEntry(call({ stderr })).output;
  // git's own words quote the URL and add a slash to it.
  assert.equal(said("fatal: unable to access 'https://example.invalid/team/r.git?private_token=SECRET1&x=1/': Could not resolve host: example.invalid"),
    "fatal: unable to access 'https://example.invalid/team/r.git?private_token=***&x=1/': Could not resolve host: example.invalid");
  assert.equal(said("fatal: unable to access 'https://example.invalid/r.git?access_token=SECRET/': Could not resolve host: example.invalid"),
    "fatal: unable to access 'https://example.invalid/r.git?access_token=***': Could not resolve host: example.invalid");
  assert.equal(said("origin\thttps://example.invalid/r.git?token=SECRET (fetch)\norigin\thttps://example.invalid/r.git?token=SECRET (push)"),
    "origin\thttps://example.invalid/r.git?token=*** (fetch)\norigin\thttps://example.invalid/r.git?token=*** (push)");
  assert.equal(consoleEntry(call({ args: ["remote", "add", "o", "https://example.com/r.git?private_token=SECRET"] })).command, "git remote add o 'https://example.com/r.git?private_token=***'");
  for (const name of ["token", "Private_Token", "ACCESS_TOKEN", "X-Amz-Security-Token", "password", "Passwd", "pwd", "client_secret", "api_key", "apiKey", "key", "sig", "X-Amz-Signature", "X-Amz-Credential", "auth", "user[password]"]) {
    assert.equal(hideCredentials(`see https://example.com/r?a=1&${name}=SECRET&b=2#top.`), `see https://example.com/r?a=1&${name}=***&b=2#top.`, name);
  }
  assert.equal(hideCredentials("https://bot:tok@example.com/r?token=SECRET;x=1"), "https://***@example.com/r?token=***;x=1");
  assert.equal(hideCredentials("ssh://git:pw@example.com/r?token=SECRET"), "ssh://git:***@example.com/r?token=***");
  // A value runs to the next parameter, the fragment, or the URL's end: a space, a quote, an
  // angle bracket or a control character (a hook's color code).
  assert.equal(hideCredentials('"https://example.com/r?token=SEC=RET%2F/x"'), '"https://example.com/r?token=***"');
  assert.equal(hideCredentials("<https://example.com/r?token=SECRET>"), "<https://example.com/r?token=***>");
  assert.equal(hideCredentials("\x1b[31mhttps://example.com/r?token=SECRET\x1b[0m"), "\x1b[31mhttps://example.com/r?token=***\x1b[0m");
  // A URL inside another's query is a URL of its own.
  assert.equal(hideCredentials("https://a.example/login?next=https://u:p@b.example/r?token=SECRET&x=1"), "https://a.example/login?next=https://***@b.example/r?token=***&x=1");
  // What stays: other parameters, an empty value, a ? after the URL or outside one.
  for (const plain of [
    "remote:   https://gitlab.example.com/g/p/-/merge_requests/new?merge_request%5Bsource_branch%5D=feat",
    "https://bitbucket.example.com/o/r/pull-requests/new?source=feat&t=1",
    "https://example.com/r?token=&x=1",
    "https://example.com/r why?token=x",
    "what? token=x",
  ]) assert.equal(hideCredentials(plain), plain);
  // Past 64 lines with a ? after a "://", the rest goes in one pass: every line is still hidden.
  const many = Array.from({ length: 200 }, (_, n) => `remote: ${n} https://ci.example/r?token=tok${n}&x=1 and why?`).join("\n");
  assert.equal(hideCredentials(many), many.replace(/token=tok\d+/g, "token=***"));
}

// What a query holds around a secret. An @ in a parameter (an email) is not the end of a user
// part. A URL in a parameter's value leaves the outer query going on after it. A quote in a path
// (O'Brien) is not the end of git's quotation, and in a URL given whole (a remote's) a quote ends
// nothing. A name may be percent-encoded. A secret value runs on past a ? or a ; that starts no
// parameter. A port and a : in a path go on.
{
  const said = (stderr) => consoleEntry(call({ stderr })).output;
  assert.equal(hideCredentials("https://example.com?email=me@example.org&access_token=SECRET"), "https://example.com?email=me@example.org&access_token=***");
  assert.equal(hideCredentials("see https://example.com/r?email=me@example.org&access_token=SECRET now"), "see https://example.com/r?email=me@example.org&access_token=*** now");
  assert.equal(hideCredentials("https://example.com/cb?redirect=https://x.example/done&access_token=SECRET"), "https://example.com/cb?redirect=https://x.example/done&access_token=***");
  assert.equal(hideCredentials("https://example.com/cb?next=https://u:p@x.example/&token=SECRET"), "https://example.com/cb?next=https://***@x.example/&token=***");
  // A ? or # after a : in the user part, with an @ after them and none before, is the password's
  // (a password may hold them); with no : before them it starts the query, and an @ after it is a
  // parameter's. A port before a query with an @ in it is hidden with the user part's rule: more
  // than it needs to.
  assert.equal(hideCredentials("https://user:pa?ss@example.com/r.git"), "https://***@example.com/r.git");
  assert.equal(hideCredentials("https://user:pa#ss@example.com/r.git?x=1"), "https://***@example.com/r.git?x=1");
  assert.equal(hideCredentials("ssh://git:pa?ss@example.com/r"), "ssh://git:***@example.com/r");
  assert.equal(hideUrl("https://bot:pa?s#s@example.com/r.git"), "https://***@example.com/r.git");
  assert.equal(said("fatal: unable to access 'https://bot:pa?ss@example.com/r.git/': x"), "fatal: unable to access 'https://***@example.com/r.git/': x");
  assert.equal(hideCredentials("https://u:p@example.com?email=me@example.org&access_token=SECRET"), "https://***@example.com?email=me@example.org&access_token=***");
  assert.equal(hideCredentials("https://example.com:8443?email=me@example.org"), "https://***@example.org");
  // The query started in what was hidden as a user part: it is read from the host after it.
  assert.equal(hideCredentials("https://example.com:8443?email=me@example.org&access_token=SECRET"), "https://***@example.org&access_token=***");
  assert.equal(hideCredentials("https://[::1]:8443?email=me@example.org&access_token=SECRET"), "https://***@example.org&access_token=***");
  assert.equal(said("fatal: unable to access 'https://example.com:8443?email=me@example.org&private_token=SECRET/': x"), "fatal: unable to access 'https://***@example.org&private_token=***': x");
  // A ? later in the outer query is not where the inner URL's own query starts.
  assert.equal(hideCredentials("https://example.com/cb?redirect=https://app.example/done&access_token=SECRET&next=/p?q=1"), "https://example.com/cb?redirect=https://app.example/done&access_token=***&next=/p?q=1");
  assert.equal(hideCredentials("https://example.com/?next=https://x.example/&access_token=SECRET?x=1"), "https://example.com/?next=https://x.example/&access_token=***?x=1");
  assert.equal(said("fatal: unable to access 'https://example.com/r.git?redirect=https://x.example/done&private_token=SECRET&n=a?b/': x"),
    "fatal: unable to access 'https://example.com/r.git?redirect=https://x.example/done&private_token=***&n=a?b/': x");
  assert.equal(said("fatal: unable to access 'https://example.com/O'Brien/r.git?private_token=SECRET/': The requested URL returned error: 403"),
    "fatal: unable to access 'https://example.com/O'Brien/r.git?private_token=***': The requested URL returned error: 403");
  assert.equal(hideUrl("https://example.com/it's/r'.git?private_token=SECRET"), "https://example.com/it's/r'.git?private_token=***");
  assert.equal(hideUrl("https://bot:tok@example.com/r'.git?token=SEC'RET"), "https://***@example.com/r'.git?token=***");
  for (const name of ["private%5Ftoken", "%74oken", "pass%77ord", "%73ig", "%41ccess_Token"]) {
    assert.equal(hideCredentials(`https://example.com/r?a=1&${name}=SECRET&b=2`), `https://example.com/r?a=1&${name}=***&b=2`, name);
  }
  assert.equal(hideCredentials("https://example.com/r?a%5Bb%5D=1&c=2"), "https://example.com/r?a%5Bb%5D=1&c=2");
  assert.equal(hideCredentials("https://example.com/r?password=pa?ss&x=1"), "https://example.com/r?password=***&x=1");
  assert.equal(hideCredentials("https://example.com/r?token=ab;cd"), "https://example.com/r?token=***");
  assert.equal(hideCredentials("https://example.com/r?token=ab;x=1"), "https://example.com/r?token=***;x=1");
  assert.equal(hideCredentials("https://example.com/r?token=ab?x=1"), "https://example.com/r?token=***?x=1");
  assert.equal(hideCredentials("https://example.com:8443/a:b/r?token=SECRET"), "https://example.com:8443/a:b/r?token=***");
  assert.equal(hideCredentials("https://example.com/r?user=me&pass=SECRET&pw=SECRET"), "https://example.com/r?user=me&pass=***&pw=***");
  assert.equal(hideCredentials("https://example.com/r?bypass=1&swipe=2&compass=3"), "https://example.com/r?bypass=1&swipe=2&compass=3");
}

// hideEnds cuts before it hides: what the cut leaves of a URL with credentials on either side
// of it is hidden too, whichever unit of the URL the cut falls on, and the parts stay within
// max. A plain URL cut there loses its host (more than needed, never less).
{
  const token = "T".repeat(3000);
  const line = `${"x".repeat(5000)} https://bot:${token}@example.com/r ${"y".repeat(5000)}`;
  for (let max = 4000; max < line.length; max += 37) {
    const { head, tail, omitted } = hideEnds(line, max);
    assert.ok(omitted > 0 && head.length + 1 + tail.length <= max, String(max));
    assert.equal(/TT|bot:/.test(head + tail), false, `${max}: ${head.slice(-40)} | ${tail.slice(0, 40)}`);
  }
  const at = hideEnds(`${"x".repeat(3000)}https://example.com/path ${"y".repeat(6000)}`, 6031);
  assert.ok(at.head.endsWith("xhttps://***"), at.head.slice(-30));
  // A cut at a line break leaves whole lines, hidden as they are.
  const whole = hideEnds("https://ci:SECRET@example.com/r\n".repeat(400), 4000);
  for (const kept of [...whole.head.split("\n"), ...whole.tail.split("\n").filter(Boolean)]) assert.equal(kept, "https://***@example.com/r");
  // A user part shorter than *** grows when hidden: what goes over max is left out and counted.
  const grow = Array.from({ length: 3000 }, () => "a://b@c").join(" ");
  const g = hideEnds(grow, 4000);
  assert.ok(g.head.length + 1 + g.tail.length <= 4000 && g.omitted > 20000, String(g.omitted));
  const short = hideEnds("a://b@c ".repeat(500).trim(), 4000);
  assert.ok(short.head.length + (short.omitted ? 1 + short.tail.length : 0) <= 4000 && !/b@/.test(short.head + short.tail));
  // A cut inside a scheme leaves the part after it a scheme that may not be the URL's:
  // "foossh://…" cut to "ssh://…" has its whole user part hidden, as foossh's is.
  const inScheme = `${"x".repeat(8000)} foossh://${"TOKEN".repeat(10)}@example.com/r ${"y".repeat(2000)}`;
  let cutThere = 0;
  for (let max = 4000; max < 4300; max++) {
    const { head, tail } = hideEnds(inScheme, max);
    if (tail.startsWith("ssh://")) cutThere++;
    assert.equal((head + tail).includes("TOKEN"), false, `${max}: ${tail.slice(0, 30)}`);
  }
  assert.ok(cutThere > 0);
}

// A cut at any unit of a URL with a secret in its query (in the user part, the host, the path,
// a parameter's name or its value) leaves none of the secret on either side: what the cut
// leaves at the start of the end part is hidden as it would be with the URL whole.
{
  const urls = [
    "https://bot:UUUU@example.com/r.git?a=1&private_token=QQQQQQ&b=2#x",
    "https://example.com/r.git?a=1&private_token=QQQQQQ;sig=QQ&next=https://example.com/s?key=QQQQ",
    "ssh://git:UUUU@example.com/r?token=QQQQQQ",
    "https://example.com?email=me@example.org&access_token=QQQQQQ&b=2",
    "https://example.com/cb?redirect=https://x.example/y&access_token=QQQQQQ",
    "https://example.com/O'Brien/r.git?private_token=QQQQQQ",
    "https://example.com/r?password=QQ?QQ&x=1",
    "https://example.com/?next=https://u:UUUU@x.example/&access_token=QQQQQQ?x=1",
    "https://bot:UU?UU@example.com/r.git?x=1",
    "https://bot:UU#U?U@example.com/r.git",
    "ssh://git:UU?UU@example.com/r",
    "https://example.com:8443?email=me@example.org&access_token=QQQQQQ",
  ];
  for (const url of urls) {
    // A line of one long part: each part is cut at max's half (keepEnds), so max picks the unit.
    const early = `x ${url} ${"y".repeat(4000)}`, late = `${"x".repeat(4000)} ${url} y`;
    for (let i = 0; i <= url.length; i++) {
      const { head } = hideEnds(early, 2 * (2 + i) + 1);
      assert.equal(/[QU]/.test(head), false, `${url} cut at ${i}: ${head.slice(-30)}`);
      const { tail } = hideEnds(late, 2 * (url.length + 2 - i) + 1);
      assert.equal(/[QU]/.test(tail), false, `${url} cut at ${i}: ${tail.slice(0, 30)}`);
    }
  }
  // A URL too long to read back from the cut: the end part's first parameter is hidden.
  const long = `${"x".repeat(9000)} https://example.com/${"p".repeat(9000)}?token=${"Q".repeat(9000)}&b=2 ${"y".repeat(3000)}`;
  for (let max = 4000; max < long.length; max += 97) {
    const { head, tail } = hideEnds(long, max);
    assert.equal(/Q/.test(head + tail), false, `${max}: ${head.slice(-30)} | ${tail.slice(0, 30)}`);
  }
}

// hideCredentials finds a URL from its "://": it hides what this regex would, on random
// lines of the pieces that decide it (where a scheme starts, where a user part ends).
{
  const CREDENTIALS = /(?<![A-Za-z])([A-Za-z][A-Za-z0-9+.-]*):\/\/([^\s/"]+)@/g;
  const byRegex = (s) => s.replace(CREDENTIALS, (all, scheme, user) => {
    if (!/(^|\+)ssh(\+|$)/i.test(scheme)) return `${scheme}://***@`;
    const at = user.indexOf(":");
    return at < 0 ? all : `${scheme}://${user.slice(0, at)}:***@`;
  });
  const pieces = ["a", "s", "h", "ssh", "https", "git+", "+", ".", "-", "1", "_", "://", ":", "/", "@", " ", "\n", '"', "\x1b[31m", "é", "😀", "\u00a0", "tok", "foossh", "SSH"];
  let seed = 7, hidden = 0;
  const next = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let i = 0; i < 30000; i++) {
    let s = "";
    for (let j = 1 + next(20); j > 0; j--) s += pieces[next(pieces.length)];
    const want = byRegex(s);
    if (want !== s) hidden++;
    assert.equal(hideCredentials(s), want, JSON.stringify(s));
  }
  assert.ok(hidden > 100, String(hidden));
  // A long hexadecimal word before a URL is read once.
  const hex = Array.from({ length: 100000 }, (_, i) => "0123456789abcdef"[(i * 7 + 3) % 16]).join("");
  assert.equal(hideCredentials(`key ${hex} https://bot:tok@example.com/r`), `key ${hex} https://***@example.com/r`);
}

// Each part of a text is read about once: native searches and regexes over it read a few times
// its length, on a line of URLs with no credentials and an @ after them too (looked for back
// from each URL, it was read again for each). The app's engine has no JIT, so what is read
// counts.
{
  const counted = (fn) => {
    const { indexOf, lastIndexOf } = String.prototype;
    let read = 0;
    String.prototype.indexOf = function (s, from = 0) { const r = indexOf.call(this, s, from); read += (r < 0 ? this.length : r) - Math.max(0, from); return r; };
    String.prototype.lastIndexOf = function (s, from = Infinity) { const r = lastIndexOf.call(this, s, from); read += Math.min(from, this.length - 1) - Math.max(r, 0); return r; };
    // A regex reads from where it starts to the end of its match, or to the end of the text when
    // a search finds nothing.
    const { exec } = RegExp.prototype;
    RegExp.prototype.exec = function (s) {
      const text = String(s), start = this.global || this.sticky ? this.lastIndex : 0, m = exec.call(this, text);
      read += (m ? m.index + m[0].length : this.sticky ? start : text.length) - start;
      return m;
    };
    try { fn(); } finally { String.prototype.indexOf = indexOf; String.prototype.lastIndexOf = lastIndexOf; RegExp.prototype.exec = exec; }
    return read;
  };
  const lines = {
    plain: `${"a://b ".repeat(10000)}x@y`,
    json: `${'"url":"https://api.example.com/r/1","html_url":"https://example.com/r/1",'.repeat(800)}"email":"a@b.c"`,
    // npm's log: scoped packages (@babel/core) first, then thousands of plain ones.
    npm: `${"GET 200 https://registry.npmjs.org/@babel%2fcore 12ms\n".repeat(70)}${"GET 200 https://registry.npmjs.org/lodash 3ms\n".repeat(1500)}GET 200 https://registry.npmjs.org/@types%2fnode\n`,
    // A CI log: a query on every URL, none of them secret.
    query: `${"GET 200 https://ci.example.com/build?id=1&page=2 3ms\n".repeat(1500)}`,
    // A hook that joins URLs with commas: each URL's run ends where the next URL starts.
    commas: `${"https://ci.example.com/b?id=1,".repeat(2000)}\n`,
  };
  for (const [name, text] of Object.entries(lines)) {
    let out;
    const read = counted(() => { out = hideCredentials(text); });
    assert.equal(out, text, name);
    assert.ok(read < 6 * text.length, `${name}: ${read} read for ${text.length}`);
  }
  // A commit message's argument is hidden only where it shows, its first line's start.
  const message = `see https://bot:tok@example.com/r ${"https://example.com/docs ".repeat(40000)}x@y`;
  let command;
  const read = counted(() => { command = consoleEntry(call({ args: ["commit", "-m", message] })).command; });
  assert.equal(command, "git commit -m 'see https://***@example.com/r https://example.com/docs https…'");
  assert.ok(read < 2 * message.length, String(read));
}

// A regex that goes back over what it read costs more than the count above sees: a line of
// thousands of characters that a regex could read again from each of its parts (a remote may
// print one) still takes milliseconds.
{
  const long = 200000;
  const lines = {
    names: `remote: https://example.com/r?${"key".repeat(long / 3)}`,
    percent: `remote: https://example.com/r?%${"key".repeat(long / 3)}`,
    values: `remote: https://example.com/r?token=${";a".repeat(long / 2)}`,
    quotes: `remote: https://example.com/r?${"a'".repeat(long / 2)}`,
    colons: `remote: https://example.com/r?${"x:".repeat(long / 2)}`,
    users: `remote: https://${"a@".repeat(long / 2)}`,
    // A name with an = but no value after it: empty, at the URL's end, or before a parameter.
    emptyValue: `remote: https://example.com/r?${"key".repeat(long / 3)}= x`,
    beforeAnd: `remote: https://example.com/r?${"key".repeat(long / 3)}=&x=1`,
    beforeSemicolon: `remote: https://example.com/r?${"key".repeat(long / 3)}=;x=1`,
    beforeAsk: `remote: https://example.com/r?${"key".repeat(long / 3)}=?x=1`,
    percentEmpty: `remote: https://example.com/r?%${"key".repeat(long / 3)}=`,
    percents: `remote: https://example.com/r?${"%k".repeat(long / 2)}`,
  };
  for (const [name, text] of Object.entries(lines)) {
    const start = performance.now();
    hideCredentials(text);
    hideUrl(text);
    hideEnds(text, 8000);
    const took = performance.now() - start;
    assert.ok(took < 1000, `${name}: ${took.toFixed(0)} ms`);
  }
}

// Hiding lengthens a user part shorter than ***: a part that grows past its share gives up
// a hidden user part whole, and the gap counts git's characters between where the two
// parts end in git's text, not the ones hiding pushed out.
{
  const s = Array.from({ length: 1000 }, () => "https://x@h/y").join(" ");
  const e = consoleEntry(call({ stdout: s }));
  const [head, tail] = e.output.split("\n");
  const back = (part) => part.replaceAll("***", "x");
  assert.ok(s.startsWith(back(head)) && s.endsWith(back(tail)));
  assert.equal(e.omitted.chars, s.length - back(head).length - back(tail).length);
  assert.equal(e.omitted.chars, 10501);
  // On random texts: where each part ends in the text is found by hiding each of its starts
  // and ends (not for a part cut inside a user part, which no whole start or end hides to).
  const pieces = ["https://x@h/y", "https://ab@h", "ssh://g:p@h", "a://b", "x@y", " ", "\n", "😀"];
  let seed = 11, checked = 0;
  const next = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let i = 0; i < 300; i++) {
    let text = "";
    for (let j = 5 + next(30); j > 0; j--) text += pieces[next(pieces.length)];
    for (const max of [12, 25, 40, 70]) {
      const cut = hideEnds(text, max);
      assert.ok(cut.head.length + cut.tail.length <= max, JSON.stringify([text, max]));
      if (!cut.omitted) continue;
      let p = text.length, q = 0;
      while (p >= 0 && hideCredentials(text.slice(0, p)) !== cut.head) p--;
      while (q <= text.length && hideCredentials(text.slice(q)) !== cut.tail) q++;
      if (p < 0 || q > text.length) continue;
      assert.equal(cut.omitted, text.slice(p, q).replace(/[\ud800-\udbff][\udc00-\udfff]/g, "_").length, JSON.stringify([text, max]));
      checked++;
    }
  }
  assert.ok(checked > 300, String(checked));
}

// A command line of many paths is cut at 4,000 characters, its start kept: the command
// and its first paths say what ran.
{
  assert.equal(OUTPUT_CHARS, 4000);
  const paths = Array.from({ length: 1000 }, (_, i) => `src/file-${i}.txt`);
  const many = consoleEntry(call({ args: ["rm", "--", ...paths] }));
  assert.equal(many.command.length, 4001);
  assert.ok(many.command.startsWith("git rm -- src/file-0.txt src/file-1.txt"));
  assert.ok(many.command.endsWith("…"));
}

// Output of 4,000 characters or fewer is kept whole, with no gap.
{
  const exact = consoleEntry(call({ stdout: "o".repeat(4000) }));
  assert.equal(exact.output, "o".repeat(4000));
  assert.equal("omitted" in exact, false);
}

// Longer output keeps its start and its end, about half each, and leaves out the middle:
// git says what went wrong last (a push's "error: failed to push some refs" after a hook's
// long output). The record says where the gap is and how much went, in no language:
// omitted: { after: lines kept before it, chars: characters left out }.
{
  const lines = Array.from({ length: 100 }, (_, n) => `hook line ${String(n).padStart(3, "0")} ${"x".repeat(50)}`);
  const said = "error: failed to push some refs to 'origin'";
  const whole = `${lines.join("\n")}\n${said}`;
  const e = consoleEntry(call({ code: 1, stdout: `${lines.join("\n")}\n`, stderr: `${said}\n` }));
  assert.ok(e.output.length <= OUTPUT_CHARS, String(e.output.length));
  const kept = e.output.split("\n"), { after, chars } = e.omitted;
  const head = kept.slice(0, after), tail = kept.slice(after);
  assert.equal(kept.at(-1), said, "git's last line stays");
  // Whole lines on both sides of the gap.
  assert.deepEqual(head, lines.slice(0, head.length));
  assert.deepEqual(tail, [...lines.slice(lines.length - tail.length + 1), said]);
  // What went is exactly the middle, the two line breaks around it included.
  assert.equal(head.join("\n").length + chars + tail.join("\n").length, whole.length);
  for (const part of [head, tail]) {
    const n = part.join("\n").length;
    assert.ok(n > 1000 && n < 2000, `about half each: ${n}`);
  }
}

// One line longer than the limit is cut inside it, and so is a part whose only line break
// is in its first half: keeping whole lines would throw away most of what fits.
{
  const e = consoleEntry(call({ stdout: `${"a".repeat(3000)}${"b".repeat(3000)}` }));
  assert.equal(e.output, `${"a".repeat(1999)}\n${"b".repeat(1999)}`);
  assert.deepEqual(e.omitted, { after: 1, chars: 6000 - 2 * 1999 });
  const far = consoleEntry(call({ stdout: `short\n${"a".repeat(5000)}` }));
  assert.equal(far.output.split("\n")[0], "short");
  assert.equal(far.output.split("\n")[1].length, 1999 - "short\n".length);
}

// Korean and other text past ASCII: the parts are cut between characters, never inside
// one (an emoji is two UTF-16 halves), and the record stays as small in UTF-8 as before.
// The count left out is in characters as a person counts them (an emoji is one), while
// the limit stays in UTF-16 units.
{
  const lone = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
  const ko = consoleEntry(call({ code: 1, stdout: "가".repeat(5000), stderr: "오류: 일부 레퍼런스를 푸시하지 못했습니다" }));
  assert.ok(ko.output.startsWith("가".repeat(1999)));
  assert.ok(ko.output.endsWith("\n오류: 일부 레퍼런스를 푸시하지 못했습니다"), "the stderr line stays whole");
  for (const odd of ["😀".repeat(3000), `x${"😀".repeat(3000)}`]) {
    const e = consoleEntry(call({ stdout: odd }));
    assert.equal(lone.test(e.output), false, "no half of a character");
    assert.deepEqual(readEntries(appendEntries(null, [e]))[0].output, e.output);
    assert.equal([...e.output.replace("\n", "")].length + e.omitted.chars, [...odd].length);
  }
  const emoji = keepEnds("😀".repeat(3000), 4000);
  assert.ok(emoji.head.length + 1 + emoji.tail.length <= 4000);
  assert.deepEqual([[...emoji.head].length, [...emoji.tail].length, emoji.omitted], [999, 999, 1002]);
  // A gap longer than a counting slice, emoji across the slices' ends and mixed with text:
  // counted as a person would, as [...text] counts.
  for (const gap of ["😀".repeat(70000), `x${"😀".repeat(70000)}`, "a😀".repeat(50000)]) {
    const k = keepEnds(gap, 4000);
    assert.equal([...k.head].length + [...k.tail].length + k.omitted, [...gap].length);
  }
  const huge = consoleEntry(call({ stdout: "가".repeat(1000000) }));
  assert.ok(bytes(`${JSON.stringify(huge)}\n`) < OUTPUT_CHARS * 3 + 300, "no bigger than a cut record was");
}

// keepEnds and cutMiddle are the cut itself. cutMiddle is what a dialog or another
// panel's strip gets (ui.js clip): the same start and end with the caller's words for
// the gap on a line between them, all of it within the limit.
{
  assert.deepEqual(keepEnds("short", 10), { head: "short", tail: "", omitted: 0 });
  assert.deepEqual(keepEnds("a\nb\nc\nd\ne\nf\ng", 9), { head: "a\nb", tail: "f\ng", omitted: 7 });
  const en = translator("en"), ko = translator("ko");
  const lines = Array.from({ length: 80 }, (_, n) => `pre-push check ${n + 1} of 80: still running the slow suite`);
  const text = `${lines.join("\n")}\nerror: failed to push some refs to 'origin'`;
  for (const t of [en, ko]) {
    const cut = cutMiddle(text, 4000, (n) => t("ui.omitted", { n }));
    assert.ok(cut.length <= 4000, String(cut.length));
    assert.ok(cut.startsWith(`${lines[0]}\n`));
    assert.ok(cut.endsWith("\nerror: failed to push some refs to 'origin'"));
    const kept = cut.split("\n"), at = kept.findIndex((line) => line === t("ui.omitted", { n: Number(line.match(/\d+/)?.[0]) }));
    assert.ok(at > 0, "a line of words for the gap");
    const head = kept.slice(0, at).join("\n"), tail = kept.slice(at + 1).join("\n"), n = Number(kept[at].match(/\d+/)[0]);
    assert.ok(text.startsWith(head) && text.endsWith(tail));
    assert.equal(head.length + n + tail.length, text.length, "the number is what was left out");
  }
  assert.equal(cutMiddle(text.slice(0, 4000), 4000, () => "gap"), text.slice(0, 4000));
  assert.equal(cutMiddle(null, 4000, () => "gap"), "");
  // A limit with no room for the gap's line keeps within it all the same: its start and
  // end joined by "…", in every language.
  for (const lang of LANGS) {
    const t = translator(lang), mark = (n) => t("ui.omitted", { n });
    for (let max = 0; max <= 60; max++) assert.ok(cutMiddle("x".repeat(100), max, mark).length <= max, `${lang} ${max}`);
  }
  assert.equal(cutMiddle("x".repeat(100), 10, (n) => en("ui.omitted", { n })), "xxxx…xxxx");
  assert.equal(cutMiddle("x".repeat(100), 1, () => "gap"), "…");
  assert.equal(cutMiddle("x".repeat(100), 0, () => "gap"), "");
}

// A record an older version of the mod wrote (output cut at its end with "…", no omitted)
// reads and draws as it was kept. A gap that doesn't fit its output is left out.
{
  const old = '{"id":"m3x-abc","at":1762990000000,"root":"/work/app","on":null,"command":"git push","code":1,"output":"one\\ntwo…"}';
  const [e] = readEntries(`${old}\n`);
  assert.equal(e.output, "one\ntwo…");
  const body = (entry) => consoleRows([entry]).filter((r) => r.kind !== "day" && r.kind !== "command");
  assert.deepEqual(body(e), [{ kind: "output", text: "one" }, { kind: "output", text: "two…" }, { kind: "exit", code: 1 }]);
  for (const omitted of [{ after: 0, chars: 5 }, { after: 2, chars: 5 }, { after: 1, chars: 0 }, { after: 1.5, chars: 5 }, { after: "1", chars: 5 }, "5", null]) {
    assert.deepEqual(body({ ...e, omitted }), body(e), JSON.stringify(omitted));
  }
}

// The console's rows: a gap is one row where the middle was left out, with how much went.
{
  const e = consoleEntry(call({ code: 1, stdout: `${"a".repeat(3000)}\n${"b".repeat(3000)}`, stderr: "fatal: no" }));
  const rows = consoleRows([e]).filter((r) => r.kind !== "day" && r.kind !== "command");
  assert.deepEqual(rows.map((r) => r.kind), ["output", "omitted", "output", "output", "exit"]);
  assert.equal(rows[1].chars, e.omitted.chars);
  assert.equal(rows[3].text, "fatal: no");
}

// The log file: one JSON record per line. What isn't a record (a cut-off last line, a
// line edited by hand) is skipped, not fatal.
{
  const a = consoleEntry(call({ args: ["branch", "a"] })), b = consoleEntry(call({ args: ["branch", "b"] }));
  const text = appendEntries(null, [a, b]);
  assert.equal(text, `${JSON.stringify(a)}\n${JSON.stringify(b)}\n`);
  assert.deepEqual(readEntries(text), [a, b]);
  assert.deepEqual(readEntries(`${text}{"id":"half`), [a, b]);
  assert.deepEqual(readEntries(`not json\n${text}[1]\n{"id":"x"}\n`), [a, b]);
  assert.deepEqual(readEntries(null), []);
  assert.deepEqual(readEntries(""), []);
}

// Past 512 KiB (UTF-8 bytes) the oldest records go first, until the file fits again.
{
  assert.equal(LOG_BYTES, 512 * 1024);
  const big = (i) => consoleEntry(call({ at: i, args: ["commit", "-m", `${i}`], stdout: "가".repeat(3000) }));
  let text = null;
  for (let i = 0; i < 70; i++) text = appendEntries(text, [big(i)]);
  assert.ok(bytes(text) <= LOG_BYTES, `kept ${bytes(text)} bytes`);
  const kept = readEntries(text);
  assert.equal(kept.at(-1).at, 69, "the newest stays");
  const one = bytes(`${JSON.stringify(big(0))}\n`);
  assert.ok(bytes(text) + one > LOG_BYTES, "nothing more went than needed");
  assert.deepEqual(kept.map((e) => e.at), Array.from({ length: kept.length }, (_, i) => 70 - kept.length + i), "the oldest went, in order");
  assert.ok(kept.length < 70);
  // A smaller limit the same way.
  const small = appendEntries(null, [big(1), big(2), big(3)], one * 2);
  assert.deepEqual(readEntries(small).map((e) => e.at), [2, 3]);
}

// The same record written twice (a write that landed though it was reported failed) is kept once.
{
  const a = consoleEntry(call());
  assert.deepEqual(readEntries(appendEntries(appendEntries(null, [a]), [a])), [a]);
}

// The console's rows: per record, the command line with its time, repository and
// machine, then each output line, then the exit code when it failed.
{
  const ok = consoleEntry(call({ args: ["push"], stdout: "", stderr: "To origin\n   a..b  main -> main\n" }));
  const failed = consoleEntry(call({ on: "vps", args: ["pull"], code: 1, stderr: "fatal: no\n" }));
  const quiet = consoleEntry(call({ args: ["branch", "x"] }));
  assert.deepEqual(consoleRows([ok, failed, quiet]), [
    { kind: "day", at: ok.at },
    { kind: "command", id: ok.id, at: ok.at, root: "/work/app", on: null, text: "git push", failed: false },
    { kind: "output", text: "To origin" },
    { kind: "output", text: "   a..b  main -> main" },
    { kind: "command", id: failed.id, at: failed.at, root: "/work/app", on: "vps", text: "git pull", failed: true },
    { kind: "output", text: "fatal: no" },
    { kind: "exit", code: 1 },
    { kind: "command", id: quiet.id, at: quiet.at, root: "/work/app", on: null, text: "git branch x", failed: false },
  ]);
  assert.deepEqual(consoleRows([]), []);
}

// A day row goes before the first record and wherever the local day changes, also when a
// record that started earlier was written after a later one (a long push): the times
// alone (13:27:35) read as today's.
{
  const on = (...parts) => consoleEntry(call({ at: new Date(...parts).getTime(), args: ["branch", String(parts.slice(2).join("-"))] }));
  const a = on(2026, 10, 13, 13, 27, 35), b = on(2026, 10, 13, 23, 59, 59), c = on(2026, 10, 14, 0, 0, 0);
  const d = on(2026, 10, 26, 18, 27, 3), e = on(2026, 10, 25, 23, 0, 0);
  assert.deepEqual(consoleRows([a, b, c, d, e]).map((r) => (r.kind === "day" ? `day ${new Date(r.at).getDate()}` : r.text)), [
    "day 13", "git branch 13-13-27-35", "git branch 13-23-59-59",
    "day 14", "git branch 14-0-0-0",
    "day 26", "git branch 26-18-27-3",
    "day 25", "git branch 25-23-0-0",
  ]);
  const [day] = consoleRows([a]);
  assert.deepEqual(day, { kind: "day", at: a.at }, "the day row holds the time; the screen words it");
}

// Writing through a file whose write takes the text it expects to replace (Herdr's
// writeTextFile): two copies that read the same file each keep their record. The one
// whose write is refused reads again, merges and writes again, three tries at most.
{
  const file = (start) => {
    const f = { text: start, writes: 0 };
    f.io = (hook) => ({
      read: async () => f.text,
      write: async (text, expected) => {
        await hook?.();
        f.writes++;
        if (f.text !== expected) throw new Error("stale snapshot");
        f.text = text;
      },
    });
    return f;
  };
  const a = consoleEntry(call({ args: ["branch", "from-a"] })), b = consoleEntry(call({ args: ["branch", "from-b"] }));
  const base = appendEntries(null, [consoleEntry(call({ args: ["branch", "base"] }))]);
  const f = file(base);
  // Copy B writes between copy A's read and its write: A's first write is refused.
  let once = true;
  const fromA = updateText(f.io(async () => { if (once) { once = false; await updateText(f.io(), (text) => appendEntries(text, [b])); } }), (text) => appendEntries(text, [a]));
  assert.deepEqual(await fromA, { ok: true, text: f.text });
  assert.deepEqual(readEntries(f.text).map((e) => e.command), ["git branch base", "git branch from-b", "git branch from-a"]);
  // A file that doesn't exist yet is created (expected null).
  const empty = file(null);
  assert.equal((await updateText(empty.io(), (text) => appendEntries(text, [a]))).ok, true);
  assert.deepEqual(readEntries(empty.text), [a]);
  // Refused every time: it gives up after three writes and says why.
  const busy = file(base);
  const r = await updateText(busy.io(async () => { busy.text += "\n"; }), (text) => appendEntries(text, [a]));
  assert.equal(r.ok, false);
  assert.match(r.err, /stale snapshot/);
  assert.equal(busy.writes, 3);
  // A read that fails is a failure too, with nothing written.
  const unreadable = { read: async () => { throw new Error("denied"); }, write: async () => { throw new Error("written"); } };
  assert.deepEqual(await updateText(unreadable, (t) => t), { ok: false, err: "denied" });
  // Nothing to change (the change returns the same text): nothing is written.
  const same = file(base);
  assert.deepEqual(await updateText(same.io(), (text) => text), { ok: true, text: base });
  assert.equal(same.writes, 0);
}

// A real push that a pre-push hook refuses after printing 80 lines (about 5,000
// characters, on stdout, before git's error on stderr): the console's record keeps the
// hook's first lines and ends with git's own error, and what a dialog gets of the push's
// words (remoteFailure, then ui.js clip) holds both and still finds its record.
{
  // git's words in English, and the person's own git config (hooksPath, helpers) left out.
  const env = { ...process.env, LC_ALL: "C", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  const exec = (cmd, args = [], { cwd } = {}) => new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, env }, (err, stdout, stderr) => {
      if (err && typeof err.code !== "number") return reject(err);
      resolve({ code: err ? err.code : 0, stdout, stderr });
    });
  });
  const sh = (cwd, cmd) => execFileSync("sh", ["-c", cmd], { cwd, encoding: "utf8", env });
  const base = realpathSync(mkdtempSync(`${tmpdir()}/git-tools-console-`));
  const repo = `${base}/repo`;
  mkdirSync(repo);
  // The remote by a path relative to the repository: the temporary folder's name may hold
  // spaces. set -e: a step that fails stops the setup instead of passing unseen.
  sh(repo, `set -e
git init -q -b feat/one && git config user.email t@t && git config user.name t
echo 1 > a.txt && git add -A && git commit -q -m first
git clone -q --bare . ../remote.git && git remote add origin ../remote.git && git fetch -q origin && git branch -q --set-upstream-to=origin/feat/one
echo 2 > a.txt && git commit -qam second`);
  writeFileSync(`${repo}/.git/hooks/pre-push`, `#!/bin/sh
i=1
while [ $i -le 80 ]; do echo "pre-push check $i of 80: still running the slow suite, please wait"; i=$((i+1)); done
exit 1
`);
  sh(repo, "chmod +x .git/hooks/pre-push");
  const records = [];
  const git = makeGit(exec, null, { record: (c) => { records.push(consoleEntry(c)); } });
  const r = await push(git, repo);
  assert.equal(r.ok, false);
  assert.ok(r.out.length > OUTPUT_CHARS, String(r.out.length));
  const e = records.find((x) => x.command.startsWith("git push"));
  assert.equal(e.code, 1);
  assert.ok(e.output.startsWith("pre-push check 1 of 80: still running the slow suite"), e.output.slice(0, 80));
  assert.match(e.output, /\nerror: failed to push some refs to '[^\n]*'$/);
  assert.ok(e.omitted.chars > 0);
  assert.deepEqual(consoleRows([e]).filter((x) => x.kind === "omitted"), [{ kind: "omitted", chars: e.omitted.chars }]);
  const en = translator("en");
  const dialog = cutMiddle(remoteFailure(en, r, "push").err, 4000, (n) => en("ui.omitted", { n }));
  assert.ok(dialog.startsWith("pre-push check 1 of 80"));
  assert.match(dialog, /error: failed to push some refs/);
  assert.equal(inConsole(dialog), true);
}

// Clear All: only the records added after the last one read when it was pressed show, with
// a day row of their own; the log isn't touched. Nothing pressed: all of them.
{
  const day = Date.UTC(2026, 0, 5, 12);
  const at = (h) => day + h * 3600_000;
  const log = [
    { id: "a", at: at(0), root: "/r", command: "git fetch", code: 0, output: "" },
    { id: "b", at: at(1), root: "/r", command: "git push", code: 1, output: "rejected" },
    { id: "c", at: at(2), root: "/r", command: "git pull", code: 0, output: "" },
  ];
  assert.deepEqual(afterClear(log, null), log);
  assert.deepEqual(afterClear(log, "b").map((e) => e.id), ["c"]);
  assert.deepEqual(afterClear(log, "c"), []);
  assert.deepEqual(consoleRows(afterClear(log, "b")).map((r) => r.kind), ["day", "command"]);
  assert.equal(log.length, 3);
  // A long push on one repository started before a commit on another and ended after it:
  // its record is added last with the earlier time. Cleared after the commit, it still shows.
  const late = [
    { id: "commit", at: at(5), root: "/b", command: "git commit -m x", code: 0, output: "" },
    { id: "push", at: at(4), root: "/a", command: "git push", code: 1, output: "rejected" },
  ];
  assert.deepEqual(afterClear(late, "commit").map((e) => e.id), ["push"]);
  // The record cleared after was dropped from the front to keep the log small: what is left
  // came after it.
  assert.deepEqual(afterClear(log.slice(2), "b").map((e) => e.id), ["c"]);
}

// A long output's count is not kept past the run of code that cut it: after a 6.8 MB output
// and a short one go to the console, the heap all mods share comes back to where it was. Run
// under node, whose heap counts strings and lets a test start a collection.
{
  const child = `
    import { consoleEntry } from ${JSON.stringify(new URL("./git-console.js", import.meta.url).href)};
    const heap = async () => { await new Promise((r) => setTimeout(r, 0)); gc(); gc(); return process.memoryUsage().heapUsed; };
    const before = await heap();
    (() => {
      const out = Array.from({ length: 90000 }, (_, i) => "GET 200 https://ci.example.com/b?id=" + i + "&private_token=glpat-AbCdEf123456 3ms\\n").join("");
      consoleEntry({ at: 1, args: ["fetch"], code: 0, stdout: out, stderr: "" });
    })();
    consoleEntry({ at: 2, args: ["status"], code: 0, stdout: "ok", stderr: "" });
    console.log(Math.round((await heap() - before) / 1024));
  `;
  const r = spawnSync("node", ["--expose-gc", "--input-type=module", "-e", child], { encoding: "utf8" });
  if (r.error) console.log(`skip: the heap after a long output (node: ${r.error.code})`);
  else {
    assert.equal(r.status, 0, r.stderr);
    const grew = Number(r.stdout.trim());
    assert.ok(grew < 1024, `${grew} KiB kept`);
  }
}
console.log("ok");
