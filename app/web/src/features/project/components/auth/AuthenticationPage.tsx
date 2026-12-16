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
  Switch,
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
import {
  IconCircleCheck,
  IconPlus,
  IconSearch,
  IconUsers,
} from "@tabler/icons-react";
import { getErrorMessage } from "@/lib/get-error-message";
import { UnderlineTabs } from "../shared/UnderlineTabs";
import {
  fetchProjectAuthSettings,
  fetchProjectAuthUsers,
  updateProjectAuthSettings,
} from "./api";
import { CreateAuthUserDialog } from "./CreateAuthUserDialog";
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
            {[
              "User",
              "Role",
              "Account",
              "Email verification",
              "Last sign in",
              "Created",
            ].map((label) => (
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
            ))}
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
              <TableCell sx={{ fontSize: 12 }}>
                {user.disabled ? "Disabled" : "Active"}
              </TableCell>
              <TableCell>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: "center" }}
                >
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
  const [resultState, setResultState] = useState<{
    key: string;
    value: AuthUserList;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [allowSignups, setAllowSignups] = useState(true);
  const [requireEmailVerification, setRequireEmailVerification] =
    useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [settingsProjectId, setSettingsProjectId] = useState<string | null>(
    null,
  );
  const [settingsLoadKey, setSettingsLoadKey] = useState(0);
  const queryKey = `${projectId}:${search.trim()}:${page}:${pageSize}:${reloadKey}`;
  const result = resultState?.key === queryKey ? resultState.value : null;

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(
      () => {
        setLoading(true);
        setError("");
        fetchProjectAuthUsers(projectId, {
          q: search.trim() || undefined,
          limit: pageSize,
          offset: page * pageSize,
        })
          .then((response) => {
            if (active) setResultState({ key: queryKey, value: response });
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
      },
      search ? 250 : 0,
    );

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [page, pageSize, projectId, queryKey, reloadKey, search]);

  useEffect(() => {
    if (tab !== "settings" || settingsProjectId === projectId) return;
    let active = true;
    fetchProjectAuthSettings(projectId)
      .then((settings) => {
        if (active) {
          setAllowSignups(settings.allowSignups);
          setRequireEmailVerification(settings.requireEmailVerification);
          setSettingsProjectId(projectId);
        }
      })
      .catch((failure: unknown) => {
        if (active) {
          setSettingsError(
            getErrorMessage(failure, "Could not load authentication settings."),
          );
        }
      });
    return () => {
      active = false;
    };
  }, [projectId, settingsLoadKey, settingsProjectId, tab]);

  const saveAuthSettings = async (
    next: { allowSignups: boolean; requireEmailVerification: boolean },
    rollback: { allowSignups: boolean; requireEmailVerification: boolean },
  ) => {
    setAllowSignups(next.allowSignups);
    setRequireEmailVerification(next.requireEmailVerification);
    setSettingsSaving(true);
    setSettingsError("");
    try {
      await updateProjectAuthSettings(projectId, next);
      setSettingsProjectId(projectId);
    } catch (failure) {
      setAllowSignups(rollback.allowSignups);
      setRequireEmailVerification(rollback.requireEmailVerification);
      setSettingsError(
        getErrorMessage(failure, "Could not update authentication settings."),
      );
    } finally {
      setSettingsSaving(false);
    }
  };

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
            <UserStat
              label="Disabled accounts"
              value={result?.disabledCount ?? 0}
              icon={<IconUsers size={18} />}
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
                      <Box
                        sx={{ display: "flex", mr: 1, color: "text.disabled" }}
                      >
                        <IconSearch size={16} />
                      </Box>
                    ),
                  },
                  htmlInput: { "aria-label": "Search project users" },
                }}
                sx={{ width: { xs: "100%", md: 320 } }}
              />
              {loading && (
                <CircularProgress size={20} aria-label="Loading users" />
              )}
              <Button
                variant="contained"
                startIcon={<IconPlus size={16} />}
                onClick={() => setCreateOpen(true)}
                sx={{ textTransform: "none", whiteSpace: "nowrap" }}
              >
                Add user
              </Button>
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
            All project users have the fixed authenticated role. This is a
            database request role, not an app-specific role system. Authorize
            users and groups of rows with PostgreSQL RLS policies such as
            auth.uid() = user_id.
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
          <Stack spacing={3}>
            <Typography component="h2" sx={{ fontWeight: 600 }}>
              Authentication settings
            </Typography>
            {settingsError && (
              <Alert
                severity="error"
                action={
                  <Button
                    color="inherit"
                    size="small"
                    onClick={() => {
                      setSettingsError("");
                      setSettingsLoadKey((key) => key + 1);
                    }}
                  >
                    Retry
                  </Button>
                }
              >
                {settingsError}
              </Alert>
            )}
            <Stack
              direction="row"
              spacing={2}
              sx={{ alignItems: "center", justifyContent: "space-between" }}
            >
              <Box>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                  Allow public signups
                </Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                  When disabled, signup requests are rejected. Existing users
                  can still sign in.
                </Typography>
              </Box>
              <Switch
                checked={allowSignups}
                disabled={settingsProjectId !== projectId || settingsSaving}
                onChange={(_, checked) =>
                  void saveAuthSettings(
                    {
                      allowSignups: checked,
                      requireEmailVerification,
                    },
                    {
                      allowSignups,
                      requireEmailVerification,
                    },
                  )
                }
                slotProps={{ input: { "aria-label": "Allow public signups" } }}
              />
            </Stack>
            <Stack
              direction="row"
              spacing={2}
              sx={{ alignItems: "center", justifyContent: "space-between" }}
            >
              <Box>
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                  Require email verification
                </Typography>
                <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                  Unverified users cannot sign in or refresh sessions. New
                  signups receive a verification email.
                </Typography>
              </Box>
              <Switch
                checked={requireEmailVerification}
                disabled={settingsProjectId !== projectId || settingsSaving}
                onChange={(_, checked) =>
                  void saveAuthSettings(
                    {
                      allowSignups,
                      requireEmailVerification: checked,
                    },
                    {
                      allowSignups,
                      requireEmailVerification,
                    },
                  )
                }
                slotProps={{
                  input: { "aria-label": "Require email verification" },
                }}
              />
            </Stack>
            {(settingsProjectId !== projectId || settingsSaving) && (
              <CircularProgress
                size={18}
                aria-label="Loading or saving settings"
              />
            )}
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
              User role is fixed to authenticated. Configure access through
              database RLS policies. Email verification and password recovery
              are available; external providers are not available yet.
            </Typography>
            <Button
              component={Link}
              href={`/dashboard/projects/${encodeURIComponent(projectId)}/docs`}
              variant="outlined"
              sx={{ alignSelf: "flex-start", textTransform: "none" }}
            >
              View integration docs
            </Button>
          </Stack>
        </Paper>
      )}
      <CreateAuthUserDialog
        projectId={projectId}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => setReloadKey((key) => key + 1)}
      />
    </Stack>
  );
}
