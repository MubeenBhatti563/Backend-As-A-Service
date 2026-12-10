"use client";

import { Box, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import { Copy } from "lucide-react";
import { IconAction } from "../settings-general/IconAction";
import { highlight } from "./highlight";
import type { TokenTone } from "./highlight";
import type { CodePaneData } from "./types";

interface CodePaneProps {
  pane: CodePaneData;
  onCopy?: (code: string, label: string) => void;
}

export function CodePane({ pane, onCopy }: CodePaneProps) {
  const theme = useTheme();
  const lines = highlight(pane.code, pane.lang);
  const label = pane.header ?? "Code";
  const copy = (
    <IconAction
      icon={Copy}
      label={`Copy ${label.toLowerCase()}`}
      onClick={() => onCopy?.(pane.code, label)}
    />
  );

  const code = (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1,
        minWidth: 0,
        overflowX: "auto",
      }}
    >
      {lines.map((tokens, i) => (
        <Typography
          key={i}
          variant="code"
          component="div"
          sx={{
            minHeight: 17,
            fontSize: 13,
            lineHeight: "17px",
            whiteSpace: "pre",
          }}
        >
          {tokens.map((t, j) => (
            <Box
              key={j}
              component="span"
              sx={{
                color: getToneColor(theme, t.tone),
                fontWeight: t.tone === "keyword" ? 600 : undefined,
              }}
            >
              {t.text}
            </Box>
          ))}
        </Typography>
      ))}
    </Box>
  );

  return (
    <Box
      role="group"
      aria-label={label}
      sx={{
        p: 4,
        bgcolor: "background.input",
        border: 1,
        borderColor: "border.default",
        borderRadius: "8px",
      }}
    >
      {pane.header ? (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
            }}
          >
            <Typography
              variant="code"
              component="span"
              sx={{
                fontSize: 11,
                lineHeight: "14px",
                color: "text.disabled",
                textTransform: "uppercase",
              }}
            >
              {pane.header}
            </Typography>
            {copy}
          </Box>
          {code}
        </Box>
      ) : (
        <Box
          sx={{
            display: "flex",
            alignItems: lines.length > 1 ? "flex-start" : "center",
            justifyContent: "space-between",
            gap: 3,
          }}
        >
          {code}
          {copy}
        </Box>
      )}
    </Box>
  );
}

function getToneColor(theme: Theme, tone: TokenTone) {
  const colors: Record<TokenTone, string> = {
    keyword: "#8B5CF6",
    fn: theme.palette.secondary.main,
    string: theme.palette.success.main,
    number: theme.palette.warning.main,
    comment: theme.palette.text.disabled,
    ident: theme.palette.text.primary,
    plain: theme.palette.text.secondary,
  };
  return colors[tone];
}
