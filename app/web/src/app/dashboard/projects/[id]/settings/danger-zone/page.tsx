import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProjectSettings } from "@/features/project/api.server";
import { DangerZoneView } from "@/features/settings";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: "Danger Zone" };

export default async function ProjectSettingsDangerZonePage({
  params,
}: PageProps) {
  const { id } = await params;
  if (!id) notFound();
  const settings = await getProjectSettings(id);
  if (!settings) notFound();

  return (
    <DangerZoneView
      projectId={settings.project.id}
      projectName={settings.project.name}
      initialStatus={settings.project.status}
    />
  );
}
