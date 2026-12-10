export type DocLanguage = "typescript" | "javascript" | "curl";
/** Syntax-highlighting grammar for a code pane. */
export type SnippetLanguage = "ts" | "js" | "sh";

export interface CodePaneData {
  id: string;
  /** Small mono label above the code, e.g. "ESM modules". Omit for a compact one-line pane. */
  header?: string;
  code: string;
  lang: SnippetLanguage;
}

export interface DocSectionData {
  id: string;
  /** Includes the step number, e.g. "1. Install Package". */
  title: string;
  description: string;
  panes: Record<DocLanguage, CodePaneData[]>;
  /** Per-language title / description when the default text doesn't fit (e.g. REST has no install step). */
  overrides?: Partial<
    Record<DocLanguage, { title?: string; description?: string }>
  >;
}

export interface DocNavItem {
  id: string;
  label: string;
  /** Section this item scrolls to. */
  targetSectionId: string;
}
