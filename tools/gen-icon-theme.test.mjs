// node tools/gen-icon-theme.test.mjs: the lookup hints never answer less than the pattern, a
// pattern fix lands only on the source pattern it names and takes the names that pattern misses,
// each fix only widens its rule, and regenerating the Icon theme gives the committed bytes. The
// last two checks read the source, so they run only when ICON_THEME_SOURCE names the unpacked
// iconGenerator folder (see gen-icon-theme.mjs); without it they are skipped, since the mod's
// own tests read only the committed output.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { DATA_FILE, PATTERN_FIXES, assertFixesKept, fixPatterns, generate, hintOf, sourceRules } from "./gen-icon-theme.mjs";

// Would the mod try this rule for `name`? Filed under the whole name or the last extension
// (when it is filed at all), and holding one of the needles (when it has any).
const tried = (hint, name) => {
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot + 1) : undefined;
  if ((hint.names || hint.exts) && !(hint.names?.includes(name) || hint.exts?.includes(ext))) return false;
  return !hint.needles || hint.needles.some((needle) => name.includes(needle));
};

// "\s" in a pattern: a name holding any character JavaScript's \s matches (U+3000, U+2003,
// U+202F, ... besides the ASCII ones) still reaches the rule.
{
  const spaces = [];
  for (let code = 0; code <= 0xffff; code++) if (/^\s$/.test(String.fromCharCode(code))) spaces.push(String.fromCharCode(code));
  assert.ok(spaces.includes("　") && spaces.includes(" "), "JavaScript's \\s");
  for (const [pattern, around] of [["a\\sb", (c) => `a${c}b`], ["x\\s\\.md", (c) => `x${c}.md`], ["foo\\.[\\s]?txt", (c) => `foo.${c}txt`]]) {
    const hint = hintOf(pattern), re = new RegExp(`^(?:${pattern})$`);
    for (const c of spaces) {
      const name = around(c);
      assert.ok(re.test(name), `${pattern} matches ${JSON.stringify(name)}`);
      assert.ok(tried(hint, name), `${pattern} ${JSON.stringify(hint)} leaves out ${JSON.stringify(name)}`);
    }
  }
}

// A "+" after the extension is a quantifier, not part of it: ".*\.c+$" is not decided by the
// extension alone, and every name it matches still reaches the rule.
{
  for (const [pattern, names, not] of [[".*\\.c+$", ["x.c", "x.cc"], ["x.c+"]], [".*\\.(c+|h)$", ["x.c", "x.cc", "x.h"], ["x.c+"]]]) {
    const hint = hintOf(pattern), re = new RegExp(`^(?:${pattern})$`);
    assert.notEqual(hint.sure, true, `${pattern} ${JSON.stringify(hint)} is not sure`);
    for (const name of names) {
      assert.ok(re.test(name), `${pattern} matches ${name}`);
      assert.ok(tried(hint, name), `${pattern} ${JSON.stringify(hint)} leaves out ${name}`);
    }
    for (const name of not) assert.ok(!re.test(name), `${pattern} does not match ${name}`);
  }
  // Plain extensions keep the shortcut, "-" included (a literal outside a class).
  assert.deepEqual(hintOf(".*\\.(md|x-y)$"), { sure: true, exts: ["md", "x-y"] });
}

