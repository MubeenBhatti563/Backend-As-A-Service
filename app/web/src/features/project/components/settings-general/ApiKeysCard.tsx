"use client";

import { useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Copy, Eye, EyeOff } from "lucide-react";
import { Panel } from "../auth/detail/Panel";
import type { ApiKeys, GeneralSettingsHandlers } from "./types";
import { ValueField } from "./ValueField";

const MASK = "•".repeat(48);

interface ApiKeysCardProps extends Pick<
  GeneralSettingsHandlers,
  "onCopy" | "onRegenerateKeys"
> {
  keys: ApiKeys;
}

export function ApiKeysCard({
  keys,
  onCopy,
  onRegenerateKeys,
}: ApiKeysCardProps) {
  // Purely visual: whether the secret key is shown or masked.
  const [revealed, setRevealed] = useState(false);

  return (
    <Panel component="section" aria-labelledby="api-keys-title">
      <Typography
        id="api-keys-title"
        variant="subtitle1"
        component="h2"
        sx={{ lineHeight: "20px" }}
      >
        Access &amp; API Keys
      </Typography>

      <Box sx={{ display: "flex" }}>
        <ValueField
          id="endpoint-url"
          label="Project Connection Endpoint URL"
          value={keys.endpointUrl ?? "Not available in project settings"}
          mono
          fontSize={13}
          color="secondary.main"
          actions={[
            {
              key: "copy",
              label: "Copy endpoint URL",
              icon: Copy,
              onClick: keys.endpointUrl
                ? () => onCopy?.(keys.endpointUrl!, "Endpoint URL")
                : undefined,
            },
          ]}
        />
      </Box>

      <Box sx={{ display: "flex" }}>
        <ValueField
          id="anon-key"
          label="Anon Public API Key (Safe for Browsers)"
          value={keys.anonKey ?? "Not available in project settings"}
          mono
          fontSize={13}
          color="text.secondary"
          actions={[
            {
              key: "copy",
              label: "Copy anon key",
              icon: Copy,
              onClick: keys.anonKey
                ? () => onCopy?.(keys.anonKey!, "Anon key")
                : undefined,
            },
          ]}
        />
      </Box>

      <Box sx={{ display: "flex" }}>
        <ValueField
          id="secret-key"
          label="Service Secret Role Key (Never Expose in Browser)"
          value={
            keys.secretKey
              ? revealed
                ? keys.secretKey
                : MASK
              : "Not available in project settings"
          }
          mono
          fontSize={13}
          color="text.secondary"
          actions={[
            {
              key: "toggle",
              label: revealed ? "Hide secret key" : "Show secret key",
              icon: revealed ? EyeOff : Eye,
              onClick: keys.secretKey
                ? () => setRevealed((v) => !v)
                : undefined,
            },
            {
              key: "copy",
              label: "Copy secret key",
              icon: Copy,
              onClick: keys.secretKey
                ? () => onCopy?.(keys.secretKey!, "Secret key")
                : undefined,
            },
          ]}
        />
      </Box>

      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
          gap: 4,
          pt: 2,
        }}
      >
        <Typography
          sx={{
            maxWidth: 380,
            fontSize: 12,
            lineHeight: "16px",
            color: "text.disabled",
          }}
        >
          Stored keys display masked prefixes for security. Regenerating keys
          revokes active keys and displays the new credentials once.
        </Typography>

        {/* Figma: 33px / 6px radius / 13px semibold, 12% red tint, red outline. */}
        <Button
          variant="outlined"
          onClick={onRegenerateKeys}
          disabled={!onRegenerateKeys}
          sx={(t) => ({
            flexShrink: 0,
            minHeight: 33,
            px: 4,
            py: 2,
            borderRadius: "6px",
            fontSize: 13,
            lineHeight: "17px",
            color: "error.main",
            borderColor: "error.main",
            bgcolor: alpha(t.palette.error.main, 0.12),
            "&:hover": {
              borderColor: "error.main",
              bgcolor: alpha(t.palette.error.main, 0.18),
            },
          })}
        >
          Regenerate Keys
        </Button>
      </Box>
    </Panel>
  );
}
