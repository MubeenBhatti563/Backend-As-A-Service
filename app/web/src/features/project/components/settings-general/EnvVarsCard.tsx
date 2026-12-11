"use client";

import { Box, Button, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Pen, Plus, Trash2 } from "lucide-react";
import { Panel } from "../auth/detail/Panel";
import { IconAction } from "./IconAction";
import type { EnvVar, GeneralSettingsHandlers } from "./types";

const BADGE = {
  Secret: { bg: "primary.main", color: "secondary.main" },
  Public: { bg: "success.main", color: "success.main" },
} as const;

interface EnvVarsCardProps extends Pick<
  GeneralSettingsHandlers,
  "onAddVariable" | "onEditVariable" | "onDeleteVariable"
> {
  variables: EnvVar[];
}

export function EnvVarsCard({
  variables,
  onAddVariable,
  onEditVariable,
  onDeleteVariable,
}: EnvVarsCardProps) {
  return (
    <Panel component="section" aria-labelledby="env-vars-title">
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography
          id="env-vars-title"
          variant="subtitle1"
          component="h2"
          sx={{ lineHeight: "20px" }}
        >
          Environment Variables
        </Typography>

        {/* Figma: 28px / 6px radius / 12px semibold. */}
        <Button
          variant="contained"
          startIcon={<Plus size={12} strokeWidth={2} />}
          onClick={onAddVariable}
          disabled={!onAddVariable}
          sx={{
            minHeight: 28,
            px: 3,
            py: 1.5,
            borderRadius: "6px",
            fontSize: 12,
            lineHeight: "16px",
            "& .MuiButton-startIcon": { mr: 1.5, ml: 0 },
          }}
        >
          Add Variable
        </Button>
      </Box>

      <Box
        component="ul"
        aria-label="Environment variables"
        sx={{
          m: 0,
          p: 0,
          listStyle: "none",
          borderTop: 1,
          borderColor: "border.default",
        }}
      >
        {variables.length === 0 ? (
          <Box
            component="li"
            sx={{ py: 4, color: "text.secondary", fontSize: 13 }}
          >
            No environment variables configured yet. Click Add Variable to store
            project secrets or public configuration.
          </Box>
        ) : (
          variables.map((variable) => {
            const badge = BADGE[variable.visibility];
            return (
              <Box
                component="li"
                key={variable.id}
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 4,
                  py: 3,
                  borderBottom: 1,
                  borderColor: "border.default",
                }}
              >
                <Typography
                  variant="code"
                  component="span"
                  noWrap
                  sx={{
                    width: 200,
                    flexShrink: 0,
                    fontSize: 13,
                    fontWeight: 600,
                    lineHeight: "17px",
                    color: "text.primary",
                  }}
                >
                  {variable.name}
                </Typography>

                <Typography
                  variant="code"
                  component="span"
                  noWrap
                  sx={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: 13,
                    lineHeight: "17px",
                    color: "text.secondary",
                  }}
                >
                  {variable.value}
                </Typography>

                <Box
                  component="span"
                  sx={(t) => ({
                    flexShrink: 0,
                    px: 2,
                    py: 0.5,
                    borderRadius: "4px",
                    fontSize: 11,
                    fontWeight: 600,
                    lineHeight: "14px",
                    color: badge.color,
                    bgcolor: alpha(
                      t.palette[
                        badge.bg === "primary.main" ? "primary" : "success"
                      ].main,
                      0.12,
                    ),
                  })}
                >
                  {variable.visibility}
                </Box>

                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 2,
                    flexShrink: 0,
                  }}
                >
                  <IconAction
                    icon={Pen}
                    label={`Edit ${variable.name}`}
                    onClick={() => onEditVariable?.(variable)}
                  />
                  <IconAction
                    icon={Trash2}
                    label={`Delete ${variable.name}`}
                    tone="danger"
                    onClick={() => onDeleteVariable?.(variable)}
                  />
                </Box>
              </Box>
            );
          })
        )}
      </Box>
    </Panel>
  );
}
