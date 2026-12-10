"use client";

import { Box, ButtonBase } from "@mui/material";
import type { TimeRange } from "./types";

interface TimeRangeTabsProps {
  options: { value: TimeRange; label: string }[];
  value: TimeRange;
  onChange: (value: TimeRange) => void;
}

export function TimeRangeTabs({
  options,
  value,
  onChange,
}: TimeRangeTabsProps) {
  return (
    <Box
      role="radiogroup"
      aria-label="Time range"
      sx={{
        display: "inline-flex",
        gap: 0.5,
        p: 1,
        bgcolor: "background.default",
        borderRadius: "8px",
      }}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <ButtonBase
            key={option.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            sx={{
              px: 4,
              py: 1.5,
              borderRadius: "6px",
              fontSize: 13,
              lineHeight: "17px",
              fontWeight: active ? 600 : 500,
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
            {option.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
