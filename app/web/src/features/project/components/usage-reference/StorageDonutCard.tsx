"use client";

import { Box, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Panel } from "../auth/detail/Panel";
import type { StorageSegment } from "./types";

const SIZE = 96;
const RADIUS = 44;
const STROKE = 12;

export function StorageDonutCard({
  title,
  segments,
}: {
  title: string;
  segments: StorageSegment[];
}) {
  const theme = useTheme();
  const summary = segments.map((s) => `${s.label} ${s.percent}%`).join(", ");

  // Cumulative offsets so each arc starts where the previous one ended (pathLength = 100).
  const { arcs } = segments.reduce<{
    arcs: Array<StorageSegment & { offset: number }>;
    offset: number;
  }>(
    (state, segment) => ({
      arcs: [...state.arcs, { ...segment, offset: state.offset }],
      offset: state.offset + segment.percent,
    }),
    { arcs: [], offset: 0 },
  );

  return (
    <Panel
      component="section"
      aria-labelledby="storage-breakdown-title"
      sx={{ flex: "0 0 256px", minWidth: 0, p: 5 }}
    >
      <Typography
        id="storage-breakdown-title"
        variant="subtitle1"
        component="h2"
        sx={{ fontSize: 15, lineHeight: "19px" }}
      >
        {title}
      </Typography>

      <Box sx={{ display: "flex", alignItems: "center", gap: 4 }}>
        <Box
          component="svg"
          role="img"
          aria-label={`${title}: ${summary}`}
          viewBox="0 0 100 100"
          sx={{ width: SIZE, height: SIZE, flexShrink: 0 }}
        >
          <g transform="rotate(-90 50 50)">
            {arcs.map((arc) => (
              <circle
                key={arc.id}
                cx={50}
                cy={50}
                r={RADIUS}
                fill="none"
                stroke={theme.palette[arc.color].main}
                strokeWidth={STROKE}
                pathLength={100}
                strokeDasharray={`${arc.percent} ${100 - arc.percent}`}
                strokeDashoffset={-arc.offset}
              />
            ))}
          </g>
        </Box>

        <Box
          component="ul"
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 2,
            m: 0,
            p: 0,
            listStyle: "none",
            minWidth: 0,
          }}
        >
          {segments.length === 0 && (
            <Typography
              component="li"
              sx={{ maxWidth: 130, color: "text.secondary", fontSize: 12 }}
            >
              No database size snapshot is available yet.
            </Typography>
          )}
          {segments.map((s) => (
            <Box
              component="li"
              key={s.id}
              sx={{ display: "flex", alignItems: "center", gap: 2 }}
            >
              <Box
                aria-hidden
                sx={{
                  width: 8,
                  height: 8,
                  flexShrink: 0,
                  borderRadius: "2px",
                  bgcolor: `${s.color}.main`,
                }}
              />
              <Typography
                component="span"
                sx={{ fontSize: 12, lineHeight: "16px", color: "text.primary" }}
              >
                {s.label} ({s.percent}%)
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Panel>
  );
}
