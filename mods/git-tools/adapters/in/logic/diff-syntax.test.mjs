// node diff-syntax.test.mjs: the Diff tab's syntax colors, language by language, and how
// fast a largest diff is painted without a JIT (no app, no git).
import "../../../../../tools/test-env.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { diffSyntax, paintJob, paintSome, KINDS, pieceStart, pieceKind, layers, LONG_LINE, SLICE } from "./diff-syntax.js";
import { letGo } from "./let-go.js";

// Each line's colored pieces as "kind text" (text trimmed); plain pieces are left out.
function described(text, painted) {
  if (!painted) return [];
  return painted.flatMap((n, k) => {
    const kind = KINDS[pieceKind(n)];
    const end = k + 1 < painted.length ? pieceStart(painted[k + 1]) : text.length;
    return kind === "plain" ? [] : [`${kind} ${text.slice(pieceStart(n), end).trim()}`];
  });
}
function paintAll(path, rows) {
  const job = paintJob(diffSyntax(path), rows);
  assert.ok(job, `${path} has a syntax`);
  while (!paintSome(job));
  return job.colors;
}
const colored = (path, lines) => paintAll(path, lines.map((text) => ({ kind: "context", text }))).map((p, i) => described(lines[i], p));
const one = (path, line) => colored(path, [line])[0];

// ---- languages

// JavaScript and TypeScript.
assert.deepEqual(one("a.ts", 'import { x } from "./y.js";'), ["keyword import", "keyword from", 'string "./y.js"']);
assert.deepEqual(one("a.ts", "export async function load(path: string): Promise<number> {"),
  ["keyword export async function", "function load", "type string", "type Promise", "type number"]);
assert.deepEqual(one("a.js", 'const re = /a"b/g; // note'), ["keyword const", 'string /a"b/g', "comment // note"]);
assert.deepEqual(one("a.js", "return x.type + 1.5e-3 * 0xFF / 2;"), ["keyword return", "number 1.5e-3", "number 0xFF", "number 2"]);
// A soft keyword is one only before what it can stand before; a member name is never one.
assert.deepEqual(one("a.ts", "let type = 1; obj.get(1); get(2); const MAX_N = 3;"),
  ["keyword let", "number 1", "function get", "number 1", "function get", "number 2", "keyword const", "constant MAX_N", "number 3"]);
assert.deepEqual(one("a.tsx", "class Foo extends Bar<T> {}"), ["keyword class", "type Foo", "keyword extends", "type Bar"]);
assert.deepEqual(one("a.ts", "@Component({ a: true, b: null, c: undefined })"), ["function @Component", "constant true", "constant null", "constant undefined"]);
assert.deepEqual(colored("a.js", ["const s = `a ${b}", "c`; /* open", "  still */ x();"]),
  [["keyword const", "string `a ${b}"], ["string c`", "comment /* open"], ["comment still */", "function x"]]);
// JSX and TSX: the slash of a closing tag starts no regular expression.
assert.deepEqual(colored("a.tsx", ['return <li><a href="/x">x</a></li>;', "<p>Hello <b>world</b></p>"]), [["keyword return", 'string "/x"'], ["type Hello"]]);
// Nor a slash in JSX text after "}" or a tag's ">"; after "=>" it does.
assert.deepEqual(colored("a.tsx", ["<span>{count}/{total}</span>", "<span>/</span>", "xs.filter((s) => /^a/.test(s));"]), [[], [], ["function filter", "string /^a/", "function test"]]);
// A first line's #! is a comment; Rust's #![ is an attribute.
assert.deepEqual(colored("a.js", ["#!/usr/bin/env node", "const x = /re/;"]), [["comment #!/usr/bin/env node"], ["keyword const", "string /re/"]]);
assert.deepEqual(one("lib.rs", "#![allow(dead_code)]"), ["function allow"]);

// Python.
assert.deepEqual(colored("a.py", ["@decorator", "def run(self, n=10):", '    """doc', '    more"""', "    return None if n > 0 else MAX_SIZE  # c", "class Foo(Base):", "    match x:", "match = re.match(x)"]),
  [["function @decorator"], ["keyword def", "function run", "number 10"], ['string """doc'], ['string more"""'],
    ["keyword return", "constant None", "keyword if", "number 0", "keyword else", "constant MAX_SIZE", "comment # c"],
    ["keyword class", "type Foo", "type Base"], ["keyword match"], ["function match"]]);
assert.deepEqual(one("a.py", "s = f\"{a['k']}\" + 'b'"), ["string \"{a['k']}\"", "string 'b'"]);

// Go, and Swift through it.
assert.deepEqual(colored("main.go", ["func (r *T) Name() error {", "    var s = `raw", 'line` + "x"', "    fmt.Println(nil, 42, iota)"]),
  [["keyword func", "function Name", "type error"], ["keyword var", "string `raw"], ["string line`", 'string "x"'],
    ["function Println", "constant nil", "number 42", "constant iota"]]);
assert.deepEqual(one("a.swift", "guard let x = y else { return nil }"), ["keyword guard let", "keyword else", "keyword return", "constant nil"]);
// A soft keyword before a word that joins two values is a name.
assert.deepEqual(one("a.js", "if (type in obj) {}"), ["keyword if", "keyword in"]);
assert.deepEqual(one("x.kt", "if (value in range) {}"), ["keyword if", "keyword in"]);
// Swift and Protocol Buffers borrow Go's editor syntax but keep their own words: a Go
// variable named like a Swift keyword stays a name, and back.
assert.deepEqual(colored("a.go", ["for _, protocol := range protocols {", "extension := filepath.Ext(name)", "self := x"]), [["keyword for", "keyword range"], ["function Ext"], []]);
assert.deepEqual(colored("a.swift", ["var map: [String: Int] = [:]", "let select = true", "struct Point: Equatable { mutating func move() {} }"]),
  [["keyword var", "type String", "type Int"], ["keyword let", "constant true"], ["keyword struct", "type Point", "type Equatable", "keyword mutating func", "function move"]]);
