"use client";

import { Box, Typography } from "@mui/material";
import { Panel } from "../auth/detail/Panel";
import type { ChartPoint } from "./types";

const PLOT_HEIGHT = 140;

interface RequestsChartProps {
  title: string;
  points: ChartPoint[];
  /** Top of the Y scale; the highest point sits near the top edge. */
  yMax: number;
  /** Index of the highlighted point (cyan dot and label). Defaults to the last one. */
  activeIndex?: number;
}

export function RequestsChart({
  title,
  points,
  yMax,
  activeIndex = points.length - 1,
}: RequestsChartProps) {
  const n = points.length;
  // Points sit in the center of equal-width columns so labels line up under them.
  const coords = points.map((p, i) => ({
    x: ((i + 0.5) / n) * 100,
    y: 100 * (1 - p.value / yMax),
  }));
  const summary = points
    .map((p) => `${p.label} ${p.value.toLocaleString("en-US")}`)
    .join(", ");

  return (
    <Panel
      component="section"
      aria-labelledby="requests-chart-title"
      sx={{ flex: 1, minWidth: 0 }}
    >
      <Typography
        id="requests-chart-title"
        variant="subtitle1"
        component="h2"
        sx={{ lineHeight: "20px" }}
      >
        {title}
      </Typography>

      <Box
        role="img"
        aria-label={`${title}: ${summary}`}
        sx={{ position: "relative", height: PLOT_HEIGHT }}
      >
        {/* Horizontal grid lines */}
        {[0, 1, 2, 3].map((i) => (
          <Box
            key={i}
            aria-hidden
            sx={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${(i / 3) * 100}%`,
              borderTop: 1,
              borderColor: "border.default",
            }}
          />
        ))}

        {/* Line */}
        <Box
          component="svg"
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          sx={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            overflow: "visible",
            color: "primary.main",
          }}
        >
          <polyline
            points={coords.map((c) => `${c.x},${c.y}`).join(" ")}
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </Box>

        {/* Dots */}
        {coords.map((c, i) => {
          const active = i === activeIndex;
          return (
            <Box
              key={points[i].label}
              aria-hidden
              sx={{
                position: "absolute",
                left: `${c.x}%`,
                top: `${c.y}%`,
                width: 8,
                height: 8,
                boxSizing: "border-box",
                transform: "translate(-50%, -50%)",
                borderRadius: "50%",
                bgcolor: active ? "secondary.main" : "primary.main",
                border: active ? 2 : 1,
                borderColor: "text.primary",
              }}
            />
          );
        })}
      </Box>

      {/* X axis labels */}
      <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {points.map((p, i) => (
          <Typography
            key={p.label}
            component="span"
            sx={{
              textAlign: "center",
              fontSize: 12,
              lineHeight: "16px",
              fontWeight: i === activeIndex ? 700 : 400,
              color: i === activeIndex ? "secondary.main" : "text.secondary",
            }}
          >
            {p.label}
          </Typography>
        ))}
      </Box>
    </Panel>
  );
}
