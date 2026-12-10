"use client";

import { IconButton } from "@mui/material";
import type { LucideIcon } from "lucide-react";

interface IconActionProps {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  tone?: "default" | "danger";
  size?: number;
}

/** 14px icon-only button used inside fields and table rows. */
export function IconAction({
  icon: Icon,
  label,
  onClick,
  tone = "default",
  size = 14,
}: IconActionProps) {
  const danger = tone === "danger";

  return (
    <IconButton
      aria-label={label}
      onClick={onClick}
      disabled={!onClick}
      sx={{
        p: "2px",
        borderRadius: "4px",
        color: danger ? "error.main" : "text.secondary",
        "&:hover": {
          bgcolor: "transparent",
          color: danger ? "error.main" : "text.primary",
        },
      }}
    >
      <Icon size={size} strokeWidth={2} />
    </IconButton>
  );
}