assert.deepEqual(colored("a.swift", ["  var a: Int { get }", "  var b: Int { get set }", "let set = Set<Int>()"]),
  [["keyword var", "type Int", "keyword get"], ["keyword var", "type Int", "keyword get set"], ["keyword let", "type Set", "type Int"]]);
assert.deepEqual(colored("a.proto", ['syntax = "proto3";', "message User { string name = 1; enum Kind { A = 0; } }"]),
  [["keyword syntax", 'string "proto3"'], ["keyword message", "type User", "type string", "number 1", "keyword enum", "type Kind", "number 0"]]);
// "to" and "max" are words only in a reserved or extensions range.
assert.deepEqual(colored("a.proto", ["  int32 max = 1;", "  string to = 2;", "  reserved 10 to max;"]),
  [["type int32", "number 1"], ["type string", "number 2"], ["keyword reserved", "number 10", "keyword to max"]]);

// Rust: lifetimes aren't characters, raw strings hold quotes, strings run on.
assert.deepEqual(colored("lib.rs", ["fn main<'a>(x: &'a str) -> Vec<u8> {", "let c = '\\n'; let s = r#\"a \"q\" b\"#;", 'println!("{}", MAX); // done', 'let s = "a', 'b";']),
  [["keyword fn", "function main", "type str", "type Vec", "type u8"], ["keyword let", "string '\\n'", "keyword let", 'string r#"a "q" b"#'],
    ["function println", 'string "{}"', "constant MAX", "comment // done"], ["keyword let", 'string "a'], ['string b"']]);
// Zig borrows Rust's editor syntax; each keeps its own words.
assert.deepEqual(one("lib.rs", "let defer = 1;"), ["keyword let", "number 1"]);
assert.deepEqual(colored("a.zig", ['const std = @import("std");', "pub fn main() !void { defer x.deinit(); var n: u8 = 'a'; }"]),
  [["keyword const", "function @import", 'string "std"'], ["keyword pub fn", "function main", "type void", "keyword defer", "function deinit", "keyword var", "type u8", "string 'a'"]]);

// JSON: a key is a string before ":".
assert.deepEqual(one("package.json", '{ "name": "x", "n": -1.5e3, "ok": true, "v": null }'),
  ['keyword "name"', 'string "x"', 'keyword "n"', "number 1.5e3", 'keyword "ok"', "constant true", 'keyword "v"', "constant null"]);

// YAML, with a block scalar.
assert.deepEqual(colored("ci.yml", ["# comment", "name: build", "on: [push]", "  - run: |", '      echo "hi"', "      echo bye", "  - uses: actions/checkout@v4 # pin", "    with: { a: 1, b: true }", "    'quoted key': ~"]),
  [["comment # comment"], ["keyword name"], ["keyword on"], ["keyword run"], ['string echo "hi"'], ["string echo bye"],
    ["keyword uses", "comment # pin"], ["keyword with", "number 1", "constant true"], ["keyword 'quoted key'", "constant ~"]]);
// A block in a list item ends at the item's next key, deeper than the dash.
assert.deepEqual(colored("ci.yml", ["    steps:", "      - run: |", "          npm ci", "        env:", "          CI: true", "        shell: bash", "      - name: next", "- |", "  text", "x"]),
  [["keyword steps"], ["keyword run"], ["string npm ci"], ["keyword env"], ["keyword CI", "constant true"], ["keyword shell"], ["keyword name"], [], ["string text"], []]);
assert.deepEqual(colored("compose.yml", ["environment:", "  - FOO=bar"]), [["keyword environment"], []]);
// Anchors, aliases and tags only where a node starts: not "&&", "*.txt" or "!" in a command.
assert.deepEqual(colored("ci.yml", ["- run: npm ci && npm test", "run: ls *.txt || true", "run: test ! -f x", "base: &base", "  <<: *base", "y: !Ref Name", "l: [*a, &b c, *d]", "files: *.txt"]),
  [["keyword run"], ["keyword run", "constant true"], ["keyword run"], ["keyword base", "type &base"], ["keyword <<", "type *base"], ["keyword y", "type !Ref"], ["keyword l", "type *a", "type &b", "type *d"], ["keyword files"]]);
// TOML: keys end at "=", with or without spaces; """ and ''' strings run over lines.
assert.deepEqual(colored("Cargo.toml", ["[package]", 'name = "x"', "edition = 2021  # c", "enabled = true"]),
  [["type [package]"], ["keyword name", 'string "x"'], ["keyword edition", "number 2021", "comment # c"], ["keyword enabled", "constant true"]]);
assert.deepEqual(colored("Cargo.toml", ['name="x"', 'desc = """', "a: b", "it's", '""" # c', "s = '''x'''", '"quoted key" = 1']),
  [["keyword name", 'string "x"'], ["keyword desc", 'string """'], ["string a: b"], ["string it's"], ['string """', "comment # c"], ["keyword s", "string '''x'''"], ['keyword "quoted key"', "number 1"]]);

// CSS and SCSS: selectors, properties, colors, units.
assert.deepEqual(colored("s.scss", [".btn-primary:hover, #main > a {", "  color: #fff;", "  margin: -10px 0 1.5em;", "  background: url(//cdn/x.png) rgba(0,0,0,.5) !important;", "}", "@media (max-width: 600px) { a { b: 1 } }", "/* note */ $gap: 4px; // scss"]),
  [["type .btn-primary", "type #main"], ["keyword color", "number #fff"], ["keyword margin", "number -10px 0 1.5em"],
    ["keyword background", "function url", "function rgba", "number 0", "number 0", "number 0", "number .5", "keyword !important"], [],
    ["keyword @media", "number 600px", "keyword b", "number 1"], ["comment /* note */", "constant $gap", "number 4px", "comment // scss"]]);
// A hunk that starts inside a rule: a declaration outside every rule is inside one, also
// after a nested rule closes; a selector with a colon is none.
assert.deepEqual(colored("a.css", ["  color: #fff;", "  margin: 0 auto;", "}", ".a { color: red; }"]),
  [["keyword color", "number #fff"], ["keyword margin", "number 0"], [], ["type .a", "keyword color"]]);
