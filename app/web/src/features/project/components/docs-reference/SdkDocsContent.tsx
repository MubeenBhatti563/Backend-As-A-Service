"use client";

import { Box } from "@mui/material";
import { DOC_SECTIONS } from "./content";
import { DocSectionBlock } from "./DocSectionBlock";
import type { DocLanguage, DocSectionData } from "./types";

interface SdkDocsContentProps {
  language: DocLanguage;
  sections?: DocSectionData[];
  onCopy?: (code: string, label: string) => void;
}

/** The numbered sections only (no header, tabs or nav), for embedding elsewhere. */
export function SdkDocsContent({
  language,
  sections = DOC_SECTIONS,
  onCopy,
}: SdkDocsContentProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
      {sections.map((section) => (
        <DocSectionBlock
          key={section.id}
          section={section}
          language={language}
          onCopy={onCopy}
        />
      ))}
    </Box>
  );
}
