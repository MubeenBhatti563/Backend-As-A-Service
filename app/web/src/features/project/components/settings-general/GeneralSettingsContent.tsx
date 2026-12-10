"use client";

import { Box } from "@mui/material";
import { ApiKeysCard } from "./ApiKeysCard";
import { EnvVarsCard } from "./EnvVarsCard";
import { ProjectInfoCard } from "./ProjectInfoCard";
import type { GeneralSettingsData, GeneralSettingsHandlers } from "./types";

interface GeneralSettingsContentProps extends GeneralSettingsHandlers {
  data: GeneralSettingsData;
}

/**
 * The three General cards only (no page header, no settings sub-nav),
 * so it can be dropped into your own settings layout.
 */
export function GeneralSettingsContent({
  data,
  onEditProjectName,
  onCopy,
  onRegenerateKeys,
  onAddVariable,
  onEditVariable,
  onDeleteVariable,
}: GeneralSettingsContentProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
      <ProjectInfoCard
        project={data.project}
        onEditProjectName={onEditProjectName}
        onCopy={onCopy}
      />
      <ApiKeysCard
        keys={data.keys}
        onCopy={onCopy}
        onRegenerateKeys={onRegenerateKeys}
      />
      <EnvVarsCard
        variables={data.envVars}
        onAddVariable={onAddVariable}
        onEditVariable={onEditVariable}
        onDeleteVariable={onDeleteVariable}
      />
    </Box>
  );
}