assert.deepEqual(colored("c.scss", ["    color: #abc;", "  }", "  margin: 0;", "}", "a:hover,", "b::before {"]),
  [["keyword color", "number #abc"], [], ["keyword margin", "number 0"], [], [], []]);
// An SCSS map's entries aren't declarations: the rules after the map keep their depth.
assert.deepEqual(colored("a.scss", ["$grid-breakpoints: (", "  xs: 0,", "  lg: 1px", ") !default;", ".container {", "  padding: 0;", "}", "#main .nav, .bar {", "  color: red;", "}", "$m: (", "  xs: 0,", "  lg: 1px) !default;", "#fade {"]),
  [["constant $grid-breakpoints"], ["number 0"], ["number 1px"], [], ["type .container"], ["keyword padding", "number 0"], [], ["type #main .nav", "type .bar"], ["keyword color"], [], ["constant $m"], ["number 0"], ["number 1px"], ["type #fade"]]);
assert.deepEqual(colored("d.css", ["  margin: 0; /* c */", "}", "#fade {"]), [["keyword margin", "number 0", "comment /* c */"], [], ["type #fade"]]);
// After ": " comes a value, also outside a rule; before the line's "{" a selector, also inside one.
assert.deepEqual(colored("a.scss", ["$primary: #3366ff;", "@media (min-width: 1px) {", "  .grid .item, .card > p {", "    #fade { color: #fade; }", "  }", "}"]),
  [["constant $primary", "number #3366ff"], ["keyword @media", "number 1px"], ["type .grid .item", "type .card"], ["type #fade", "keyword color", "number #fade"], [], []]);
// A value right after ":" and an at-rule's prelude hold no selector; a "{" in a string or #{ } opens nothing.
assert.deepEqual(colored("a.css", [".a{color:#fff}.b{color:#000}"]), [["type .a", "number #fff", "type .b", "keyword color", "number #000"]]);
assert.deepEqual(colored("a.scss", ["@include mq.up(md) {", '@return string.unquote("\\"#{ $var }\\"");', "@if $a == #fff {", "  #{$sel} .b, .c {"]),
  [["keyword @include", "function up"], ["keyword @return", "function unquote", 'string "\\"#{ $var }\\""'], ["keyword @if", "constant $a", "number #fff"], ["constant $sel", "type .b", "type .c"]]);
// In an at-rule's prelude a selector still is one.
assert.deepEqual(colored("a.css", ["@custom-variant dark (&:where(.dark, .dark *));", "@scope (.card) to (.content) {", "@supports selector(.a > .b) {"]),
  [["keyword @custom-variant", "function where", "type .dark", "type .dark"], ["keyword @scope", "type .card", "type .content"], ["keyword @supports", "function selector", "type .a", "type .b"]]);
assert.deepEqual(one("a.scss", "@at-root .channel-content & {"), ["keyword @at-root", "type .channel-content"]);

// HTML and XML: tags, attributes, entities, comments over lines; a script's body is JavaScript.
assert.deepEqual(colored("i.html", ["<!DOCTYPE html>", "<div class=\"a\" data-x='1'>Hi &amp; bye <!-- c", "d --></div>", "<script>if (a<b) x();</script>", "<p", '  id="x">text</p>']),
  [["keyword DOCTYPE", "type html"], ["keyword div", "type class", 'string "a"', "type data-x", "string '1'", "constant &amp;", "comment <!-- c"],
    ["comment d -->", "keyword div"], ["keyword script", "keyword if", "function x", "keyword script"], ["keyword p"], ["type id", 'string "x"', "keyword p"]]);
assert.deepEqual(colored("a.xml", ['<?xml version="1.0"?>', "<a><![CDATA[ x < y ]]></a>"]),
  [["keyword xml", "type version", 'string "1.0"'], ["keyword a", "string <![CDATA[ x < y ]]>", "keyword a"]]);
// A <script> or <style> body is read by its lang or type: JavaScript, JSON or CSS, or one
// color for another language; what it leaves open carries over lines.
assert.deepEqual(colored("App.vue", ["<template>", '<script setup lang="ts">', "import { ref } from 'vue';", "const count = ref<number>(0); // c", "/* open", "still */ let x = 1;", "</script>",
  '<style scoped lang="scss">', ".a { color: #fff; }", "</style>", '<style lang="stylus">', "  color red", "</style>"]),
  [["keyword template"], ["keyword script", "type setup lang", 'string "ts"'], ["keyword import", "keyword from", "string 'vue'"], ["keyword const", "type number", "number 0", "comment // c"],
    ["comment /* open"], ["comment still */", "keyword let", "number 1"], ["keyword script"],
    ["keyword style", "type scoped lang", 'string "scss"'], ["type .a", "keyword color", "number #fff"], ["keyword style"], ["keyword style", "type lang", 'string "stylus"'], [], ["keyword style"]]);
assert.deepEqual(one("index.html", '<script type="application/json">{ "a": 1 }</script>'), ["keyword script", "type type", 'string "application/json"', 'keyword "a"', "number 1", "keyword script"]);
// In XML a <style> is an element like any other; SVG's is CSS.
assert.deepEqual(colored("themes.xml", ['<style name="AppTheme">', "<item name=\"label\">Don't {stop}</item>", "</style>"]),
  [["keyword style", "type name", 'string "AppTheme"'], ["keyword item", "type name", 'string "label"', "keyword item"], ["keyword style"]]);
assert.deepEqual(one("a.svg", "<style>.b { fill: #fff }</style>"), ["keyword style", "type .b", "keyword fill", "number #fff", "keyword style"]);
// A closing tag in capitals closes the body too.
assert.deepEqual(colored("i.html", ["<SCRIPT>", 'var a = "x";', "</SCRIPT>", '<p class="a">after</p>']), [["keyword SCRIPT"], ["keyword var", 'string "x"'], ["keyword SCRIPT"], ["keyword p", "type class", 'string "a"', "keyword p"]]);

