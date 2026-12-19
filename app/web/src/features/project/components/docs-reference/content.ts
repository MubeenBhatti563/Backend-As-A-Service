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
      "Create project users with email and password using the project anon API key. Email verification is required by default; pending signups return confirmationRequired without tokens. The @baas/client package keeps tokens in memory, refreshes access tokens proactively, shares concurrent refreshes, retries an unauthorized request once, and clears local session state if refresh or logout fails. Do not persist refresh tokens in localStorage; use a backend-for-frontend with secure, httpOnly cookies if persistent browser sessions are required. Access tokens last 15 minutes; refresh tokens last 30 days and rotate on each refresh. Use POST /resend-verification and POST /forgot-password with { email } to send recovery messages; both return the same generic response whether or not an account exists. Password reset links expire after 15 minutes and revoke existing refresh sessions.",
      {
        typescript: lines(
          'import { createProjectAuthClient } from "@baas/client";',
          "const auth = createProjectAuthClient({",
          `  apiBaseUrl: "${api}",`,
          `  projectId: "${projectId}",`,
          `  anonKey: "${key}",`,
          "});",
          "await auth.signIn(email, password);",
          `const rows = await auth.request("${endpoint.replace(api, "")}?limit=20");`,
          "// Refresh tokens automatically rotate and remain in memory.",
          "await auth.logout();",
        ),
        javascript: lines(
          'import { createProjectAuthClient } from "@baas/client";',
          "const auth = createProjectAuthClient({",
          `  apiBaseUrl: "${api}",`,
          `  projectId: "${projectId}",`,
          `  anonKey: "${key}",`,
          "});",
          "await auth.signIn(email, password);",
          `const rows = await auth.request("${endpoint.replace(api, "")}?limit=20");`,
          "await auth.logout();",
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
    section(
      "storage",
      "7. Store and serve files",
      "Open your project and select Storage. Create a bucket, open it to upload files or manage existing ones, and use its access control to make files public when they should be readable by anyone. Buckets are private by default. The management API is under /project/:projectId/storage and requires an authenticated dashboard session: GET/PATCH settings; GET/POST buckets; DELETE buckets/:bucketId; PATCH buckets/:bucketId/access; GET/POST buckets/:bucketId/files; GET buckets/:bucketId/files/:fileId/download; DELETE buckets/:bucketId/files/:fileId. Uploads use multipart field 'file' and are limited to 50 MiB; a bucket must be empty before it can be deleted. The TypeScript example shows bucket/file create, read, update (access), and delete operations; files themselves cannot be updated in place, so upload a replacement. Public files can be fetched without an API key at /storage/public/:bucketId/:fileId. Private files are only available through the authenticated dashboard. Project-user/API-key storage operations (including private app-user uploads/downloads) are not exposed yet, so @baas/client cannot perform them.",
      {
        typescript: lines(
          `const projectId = "<project-id>";`,
          `const base = \`${api}/project/\${projectId}/storage\`;`,
          "async function request(path: string, init?: RequestInit) {",
          "  const response = await fetch(`${base}${path}`, { ...init, credentials: 'include' });",
          "  if (!response.ok) throw new Error(`Storage request failed: ${response.status}`);",
          "  return response;",
          "}",
          "",
          "// Create a bucket; use its returned ID for the following operations.",
          "const created = await request('/buckets', {",
          "  method: 'POST',",
          "  headers: { 'Content-Type': 'application/json' },",
          "  body: JSON.stringify({ name: 'avatars' }),",
          "});",
          "const { data: bucket } = await created.json();",
          "const bucketId = bucket.id;",
          "",
          "// Read buckets and files.",
          "const { data: buckets } = await (await request('/buckets')).json();",
          "const { data: filePage } = await (await request(`/buckets/${bucketId}/files`)).json();",
          "",
          "// Upload (create) a file using multipart field 'file'.",
          "const form = new FormData();",
          "form.append('file', new File(['hello'], 'hello.txt', { type: 'text/plain' }));",
          "const uploaded = await request(`/buckets/${bucketId}/files`, { method: 'POST', body: form });",
          "const { data: file } = await uploaded.json();",
          "const fileId = file.id;",
          "",
          "// Update bucket access, or download a file.",
          "await request(`/buckets/${bucketId}/access`, {",
          "  method: 'PATCH',",
          "  headers: { 'Content-Type': 'application/json' },",
          "  body: JSON.stringify({ access: 'public' }),",
          "});",
          `const publicFileUrl = \`${api}/storage/public/\${bucketId}/\${fileId}\`;`,
          "const publicFile = await fetch(publicFileUrl);",
          "if (!publicFile.ok) throw new Error(`Public file request failed: ${publicFile.status}`);",
          "const publicBlob = await publicFile.blob();",
          "const download = await request(`/buckets/${bucketId}/files/${fileId}/download`);",
          "const blob = await download.blob();",
          "",
          "// Delete a file, then delete its now-empty bucket if desired.",
          "await request(`/buckets/${bucketId}/files/${fileId}`, { method: 'DELETE' });",
          "await request(`/buckets/${bucketId}`, { method: 'DELETE' });",
        ),
        javascript: lines(
          `const publicFileUrl = "${api}/storage/public/<public-bucket-id>/<file-id>";`,
          "const image = document.createElement('img');",
          "image.src = publicFileUrl;",
          "document.body.append(image);",
        ),
        curl: lines(
          `curl --fail --location '${api}/storage/public/<public-bucket-id>/<file-id>' \\`,
          "  --output downloaded-file",
        ),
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
