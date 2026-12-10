export type LogCategory =
  | "Auth"
  | "Database"
  | "Storage"
  | "Functions"
  | "Realtime"
  | "API";
export type LogSeverity = "INFO" | "WARNING" | "ERROR";

export type DetailTone = "key" | "string" | "error" | "punct";

export interface DetailSegment {
  text: string;
  /** Omit for plain text. */
  tone?: DetailTone;
}

export interface DetailLine {
  /** Indent in characters. */
  indent?: number;
  segments: DetailSegment[];
}

export interface LogEntry {
  id: string;
  /** Pre-formatted, e.g. "2025-10-26 14:22:15". */
  timestamp: string;
  event: string;
  category: LogCategory;
  severity: LogSeverity;
  /** HTTP-style status code. */
  status: number;
  /** Pre-formatted, e.g. "45ms". */
  duration: string;
  requestId: string;
  /** Rendered in the expanded row when present. */
  details?: DetailLine[];
}

export interface LogFilters {
  category: string;
  severity: string;
  range: string;
  query: string;
}

export interface LogsPagination {
  from: number;
  to: number;
  total: number;
  hasPrevious: boolean;
  hasNext: boolean;
}