// Shell: comments start a word, variables, heredocs, quotes over lines; Dockerfile and .env.
assert.deepEqual(colored("run.sh", ["#!/bin/bash", 'echo "$HOME ${PATH}" $1 ${#a} # note', "cat <<EOF", "it's text", "EOF", "if [ -f x ]; then foo() { :; }; fi", "a=b#c", "x='multi", "line'"]),
  [["comment #!/bin/bash"], ['string "$HOME ${PATH}"', "constant $1 ${#a}", "comment # note"], [], ["string it's text"], ["string EOF"],
    ["keyword if", "keyword then", "function foo", "keyword fi"], [], ["string 'multi"], ["string line'"]]);
assert.deepEqual(colored("Dockerfile", ["FROM node:18 AS build", "RUN npm ci # c"]), [["keyword FROM", "number 18"], ["keyword RUN", "comment # c"]]);
// "<<" in arithmetic is a shift, not a heredoc.
assert.deepEqual(colored("run.sh", ["echo $(( x << n ))", "echo done", "n", "(( y <<= 2 ))", "cat <<EOF", "it's", "EOF"]),
  [[], ["keyword done"], [], ["number 2"], [], ["string it's"], ["string EOF"]]);
// "((" in a string opens no arithmetic; arithmetic nests.
assert.deepEqual(colored("run.sh", ['echo "((" ; cat <<EOF', "x $y", "EOF", "echo $(( $((a)) << n ))", "after"]), [['string "(("'], ["string x $y"], ["string EOF"], [], []]);
// PowerShell borrows the shell's rules, with <# #> block comments.
assert.deepEqual(colored("a.ps1", ["<# Don't", "  use #>", "$x = 1 # c"]), [["comment <# Don't"], ["comment use #>"], ["constant $x", "number 1", "comment # c"]]);
// 1'2' in the shell is two words joined, not a number with a separator.
assert.deepEqual(colored("run.sh", ["x=1'2'", "echo next", "echo 'q'"]), [["number 1", "string '2'"], [], ["string 'q'"]]);
// A Dockerfile instruction needs a space or the line's end after it: USER=x assigns.
assert.deepEqual(colored(".env", ["USER=$(whoami)", "ENV=production", "SHELL=/bin/zsh"]), [[], [], []]);
assert.deepEqual(colored("Dockerfile", ["USER app", "ENV A=1"]), [["keyword USER"], ["keyword ENV", "number 1"]]);
assert.deepEqual(colored("Makefile", ["else", "endif"]), [["keyword else"], ["keyword endif"]]);
// A quote after an odd run of backslashes is a character.
assert.deepEqual(colored("run.sh", ['echo \\"hi\\" > out', "next=1", "echo don\\'t stop", "next line", 'echo \\\\"real" x']), [[], ["number 1"], [], [], ['string "real"']]);
// $'…' escapes a quote with a backslash, over lines too.
assert.deepEqual(colored("run.sh", ["echo $'it\\'s' x", "x=1", "y=$'a", "b\\'c'", "z=1"]), [["string $'it\\'s'"], ["number 1"], ["string $'a"], ["string b\\'c'"], ["number 1"]]);
// $$ is the shell's PID: a quote after it opens a plain string, after $$$ a $'…'.
assert.deepEqual(colored("run.sh", ["echo $$'a' q", "echo $$$'b\\'c' z", "y=1"]), [["constant $$", "string 'a'"], ["constant $$", "string $'b\\'c'"], ["number 1"]]);
assert.deepEqual(one(".env.local", 'API_KEY="x" # c'), ['string "x"', "comment # c"]);

// Ruby: an append is no heredoc; symbols, =begin blocks, regular expressions, // is one.
assert.deepEqual(colored("x.rb", ["class Foo < Bar", "  def run(x) = x.empty?", "  list << item", '  h = { key: 1, :sym => "s" }', "  s = <<~EOS", "    text", "  EOS", "=begin", "doc", "=end", "  /a.b/ =~ x"]),
  [["keyword class", "type Foo", "type Bar"], ["keyword def", "function run"], [], ["constant key", "number 1", "constant :sym", 'string "s"'], [],
    ["string text"], ["string EOS"], ["comment =begin"], ["comment doc"], ["comment =end"], ["string /a.b/"]]);
assert.deepEqual(one("x.rb", "s.split(//) # c"), ["function split", "string //", "comment # c"]);
// HCL: # and // comments.
assert.deepEqual(colored("main.tf", ['resource "aws_s3_bucket" "b" { # c', "  count = 2 // c2", "  /* x */"]),
  [['string "aws_s3_bucket" "b"', "comment # c"], ["number 2", "comment // c2"], ["comment /* x */"]]);

// Java, and Kotlin through Scala.
assert.deepEqual(colored("A.java", ["@Override", "public static void main(String[] args) {", "  int n = 0; final var MAX_N = 10L;", "  record Point(int x) {}"]),
  [["function @Override"], ["keyword public static", "type void", "function main", "type String"],
    ["type int", "number 0", "keyword final var", "constant MAX_N", "number 10L"], ["keyword record", "type Point", "type int"]]);
assert.deepEqual(colored("x.kt", ["fun main() { val x = listOf(1) }", "data class User(val name: String)"]),
  [["keyword fun", "function main", "keyword val", "function listOf", "number 1"], ["keyword data class", "type User", "keyword val", "type String"]]);

// C and C++.
assert.deepEqual(colored("x.c", ["#include <stdio.h>", "#define MAX 10", "struct foo *p = NULL;", "int main(void) { return printf(\"%d\\n\", 'c'); }"]),
  [["keyword #include", "string <stdio.h>"], ["keyword #define", "constant MAX", "number 10"], ["keyword struct", "type foo", "constant NULL"],
    ["type int", "function main", "type void", "keyword return", "function printf", 'string "%d\\n"', "string 'c'"]]);
