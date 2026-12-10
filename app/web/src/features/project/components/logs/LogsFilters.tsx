"use client";

import { Box, InputBase } from "@mui/material";
import { Calendar, Search } from "lucide-react";
import { FilterDropdown } from "./FilterDropdown";
import { CATEGORY_OPTIONS, RANGE_OPTIONS, SEVERITY_OPTIONS } from "./constants";
import type { LogFilters } from "./types";

interface LogsFiltersProps {
  filters: LogFilters;
  onChange: (patch: Partial<LogFilters>) => void;
}

export function LogsFilters({ filters, onChange }: LogsFiltersProps) {
  return (
    <Box
      role="search"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 3,
        p: 4,
        bgcolor: "background.default",
        border: 1,
        borderColor: "border.default",
        borderRadius: "12px",
      }}
    >
      <FilterDropdown
        ariaLabel="Filter by category"
        label="Category:"
        value={filters.category}
        options={CATEGORY_OPTIONS}
        onChange={(category) => onChange({ category })}
      />
      <FilterDropdown
        ariaLabel="Filter by severity"
        label="Severity:"
        value={filters.severity}
        options={SEVERITY_OPTIONS}
        onChange={(severity) => onChange({ severity })}
      />
      <FilterDropdown
        ariaLabel="Time range"
        icon={<Calendar size={14} strokeWidth={2} />}
        value={filters.range}
        options={RANGE_OPTIONS}
        showChevron={false}
        onChange={(range) => onChange({ range })}
      />

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 2,
          flex: "1 1 240px",
          minWidth: 0,
          height: 33,
          px: 3,
          boxSizing: "border-box",
          bgcolor: "background.input",
          border: 1,
          borderColor: "border.default",
          borderRadius: "6px",
          color: "text.secondary",
          "&:focus-within": { borderColor: "primary.main" },
        }}
      >
        <Search size={14} strokeWidth={2} />
        <InputBase
          value={filters.query}
          placeholder="Filter logs by text, Request ID, event…"
          onChange={(e) => onChange({ query: e.target.value })}
          inputProps={{
            "aria-label": "Filter logs by text, request ID or event",
          }}
          sx={{
            flex: 1,
            fontSize: 13,
            color: "text.primary",
            "& input": { p: 0, height: 17, lineHeight: "17px" },
            "& input::placeholder": { color: "text.secondary", opacity: 1 },
          }}
        />
      </Box>
    </Box>
  );
}
