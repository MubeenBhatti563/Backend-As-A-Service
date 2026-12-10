"use client";

import { Box, Button, Typography } from "@mui/material";
import type { LogsPagination } from "./types";

// Figma footer buttons: 29px / 6px radius / 13px regular.
const buttonSx = {
  minHeight: 29,
  minWidth: 0,
  px: 3,
  py: 1.5,
  borderRadius: "6px",
  fontSize: 13,
  fontWeight: 400,
  lineHeight: "17px",
  bgcolor: "background.default",
  borderColor: "border.default",
  "&.Mui-disabled": {
    color: "text.secondary",
    bgcolor: "background.default",
    borderColor: "border.default",
  },
} as const;

interface LogsFooterProps {
  pagination: LogsPagination;
  onPrevious?: () => void;
  onNext?: () => void;
}

export function LogsFooter({
  pagination,
  onPrevious,
  onNext,
}: LogsFooterProps) {
  const { from, to, total, hasPrevious, hasNext } = pagination;

  return (
    <Box
      component="nav"
      aria-label="Logs pagination"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 2,
        px: 6,
        py: 3,
        bgcolor: "background.elevated",
        borderTop: 1,
        borderColor: "border.default",
      }}
    >
      <Typography
        sx={{ fontSize: 13, lineHeight: "17px", color: "text.secondary" }}
      >
        Showing {from}-{to} of {total.toLocaleString("en-US")} execution records
      </Typography>

      <Box sx={{ display: "flex", gap: 2 }}>
        <Button
          variant="outlined"
          disabled={!hasPrevious}
          onClick={onPrevious}
          sx={{ ...buttonSx, color: "text.secondary" }}
        >
          Previous
        </Button>
        <Button
          variant="outlined"
          disabled={!hasNext}
          onClick={onNext}
          sx={{ ...buttonSx, color: "text.primary" }}
        >
          Next
        </Button>
      </Box>
    </Box>
  );
}