assert.deepEqual(colored("x.hpp", ["template <typename T> class Box : public Base {", "  std::vector<int> v; auto p = nullptr;"]),
  [["keyword template", "keyword typename", "keyword class", "type Box", "keyword public", "type Base"], ["type int", "keyword auto", "constant nullptr"]]);
// C++14 digit separators.
assert.deepEqual(one("x.cpp", "int x = 1'000; long m = 0xFF'FF; char c = 'a';"), ["type int", "number 1'000", "type long", "number 0xFF'FF", "type char", "string 'a'"]);
// C++ raw strings, over lines.
assert.deepEqual(colored("x.cpp", ['auto s = R"(he said "hi")";', 'auto m = R"js(', '  // not a comment "q"', ')js"; int n = 1;']),
  [["keyword auto", 'string R"(he said "hi")"'], ["keyword auto", 'string R"js('], ['string // not a comment "q"'], ['string )js"', "type int", "number 1"]]);
// A .h header is read as C++.
assert.deepEqual(colored("a.h", ["class A : public B { virtual void f(); };", "namespace x { T* p = nullptr; }"]),
  [["keyword class", "type A", "keyword public", "keyword virtual", "type void", "function f"], ["keyword namespace", "constant nullptr"]]);

// PHP 8's #[ ] attribute is code, not a comment.
assert.deepEqual(colored("a.php", ['#[Route("/a")]', "function f() {} # c"]), [["function Route", 'string "/a"'], ["keyword function", "function f", "comment # c"]]);

// SQL: words in any case.
assert.deepEqual(colored("q.sql", ["SELECT id, COUNT(*) FROM users u -- c", "WHERE name = 'it''s' AND age > 10;", "create table t (id integer primary key);"]),
  [["keyword SELECT", "function COUNT", "keyword FROM", "comment -- c"], ["keyword WHERE", "string 'it''s'", "keyword AND", "number 10"],
    ["keyword create table", "type integer", "keyword primary key"]]);

// Markdown.
assert.deepEqual(colored("README.md", ["# Title", "Some `code` and [link](http://x).", "- item", "1. first", "> quote", "```js", "const x = 1;", "```", "<!-- c -->", "text <!-- open", "still -->"]),
  [["keyword # Title"], ["string `code`", "function http://x"], ["keyword -"], ["keyword 1."], ["comment > quote"], ["string ```js"],
    ["string const x = 1;"], ["string ```"], ["comment <!-- c -->"], ["comment <!-- open"], ["comment still -->"]]);

// Make: targets, variables, directives; an escaped # is no comment.
assert.deepEqual(colored("Makefile", [".PHONY: all", "all: build  # c", "CC := gcc", "    $(CC) -o $@ $<", "ifeq ($(A),b)", "x = a\\#b"]),
  [["function .PHONY"], ["function all", "comment # c"], [], ["constant $(CC)", "constant $@ $<"], ["keyword ifeq", "constant $(A)"], []]);

// INI and properties.
assert.deepEqual(colored("app.properties", ["# c", "key = value", "num: 42", "[section]", "a.b.c value here", "flag = true ; c"]),
  [["comment # c"], ["keyword key"], ["keyword num", "number 42"], ["type [section]"], ["keyword a.b.c"], ["keyword flag", "constant true", "comment ; c"]]);
assert.deepEqual(colored(".gitconfig", ["[core]", "    editor = vim"]), [["type [core]"], ["keyword editor"]]);

// Perl: POD from "=pod" or "=head1" to "=cut" is documentation.
assert.deepEqual(colored("a.pl", ["=pod", "Don't use this.", "=cut", "my $x = 1;"]), [["comment =pod"], ["comment Don't use this."], ["comment =cut"], ["keyword my", "number 1"]]);

// Julia: a quote after a value is a transpose; #= =# blocks.
assert.deepEqual(colored("a.jl", ["y = x' * A", "z = 2", "w = 'a'", "v = A[1]' + (b)'", "#= c", "=# function g(x) end"]),
  [[], ["number 2"], ["string 'a'"], ["number 1"], ["comment #= c"], ["comment =#", "keyword function", "function g", "keyword end"]]);

// Clojure: \" and \a are characters.
assert.deepEqual(colored("a.clj", ['(def q \\")', "(defn f [x] x)"]), [["keyword def", 'string \\"'], ["keyword defn"]]);

// Lua: long comments and strings.
assert.deepEqual(colored("x.lua", ["local function f(x) return nil end -- c", "--[[ long", "comment ]] x = [[s]]"]),
  [["keyword local function", "function f", "keyword return", "constant nil", "keyword end", "comment -- c"], ["comment --[[ long"], ["comment comment ]]", "string [[s]]"]]);

// A language without rules here is drawn in one color.
for (const path of ["notes.txt", "x.vim", "x.unknownext", "README", "style.sass", "default.nix"]) {
  assert.equal(diffSyntax(path), null, path);
  assert.equal(paintJob(diffSyntax(path), [{ kind: "add", text: "x" }]), null, path);
}

// ---- the two sides of a hunk

// Each side carries its own open comment: the old side's deleted "/* old" doesn't color the
// added lines, and closes at the context line, which shows the new side's colors. A note
// changes nothing; a hunk starts both sides over.
{
  const rows = [
    { kind: "hunk", text: "@@ -1,4 +1,4 @@" },
    { kind: "del", text: "/* old" },
    { kind: "add", text: "const a = 1;" },
    { kind: "context", text: "b = 2; */ c = 3;" },
    { kind: "del", text: "d = 4; // x" },
    { kind: "add", text: "/* new" },
    { kind: "note", text: "No newline at end of file" },
    { kind: "add", text: "still new */ e = 5;" },
    { kind: "hunk", text: "@@ -9 +9 @@" },
    { kind: "add", text: "f */ = 6;" },
    { kind: "context", text: "/* a" },
    { kind: "context", text: "b */" },
    { kind: "hunk", text: "@@ -20 +20 @@" },
    { kind: "add", text: "/* n" },
    { kind: "context", text: "x */ y = 1;" },
    { kind: "del", text: "z = 2;" },
  ];
  const colors = paintAll("a.js", rows);
  assert.deepEqual(colors.map((p, i) => described(rows[i].text, p)), [
    [], ["comment /* old"], ["keyword const", "number 1"], ["number 2", "number 3"], ["number 4", "comment // x"], ["comment /* new"], [],
    ["comment still new */", "number 5"], [], ["number 6"], ["comment /* a"], ["comment b */"], [], ["comment /* n"], ["comment x */", "number 1"], ["number 2"],
  ]);
  for (const i of [0, 6, 8, 12]) assert.equal(colors[i], null, `row ${i}`);
}