// A pattern fix replaces the one rule of its kind and name, only while that rule holds the
// source pattern the fix names, and that rule must not be left out; anything else stops the run.
{
  const fix = { kind: "file", name: "A", source: "a(b)", pattern: "a(b)?", why: "" };
  assert.deepEqual(
    fixPatterns("file", [{ name: "A", pattern: "a(b)" }, { name: "B", pattern: "a(b)" }], [fix]),
    [{ name: "A", pattern: "a(b)?" }, { name: "B", pattern: "a(b)" }],
  );
  assert.deepEqual(fixPatterns("folder", [{ name: "A", pattern: "a(b)" }], [fix]), [{ name: "A", pattern: "a(b)" }]);
  assert.throws(() => fixPatterns("file", [{ name: "A", pattern: "a(b)c" }], [fix]), /the source pattern is "a\(b\)c"/);
  assert.throws(() => fixPatterns("file", [{ name: "B", pattern: "a(b)" }], [fix]), /0 in the source/);
  assert.throws(() => fixPatterns("file", [{ name: "A", pattern: "a(b)" }, { name: "A", pattern: "a(b)" }], [fix]), /2 in the source/);
  assert.throws(() => fixPatterns("file", [{ name: "A", pattern: "a(b)" }], [{ ...fix, kind: "files" }]), /neither "file" nor "folder"/);
  assert.throws(() => assertFixesKept([{ kind: "file", name: "A", reason: "missing icon /icons/files/a.svg" }], [fix]), /left out \(missing icon/);
  assert.doesNotThrow(() => assertFixesKept([{ kind: "folder", name: "A", reason: "missing icon /icons/folders/a.svg" }], [fix]));
}

// The way the build and the mod run a pattern on a file at `path`: on the path with a leading
// "/" when the pattern holds "/", else on the file's name.
const whole = (pattern) => new RegExp(`^(?:${pattern})$`);
const inputOf = (pattern, path) => (pattern.includes("/") ? `/${path}` : path.slice(path.lastIndexOf("/") + 1));
const listedName = (listed) => listed.replaceAll("*", "x");

// Every shipped fix names a rule once per kind and says why, and takes each name in its `misses`
// ("*" read as "x"), none of which its source pattern takes.
{
  const seen = new Set();
  for (const fix of PATTERN_FIXES) {
    const id = `${fix.kind} rule ${fix.name}`;
    assert.ok(fix.kind === "file" || fix.kind === "folder", `${id}: kind`);
    assert.ok(!seen.has(`${fix.kind}:${fix.name}`), `${id} is listed twice`);
    seen.add(`${fix.kind}:${fix.name}`);
    assert.ok(fix.why && fix.misses.length > 0, `${id}: why and misses`);
    assert.notEqual(fix.pattern, fix.source, `${id}: the same pattern`);
    for (const listed of fix.misses) {
      const name = listedName(listed);
      assert.ok(!whole(fix.source).test(inputOf(fix.source, name)), `${id}: the source pattern takes ${name}`);
      assert.ok(whole(fix.pattern).test(inputOf(fix.pattern, name)), `${id}: the fix misses ${name}`);
    }
  }
}

const src = process.env.ICON_THEME_SOURCE;
if (!src) {
  console.log("skip: set ICON_THEME_SOURCE to the unpacked iconGenerator folder to compare");
  console.log("ok");
  process.exit(0);
}

// Each fix only widens its rule: over every name the source's rules of its kind list ("*" read
// as "x"), at the top and in a folder, a file the source pattern takes the fix takes too, each
// pattern run as the mod runs it. Its `misses` are names its own rule lists.
{
  const rules = sourceRules(src);
  const listed = (rule) => (rule.fileNames ?? rule.folderNames ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  for (const fix of PATTERN_FIXES) {
    const id = `${fix.kind} rule ${fix.name}`;
    const own = listed(rules[fix.kind].find((rule) => rule.name === fix.name));
    for (const name of fix.misses) assert.ok(own.includes(name), `${id}: ${name} is not a name it lists`);
    const source = whole(fix.source), fixed = whole(fix.pattern);
    for (const name of new Set(rules[fix.kind].flatMap(listed).map(listedName))) {
      for (const path of [name, `src/${name}`]) {
        if (source.test(inputOf(fix.source, path))) {
          assert.ok(fixed.test(inputOf(fix.pattern, path)), `${id}: the source pattern takes ${JSON.stringify(path)}, the fix does not`);
        }
      }
    }
  }
}

const committed = join(dirname(fileURLToPath(import.meta.url)), "../mods/git-tools");
const out = mkdtempSync(join(tmpdir(), "icon-theme-"));

const listFiles = (dir) =>
  readdirSync(dir, { recursive: true })
    .map(String)
    .filter((f) => statSync(join(dir, f)).isFile())
    .sort();

try {
  generate(src, out);
  const made = listFiles(join(out, "icons/theme"));
  assert.deepEqual(made, listFiles(join(committed, "icons/theme")), "same files in icons/theme");
  for (const f of [...made.map((f) => join("icons/theme", f)), DATA_FILE]) {
    assert.ok(readFileSync(join(out, f)).equals(readFileSync(join(committed, f))), `${f} differs`);
  }
  console.log(`${made.length + 1} files match ${relative(process.cwd(), committed) || "."}`);
} finally {
  rmSync(out, { recursive: true, force: true });
}

console.log("ok");
