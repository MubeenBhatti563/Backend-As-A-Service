"use client";

import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { DOC_NAV, DOC_SECTIONS } from "./content";
import { DocsNav } from "./DocsNav";
import { LanguageTabs } from "./LanguageTabs";
import { SdkDocsContent } from "./SdkDocsContent";
import type { DocLanguage, DocNavItem, DocSectionData } from "./types";

interface SdkDocsPageProps {
  title?: string;
  description?: string;
  /** Shown in the badge, e.g. "v1.2.0 Stable". */
  version?: string;
  sections?: DocSectionData[];
  navItems?: DocNavItem[];
  initialLanguage?: DocLanguage;
  onLanguageChange?: (language: DocLanguage) => void;
  onCopy?: (code: string, label: string) => void;
}

export default function SdkDocsPage({
  title = "TypeScript & Node.js SDK",
  description = "Full API reference and quick start configuration codes.",
  version = "v1.2.0 Stable",
  sections = DOC_SECTIONS,
  navItems = DOC_NAV,
  initialLanguage = "typescript",
  onLanguageChange,
  onCopy,
}: SdkDocsPageProps) {
  // Purely visual: the selected language tab and the highlighted nav item.
  const [language, setLanguage] = useState<DocLanguage>(initialLanguage);
  const [activeNavId, setActiveNavId] = useState(navItems[0]?.id ?? "");

  const handleLanguage = (next: DocLanguage) => {
    setLanguage(next);
    onLanguageChange?.(next);
  };

  const handleNav = (item: DocNavItem) => {
    setActiveNavId(item.id);
    document
      .getElementById(`doc-${item.targetSectionId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        boxSizing: "border-box",
        minWidth: 0,
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 3,
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography
            variant="h4"
            component="h1"
            sx={{ fontSize: 28, lineHeight: "35px" }}
          >
            {title}
          </Typography>
          <Typography
            variant="body1"
            sx={{ lineHeight: "18px", color: "text.secondary" }}
          >
            {description}
          </Typography>
        </Box>

        <Box
          sx={(t) => ({
            display: "inline-flex",
            alignItems: "center",
            px: 2.5,
            py: 1,
            borderRadius: 99,
            border: 1,
            borderColor: "primary.main",
            bgcolor: alpha(t.palette.primary.main, 0.12),
          })}
        >
          <Typography
            variant="overline"
            sx={{ lineHeight: "14px", color: "secondary.main" }}
          >
            {version}
          </Typography>
        </Box>
      </Box>

      {/* Nav + content */}
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          alignItems: "flex-start",
          gap: 8,
          minWidth: 0,
        }}
      >
        <DocsNav items={navItems} activeId={activeNavId} onSelect={handleNav} />

        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 6,
            flex: 1,
            minWidth: 0,
          }}
        >
          <Box>
            <LanguageTabs value={language} onChange={handleLanguage} />
          </Box>
          <SdkDocsContent
            language={language}
            sections={sections}
            onCopy={onCopy}
          />
        </Box>
      </Box>
    </Box>
  );
}