// A line longer than LONG_LINE is drawn in one color and leaves its side as it was.
{
  const long = "x".repeat(LONG_LINE + 1);
  const rows = [{ kind: "add", text: "/* open" }, { kind: "add", text: long }, { kind: "add", text: "end */ x = 1;" }, { kind: "add", text: '"' + long }, { kind: "add", text: "y = 2;" }];
  const colors = paintAll("a.js", rows);
  assert.equal(colors[1], null);
  assert.equal(colors[3], null);
  assert.deepEqual(described(rows[2].text, colors[2]), ["comment end */", "number 1"]);
  assert.deepEqual(described(rows[4].text, colors[4]), ["number 2"]);
  assert.deepEqual(one("a.js", "a".repeat(LONG_LINE - 4) + " = 1"), ["number 1"], "a line of LONG_LINE characters is painted");
}

// ---- pieces and parts

const here = dirname(fileURLToPath(import.meta.url));
// The source the largest diffs below are made of, made here so that no other file's text
// decides what they hold. Its doc comments and template strings run over lines: a row
// deleted or added inside one leaves the two sides of the context rows after it in
// different states, and paintSome reads such a row twice (the budgets below count that).
function codeSample() {
  const lines = [];
  for (let i = 0; i < 60; i++) {
    lines.push(
      "/**",
      ` * Reads entry ${i} of the list and returns its parts, or null when the entry is gone:`,
      ` * the caller keeps the last one it drew (see view-${i % 7}.js) until this answers.`,
      " */",
      `export async function readEntry${i}(git, root, { limit = ${i * 25 + 10}, wait = false } = {}) {`,
      '  const out = await git.run(["log", "-z", "--max-count=" + limit, "--format=%H%x00%s"], { cwd: root, wait });',
      '  if (!out.ok) return { ok: false, err: out.stderr.trim() || "git exited with " + out.code };',
      '  const rows = out.stdout.split("\\0").filter(Boolean).map((text, k) => ({ text, k, hash: text.slice(0, 40) }));',
      `  const title = \`entry ${i}: \${rows.length} rows,`,
      '    newest ${rows[0]?.hash ?? "none"}`;',
      `  for (const row of rows) if (/^[0-9a-f]{40}$/.test(row.hash) && row.k % ${i % 5 + 2} === 0) row.even = true;`,
      `  return { ok: true, title, rows, size: rows.length * ${i + 1}.5, at: Date.now() - 0x${(i * 4099).toString(16)} }; // ${i}`,
      "}",
      "",
    );
  }
  return lines;
}
const SOURCE = codeSample();

// A largest diff (MAX_ROWS rows and about MAX_CHARS characters, git-diff.js), or its first
// `count` rows: hunks of 40 rows of context, deleted and added lines, each cut or filled to
// width from lines.
function largestDiff(lines, width, count = 5000) {
  const rows = [];
  for (let k = 0; rows.length < count;) {
    if (rows.length % 40 === 0) { rows.push({ kind: "hunk", text: "@@ -1,30 +1,30 @@" }); continue; }
    let text = lines[k++ % lines.length];
    while (text.length < width) text += " " + lines[k++ % lines.length].trim();
    const r = rows.length % 7;
    rows.push({ kind: r === 3 ? "del" : r === 5 ? "add" : "context", text: text.slice(0, width) });
  }
  return rows;
}

// Every painted row: the first piece starts at 0, the starts climb, neighbors differ in kind,
// and no piece but the last ends in a space.
{
  const rows = largestDiff(SOURCE, 80);
  const colors = paintAll("a.js", rows);
  assert.equal(colors.length, rows.length);
  let painted = 0;
  colors.forEach((p, i) => {
    if (!p) return;
    painted++;
    const text = rows[i].text;
    assert.equal(pieceStart(p[0]), 0, `row ${i}`);
    for (let k = 1; k < p.length; k++) {
      assert.ok(pieceStart(p[k]) > pieceStart(p[k - 1]) && pieceStart(p[k]) < text.length, `row ${i} piece ${k}`);
      assert.notEqual(pieceKind(p[k]), pieceKind(p[k - 1]), `row ${i} piece ${k}`);
      assert.notEqual(text[pieceStart(p[k]) - 1], " ", `row ${i} piece ${k - 1} ends in a space`);
    }
  });
  assert.ok(painted > rows.length / 2, `${painted} rows painted`);

  // Painting in parts gives what painting at once gives; each part reads whole rows until
  // its budget is spent, and the rows painted so far are the colors there are.
  const job = paintJob(diffSyntax("a.js"), rows);
  assert.equal(paintSome(job, 1), false);
  assert.equal(job.next, 1);
  assert.equal(job.colors.length, 1);
  let parts = 1;
  while (!paintSome(job, 5000)) parts++;
  assert.deepEqual(job.colors, colors);
  assert.ok(parts > 50 && parts < 120, `${parts} parts`);
  assert.deepEqual(job.rows, [], "a finished paint lets go of the rows");
}

