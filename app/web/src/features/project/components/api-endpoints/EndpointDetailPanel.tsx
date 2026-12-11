"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { IconCopy, IconPlayerPlay } from "@tabler/icons-react";
import { UnderlineTabs } from "../shared/UnderlineTabs";
import { AccessBadge } from "./AccessBadge";
import { MethodBadge } from "./MethodBadge";
import type { CodeLanguage, Endpoint } from "./types";

const LANGUAGE_TABS: { value: CodeLanguage; label: string }[] = [
  { value: "typescript", label: "TypeScript" },
  { value: "javascript", label: "JavaScript" },
  { value: "curl", label: "cURL" },
];

interface TestResult {
  status: number;
  durationMs: number;
  body: string;
}

export function EndpointDetailPanel({ endpoint }: { endpoint: Endpoint }) {
  const [language, setLanguage] = useState<CodeLanguage>("typescript");
  const [notice, setNotice] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [query, setQuery] = useState(endpoint.queryExample);
  const [body, setBody] = useState(endpoint.bodyExample);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(endpoint.snippets.curl);
      setNotice("Sample cURL copied.");
    } catch {
      setNotice("Could not access the clipboard. Copy the cURL snippet manually.");
    }
  };

  const sendRequest = async () => {
    setError("");
    setResult(null);
    const key = apiKey.trim();
    if (!key.startsWith("pk_live_")) {
      setError(
        "Enter an anon public key beginning with pk_live_. Service keys must never be exposed in a browser.",
      );
      return;
    }

    let parsedBody: unknown;
    if (endpoint.method === "POST" || endpoint.method === "PATCH") {
      try {
        parsedBody = JSON.parse(body);
      } catch {
        setError("Request body must be valid JSON.");
        return;
      }
    }

    const rawQuery = query.trim().replace(/^\?/, "");
    setIsSending(true);
    const startedAt = performance.now();
    try {
      const url = new URL(endpoint.url);
      if (rawQuery) {
        new URLSearchParams(rawQuery).forEach((value, name) => {
          url.searchParams.append(name, value);
        });
      }
      const response = await fetch(url, {
        method: endpoint.method,
        credentials: "omit",
        headers: {
          "x-api-key": key,
          ...(parsedBody !== undefined
            ? { "Content-Type": "application/json" }
            : {}),
        },
        ...(parsedBody !== undefined
          ? { body: JSON.stringify(parsedBody) }
          : {}),
      });
      const responseText = await response.text();
      let formattedBody = responseText || "(empty response)";
      try {
        formattedBody = JSON.stringify(JSON.parse(responseText), null, 2);
      } catch {
        // Keep non-JSON responses readable as plain text.
      }
      setResult({
        status: response.status,
        durationMs: Math.round(performance.now() - startedAt),
        body: formattedBody,
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? `Request failed: ${requestError.message}. Check the API URL and CORS configuration.`
          : "Request failed. Check the API URL and CORS configuration.",
      );
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <Box
        component="aside"
        aria-label="Endpoint example details"
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 4,
          width: { xs: "100%", lg: 440 },
          flexShrink: 0,
          minWidth: 0,
          p: { xs: 4, sm: 5 },
          bgcolor: "background.default",
          border: 1,
          borderColor: "border.default",
          borderRadius: 1.5,
        }}
      >
        <Stack
          direction="row"
          spacing={2}
          sx={{ alignItems: "center", justifyContent: "space-between", minWidth: 0 }}
        >
          <Stack direction="row" spacing={2} sx={{ alignItems: "center", minWidth: 0 }}>
            <MethodBadge method={endpoint.method} />
            <Typography
              variant="code"
              component="h2"
              sx={{ minWidth: 0, fontSize: 13, fontWeight: 600, overflowWrap: "anywhere" }}
            >
              {endpoint.path}
            </Typography>
          </Stack>
          <AccessBadge access={endpoint.access} bare />
        </Stack>

        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
          {endpoint.description}
        </Typography>
        <Typography
          component="code"
          sx={{ overflowWrap: "anywhere", color: "secondary.main", fontSize: 11 }}
        >
          {endpoint.url}
        </Typography>

        <UnderlineTabs
          size="sm"
          ariaLabel="Code language"
          items={LANGUAGE_TABS}
          value={language}
          onChange={setLanguage}
        />

        <Box
          sx={{
            p: 3,
            minWidth: 0,
            bgcolor: "background.input",
            border: 1,
            borderColor: "border.default",
            borderRadius: 1,
            overflowX: "auto",
          }}
        >
          <Typography
            component="pre"
            variant="code"
            sx={{
              m: 0,
              fontSize: 11,
              lineHeight: 1.7,
              whiteSpace: "pre",
              color: "secondary.main",
            }}
          >
            {endpoint.snippets[language]}
          </Typography>
        </Box>

        <Stack spacing={2} useFlexGap>
          <Typography component="h3" sx={{ fontSize: 11, fontWeight: 600, color: "text.secondary" }}>
            RESPONSE SHAPE
          </Typography>
          <Box
            sx={{
              p: 3,
              minWidth: 0,
              bgcolor: "background.input",
              border: 1,
              borderColor: "border.default",
              borderRadius: 1,
              overflowX: "auto",
            }}
          >
            <Typography
              component="pre"
              variant="code"
              sx={{ m: 0, fontSize: 11, lineHeight: 1.7, whiteSpace: "pre", color: "success.main" }}
            >
              {endpoint.responseExample}
            </Typography>
          </Box>
        </Stack>

        <Stack spacing={2} useFlexGap component="form" onSubmit={(event) => {
          event.preventDefault();
          void sendRequest();
        }}>
          <Typography component="h3" sx={{ fontSize: 11, fontWeight: 600, color: "text.secondary" }}>
            TRY THIS REQUEST
          </Typography>
          <TextField
            label="Anon public API key"
            type="password"
            autoComplete="off"
            size="small"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder="pk_live_..."
            helperText="Sent only with this request and kept in memory; never use a service key."
          />
          {(endpoint.method === "GET" || endpoint.method === "DELETE") && (
            <TextField
              label="Query parameters"
              size="small"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="limit=20&offset=0"
              helperText={
                endpoint.method === "DELETE"
                  ? "Provide a URL-encoded filters parameter; at least one filter is required."
                  : "Optional raw query string, e.g. limit=20&offset=0."
              }
            />
          )}
          {(endpoint.method === "POST" || endpoint.method === "PATCH") && (
            <TextField
              label="JSON request body"
              size="small"
              multiline
              minRows={5}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              helperText="Use writable column names from the selected table. PATCH requires filters and values."
              slotProps={{ htmlInput: { spellCheck: false } }}
            />
          )}
          {endpoint.method === "DELETE" && (
            <Alert severity="warning">
              Deletes are permanent. Confirm the filters carefully before sending.
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
          {result && (
            <Alert severity={result.status >= 400 ? "error" : "success"}>
              HTTP {result.status} · {result.durationMs} ms
              <Box
                component="pre"
                sx={{
                  maxHeight: 240,
                  overflow: "auto",
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  fontSize: 11,
                }}
              >
                {result.body}
              </Box>
            </Alert>
          )}
          <Button
            type="submit"
            disabled={isSending}
            startIcon={
              isSending ? (
                <CircularProgress size={15} color="inherit" />
              ) : (
                <IconPlayerPlay size={15} />
              )
            }
            variant="contained"
            sx={{ textTransform: "none" }}
          >
            {isSending ? "Sending…" : "Send request"}
          </Button>
        </Stack>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <Button
            onClick={copyCurl}
            startIcon={<IconCopy size={15} />}
            variant="outlined"
            sx={{ width: "100%", textTransform: "none" }}
          >
            Copy request cURL
          </Button>
        </Stack>
      </Box>
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={3500}
        onClose={() => setNotice("")}
      >
        <Alert severity={notice.startsWith("Could not") ? "warning" : "success"} onClose={() => setNotice("")}>
          {notice}
        </Alert>
      </Snackbar>
    </>
  );
}
