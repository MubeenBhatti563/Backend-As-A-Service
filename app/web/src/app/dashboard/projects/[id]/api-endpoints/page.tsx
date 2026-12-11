import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDatabaseOverview } from "@/features/database/api";
import { ApiEndpointsPage } from "@/features/project/components/api-endpoints/ApiEndpointsPage";

interface PageProps {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = { title: "API Endpoints" };

export default async function ProjectApiEndpointsRoute({ params }: PageProps) {
  const { id } = await params;
  const database = await getDatabaseOverview(id);
  if (!database) notFound();

  return (
    <ApiEndpointsPage
      projectId={id}
      apiBaseUrl={
        process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3000/api/v1"
      }
      tables={database.tables}
    />
  );
}
