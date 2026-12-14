import type { Metadata } from "next";
import { UserDetailPage } from "@/features/project/components/auth/UserDetailPage";

interface PageProps {
  params: Promise<{ id: string; userId: string }>;
}

export const metadata: Metadata = { title: "Authentication User" };

export default async function ProjectAuthenticationUserRoute({ params }: PageProps) {
  const { id, userId } = await params;
  return <UserDetailPage projectId={id} userId={userId} />;
}
