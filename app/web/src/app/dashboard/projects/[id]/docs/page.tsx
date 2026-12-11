import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDatabaseOverview } from "@/features/database/api";
import { getProjectOverview } from "@/features/project/api.server";
import { ProjectDocsPage } from "@/features/project/components/ProjectDocsPage";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: "Project Documentation" };

export default async function ProjectDocsRoute({ params }: PageProps) {
  const { id } = await params;
  const [project, database] = await Promise.all([
    getProjectOverview(id),
    getDatabaseOverview(id),
  ]);
  if (!project || !database) notFound();

  return (
    <ProjectDocsPage
      projectId={id}
      apiBaseUrl={
        process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3000/api/v1"
      }
      tables={database.tables.map((table) => table.name)}
    />
  );
}