// A part reads whole rows until its budget is spent. A row costs its characters and ROW_COST
// (16 in diff-syntax.js), and its characters again for each time it is read past the first (a
// context row the two sides read differently). What each row cost is found by painting the
// same rows a row at a time (a budget of 1) with a syntax that counts its reads. The rows
// before a part's last one cost less than the budget, and a part that isn't the last spent it.
// Its own budget (SLICE, no budget given) holds the same way. Either leaves a largest diff in
// more than 30 parts: a part is a small share of it, whatever the machine (the speed below is
// measured).
{
  const ROW_COST = 16;
  const costs = (rows) => {
    const syntax = diffSyntax("a.js");
    let reads = 0;
    const counted = { ...syntax, read: (_l, text, state, job) => { reads++; return syntax.read(syntax, text, state, job); } };
    const job = paintJob(counted, rows), cost = [];
    for (let done = false; !done;) {
      const i = job.next;
      reads = 0;
      done = paintSome(job, 1);
      assert.equal(job.next, i + 1, "a budget of 1 paints one row");
      cost.push(rows[i].text.length * Math.max(1, reads) + ROW_COST);
    }
    return cost;
  };
  const sum = (xs) => xs.reduce((n, x) => n + x, 0);
  for (const [name, rows] of [["code", largestDiff(SOURCE, 80)], ["long lines", largestDiff(SOURCE, LONG_LINE - 1, 101)]]) {
    const cost = costs(rows);
    // Context rows read twice, and many: with few, a part that counted each once would still
    // stay within its budget.
    const twice = cost.filter((c, i) => c > rows[i].text.length + ROW_COST).length;
    if (name === "code") assert.ok(twice > rows.length / 10, `${twice} context rows of ${rows.length} are read twice`);
    for (const budget of [5000, undefined]) {
      const limit = budget ?? SLICE, what = `budget ${limit}, ${name}`;
      const job = paintJob(diffSyntax("a.js"), rows);
      let parts = 0;
      for (let done = false; !done;) {
        const first = job.next;
        done = paintSome(job, budget);
        parts++;
        const spent = cost.slice(first, job.next), before = sum(spent.slice(0, -1));
        assert.ok(spent.length > 0 && before < limit, `${what}, part ${parts}: ${before} spent before its last row`);
        if (!done) assert.ok(sum(spent) >= limit, `${what}, part ${parts}: stops only at its budget (${sum(spent)})`);
      }
      assert.ok(parts > 30, `${what}: ${parts} parts`);
    }
  }
}

// ---- layers

// A painted line as its layers, each "kind text".
function layered(path, line, from = 0, to = 200) {
  const parts = layers(line, paintAll(path, [{ kind: "context", text: line }])[0], from, to);
  return parts && parts.map(({ kind, text }) => `${KINDS[kind]} ${text}`);
}

// One layer per kind, each from column from, with the other kinds' characters as spaces.
assert.deepEqual(layered("a.js", 'const x = "a"; // c'),
  ["keyword const", "plain       x =    ;", 'string           "a"', "comment                // c"]);
// Only the columns from..to.
assert.deepEqual(layered("a.js", 'const x = "a"; // c', 8, 12), ["plain =", 'string   "a']);
assert.deepEqual(layered("a.js", 'const x = "a"; // c', 15, 99), ["comment // c"]);
// The characters of a ligature (===, =>) are one kind, so they stay side by side.
assert.deepEqual(layered("a.js", "if (a === b) f(x => x !== 0);"),
  ["keyword if", "plain    (a === b)  (x => x !==  );", "function              f", "number                           0"]);

// A character other than printable ASCII may only be in the last piece in view: a comment or
// string in Korean at the end of a line is layered, one with code after it isn't.
assert.deepEqual(layered("a.js", "x(); // 한글 주석"), ["function x", "plain  ();", "comment      // 한글 주석"]);
assert.deepEqual(layered("a.js", "// 한글 주석 x = 1;"), ["comment // 한글 주석 x = 1;"]);
assert.equal(layered("a.js", 't("저장");'), null);
assert.deepEqual(layered("a.js", 't("저장");', 0, 5), ["function t", "plain  (", 'string   "저장'], "the code after it is out of view");
assert.deepEqual(layered("a.js", 'x = "저장"; y = 1;', 9), ["plain  y =  ;", "number      1"], "scrolled past it");
assert.equal(layered("a.js", 's = "e\u0301"; f(1);'), null, "a combining mark");
assert.equal(layered("a.js", 's = "😀" + x;'), null, "an emoji");

// Over each other, a line's layers show each character from..to once, in its column and in
// its piece's kind, and nothing but spaces elsewhere; a line not layered has a character
// other than printable ASCII with another piece after it.
{
  const rows = largestDiff(SOURCE.map((line, i) => (i % 9 === 4 ? line + " // 주석 " + i : i % 13 === 6 ? `t("저장 ${i}"); ` + line : line)), 140);
  const colors = paintAll("a.js", rows);
  let drawn = 0, pieced = 0;
  for (const [from, to] of [[0, 140], [0, 60], [7, 51], [90, 300]]) {
    colors.forEach((p, i) => {
      if (!p) return;
      const text = rows[i].text, end = Math.min(to, text.length);
      const kindAt = (c) => { let k = 0; while (k + 1 < p.length && pieceStart(p[k + 1]) <= c) k++; return pieceKind(p[k]); };
      const parts = layers(text, p, from, to);
      if (!parts) {
        pieced++;
        let w = from;
        while (w < end && text.charCodeAt(w) >= 32 && text.charCodeAt(w) <= 126) w++;
        assert.ok(w < end && p.some((n) => pieceStart(n) > w && pieceStart(n) < end), `row ${i} ${from}..${to}`);
        return;
      }
      drawn++;
      assert.equal(new Set(parts.map((l) => l.kind)).size, parts.length, `row ${i}: one layer per kind`);
      for (const l of parts) assert.ok(l.text.length <= end - from, `row ${i}: a layer ends by ${to}`);
      for (let c = from; c < end; c++) {
        const shown = parts.filter((l) => l.text[c - from] !== undefined && l.text[c - from] !== " ");
        if (text[c] === " ") assert.equal(shown.length, 0, `row ${i} column ${c}`);
        else assert.deepEqual(shown.map((l) => [l.text[c - from], l.kind]), [[text[c], kindAt(c)]], `row ${i} column ${c}`);
      }
    });
  }
  assert.ok(drawn > 10000 && pieced > 300, `${drawn} layered, ${pieced} pieced`);
}

