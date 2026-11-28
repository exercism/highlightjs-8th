/*
Language: 8th
Description: A cross-platform, Forth-like concatenative programming language
Category: scripting
Author: Exercism
Website: https://8th-dev.com/
*/

import { type HLJSApi, type Language, type Mode } from "highlight.js";
import { GLOBAL_WORDS, NAMESPACES } from "./words";

// 8th splits source code on whitespace, and almost every word can contain
// punctuation (`a:/`, `2drop`, `n:>roman`). Every rule below therefore matches
// a whole word: it starts where the previous word ended and stops at a
// terminator. Without this, a rule such as the regex one would fire on the `/`
// in the middle of `a:/`. Matching from the start of a word avoids regex
// lookbehind, which some older browsers don't support.

const CONTROL = [
  ";", ";;", ";;;", ";then", "if;", "if", "else", "then", "!if",
  "repeat", "again", "while", "while!", "until", "until!", "break",
  "break?", "breakif", "loop", "loop-", "times", "exit", "recurse",
  "case", "case:", "caseof", "of:", "default:", "catch", "throw",
  "sthrow", "i:", "i;", "p:", "l:", "locals:", "private", "public",
  ";with", "critical:", "critical;", "ahead", "goto", "onexit",
  "ENUM:", "FLAG:", "BITMAP:", "enum:", "struct:", "func:", "requires",
  "needs[",
];

const LITERALS = ["true", "false", "null", "Inf", "-Inf", "NaN"];

// These are left unqualified so that 8th picks the namespace of the item on
// top of the stack, e.g. `n:+` for numbers and `s:+` for strings.
const OPERATORS = ["+", "-", "*", "/", "=", "<", ">", "<=", ">=", "^"];

// Each of these words reads the name that follows it from the source code.
const WORD_DEFINERS = [":", "'", "defer:", "deferred:", "actor:", "curry:",
  "c/does"];
const VALUE_DEFINERS = ["constant", "immutable", "var", "var,", "nullvar"];
const NAMESPACE_WORDS = ["ns:", "with:"];
const LIBRARY_WORDS = ["needs", "libbin", "lib"];

const escapeRe = (s: string) => s.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
const oneOf = (words: string[]) => words.map(escapeRe).join("|");

export default function (hljs: HLJSApi): Language {
  const special = new Set([...CONTROL, ...LITERALS, ...WORD_DEFINERS,
    ...VALUE_DEFINERS,
    ...NAMESPACE_WORDS, ...LIBRARY_WORDS, "(", ")"]);

  const KEYWORDS = {
    $pattern: /\S+/,
    keyword: CONTROL,
    literal: LITERALS,
    operator: OPERATORS,
    punctuation: ["(", ")"],
    built_in: GLOBAL_WORDS.filter((w) => !special.has(w)),
  };

  // Comments run to the end of the line, apart from `(* ... *)`.
  const lineComment = (word: string) =>
    hljs.COMMENT(new RegExp(escapeRe(word) + "(?=\\s|$)"), /$/);

  const BACKSLASH_COMMENT = lineComment("\\");
  const COMMENTS: Mode[] = [
    BACKSLASH_COMMENT,
    lineComment("--"),
    lineComment("SED:"),
    lineComment("TODO:"),
    hljs.COMMENT(/#!(?=[\s\/]|$)/, /$/),
    hljs.COMMENT(/\(\*(?=\s|$)/, /\*\)/, { contains: ["self"] }),
  ];

  const STRING: Mode = {
    scope: "string",
    begin: /"/,
    end: /"/,
    contains: [hljs.BACKSLASH_ESCAPE],
  };

  const REGEX: Mode = {
    scope: "regexp",
    match: /\/(?:[^\/\\\n]|\\.)*\//,
  };

  // `stop` lists the characters that end a word in this context: whitespace
  // in code, and also `,`, `]` and `}` inside an array or map.
  const words = (stop: string): Mode[] => {
    const end = `(?=[${stop}]|$)`;
    const token = `[^${stop}]+`;

    const NUMBER: Mode = {
      scope: "number",
      relevance: 0,
      match: new RegExp(
        "(?:" +
          [
            "[+-]?\\$[0-9a-fA-F_]+", // hexadecimal
            "[+-]?0[xX][0-9a-fA-F_]+", // hexadecimal
            "[+-]?%[01_]+", // binary
            "[+-]?&[0-7_]+", // octal
            "[+-]?#[0-9_]+", // decimal
            "'[^\\s]", // the character code, e.g. 'a
            "X[0-9a-fA-F]+", // buffer
            "[BF][+-]?[0-9][0-9_]*(?:\\.[0-9_]*)?(?:[eE][+-]?[0-9]+)?", // big
            "[+-]?(?:[0-9][0-9_]*(?:\\.[0-9_]*)?|\\.[0-9][0-9_]*)" + // decimal
              "(?:[eE][+-]?[0-9]+)?" +
              "(?:[+-](?:[0-9][0-9_]*(?:\\.[0-9_]*)?)?i|[kmgtKMGT])?",
          ].join("|") +
          ")" +
          end
      ),
    };

    const NAMESPACED: Mode = {
      scope: "built_in",
      relevance: 0,
      match: new RegExp(`(?:${oneOf(NAMESPACES)}):${token}`),
    };

    // Words with a name after them, e.g. `: is-even?` or `var count`.
    const named = (prefixes: string[], scope: string): Mode => ({
      match: [new RegExp(`(?:${oneOf(prefixes)})(?=\\s)`), /\s+/, new RegExp(token)],
      scope: { 1: "keyword", 3: scope },
    });

    // Anything else is a single word, looked up in the keyword lists.
    const WORD: Mode = {
      begin: new RegExp(`(?=[^${stop}])`),
      end: new RegExp(end),
      keywords: KEYWORDS,
      relevance: 0,
    };

    return [
      named(WORD_DEFINERS, "title.function"),
      named(VALUE_DEFINERS, "variable"),
      named(NAMESPACE_WORDS, "title.class"),
      named(LIBRARY_WORDS, "string"),
      NUMBER,
      NAMESPACED,
      WORD,
    ];
  };

  const CODE_STOP = "\\s";
  const JSON_STOP = "\\s,\\]}";

  // Arrays and maps use JSON, extended with comments, regexes, code and
  // `@var` lookups.
  const JSON_CONTAINS: Mode[] = [];
  const ARRAY: Mode = {
    begin: /\[/,
    end: /\]/,
    beginScope: "punctuation",
    endScope: "punctuation",
    contains: JSON_CONTAINS,
  };
  const MAP: Mode = { ...ARRAY, begin: /\{/, end: /\}/ };
  const EXPRESSION: Mode = {
    begin: /`/,
    end: /`/,
    beginScope: "punctuation",
    endScope: "punctuation",
    contains: [...COMMENTS, STRING, REGEX, ARRAY, MAP, ...words("\\s`")],
  };
  JSON_CONTAINS.push(
    BACKSLASH_COMMENT,
    STRING,
    REGEX,
    ARRAY,
    MAP,
    EXPRESSION,
    { scope: "attr", match: /[^\s"{}\[\],:`]+(?=\s*:(?:[\s"\[{]|$))/ },
    { scope: "variable", match: new RegExp(`@[^${JSON_STOP}]+`) },
    { scope: "punctuation", match: /[,:]/ },
    ...words(JSON_STOP)
  );

  return {
    name: "8th",
    contains: [...COMMENTS, STRING, REGEX, ARRAY, MAP, ...words(CODE_STOP)],
  };
}
