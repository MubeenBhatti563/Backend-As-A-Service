import type { Metadata } from "next";
import { ProjectLogsPage } from "@/features/project/components/ProjectLogsPage";

export const metadata: Metadata = { title: "Project Logs" };

export default function ProjectLogsRoute() {
  return <ProjectLogsPage />;
}
