"use client";

import SdkDocsPage from "./docs-reference/SdkDocsPage";
import { createProjectDocs } from "./docs-reference/content";

interface ProjectDocsPageProps {
  projectId: string;
  apiBaseUrl: string;
  tables: string[];
}

export function ProjectDocsPage({
  projectId,
  apiBaseUrl,
  tables,
}: ProjectDocsPageProps) {
  const copy = (value: string) => {
    if (typeof navigator !== "undefined")
      void navigator.clipboard?.writeText(value);
  };
  const docs = createProjectDocs(apiBaseUrl, projectId, tables);

  return (
    <SdkDocsPage
      title="Project REST API"
      description="Live REST endpoints, authentication, and row-level security."
      version="API v1"
      sections={docs.sections}
      navItems={docs.navItems}
      onCopy={copy}
    />
  );
}
