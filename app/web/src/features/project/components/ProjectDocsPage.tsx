"use client";

import SdkDocsPage from "./docs-reference/SdkDocsPage";

export function ProjectDocsPage() {
  const copy = (value: string) => {
    if (typeof navigator !== "undefined")
      void navigator.clipboard?.writeText(value);
  };

  return (
    <SdkDocsPage
      title="Project API Reference"
      description="Authentication, project database, and usage endpoints."
      version="API v1"
      onCopy={copy}
    />
  );
}
