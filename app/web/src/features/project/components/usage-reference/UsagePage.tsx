"use client";

import { useMemo, useState } from "react";
import { Box, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ProjectUsageData } from "@baas/types";
import { MetricCard } from "./MetricCard";
import { RequestsChart } from "./RequestsChart";
import { StorageDonutCard } from "./StorageDonutCard";
import { TimeRangeTabs } from "./TimeRangeTabs";
import { TopEndpointsCard } from "./TopEndpointsCard";
import { TIME_RANGES } from "./constants";
import type {
  ChartPoint,
  StorageSegment,
  TimeRange,
  UsageMetric,
} from "./types";

const count = (value: string) => BigInt(value).toLocaleString("en-US");

function bytes(value: string) {
  let amount = BigInt(value);
  if (amount < BigInt(1024)) return `${amount} B`;
  const units = ["KB", "MB", "GB", "TB", "PB"];
  let index = -1;
  let remainder = BigInt(0);
  while (amount >= BigInt(1024) && index < units.length - 1) {
    remainder = amount % BigInt(1024);
    amount /= BigInt(1024);
    index += 1;
  }
  const decimal = (remainder * BigInt(10)) / BigInt(1024);
  return `${amount}${decimal ? `.${decimal}` : ""} ${units[index]}`;
}

function quota(
  used: string,
  limit: string | null,
  format: (value: string) => string,
) {
  if (limit === null || BigInt(limit) <= BigInt(0)) return undefined;
  const percent = Math.min(
    100,
    Number((BigInt(used) * BigInt(10_000)) / BigInt(limit)) / 100,
  );
  return { percent, label: `${format(used)} of ${format(limit)} used` };
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function mapDaily(
  data: ProjectUsageData["daily"],
  range: TimeRange,
): ChartPoint[] {
  const today = new Date();
  const days = range === "today" ? 1 : 7;
  const start = new Date(
    Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() - days + 1,
    ),
  );
  const daily = new Map(
    data.map((item) => [item.day.slice(0, 10), BigInt(item.apiRequests)]),
  );
  const points: ChartPoint[] = [];
  for (let index = 0; index < days; index += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    const amount = daily.get(key) ?? BigInt(0);
    points.push({
      label: new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        timeZone: "UTC",
      }).format(date),
      value: Number(
        amount > BigInt(Number.MAX_SAFE_INTEGER)
          ? BigInt(Number.MAX_SAFE_INTEGER)
          : amount,
      ),
    });
  }
  return points;
}

function buildMetrics(data: ProjectUsageData): UsageMetric[] {
  return [
    {
      id: "api",
      label: "API Requests",
      value: count(data.usage.apiRequests),
      usage: quota(data.usage.apiRequests, data.plan.apiRequestsMonthly, count),
    },
    {
      id: "database",
      label: "Database Storage",
      value: bytes(data.usage.dbBytes),
      usage: quota(data.usage.dbBytes, data.plan.dbStorageBytes, bytes),
    },
    {
      id: "files",
      label: "File Storage",
      value: "Not tracked",
      note: "File storage usage is not currently metered.",
    },
    {
      id: "bandwidth",
      label: "Bandwidth",
      value: "Not tracked",
      note: "Bandwidth telemetry is not available.",
    },
    {
      id: "users",
      label: "Active Users",
      value: "Not tracked",
      note: "Active-user telemetry is not available.",
    },
    {
      id: "functions",
      label: "Edge Functions",
      value: "Not tracked",
      note: "Function invocation telemetry is not available.",
    },
  ];
}

export default function UsagePage({ data }: { data: ProjectUsageData }) {
  const [range, setRange] = useState<TimeRange>("7d");
  const metrics = useMemo(() => buildMetrics(data), [data]);
  const chartPoints = useMemo(
    () => mapDaily(data.daily, range),
    [data.daily, range],
  );
  const chartYMax = Math.max(1, ...chartPoints.map((point) => point.value));
  const trackedSegments: StorageSegment[] =
    BigInt(data.usage.dbBytes) > BigInt(0)
      ? [
          {
            id: "database",
            label: "Database (tracked)",
            percent: 100,
            color: "primary",
          },
        ]
      : [];
  const firstDate = chartPoints.length
    ? new Date(
        Date.UTC(
          new Date().getUTCFullYear(),
          new Date().getUTCMonth(),
          new Date().getUTCDate() - chartPoints.length + 1,
        ),
      )
    : new Date();
  const dateSpan = `${formatDate(firstDate)} - ${formatDate(new Date())} (UTC)`;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        boxSizing: "border-box",
        minWidth: 0,
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 3,
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography
            variant="h4"
            component="h1"
            sx={{
              fontSize: { xs: 23, md: 28 },
              lineHeight: { xs: "30px", md: "35px" },
            }}
          >
            Usage &amp; Billing Metrics
          </Typography>
          <Typography
            sx={{ fontSize: 13, lineHeight: "18px", color: "text.secondary" }}
          >
            Compute, query, API request bandwidth, and data storage analytics.
          </Typography>
        </Box>
        <Box
          sx={(theme) => ({
            display: { xs: "none", sm: "inline-flex" },
            alignItems: "center",
            px: 2.5,
            py: 1,
            borderRadius: 99,
            border: 1,
            borderColor: "primary.main",
            bgcolor: alpha(theme.palette.primary.main, 0.12),
          })}
        >
          <Typography
            variant="overline"
            sx={{ lineHeight: "14px", color: "secondary.main" }}
          >
            Usage Analytics
          </Typography>
        </Box>
      </Box>

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <TimeRangeTabs
          options={TIME_RANGES}
          value={range}
          onChange={setRange}
        />
        <Typography
          sx={{ fontSize: 12, lineHeight: "17px", color: "text.secondary" }}
        >
          {dateSpan}
        </Typography>
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            sm: "repeat(2,minmax(0,1fr))",
            xl: "repeat(3,minmax(0,1fr))",
          },
          gap: 3,
          minWidth: 0,
        }}
      >
        {metrics.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            lg: "repeat(4,minmax(0,1fr))",
          },
          alignItems: "stretch",
          gap: 3,
          minWidth: 0,
        }}
      >
        <Box sx={{ gridColumn: { xs: "auto", lg: "span 2" }, minWidth: 0 }}>
          <RequestsChart
            title="API Requests Over Time"
            points={chartPoints}
            yMax={chartYMax}
          />
          {(range === "30d" || range === "90d") && (
            <Typography sx={{ mt: 1, color: "text.disabled", fontSize: 11 }}>
              The API currently provides up to 7 days of daily request history.
            </Typography>
          )}
        </Box>
        <StorageDonutCard
          title="Storage Usage Breakdown"
          segments={trackedSegments}
        />
        <TopEndpointsCard title="Top Endpoints" endpoints={[]} />
      </Box>
      {data.updatedAt && (
        <Typography sx={{ color: "text.disabled", fontSize: 11 }}>
          Usage data updated{" "}
          {new Date(data.updatedAt).toLocaleString("en-US", {
            timeZone: "UTC",
            dateStyle: "medium",
            timeStyle: "short",
          })}{" "}
          UTC
        </Typography>
      )}
    </Box>
  );
}
