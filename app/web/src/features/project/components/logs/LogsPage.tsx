"use client";

import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { LogsFilters } from "./LogsFilters";
import { LogsFooter } from "./LogsFooter";
import { LogsTable } from "./LogsTable";
import { DEFAULT_FILTERS } from "./constants";
import type { LogEntry, LogFilters, LogsPagination } from "./types";

interface LogsPageProps {
  logs?: LogEntry[];
  pagination?: LogsPagination;
  /** Ids of rows that start expanded. */
  defaultExpandedIds?: string[];
  onFiltersChange?: (filters: LogFilters) => void;
  onPrevious?: () => void;
  onNext?: () => void;
}

export default function LogsPage({
  logs = [],
  pagination = { from: 0, to: 0, total: 0, hasPrevious: false, hasNext: false },
  defaultExpandedIds = [],
  onFiltersChange,
  onPrevious,
  onNext,
}: LogsPageProps) {
  // Purely visual state: filter controls and which rows are expanded.
  const [filters, setFilters] = useState<LogFilters>(DEFAULT_FILTERS);
  const [expandedIds, setExpandedIds] = useState<string[]>(defaultExpandedIds);

  const updateFilters = (patch: Partial<LogFilters>) => {
    const next = { ...filters, ...patch };
    setFilters(next);
    onFiltersChange?.(next);
  };

  const toggle = (id: string) =>
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        boxSizing: "border-box",
        height: "100%",
        minHeight: 0,
        minWidth: 0,
      }}
    >
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 3,
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <Typography
            variant="h4"
            component="h1"
            sx={{ fontSize: 28, lineHeight: "35px" }}
          >
            Logs Console
          </Typography>
          <Typography
            variant="body1"
            sx={{ lineHeight: "18px", color: "text.secondary" }}
          >
            Project events and request diagnostics.
          </Typography>
        </Box>

        <Box
          sx={(t) => ({
            display: "inline-flex",
            alignItems: "center",
            px: 2.5,
            py: 1,
            borderRadius: 99,
            border: 1,
            borderColor: "primary.main",
            bgcolor: alpha(t.palette.primary.main, 0.12),
          })}
        >
          <Typography
            variant="overline"
            sx={{ lineHeight: "14px", color: "secondary.main" }}
          >
            Not connected
          </Typography>
        </Box>
      </Box>

      <LogsFilters filters={filters} onChange={updateFilters} />

      {/* Table card: scrolls inside, footer stays pinned. */}
      <Box
        component="section"
        aria-label="Execution logs"
        sx={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          minHeight: 0,
          overflow: "hidden",
          bgcolor: "background.default",
          border: 1,
          borderColor: "border.default",
          borderRadius: "12px",
        }}
      >
        <LogsTable logs={logs} expandedIds={expandedIds} onToggle={toggle} />
        <LogsFooter
          pagination={pagination}
          onPrevious={onPrevious}
          onNext={onNext}
        />
      </Box>
    </Box>
  );
}
