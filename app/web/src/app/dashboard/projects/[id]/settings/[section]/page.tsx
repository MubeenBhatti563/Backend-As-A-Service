import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProjectSettings } from "@/features/project/api.server";
import { ApiCredentialsPage } from "@/features/project/components/settings/ApiCredentialsPage";
import {
  PROJECT_SETTINGS_SECTIONS,
  SettingsSectionPlaceholder,
} from "@/features/settings";

interface PageProps {
  params: Promise<{ id: string; section: string }>;
}

export const metadata: Metadata = { title: "Project Settings" };

export default async function ProjectSettingsSectionPage({
  params,
}: PageProps) {
  const { id, section: slug } = await params;
  const section = PROJECT_SETTINGS_SECTIONS.find((item) => item.slug === slug);

  if (!id || !section || section.slug === "danger-zone") notFound();

  if (section.slug === "api-credentials") {
    const settings = await getProjectSettings(id);
    if (!settings) notFound();
    return <ApiCredentialsPage settings={settings} />;
  }

  return <SettingsSectionPlaceholder title={section.label} />;
}
