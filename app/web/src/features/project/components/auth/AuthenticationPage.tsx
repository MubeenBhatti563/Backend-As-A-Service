"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { IconCircleCheck, IconSearch, IconUsers } from "@tabler/icons-react";
import { getErrorMessage } from "@/lib/get-error-message";
import { UnderlineTabs } from "../shared/UnderlineTabs";
import { fetchProjectAuthUsers } from "./api";
import type { AuthUser, AuthUserList } from "./types";

type AuthTab = "users" | "roles" | "settings";

const TABS: { value: AuthTab; label: string }[] = [
  { value: "users", label: "Users" },
  { value: "roles", label: "Roles" },
  { value: "settings", label: "Auth Settings" },
];

const PAGE_SIZE_OPTIONS = [25, 50, 100];

function displayName(user: AuthUser) {
  for (const key of ["full_name", "name", "displayName"]) {
    const value = user.metadata[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return user.email;
}

function formatDate(value: string | null) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unknown"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function UserTable({
  users,
  projectId,
}: {
  users: AuthUser[];
  projectId: string;
}) {
  if (users.length === 0) {
    return (
      <Box sx={{ p: 6, textAlign: "center", color: "text.secondary" }}>
        No project users match this search.
      </Box>
    );
  }

  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table
        size="small"
        aria-label="Project authentication users"
        sx={{
          minWidth: 700,
          "& .MuiTableCell-root": {
            borderColor: "border.default",
            py: 2.5,
            px: 3,
          },
        }}
      >
        <TableHead>
          <TableRow>
            {["User", "Role", "Email verification", "Last sign in", "Created"].map(
              (label) => (
                <TableCell
                  key={label}
                  sx={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "text.disabled",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                  }}
                >
                  {label}
                </TableCell>
              ),
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id} hover>
              <TableCell>
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    component={Link}
                    href={`/dashboard/projects/${encodeURIComponent(projectId)}/auth/${encodeURIComponent(user.id)}`}
                    sx={{
                      display: "block",
                      fontSize: 12,
                      fontWeight: 600,
                      color: "text.primary",
                      textDecoration: "none",
                      "&:hover": { color: "secondary.main" },
                    }}
                  >
                    {displayName(user)}
                  </Typography>
                  <Typography
                    variant="code"
                    sx={{ fontSize: 10, color: "text.disabled" }}
                  >
                    {user.id}
                  </Typography>
                </Box>
              </TableCell>
              <TableCell sx={{ fontSize: 12 }}>{user.role}</TableCell>
              <TableCell>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Typography sx={{ fontSize: 12 }}>
                    {user.emailVerified ? "Verified" : "Unverified"}
                  </Typography>
                  {user.emailVerified && (
                    <IconCircleCheck size={14} color="currentColor" />
                  )}
                </Stack>
              </TableCell>
              <TableCell sx={{ fontSize: 12, whiteSpace: "nowrap" }}>
                {formatDate(user.lastSignInAt)}
              </TableCell>
              <TableCell sx={{ fontSize: 12, whiteSpace: "nowrap" }}>
                {formatDate(user.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

function UserStat({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: ReactNode;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 3,
        flex: 1,
        minWidth: { xs: "100%", sm: 180 },
        p: 4,
        bgcolor: "background.default",
        borderColor: "border.default",
        borderRadius: 1.5,
      }}
    >
      <Box
        sx={(theme) => ({
          display: "grid",
          placeItems: "center",
          width: 36,
          height: 36,
          borderRadius: 1,
          color: "secondary.main",
          bgcolor: theme.palette.statusBackground.info,
        })}
      >
        {icon}
      </Box>
      <Box>
        <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
          {label}
        </Typography>
        <Typography sx={{ fontSize: 20, fontWeight: 700 }}>
          {value.toLocaleString()}
        </Typography>
      </Box>
    </Paper>
  );
}

export function AuthenticationPage({ projectId }: { projectId: string }) {
  const [tab, setTab] = useState<AuthTab>("users");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [result, setResult] = useState<AuthUserList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      setLoading(true);
      setError("");
      fetchProjectAuthUsers(projectId, {
        q: search.trim() || undefined,
        limit: pageSize,
        offset: page * pageSize,
      })
        .then((response) => {
          if (active) setResult(response);
        })
        .catch((failure: unknown) => {
          if (active) {
            setError(
              getErrorMessage(failure, "Could not load project users."),
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, search ? 250 : 0);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [page, pageSize, projectId, search]);

  return (
    <Stack spacing={{ xs: 4, md: 5 }} useFlexGap sx={{ minWidth: 0 }}>
      <Box>
        <Typography
          component="h1"
          sx={{ fontSize: { xs: 23, md: 28 }, fontWeight: 700 }}
        >
          Authentication
        </Typography>
        <Typography sx={{ mt: 1, color: "text.secondary", fontSize: 13 }}>
          Users created by your applications through project authentication.
        </Typography>
      </Box>

      <Alert severity="info">
        Users sign up through the project auth API. User role editing, sessions,
        and provider settings are not available in the dashboard yet.
      </Alert>

      <UnderlineTabs
        ariaLabel="Authentication sections"
        items={TABS}
        value={tab}
        onChange={setTab}
      />

      {tab === "users" && (
        <Stack spacing={4} useFlexGap sx={{ minWidth: 0 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={3}
            useFlexGap
            sx={{ flexWrap: "wrap" }}
          >
            <UserStat
              label="Project users"
              value={result?.total ?? 0}
              icon={<IconUsers size={18} />}
            />
            <UserStat
              label="Verified emails"
              value={result?.verifiedCount ?? 0}
              icon={<IconCircleCheck size={18} />}
            />
          </Stack>

          <Paper
            variant="outlined"
            sx={{
              overflow: "hidden",
              bgcolor: "background.default",
              borderColor: "border.default",
              borderRadius: 1.5,
            }}
          >
            <Stack
              direction={{ xs: "column", md: "row" }}
              spacing={2}
              useFlexGap
              sx={{
                p: 3,
                alignItems: { xs: "stretch", md: "center" },
                justifyContent: "space-between",
                borderBottom: 1,
                borderColor: "border.default",
              }}
            >
              <TextField
                size="small"
                placeholder="Search users by email or ID"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <Box sx={{ display: "flex", mr: 1, color: "text.disabled" }}>
                        <IconSearch size={16} />
                      </Box>
                    ),
                  },
                  htmlInput: { "aria-label": "Search project users" },
                }}
                sx={{ width: { xs: "100%", md: 320 } }}
              />
              {loading && <CircularProgress size={20} aria-label="Loading users" />}
            </Stack>

            {error && (
              <Alert severity="error" sx={{ m: 3 }}>
                {error}
              </Alert>
            )}
            <UserTable users={result?.items ?? []} projectId={projectId} />
            <TablePagination
              component="div"
              count={result?.total ?? 0}
              page={page}
              onPageChange={(_, nextPage) => setPage(nextPage)}
              rowsPerPage={pageSize}
              onRowsPerPageChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(0);
              }}
              rowsPerPageOptions={PAGE_SIZE_OPTIONS}
              labelRowsPerPage="Users per page"
            />
          </Paper>
        </Stack>
      )}

      {tab === "roles" && (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 4, sm: 5 },
            bgcolor: "background.default",
            borderColor: "border.default",
          }}
        >
          <Typography component="h2" sx={{ fontWeight: 600 }}>
            Project user role
          </Typography>
          <Typography sx={{ mt: 1, fontSize: 13, color: "text.secondary" }}>
            Signed-in project users receive the authenticated role. Access to
            rows is configured with database RLS policies.
          </Typography>
        </Paper>
      )}

      {tab === "settings" && (
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 4, sm: 5 },
            bgcolor: "background.default",
            borderColor: "border.default",
          }}
        >
          <Typography component="h2" sx={{ fontWeight: 600 }}>
            Authentication settings
          </Typography>
          <Typography sx={{ mt: 1, fontSize: 13, color: "text.secondary" }}>
            Email/password signup and signin are available through the project
            auth API. Provider and redirect URL settings are not implemented.
          </Typography>
          <Button
            component={Link}
            href={`/dashboard/projects/${encodeURIComponent(projectId)}/docs`}
            variant="outlined"
            sx={{ mt: 3, textTransform: "none" }}
          >
            View integration docs
          </Button>
        </Paper>
      )}
    </Stack>
  );
}
