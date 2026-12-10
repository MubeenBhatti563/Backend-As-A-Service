"use client";

import { Box, ButtonBase } from "@mui/material";
import type { DocNavItem } from "./types";

interface DocsNavProps {
  items: DocNavItem[];
  activeId: string;
  onSelect: (item: DocNavItem) => void;
}

/** Docs section list (200px). Omit it from the page if your layout already has one. */
export function DocsNav({ items, activeId, onSelect }: DocsNavProps) {
  return (
    <Box
      component="nav"
      aria-label="SDK documentation sections"
      sx={{
        display: "flex",
        flexDirection: { xs: "row", md: "column" },
        gap: 1,
        width: { xs: "100%", md: 200 },
        flexShrink: 0,
        overflowX: { xs: "auto", md: "visible" },
        position: "sticky",
        top: 0,
        alignSelf: "flex-start",
      }}
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <ButtonBase
            key={item.id}
            aria-current={active ? "true" : undefined}
            onClick={() => onSelect(item)}
            sx={{
              justifyContent: "flex-start",
              width: { xs: "auto", md: "100%" },
              height: 37,
              px: 3,
              boxSizing: "border-box",
              border: 1,
              borderColor: active ? "border.default" : "transparent",
              borderRadius: "6px",
              bgcolor: active ? "background.default" : "transparent",
              color: active ? "secondary.main" : "text.secondary",
              fontSize: 13,
              fontWeight: active ? 600 : 500,
              lineHeight: "17px",
              textAlign: "left",
              "&:hover": { color: active ? "secondary.main" : "text.primary" },
              "&.Mui-focusVisible": { borderColor: "primary.main" },
            }}
          >
            {item.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
