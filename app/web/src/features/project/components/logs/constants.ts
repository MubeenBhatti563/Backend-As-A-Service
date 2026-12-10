import type { LogFilters } from "./types";

export const CATEGORY_OPTIONS = [
  "All",
  "Auth",
  "Database",
  "Storage",
  "Functions",
  "Realtime",
  "API",
];
export const SEVERITY_OPTIONS = ["All", "Info", "Warning", "Error"];
export const RANGE_OPTIONS = [
  "Last 15 minutes",
  "Last hour",
  "Last 24 hours",
  "Last 7 days",
];

export const DEFAULT_FILTERS: LogFilters = {
  category: "All",
  severity: "All",
  range: "Last 15 minutes",
  query: "",
};
