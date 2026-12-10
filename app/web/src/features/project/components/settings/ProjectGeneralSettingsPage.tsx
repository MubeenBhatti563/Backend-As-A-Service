"use client";

import type { ProjectInfo as ProjectOverviewInfo } from "@baas/types";
import GeneralSettingsPage from "../settings-general/GeneralSettingsPage";
import type { GeneralSettingsData } from "../settings-general/types";

export function ProjectGeneralSettingsPage({
  project,
}: {
  project: ProjectOverviewInfo;
}) {
  const status =
    project.status === "active"
      ? "Active"
      : project.status === "paused"
        ? "Paused"
        : "Pending";
  const data: GeneralSettingsData = {
    project: {
      name: project.name,
      id: project.id,
      region: project.region,
      status,
    },
    // The overview response intentionally does not return API key secrets.
    // Keep the reference layout while clearly showing unavailable values.
    keys: { endpointUrl: null, anonKey: null, secretKey: null },
    envVars: [],
  };
  const copy = (value: string) => {
    if (typeof navigator !== "undefined")
      void navigator.clipboard?.writeText(value);
  };

  return <GeneralSettingsPage data={data} onCopy={copy} />;
}
