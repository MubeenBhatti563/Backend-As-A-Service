"use client";

import { Box, Typography } from "@mui/material";
import { CodePane } from "./CodePane";
import type { DocLanguage, DocSectionData } from "./types";

interface DocSectionBlockProps {
  section: DocSectionData;
  language: DocLanguage;
  onCopy?: (code: string, label: string) => void;
}

export function DocSectionBlock({
  section,
  language,
  onCopy,
}: DocSectionBlockProps) {
  const override = section.overrides?.[language];
  const title = override?.title ?? section.title;
  const description = override?.description ?? section.description;
  const titleId = `doc-${section.id}-title`;

  return (
    <Box
      component="section"
      id={`doc-${section.id}`}
      aria-labelledby={titleId}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 3,
        scrollMarginTop: "32px",
      }}
    >
      <Typography
        id={titleId}
        variant="h6"
        component="h2"
        sx={{ fontWeight: 600, lineHeight: "23px" }}
      >
        {title}
      </Typography>
      <Typography
        variant="body1"
        sx={{ lineHeight: "18px", color: "text.secondary" }}
      >
        {description}
      </Typography>

      {section.panes[language].map((pane) => (
        <CodePane key={pane.id} pane={pane} onCopy={onCopy} />
      ))}
    </Box>
  );
}
