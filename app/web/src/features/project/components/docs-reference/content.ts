import type { DocNavItem, DocSectionData } from "./types";

const API = "https://<api-host>/api/v1";
const lines = (...items: string[]) => items.join("\n");

export const DOC_NAV: DocNavItem[] = [
  { id: "installation", label: "Installation", targetSectionId: "install" },
  { id: "auth", label: "Authentication", targetSectionId: "auth" },
  { id: "database", label: "Database", targetSectionId: "database" },
  { id: "usage", label: "Usage", targetSectionId: "usage" },
];

export const DOC_SECTIONS: DocSectionData[] = [
  {
    id: "install",
    title: "1. Installation",
    description:
      "The current project API is REST-based, so no separate client package is required. Set the API base URL for your environment, then use the fetch or cURL examples below.",
    panes: {
      typescript: [
        {
          id: "api-base-ts",
          header: "API base URL",
          lang: "ts",
          code: `const API_BASE = '${API}';`,
        },
      ],
      javascript: [
        {
          id: "api-base-js",
          header: "API base URL",
          lang: "js",
          code: `const API_BASE = '${API}';`,
        },
      ],
      curl: [
        {
          id: "api-base-curl",
          header: "Shell environment",
          lang: "sh",
          code: `export BAAS_API_BASE='${API}'`,
        },
      ],
    },
  },
  {
    id: "auth",
    title: "2. Authentication",
    description:
      "Register and sign in through the authentication endpoints. Browser clients should include credentials so the server can establish its HTTP-only session cookie.",
    panes: {
      typescript: [
        {
          id: "login-ts",
          header: "Sign in",
          lang: "ts",
          code: lines(
            `const response = await fetch('${API}/auth/login', {`,
            "  method: 'POST',",
            "  credentials: 'include',",
            "  headers: { 'Content-Type': 'application/json' },",
            "  body: JSON.stringify({ email, password }),",
            "});",
            "const result = await response.json();",
          ),
        },
      ],
      javascript: [
        {
          id: "login-js",
          header: "Sign in",
          lang: "js",
          code: lines(
            `const response = await fetch('${API}/auth/login', {`,
            "  method: 'POST',",
            "  credentials: 'include',",
            "  headers: { 'Content-Type': 'application/json' },",
            "  body: JSON.stringify({ email, password }),",
            "});",
            "const result = await response.json();",
          ),
        },
      ],
      curl: [
        {
          id: "login-curl",
          header: "Sign in",
          lang: "sh",
          code: lines(
            `curl -X POST '${API}/auth/login' \\`,
            "  -H 'Content-Type: application/json' \\",
            `  -d '{\"email\":\"you@example.com\",\"password\":\"<password>\"}'`,
          ),
        },
      ],
    },
  },
  {
    id: "database",
    title: "3. Manage project database",
    description:
      "Database management endpoints are for authenticated dashboard sessions. They are not a generated public REST API for browser or mobile clients.",
    panes: {
      typescript: [
        {
          id: "database-ts",
          header: "Read a table",
          lang: "ts",
          code: lines(
            `const response = await fetch('${API}/project/<project-id>/database/tables/posts', {`,
            "  credentials: 'include',",
            "});",
            "const table = await response.json();",
          ),
        },
      ],
      javascript: [
        {
          id: "database-js",
          header: "Read a table",
          lang: "js",
          code: lines(
            `const response = await fetch('${API}/project/<project-id>/database/tables/posts', {`,
            "  credentials: 'include',",
            "});",
            "const table = await response.json();",
          ),
        },
      ],
      curl: [
        {
          id: "database-curl",
          header: "Read a table",
          lang: "sh",
          code: lines(
            `curl '${API}/project/<project-id>/database/tables/posts' \\`,
            "  -H 'Cookie: sessionId=<dashboard-session>'",
          ),
        },
      ],
    },
  },
  {
    id: "usage",
    title: "4. Read project usage",
    description:
      "The usage endpoint returns the current billing period, plan limits, request totals, database-size snapshots, and daily request history.",
    panes: {
      typescript: [
        {
          id: "usage-ts",
          header: "Usage summary",
          lang: "ts",
          code: lines(
            `const response = await fetch('${API}/project/<project-id>/usage', {`,
            "  credentials: 'include',",
            "});",
            "const usage = await response.json();",
          ),
        },
      ],
      javascript: [
        {
          id: "usage-js",
          header: "Usage summary",
          lang: "js",
          code: lines(
            `const response = await fetch('${API}/project/<project-id>/usage', {`,
            "  credentials: 'include',",
            "});",
            "const usage = await response.json();",
          ),
        },
      ],
      curl: [
        {
          id: "usage-curl",
          header: "Usage summary",
          lang: "sh",
          code: lines(
            `curl '${API}/project/<project-id>/usage' \\`,
            "  -H 'Cookie: sessionId=<dashboard-session>'",
          ),
        },
      ],
    },
  },
];
