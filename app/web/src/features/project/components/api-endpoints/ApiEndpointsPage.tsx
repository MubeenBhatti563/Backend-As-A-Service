"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import type { DatabaseTable } from "@baas/types";
import { UnderlineTabs } from "../shared/UnderlineTabs";
import { EndpointDetailPanel } from "./EndpointDetailPanel";
import { EndpointListCard } from "./EndpointListCard";
import type { Endpoint, EndpointGroup, HttpMethod } from "./types";

type PageTab = "endpoints" | "documentation";
const PAGE_TABS: { value: PageTab; label: string }[] = [
  { value: "endpoints", label: "Endpoints" },
  { value: "documentation", label: "Documentation" },
];

const METHODS: { method: HttpMethod; summary: string }[] = [
  { method: "GET", summary: "List rows" },
  { method: "POST", summary: "Insert a row" },
  { method: "PATCH", summary: "Update rows by filter" },
  { method: "DELETE", summary: "Delete rows by filter" },
];

function createEndpoint(
  method: HttpMethod,
  projectId: string,
  tableName: string,
  apiBaseUrl: string,
): Endpoint {
  const path = `/client/${encodeURIComponent(projectId)}/data/${encodeURIComponent(tableName)}`;
  const url = `${apiBaseUrl.replace(/\/$/, "")}${path}`;
  const queryExample = method === "GET" ? "limit=20&offset=0" : "";
  const snippetQuery =
    method === "DELETE"
      ? `filters=${encodeURIComponent(
          JSON.stringify([
            { column: "id", op: "eq", value: "replace-with-row-id" },
          ]),
        )}`
      : queryExample;
  const bodyExample =
    method === "POST"
      ? JSON.stringify({ replace_with_column: "value" }, null, 2)
      : method === "PATCH"
        ? JSON.stringify(
            {
              filters: [
                { column: "id", op: "eq", value: "replace-with-row-id" },
              ],
              values: { replace_with_column: "value" },
            },
            null,
            2,
          )
        : "";
  const requestUrl = snippetQuery ? `${url}?${snippetQuery}` : url;
  const bodyValue = bodyExample
    ? JSON.stringify(JSON.parse(bodyExample))
    : "";
  const requestHeaders = bodyExample
    ? '{ "x-api-key": "<pk_live_...>", "Content-Type": "application/json" }'
    : '{ "x-api-key": "<pk_live_...>" }';
  const curlBody = bodyExample
    ? ` \\\n  -H "Content-Type: application/json" \\\n  -d '${bodyExample}'`
    : "";
  const responseExample =
    method === "GET"
      ? JSON.stringify(
          {
            success: true,
            data: {
              data: [],
              pagination: { limit: 20, offset: 0, hasMore: false },
            },
          },
          null,
          2,
        )
      : method === "POST"
        ? JSON.stringify({ success: true, data: { data: {} } }, null, 2)
        : method === "PATCH"
          ? JSON.stringify(
              { success: true, data: { updated: true, affected: 1 } },
              null,
              2,
            )
          : JSON.stringify(
              { success: true, data: { deleted: true, count: 1 } },
              null,
              2,
            );
  const summary =
    METHODS.find((item) => item.method === method)?.summary ?? "Data request";
  const requestSnippet = [
    `const response = await fetch("${requestUrl}", {`,
    `  method: "${method}",`,
    `  headers: ${requestHeaders},`,
    ...(bodyValue ? [`  body: JSON.stringify(${bodyValue}),`] : []),
    "});",
    "const result = await response.json();",
  ].join("\n");
  const curlSnippet = [
    `curl -X ${method} \\`,
    `  "${requestUrl}" \\`,
    `  -H "x-api-key: <pk_live_...>"${curlBody}`,
  ].join("\n");

  return {
    id: `${tableName}-${method.toLowerCase()}`,
    method,
    path,
    url,
    summary,
    access: "authenticated",
    description:
      method === "GET"
        ? "Read rows from this project table. Add filters, selected columns, sorting, and pagination through query parameters."
        : method === "POST"
          ? "Insert one row. The JSON body must contain writable columns from this table."
          : method === "PATCH"
            ? "Update rows that match every supplied filter. Include at least one filter to avoid an unbounded update."
            : "Delete rows that match every supplied filter. At least one filter is required.",
    snippets: {
      typescript: requestSnippet,
      javascript: requestSnippet,
      curl: curlSnippet,
    },
    responseExample,
    queryExample,
    bodyExample,
  };
}

