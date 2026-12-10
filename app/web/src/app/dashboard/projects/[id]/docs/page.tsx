import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProjectOverview } from "@/features/project/api.server";
import { ProjectDocsPage } from "@/features/project/components/ProjectDocsPage";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: "Project Documentation" };

export default async function ProjectDocsRoute({ params }: PageProps) {
  const { id } = await params;
  const project = await getProjectOverview(id);
  if (!project) notFound();

  return <ProjectDocsPage />;
}
