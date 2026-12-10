"use client";

import { Box, Typography } from "@mui/material";
import { ClipboardCopy, Pen } from "lucide-react";
import { Panel } from "../auth/detail/Panel";
import type { GeneralSettingsHandlers, ProjectInfo } from "./types";
import { ValueField } from "./ValueField";

const STATUS_COLOR = {
  Active: "success.main",
  Paused: "warning.main",
  Pending: "text.secondary",
} as const;

const metaLabelSx = {
  m: 0,
  fontSize: 11,
  lineHeight: "14px",
  color: "text.disabled",
  textTransform: "uppercase",
} as const;

interface ProjectInfoCardProps extends Pick<
  GeneralSettingsHandlers,
  "onEditProjectName" | "onCopy"
> {
  project: ProjectInfo;
}

export function ProjectInfoCard({
  project,
  onEditProjectName,
  onCopy,
}: ProjectInfoCardProps) {
  const statusColor = STATUS_COLOR[project.status];

  return (
    <Panel component="section" aria-labelledby="project-info-title">
      <Typography
        id="project-info-title"
        variant="subtitle1"
        component="h2"
        sx={{ lineHeight: "20px" }}
      >
        Project Information
      </Typography>

      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          gap: 5,
        }}
      >
        <ValueField
          id="project-name"
          label="Project Name"
          value={project.name}
          actions={[
            {
              key: "edit",
              label: "Edit project name",
              icon: Pen,
              onClick: onEditProjectName,
            },
          ]}
        />
        <ValueField
          id="project-id"
          label="Project ID (Read Only)"
          value={project.id}
          mono
          color="text.secondary"
          actions={[
            {
              key: "copy",
              label: "Copy project ID",
              icon: ClipboardCopy,
              onClick: () => onCopy?.(project.id, "Project ID"),
            },
          ]}
        />
      </Box>

      <Box
        component="dl"
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          gap: 5,
          m: 0,
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 1,
            flex: 1,
            minWidth: 0,
          }}
        >
          <Box component="dt" sx={metaLabelSx}>
            Deployment Region
          </Box>
          <Box
            component="dd"
            sx={{
              m: 0,
              fontSize: 14,
              fontWeight: 600,
              lineHeight: "18px",
              color: "text.primary",
            }}
          >
            {project.region}
          </Box>
        </Box>

        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 1,
            flex: 1,
            minWidth: 0,
          }}
        >
          <Box component="dt" sx={metaLabelSx}>
            Project Status
          </Box>
          <Box
            component="dd"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              m: 0,
              fontSize: 14,
              fontWeight: 600,
              lineHeight: "18px",
              color: statusColor,
            }}
          >
            <Box
              aria-hidden
              sx={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                bgcolor: "currentColor",
              }}
            />
            {project.status}
          </Box>
        </Box>
      </Box>
    </Panel>
  );
}
