export type TimeRange = "today" | "7d" | "30d" | "90d";

export interface UsageMetric {
  id: string;
  label: string;
  value: string;
  /** Green change pill, e.g. "+14.2%". */
  change?: string;
  /** Explanation shown when an API does not currently report this metric. */
  note?: string;
  /** Progress bar toward a plan limit. */
  usage?: { percent: number; label: string };
}

export interface ChartPoint {
  /** X axis label, e.g. "Sun". */
  label: string;
  value: number;
}

export type SegmentColor = "primary" | "secondary" | "warning";

export interface StorageSegment {
  id: string;
  label: string;
  /** 0-100; segments should add up to 100. */
  percent: number;
  color: SegmentColor;
}

export interface EndpointShare {
  id: string;
  /** e.g. "GET /api/posts". */
  label: string;
  /** 0-100. */
  percent: number;
}
