"use client";

import { LinearProgress } from "@mui/material";

interface ProgressBarProps {
  percent: number;
  label: string;
  /** Track color: Figma uses #1E293B on metric cards and #171F30 in the endpoints list. */
  track?: string;
}

/** 6px determinate bar with a 3px radius. */
export function ProgressBar({
  percent,
  label,
  track = "border.default",
}: ProgressBarProps) {
  return (
    <LinearProgress
      variant="determinate"
      value={Math.min(100, Math.max(0, percent))}
      aria-label={label}
      sx={{
        height: 6,
        borderRadius: "3px",
        bgcolor: track,
        "& .MuiLinearProgress-bar": { bgcolor: "primary.main" },
      }}
    />
  );
}
