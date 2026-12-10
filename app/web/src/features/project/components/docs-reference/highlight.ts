import type { SnippetLanguage } from "./types";

export type TokenTone =
  | "keyword"
  | "fn"
  | "string"
  | "number"
  | "comment"
  | "ident"
  | "plain";

export interface Token {
  text: string;
  tone: TokenTone;
}

const JS_KEYWORDS = new Set([
  "import",
  "from",
  "const",
  "let",
  "var",
  "await",
  "async",
  "export",
  "return",
  "new",
  "function",
  "type",
  "interface",
]);
/** Variables the Figma frame shows in the "function" color. */
const JS_HIGHLIGHT = new Set(["client", "channel"]);

const SH_FN = new Set([
  "curl",
  "websocat",
  "npm",
  "install",
  "yarn",
  "pnpm",
  "add",
]);
const SH_KEYWORDS = new Set(["export"]);

// Groups: 1 comment, 2 string, 3 number, 4 identifier, 5 whitespace, 6 any other character.
const JS_RE =
  /(\/\/.*)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|(\s+)|([\s\S])/g;
// Groups: 1 comment, 2 string, 3 flag, 4 word, 5 whitespace, 6 any other character.
const SH_RE =
  /(#.*)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")|(-{1,2}[A-Za-z][\w-]*)|([^\s"'\\]+)|(\s+)|([\s\S])/g;

/** Tiny single-line highlighter, enough for the SDK snippets (not a general parser). */
export function tokenizeLine(line: string, lang: SnippetLanguage): Token[] {
  const tokens: Token[] = [];
  const re = new RegExp((lang === "sh" ? SH_RE : JS_RE).source, "g");
  let m: RegExpExecArray | null;

  while ((m = re.exec(line)) !== null) {
    const text = m[0];
    if (text === "") {
      re.lastIndex++;
      continue;
    }

    if (lang === "sh") {
      if (m[1]) tokens.push({ text, tone: "comment" });
      else if (m[2]) tokens.push({ text, tone: "string" });
      else if (m[3]) tokens.push({ text, tone: "keyword" });
      else if (m[4])
        tokens.push({
          text,
          tone: SH_FN.has(text)
            ? "fn"
            : SH_KEYWORDS.has(text)
              ? "keyword"
              : "ident",
        });
      else tokens.push({ text, tone: "plain" });
      continue;
    }

    if (m[1]) tokens.push({ text, tone: "comment" });
    else if (m[2]) tokens.push({ text, tone: "string" });
    else if (m[3]) tokens.push({ text, tone: "number" });
    else if (m[4]) {
      const next = line[re.lastIndex];
      let tone: TokenTone = "ident";
      if (next === "(") tone = "fn";
      else if (JS_KEYWORDS.has(text)) tone = "keyword";
      else if (JS_HIGHLIGHT.has(text)) tone = "fn";
      else if (next === ":") tone = "plain";
      tokens.push({ text, tone });
    } else tokens.push({ text, tone: "plain" });
  }

  return tokens;
}

export function highlight(code: string, lang: SnippetLanguage): Token[][] {
  return code.split("\n").map((line) => tokenizeLine(line, lang));
}
