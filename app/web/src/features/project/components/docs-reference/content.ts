import type { DocNavItem, DocSectionData } from "./types";

const lines = (...items: string[]) => items.join("\n");

interface ProjectDocs {
  navItems: DocNavItem[];
  sections: DocSectionData[];
}

function section(
  id: string,
  title: string,
  description: string,
  snippets: { typescript: string; javascript: string; curl: string },
): DocSectionData {
  return {
    id,
    title,
    description,
    panes: {
      typescript: [
        {
          id: `${id}-ts`,
          header: "TypeScript",
          lang: "ts",
          code: snippets.typescript,
        },
      ],
      javascript: [
        {
          id: `${id}-js`,
          header: "JavaScript",
          lang: "js",
          code: snippets.javascript,
        },
      ],
      curl: [
        { id: `${id}-curl`, header: "cURL", lang: "sh", code: snippets.curl },
      ],
    },
  };
}

export function createProjectDocs(
  apiBaseUrl: string,
  projectId: string,
  tableNames: string[],
): ProjectDocs {
  const api = apiBaseUrl.replace(/\/$/, "");
  const tableName = tableNames[0] ?? "<table-name>";
  const endpoint = `${api}/client/${projectId}/data/${encodeURIComponent(tableName)}`;
  const key = "<pk_live_...>";
  const availableTables =
    tableNames.length > 0 ? tableNames.join(", ") : "No tables created yet.";
  const readParams = lines(
    "const params = new URLSearchParams({",
    '  limit: "20",',
    '  offset: "0",',
    "});",
  );
  const filters = JSON.stringify(
    [{ column: "id", op: "eq", value: "<row-id>" }],
    null,
    2,
  );
  const patchBody = JSON.stringify(
    {
      filters: [{ column: "id", op: "eq", value: "<row-id>" }],
      values: { "<writable-column>": "<new-value>" },
    },
    null,
    2,
  );
  const insertBody = JSON.stringify(
    { "<writable-column>": "<value>" },
    null,
    2,
  );

  const sections: DocSectionData[] = [
    section(
      "install",
      "1. Connect to the REST API",
      `No SDK package is required. The API base URL is ${api}. This reference uses the live table "${tableName}". Tables in this project: ${availableTables}`,
      {
        typescript: lines(
          `const API_BASE = "${api}";`,
          `const PROJECT_ID = "${projectId}";`,
          `const TABLE = "${tableName}";`,
        ),
        javascript: lines(
          `const API_BASE = "${api}";`,
          `const PROJECT_ID = "${projectId}";`,
          `const TABLE = "${tableName}";`,
        ),
        curl: `export BAAS_API_BASE='${api}'`,
      },
    ),
    section(
      "auth",
      "2. Authenticate with an anon key",
      "Send the project's anon public key in the x-api-key header. The interactive tester accepts pk_live_ keys only. Never expose a service key (sk_live_) in browser or mobile code; use it only in trusted server environments.",
      {
        typescript: lines(
          `const apiKey = "${key}";`,
          `const response = await fetch("${endpoint}?limit=20", {`,
          '  headers: { "x-api-key": apiKey },',
          "});",
          "const result = await response.json();",
        ),
        javascript: lines(
          `const apiKey = "${key}";`,
          `fetch("${endpoint}?limit=20", {`,
          '  headers: { "x-api-key": apiKey },',
          "})",
          "  .then((response) => response.json())",
          "  .then((result) => console.log(result));",
        ),
        curl: lines(
          `curl '${endpoint}?limit=20' \\`,
          `  -H 'x-api-key: ${key}'`,
        ),
      },
    ),
    section(
      "project-auth",
      "3. Sign in your app users",
      "Create project users with email and password using the project anon API key. Email verification is required by default; pending signups return confirmationRequired without tokens. Verified users can sign in. Access tokens last 15 minutes; refresh tokens last 30 days and rotate on each refresh. Use POST /resend-verification and POST /forgot-password with { email } to send recovery messages; both return the same generic response whether or not an account exists. Password reset links expire after 15 minutes and revoke existing refresh sessions.",
      {
        typescript: lines(
          `const authUrl = "${api}/client/${projectId}/auth";`,
          'const headers = { "x-api-key": "<pk_live_...>", "Content-Type": "application/json" };',
          "const signedIn = await fetch(`${authUrl}/signin`, {",
          '  method: "POST",',
          "  headers,",
          "  body: JSON.stringify({ email, password }),",
          "}).then((response) => response.json());",
          `const rows = await fetch("${endpoint}?limit=20", {`,
          '  headers: { "x-api-key": "<pk_live_...>", Authorization: `Bearer ${signedIn.data.accessToken}` },',
          "}).then((response) => response.json());",
          "const refreshed = await fetch(`${authUrl}/refresh`, {",
          '  method: "POST",',
          "  headers,",
          "  body: JSON.stringify({ refreshToken: signedIn.data.refreshToken }),",
          "}).then((response) => response.json());",
        ),
        javascript: lines(
          `const authUrl = "${api}/client/${projectId}/auth";`,
          'const headers = { "x-api-key": "<pk_live_...>", "Content-Type": "application/json" };',
          "const signedIn = await fetch(`${authUrl}/signin`, {",
          '  method: "POST",',
          "  headers,",
          "  body: JSON.stringify({ email, password }),",
          "}).then((response) => response.json());",
          `const rows = await fetch("${endpoint}?limit=20", {`,
          '  headers: { "x-api-key": "<pk_live_...>", Authorization: `Bearer ${signedIn.data.accessToken}` },',
          "}).then((response) => response.json());",
          "const refreshed = await fetch(`${authUrl}/refresh`, {",
          '  method: "POST",',
          "  headers,",
          "  body: JSON.stringify({ refreshToken: signedIn.data.refreshToken }),",
          "}).then((response) => response.json());",
        ),
        curl: lines(
          `curl -X POST '${api}/client/${projectId}/auth/signin' \\`,
          `  -H 'x-api-key: ${key}' -H 'Content-Type: application/json' \\`,
          `  -d '{"email":"you@example.com","password":"<password>"}'`,
          "",
          `curl '${endpoint}?limit=20' \\`,
          `  -H 'x-api-key: ${key}' -H 'Authorization: Bearer <access-token>'`,
        ),
      },
    ),
    section(
      "read",
      "4. Read and filter rows",
      "GET supports select, filters, order, limit, and offset. Filters are a URL-encoded JSON array; multiple filters are combined with AND. The response includes pagination.hasMore.",
      {
        typescript: lines(
          readParams,
          `const response = await fetch(\`${endpoint}?\${params}\`, {`,
          '  headers: { "x-api-key": "<pk_live_...>" },',
          "});",
          "const result = await response.json();",
        ),
        javascript: lines(
          readParams,
          `fetch(\`${endpoint}?\${params}\`, {`,
          '  headers: { "x-api-key": "<pk_live_...>" },',
          "})",
          "  .then((response) => response.json())",
          "  .then((result) => console.log(result.data));",
        ),
        curl: lines(
          `curl '${endpoint}?limit=20&offset=0' \\`,
          `  -H 'x-api-key: ${key}'`,
        ),
      },
    ),
    section(
      "write",
      "5. Insert, update, and delete",
      "POST accepts a JSON object of writable columns. PATCH accepts { filters, values } and requires at least one filter. DELETE accepts filters in the query string and also requires at least one filter. Replace example column names and values with this table's schema.",
      {
        typescript: lines(
          `const inserted = await fetch("${endpoint}", {`,
          '  method: "POST",',
          '  headers: { "x-api-key": "<pk_live_...>", "Content-Type": "application/json" },',
          `  body: JSON.stringify(${insertBody}),`,
          "});",
          `const filters = ${filters};`,
          `const updated = await fetch("${endpoint}", {`,
          '  method: "PATCH",',
          '  headers: { "x-api-key": "<pk_live_...>", "Content-Type": "application/json" },',
          `  body: JSON.stringify(${patchBody}),`,
          "});",
          "const params = new URLSearchParams({ filters: JSON.stringify(filters) });",
          `const deleted = await fetch(\`${endpoint}?\${params}\`, {`,
          '  method: "DELETE",',
          '  headers: { "x-api-key": "<pk_live_...>" },',
          "});",
        ),
        javascript: lines(
          `const inserted = await fetch("${endpoint}", {`,
          '  method: "POST",',
          '  headers: { "x-api-key": "<pk_live_...>", "Content-Type": "application/json" },',
          `  body: JSON.stringify(${insertBody}),`,
          "});",
          `const filters = ${filters};`,
          `const updated = await fetch("${endpoint}", {`,
          '  method: "PATCH",',
          '  headers: { "x-api-key": "<pk_live_...>", "Content-Type": "application/json" },',
          `  body: JSON.stringify(${patchBody}),`,
          "});",
          "const params = new URLSearchParams({ filters: JSON.stringify(filters) });",
          `const deleted = await fetch(\`${endpoint}?\${params}\`, {`,
          '  method: "DELETE",',
          '  headers: { "x-api-key": "<pk_live_...>" },',
          "});",
        ),
        curl: lines(
          `curl -X POST '${endpoint}' \\`,
          `  -H 'x-api-key: ${key}' -H 'Content-Type: application/json' \\`,
          `  -d '${insertBody}'`,
          "",
          `curl -X PATCH '${endpoint}' \\`,
          `  -H 'x-api-key: ${key}' -H 'Content-Type: application/json' \\`,
          `  -d '${patchBody}'`,
          "",
          `curl -X DELETE '${endpoint}?filters=%5B%7B%22column%22%3A%22id%22%2C%22op%22%3A%22eq%22%2C%22value%22%3A%22%3Crow-id%3E%22%7D%5D' \\`,
          `  -H 'x-api-key: ${key}'`,
        ),
      },
    ),
    section(
      "rls",
      "6. Row-level security",
      "Anon keys without a user JWT use the anon role. Valid project-user JWTs use the authenticated role and set auth.uid() to that user's ID. Policies still control all table access. Service keys bypass RLS and must remain server-side.",
      {
        typescript:
          "if (!response.ok) throw new Error(`Request failed: ${response.status}`);",
        javascript:
          "if (!response.ok) throw new Error(`Request failed: ${response.status}`);",
        curl: `curl -i '${endpoint}' -H 'x-api-key: ${key}'`,
      },
    ),
  ];

  return {
    navItems: sections.map((item) => ({
      id: item.id,
      label: item.title.replace(/^\d+\.\s*/, ""),
      targetSectionId: item.id,
    })),
    sections,
  };
}
