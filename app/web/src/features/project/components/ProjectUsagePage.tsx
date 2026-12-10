import type { ProjectUsageData } from "@baas/types";
import UsagePage from "./usage-reference/UsagePage";

export function ProjectUsagePage({ data }: { data: ProjectUsageData }) {
  return <UsagePage data={data} />;
}
