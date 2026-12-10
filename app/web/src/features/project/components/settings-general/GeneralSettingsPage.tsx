"use client";

import { Box, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { GeneralSettingsContent } from "./GeneralSettingsContent";
import type { GeneralSettingsData, GeneralSettingsHandlers } from "./types";

interface GeneralSettingsPageProps extends GeneralSettingsHandlers {
  data: GeneralSettingsData;
}

export default function GeneralSettingsPage(props: GeneralSettingsPageProps) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        boxSizing: "border-box",
        minWidth: 0,
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
          gap: 3,
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography
            variant="h4"
            component="h1"
            sx={{ fontSize: 28, lineHeight: "35px" }}
          >
            Project Parameters
          </Typography>
          <Typography
            variant="body1"
            sx={{ lineHeight: "18px", color: "text.secondary" }}
          >
            Project configurations, public/secret API keys, and environment
            variables.
          </Typography>
        </Box>

        <Box
          sx={(t) => ({
            display: "inline-flex",
            alignItems: "center",
            px: 2.5,
            py: 1,
            borderRadius: 99,
            border: 1,
            borderColor: "primary.main",
            bgcolor: alpha(t.palette.primary.main, 0.12),
          })}
        >
          <Typography
            variant="overline"
            sx={{ lineHeight: "14px", color: "secondary.main" }}
          >
            General Settings
          </Typography>
        </Box>
      </Box>

      {/* The settings sub-nav (General, API Keys, ...) lives in your layout; content takes the full width here. */}
      <GeneralSettingsContent {...props} />
    </Box>
  );
}
