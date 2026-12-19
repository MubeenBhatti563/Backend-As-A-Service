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
      `The @baas/client workspace package provides auth, table-query, and storage helpers; you can also call the REST API directly. The API base URL is ${api}. This reference uses the live table "${tableName}". Tables in this project: ${availableTables}`,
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
      "Use auth.from(table).select(columns) to query rows with the @baas/client SDK. Chain eq, neq, gt, gte, lt, lte, like, ilike, is, or in filters; multiple filters are combined with AND (OR filters are not supported). Use order, limit, and offset for sorting and pagination. The response contains data and pagination.hasMore. like/ilike patterns support SQL wildcards: % matches any sequence and _ matches one character.",
      {
        typescript: lines(
          "const { data: products, pagination } = await auth",
          '  .from("products")',
          '  .select(["id", "name", "price", "status"])',
          '  .eq("status", "active")',
          '  .gte("price", 20)',
          '  .ilike("name", "%keyboard%")',
          '  .order("price", { ascending: true })',
          "  .limit(20)",
          "  .offset(0)",
          "  .execute();",
          "",
          '// Other filters: .neq("status", "archived"), .gt("stock", 0),',
          '// .lt("price", 100), .lte("price", 50), .like("name", "Key%"),',
          '// .is("deleted_at", null), .in("status", ["active", "draft"]).',
          "// Apply multiple filters to narrow rows; they are ANDed together.",
          "console.log(products, pagination.hasMore);",
        ),
        javascript: lines(
          'const result = await auth.from("products")',
          '  .select(["id", "name", "price"])',
          '  .eq("status", "active")',
          '  .gte("price", 20)',
          '  .ilike("name", "%keyboard%")',
          '  .order("price", { ascending: true })',
          "  .limit(20)",
          "  .execute();",
          "console.log(result.data, result.pagination.hasMore);",
        ),
        curl: lines(
          `curl --get '${endpoint}' \\`,
          `  --data-urlencode 'filters=[{"column":"status","op":"eq","value":"active"},{"column":"price","op":"gte","value":20},{"column":"name","op":"ilike","value":"%keyboard%"}]' \\`,
          `  --data-urlencode 'order=price.asc' --data-urlencode 'limit=20' \\`,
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
      "Create buckets and set their access from the project's Storage dashboard; project app users cannot create buckets or change access. Use createStorageClient with the signed-in auth client to upload, list, download, and delete files in an existing bucket. App users can list, download, or delete only files they uploaded; uploads are limited to 50 MiB. Buckets are private by default. A public bucket makes every file in it readable by anyone without a key, so only use it for content intended to be public. The dashboard management API remains under /project/:projectId/storage and requires an authenticated dashboard-owner session.",
      {
        typescript: lines(
          'import { createStorageClient } from "@baas/client";',
          `const storage = createStorageClient({ apiBaseUrl: "${api}", auth });`,
          "// Get the bucket ID from your project's Storage dashboard.",
          'const avatars = storage.from("<bucket-id>");',
          "",
          "// Create/upload a file (requires a signed-in project user).",
          "const uploaded = await avatars.upload(fileInput.files[0]);",
          "",
          "// Read/list only this user's files in that bucket.",
          "const page = await avatars.list({ limit: 20, query: 'avatar' });",
          "",
          "// Download and delete an uploaded file.",
          "const imageBlob = await avatars.download(uploaded.id);",
          "await avatars.remove(uploaded.id);",
          "",
          "// For a public bucket only: display a file without an API key.",
          "const publicUrl = avatars.getPublicUrl(uploaded.id);",
        ),
        javascript: lines(
          'import { createStorageClient } from "@baas/client";',
          `const storage = createStorageClient({ apiBaseUrl: "${api}", auth });`,
          'const avatars = storage.from("<bucket-id>");',
          "const uploaded = await avatars.upload(fileInput.files[0]);",
          "const page = await avatars.list({ limit: 20, query: 'avatar' });",
          "const imageBlob = await avatars.download(uploaded.id);",
          "await avatars.remove(uploaded.id);",
          "const publicUrl = avatars.getPublicUrl(uploaded.id);",
          "",
          "// Only use getPublicUrl for files in a public bucket.",
          `const publicFileUrl = "${api}/storage/public/<bucket-id>/<file-id>";`,
          "const image = document.createElement('img');",
          "image.src = publicFileUrl;",
          "document.body.append(image);",
        ),
        curl: lines(
          "# Public file reads require no API key; bucket must be public.",
          `curl --fail --location '${api}/storage/public/<bucket-id>/<file-id>' \\`,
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
