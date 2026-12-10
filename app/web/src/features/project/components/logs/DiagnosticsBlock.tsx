"use client";

import { Box, Typography } from "@mui/material";
import type { DetailLine, DetailTone } from "./types";

/** Key purple from Figma (#8B5CF6); not in theme.ts. */
const KEY_COLOR = "#8B5CF6";

const TONE_COLOR: Record<DetailTone | "plain", string> = {
  key: KEY_COLOR,
  string: "success.main",
  error: "error.main",
  punct: "text.secondary",
  plain: "text.secondary",
};

export function DiagnosticsBlock({ lines }: { lines: DetailLine[] }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1,
        p: 3,
        bgcolor: "background.input",
        border: 1,
        borderColor: "border.default",
        borderRadius: "8px",
        overflowX: "auto",
      }}
    >
      {lines.map((line, i) => (
        <Typography
          key={i}
          variant="code"
          component="div"
          sx={{
            pl: `${line.indent ?? 0}ch`,
            fontSize: 12,
            lineHeight: "16px",
            whiteSpace: "pre",
            color: "text.secondary",
          }}
        >
          {line.segments.map((seg, j) => (
            <Box
              key={j}
              component="span"
              sx={{ color: TONE_COLOR[seg.tone ?? "plain"] }}
            >
              {seg.text}
            </Box>
          ))}
        </Typography>
      ))}
    </Box>
  );
}
