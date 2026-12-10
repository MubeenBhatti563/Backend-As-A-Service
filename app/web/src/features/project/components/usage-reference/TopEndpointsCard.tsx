"use client";

import { Box, Typography } from "@mui/material";
import { Panel } from "../auth/detail/Panel";
import { ProgressBar } from "./ProgressBar";
import type { EndpointShare } from "./types";

export function TopEndpointsCard({
  title,
  endpoints,
}: {
  title: string;
  endpoints: EndpointShare[];
}) {
  return (
    <Panel
      component="section"
      aria-labelledby="top-endpoints-title"
      sx={{ flex: "0 0 256px", minWidth: 0, p: 5, gap: 3 }}
    >
      <Typography
        id="top-endpoints-title"
        variant="subtitle1"
        component="h2"
        sx={{ fontSize: 15, lineHeight: "19px" }}
      >
        {title}
      </Typography>

      <Box
        component="ul"
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 2,
          m: 0,
          p: 0,
          listStyle: "none",
        }}
      >
        {endpoints.length === 0 && (
          <Typography
            component="li"
            sx={{
              py: 2,
              color: "text.secondary",
              fontSize: 12,
              lineHeight: 1.6,
            }}
          >
            Per-endpoint request telemetry is not available yet.
          </Typography>
        )}
        {endpoints.map((endpoint) => (
          <Box
            component="li"
            key={endpoint.id}
            sx={{ display: "flex", flexDirection: "column", gap: 1 }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 2,
              }}
            >
              <Typography
                variant="code"
                component="span"
                noWrap
                sx={{
                  minWidth: 0,
                  fontSize: 11,
                  lineHeight: "14px",
                  color: "text.secondary",
                }}
              >
                {endpoint.label}
              </Typography>
              <Typography
                component="span"
                sx={{
                  flexShrink: 0,
                  fontSize: 11,
                  fontWeight: 600,
                  lineHeight: "14px",
                  color: "text.primary",
                }}
              >
                {endpoint.percent}%
              </Typography>
            </Box>
            <ProgressBar
              percent={endpoint.percent}
              label={`${endpoint.label} ${endpoint.percent}%`}
              track="background.elevated"
            />
          </Box>
        ))}
      </Box>
    </Panel>
  );
}
