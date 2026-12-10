"use client";

import { Box, Typography } from "@mui/material";
import { TagChip } from "../shared/TagChip";
import { Panel } from "../auth/detail/Panel";
import { ProgressBar } from "./ProgressBar";
import type { UsageMetric } from "./types";

export function MetricCard({
  metric,
}: {
  metric: UsageMetric & { note?: string };
}) {
  return (
    <Panel
      component="article"
      aria-label={metric.label}
      sx={{ flex: 1, minWidth: 0, p: 5, gap: 3 }}
    >
      <Typography
        component="h3"
        sx={{
          fontSize: 12,
          fontWeight: 600,
          lineHeight: "16px",
          color: "text.secondary",
          textTransform: "uppercase",
        }}
      >
        {metric.label}
      </Typography>

      <Box
        sx={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Typography
          variant="h5"
          component="p"
          sx={{ fontSize: 24, lineHeight: "30px" }}
        >
          {metric.value}
        </Typography>
        {metric.change && (
          <TagChip
            label={metric.change}
            tint="success"
            color="success.main"
            px={1.5}
          />
        )}
      </Box>

      {metric.usage && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <ProgressBar
            percent={metric.usage.percent}
            label={metric.usage.label}
          />
          <Typography
            sx={{ fontSize: 11, lineHeight: "14px", color: "text.disabled" }}
          >
            {metric.usage.label}
          </Typography>
        </Box>
      )}
      {metric.note && (
        <Typography
          sx={{ color: "text.disabled", fontSize: 11, lineHeight: "15px" }}
        >
          {metric.note}
        </Typography>
      )}
    </Panel>
  );
}
