"use client";

import { Box, Typography } from "@mui/material";
import type { LucideIcon } from "lucide-react";
import { IconAction } from "./IconAction";

export interface FieldAction {
  key: string;
  label: string;
  icon: LucideIcon;
  onClick?: () => void;
}

interface ValueFieldProps {
  id: string;
  label: string;
  value: string;
  mono?: boolean;
  /** 14 for the project fields, 13 for the key fields (Figma). */
  fontSize?: 13 | 14;
  /** Any sx color value. */
  color?: string;
  actions: FieldAction[];
}

/** Read-only labelled value box with trailing icon actions. */
export function ValueField({
  id,
  label,
  value,
  mono = false,
  fontSize = 14,
  color = "text.primary",
  actions,
}: ValueFieldProps) {
  const labelId = `${id}-label`;

  return (
    <Box
      role="group"
      aria-labelledby={labelId}
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        flex: 1,
        minWidth: 0,
      }}
    >
      <Typography
        id={labelId}
        component="span"
        sx={{
          fontSize: 12,
          fontWeight: 600,
          lineHeight: "16px",
          color: "text.secondary",
          textTransform: "uppercase",
        }}
      >
        {label}
      </Typography>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 3,
          p: 3,
          bgcolor: "background.input",
          border: 1,
          borderColor: "border.default",
          borderRadius: "8px",
        }}
      >
        <Typography
          variant={mono ? "code" : "body1"}
          component="span"
          noWrap
          sx={{
            minWidth: 0,
            fontSize,
            lineHeight: fontSize === 14 ? "18px" : "17px",
            color,
          }}
        >
          {value}
        </Typography>

        <Box
          sx={{ display: "flex", alignItems: "center", gap: 2, flexShrink: 0 }}
        >
          {actions.map((action) => (
            <IconAction
              key={action.key}
              icon={action.icon}
              label={action.label}
              onClick={action.onClick}
            />
          ))}
        </Box>
      </Box>
    </Box>
  );
}
