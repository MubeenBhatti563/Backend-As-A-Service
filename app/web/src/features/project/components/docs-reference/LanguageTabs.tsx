"use client";

import { Box, ButtonBase } from "@mui/material";
import type { DocLanguage } from "./types";

const LANGUAGES: { value: DocLanguage; label: string }[] = [
  { value: "typescript", label: "TypeScript" },
  { value: "javascript", label: "JavaScript" },
  { value: "curl", label: "cURL / REST" },
];

interface LanguageTabsProps {
  value: DocLanguage;
  onChange: (value: DocLanguage) => void;
}

export function LanguageTabs({ value, onChange }: LanguageTabsProps) {
  return (
    <Box
      role="radiogroup"
      aria-label="Language"
      sx={{
        display: "inline-flex",
        gap: 0.5,
        p: 1,
        bgcolor: "background.default",
        borderRadius: "8px",
      }}
    >
      {LANGUAGES.map((lang) => {
        const active = lang.value === value;
        return (
          <ButtonBase
            key={lang.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(lang.value)}
            sx={{
              px: 4,
              py: 1.5,
              borderRadius: "6px",
              fontSize: 12,
              fontWeight: 600,
              lineHeight: "16px",
              color: active ? "text.primary" : "text.secondary",
              bgcolor: active ? "primary.main" : "transparent",
              "&:hover": { color: "text.primary" },
              "&.Mui-focusVisible": {
                outline: "2px solid",
                outlineColor: "primary.main",
                outlineOffset: 2,
              },
            }}
          >
            {lang.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
