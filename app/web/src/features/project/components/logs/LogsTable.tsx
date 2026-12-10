"use client";

import { Fragment } from "react";
import {
  Box,
  ButtonBase,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronDown, ChevronRight } from "lucide-react";
import { DiagnosticsBlock } from "./DiagnosticsBlock";
import type { LogEntry, LogSeverity } from "./types";

// Widths include the 16px Figma column gap. Event / Message is flexible.
const COLUMNS: { label: string; width?: number }[] = [
  { label: "Timestamp", width: 166 },
  { label: "Event / Message" },
  { label: "Category", width: 106 },
  { label: "Severity", width: 96 },
  { label: "Status", width: 76 },
  { label: "Duration", width: 86 },
  { label: "Request ID", width: 140 },
];

const SEVERITY = {
  INFO: { bg: "primary", text: "secondary" },
  WARNING: { bg: "warning", text: "warning" },
  ERROR: { bg: "error", text: "error" },
} as const satisfies Record<
  LogSeverity,
  {
    bg: "primary" | "warning" | "error";
    text: "secondary" | "warning" | "error";
  }
>;

/** 1xx-3xx green, 4xx amber, 5xx red (matches the Figma frame). */
function statusColor(code: number) {
  if (code >= 500) return "error.main";
  if (code >= 400) return "warning.main";
  return "success.main";
}

const monoSx = { fontSize: 12, lineHeight: "16px" } as const;

interface LogsTableProps {
  logs: LogEntry[];
  expandedIds: string[];
  onToggle: (id: string) => void;
}

export function LogsTable({ logs, expandedIds, onToggle }: LogsTableProps) {
  return (
    <TableContainer sx={{ flex: 1, minHeight: 0 }}>
      <Table
        stickyHeader
        aria-label="Logs"
        sx={{
          tableLayout: "fixed",
          minWidth: 1000,
          "& .MuiTableCell-root": {
            px: 0,
            py: 3,
            lineHeight: "16px",
            borderColor: "border.default",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          },
          "& .MuiTableCell-root:first-of-type": { pl: 5 },
          "& .MuiTableCell-root:last-of-type": { pr: 5 },
          "& .MuiTableHead-root .MuiTableCell-root": {
            bgcolor: "background.elevated",
            color: "text.disabled",
            fontSize: 11,
            fontWeight: 600,
            lineHeight: "14px",
            textTransform: "uppercase",
          },
        }}
      >
        <TableHead>
          <TableRow>
            {COLUMNS.map((col) => (
              <TableCell key={col.label} sx={{ width: col.width }}>
                {col.label}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>

        <TableBody>
          {logs.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={COLUMNS.length}
                sx={{ py: 10, textAlign: "center", whiteSpace: "normal" }}
              >
                <Typography
                  component="p"
                  sx={{ color: "text.primary", fontSize: 14, fontWeight: 600 }}
                >
                  No project logs available
                </Typography>
                <Typography
                  component="p"
                  sx={{ mt: 1, color: "text.secondary", fontSize: 12 }}
                >
                  Log collection is not connected yet. No sample records are
                  shown.
                </Typography>
              </TableCell>
            </TableRow>
          )}
          {logs.map((log) => {
            const expanded = expandedIds.includes(log.id);
            const detailsId = `log-details-${log.id}`;
            const sev = SEVERITY[log.severity];

            return (
              <Fragment key={log.id}>
                <TableRow
                  sx={{ bgcolor: expanded ? "background.elevated" : undefined }}
                >
                  <TableCell>
                    <Typography
                      variant="code"
                      component="span"
                      sx={{ ...monoSx, color: "text.secondary" }}
                    >
                      {log.timestamp}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <ButtonBase
                      disableRipple
                      aria-expanded={expanded}
                      aria-controls={log.details ? detailsId : undefined}
                      onClick={() => onToggle(log.id)}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "flex-start",
                        gap: 2,
                        width: "100%",
                        minWidth: 0,
                        textAlign: "left",
                        borderRadius: "4px",
                        "&.Mui-focusVisible": {
                          outline: "2px solid",
                          outlineColor: "primary.main",
                        },
                      }}
                    >
                      <Box
                        component="span"
                        aria-hidden
                        sx={{
                          display: "inline-flex",
                          flexShrink: 0,
                          color: "text.secondary",
                        }}
                      >
                        {expanded ? (
                          <ChevronDown size={12} strokeWidth={2} />
                        ) : (
                          <ChevronRight size={12} strokeWidth={2} />
                        )}
                      </Box>
                      <Typography
                        variant="code"
                        component="span"
                        noWrap
                        sx={{
                          ...monoSx,
                          minWidth: 0,
                          color: "text.primary",
                          fontWeight: expanded ? 600 : 400,
                        }}
                      >
                        {log.event}
                      </Typography>
                    </ButtonBase>
                  </TableCell>

                  <TableCell>
                    <Box
                      component="span"
                      sx={{
                        display: "inline-flex",
                        px: 2,
                        py: 0.5,
                        borderRadius: "4px",
                        bgcolor: "background.elevated",
                        fontSize: 11,
                        fontWeight: 600,
                        lineHeight: "14px",
                        color: "text.secondary",
                      }}
                    >
                      {log.category}
                    </Box>
                  </TableCell>

                  <TableCell>
                    <Box
                      component="span"
                      sx={(t) => ({
                        display: "inline-flex",
                        px: 2,
                        py: 0.5,
                        borderRadius: "4px",
                        bgcolor: alpha(t.palette[sev.bg].main, 0.12),
                        color: t.palette[sev.text].main,
                        fontSize: 11,
                        fontWeight: 700,
                        lineHeight: "14px",
                        textTransform: "uppercase",
                      })}
                    >
                      {log.severity}
                    </Box>
                  </TableCell>

                  <TableCell>
                    <Typography
                      variant="code"
                      component="span"
                      sx={{
                        ...monoSx,
                        fontWeight: 600,
                        color: statusColor(log.status),
                      }}
                    >
                      {log.status}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Typography
                      variant="code"
                      component="span"
                      sx={{ ...monoSx, color: "text.secondary" }}
                    >
                      {log.duration}
                    </Typography>
                  </TableCell>

                  <TableCell>
                    <Typography
                      variant="code"
                      component="span"
                      sx={{ ...monoSx, color: "secondary.main" }}
                    >
                      {log.requestId}
                    </Typography>
                  </TableCell>
                </TableRow>

                {expanded && log.details && (
                  <TableRow>
                    <TableCell
                      id={detailsId}
                      colSpan={COLUMNS.length}
                      sx={{
                        p: 5,
                        bgcolor: "background.elevated",
                        whiteSpace: "normal",
                        overflow: "visible",
                      }}
                    >
                      <Box
                        sx={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 3,
                        }}
                      >
                        <Typography
                          sx={{
                            fontSize: 13,
                            fontWeight: 700,
                            lineHeight: "17px",
                            color: "text.primary",
                          }}
                        >
                          Metadata &amp; Headers Diagnostics
                        </Typography>
                        <DiagnosticsBlock lines={log.details} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