interface ApiEndpointsPageProps {
  projectId: string;
  apiBaseUrl: string;
  tables: DatabaseTable[];
}

export function ApiEndpointsPage({
  projectId,
  apiBaseUrl,
  tables,
}: ApiEndpointsPageProps) {
  const [tab, setTab] = useState<PageTab>("endpoints");
  const groups = useMemo<EndpointGroup[]>(
    () =>
      tables.map((table) => ({
        id: table.name,
        title: `${table.name} · RLS ${table.rls}`,
        endpoints: METHODS.map(({ method }) =>
          createEndpoint(method, projectId, table.name, apiBaseUrl),
        ),
      })),
    [apiBaseUrl, projectId, tables],
  );
  const [selectedId, setSelectedId] = useState(
    groups[0]?.endpoints[0]?.id ?? "",
  );
  const selected = groups
    .flatMap((group) => group.endpoints)
    .find((endpoint) => endpoint.id === selectedId);

  return (
    <Stack spacing={{ xs: 4, md: 5 }} useFlexGap sx={{ minWidth: 0 }}>
      <Box>
        <Typography
          component="h1"
          id="api-endpoints-title"
          sx={{ fontSize: { xs: 23, md: 28 }, fontWeight: 700 }}
        >
          API Endpoints
        </Typography>
        <Typography sx={{ mt: 1, color: "text.secondary", fontSize: 13 }}>
          Live REST endpoints for this project&apos;s database tables.
        </Typography>
        <Typography
          component="code"
          sx={{ display: "block", mt: 2, color: "secondary.main", fontSize: 12 }}
        >
          {apiBaseUrl.replace(/\/$/, "")}/client/{projectId}/data/:tableName
        </Typography>
      </Box>
      <Alert severity="info">
        Requests use an anon public API key. Anon access requires row-level
        security and a matching policy on the selected table. Never enter a
        service key here; requests are sent directly from this browser.
      </Alert>
      <UnderlineTabs
        ariaLabel="API endpoints sections"
        items={PAGE_TABS}
        value={tab}
        onChange={setTab}
      />
      {tab === "endpoints" &&
        (groups.length > 0 ? (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                lg: "minmax(0, 1fr) minmax(340px, 440px)",
              },
              alignItems: "start",
              gap: { xs: 3, sm: 4 },
              minWidth: 0,
            }}
          >
            <EndpointListCard
              groups={groups}
              selectedId={selected?.id ?? ""}
              onSelect={(endpoint: Endpoint) => setSelectedId(endpoint.id)}
            />
            {selected && (
              <EndpointDetailPanel key={selected.id} endpoint={selected} />
            )}
          </Box>
        ) : (
          <Alert severity="info">
            This project has no database tables yet. Create a table in Database
            to see its live data endpoints here.
          </Alert>
        ))}
      {tab === "documentation" && (
        <Box
          sx={{
            p: { xs: 4, sm: 5 },
            bgcolor: "background.default",
            border: 1,
            borderColor: "border.default",
            borderRadius: 1.5,
          }}
        >
          <Typography component="h2" sx={{ mb: 1, fontWeight: 600 }}>
            Project API documentation
          </Typography>
          <Typography sx={{ color: "text.secondary", fontSize: 13 }}>
            See the project API reference for authentication, filters, CRUD
            request examples, and row-level security requirements.
          </Typography>
          <Button
            component={Link}
            href={`/dashboard/projects/${encodeURIComponent(projectId)}/docs`}
            variant="outlined"
            sx={{ mt: 3, textTransform: "none" }}
          >
            Open project API reference
          </Button>
        </Box>
      )}
    </Stack>
  );
}