// A closed screen's paint is emptied by let-go.js: the colors, the rows and the marks go.
{
  class Screen {}
  const screen = new Screen();
  screen.paint = paintJob(diffSyntax("a.js"), largestDiff(SOURCE, 80));
  paintSome(screen.paint);
  assert.ok(screen.paint.colors.length && screen.paint.marks.length);
  letGo(screen);
  assert.deepEqual([screen.paint.colors, screen.paint.rows, screen.paint.marks], [[], [], []]);
}

// Painting runs no regular expression: the app's engine refuses one with more than 255 groups
// and runs long alternations slowly.
{
  const samples = [["a.ts", largestDiff(SOURCE, 80)], ["a.py", largestDiff(SOURCE, 60)], ["i.html", largestDiff(SOURCE, 70)],
    ["x.yml", largestDiff(SOURCE, 50)], ["README.md", largestDiff(SOURCE, 50)], ["x.sql", largestDiff(SOURCE, 40)], ["run.sh", largestDiff(SOURCE, 40)],
    ["App.vue", ['<script setup lang="ts">', "const a = 1;", "</script>", '<style lang="scss">', ".a { b: 1 }", "</style>"].map((text) => ({ kind: "add", text }))]];
  const syntaxes = samples.map(([path]) => diffSyntax(path));
  const exec = RegExp.prototype.exec;
  let runs = 0;
  RegExp.prototype.exec = function (...args) { runs++; return exec.apply(this, args); };
  try {
    samples.forEach(([, rows], i) => { const job = paintJob(syntaxes[i], rows); while (!paintSome(job)); });
  } finally {
    RegExp.prototype.exec = exec;
  }
  assert.equal(runs, 0);
}

// ---- speed

// A part of a paint runs in one timer turn of the app, which draws nothing meanwhile. Measured
// without the JIT on the largest diffs (code, dense data, lines just under LONG_LINE, markup),
// as a ratio to a plain loop of 2,000,000 steps measured in the same run, so it holds on a slow
// machine too: the app's engine took 100–120 ms for that loop and a median part of 1–3 ms on these
// diffs (worst 3–7 ms), where node --jitless took 16–20 ms and 0.24–0.66 ms. A median part is
// aimed at a twentieth of the loop, about 5 ms in the app. The loop and the paint don't keep one
// ratio across machines (console-wrap.test.mjs's cut has measured twice as much on one as on
// another), so it is held to a tenth. Five rounds each measure the loop and every diff's parts;
// the fastest loop and each diff's fastest median part are compared, as other work on the
// machine slows a round at random, the loop more often, being one long stretch. The longest
// part isn't held, for the same reason: what bounds a part's size is its budget, checked above;
// this catches a part that got slow many times over. The measure always runs in node
// --jitless; without node on the PATH, or with a "node" that is bun, it prints a skip line
// instead.
{
  const code = `
    import { diffSyntax, paintJob, paintSome, LONG_LINE } from ${JSON.stringify(pathToFileURL(join(here, "diff-syntax.js")).href)};
    ${codeSample.toString()}
    const source = codeSample();
    const data = Array.from({ length: 200 }, (_, i) => '  { "id": ' + i + ', "name": "item ' + i + '", "tags": ["a", "b", ' + i * 7 + '], "ok": ' + (i % 2 ? "true" : "null") + ', "price": ' + i + '.5e2 },');
    const markup = source.map((l) => '<div class="row" data-x=\\'' + l.length + '\\'>' + l.replaceAll("<", "").replaceAll(">", "") + ' &amp; <b>x</b></div>');
    ${largestDiff.toString()}
    const cases = [["code", "a.js", largestDiff(source, 80)], ["data", "a.json", largestDiff(data, 80)],
      ["long lines", "a.js", largestDiff(source.filter((l) => !l.includes("//") && !l.includes("/*") && !l.trimStart().startsWith("*")), LONG_LINE - 1, 101)], ["markup", "a.html", largestDiff(markup, 80)]];
    const median = (xs) => xs.slice().sort((a, b) => a - b)[xs.length >> 1];
    const best = new Map();
    let loop = Infinity;
    for (let round = 0; round < 5; round++) {
      const t = performance.now();
      let s = 0;
      for (let i = 0; i < 2000000; i++) s += i;
      loop = Math.min(loop, performance.now() - t);
      for (const [name, path, rows] of cases) {
        const parts = [], job = paintJob(diffSyntax(path), rows), t0 = performance.now();
        for (let done = false; !done;) { const t1 = performance.now(); done = paintSome(job); parts.push(performance.now() - t1); }
        const total = performance.now() - t0;
        const c = { name, chars: rows.reduce((n, r) => n + r.text.length, 0), total, median: median(parts), worst: Math.max(...parts), parts: parts.length };
        if (!(best.get(name)?.median <= c.median)) best.set(name, c);
      }
    }
    console.log(JSON.stringify({ loop, bun: typeof Bun !== "undefined", cases: [...best.values()] }));`;
  const node = process.versions.bun ? "node" : process.execPath;
  let measured;
  try {
    measured = execFileSync(node, ["--jitless", "--input-type=module", "-e", code], { encoding: "utf8" });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    console.log("skip: painting without the JIT needs node on the PATH");
  }
  const result = measured && JSON.parse(measured);
  if (result?.bun) console.log("skip: painting without the JIT needs node, and node on the PATH is bun");
  else if (result) {
    for (const c of result.cases) {
      console.log(`painting without the JIT, ${c.name} (${c.chars} characters, ${c.parts} parts of ${SLICE}): ${c.total.toFixed(1)} ms, a part ${c.median.toFixed(2)} ms (worst ${c.worst.toFixed(2)}), the loop ${result.loop.toFixed(1)} ms (${(20 * c.median / result.loop).toFixed(2)} of a twentieth), the fastest of 5 rounds`);
      assert.ok(c.median <= result.loop / 10, `${c.name}: a part took ${c.median} ms, the loop ${result.loop} ms`);
    }
  }
}

console.log("ok");
