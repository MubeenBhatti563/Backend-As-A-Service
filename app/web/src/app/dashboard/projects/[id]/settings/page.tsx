import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProjectOverview } from "@/features/project/api.server";
import { ProjectGeneralSettingsPage } from "@/features/project/components/settings/ProjectGeneralSettingsPage";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: "Project Settings" };

export default async function ProjectSettingsPage({ params }: PageProps) {
  const { id } = await params;
  if (!id) notFound();
  const data = await getProjectOverview(id);
  if (!data) notFound();

  return <ProjectGeneralSettingsPage project={data.project} />;
}
