"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Alert,
  Avatar,
  Box,
  Breadcrumbs,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import {
  IconCircleCheck,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";
import { getErrorMessage } from "@/lib/get-error-message";
import { Panel } from "./detail/Panel";
import {
  deleteProjectAuthUser,
  fetchProjectAuthEvents,
  fetchProjectAuthSessions,
  fetchProjectAuthUser,
  revokeProjectAuthSession,
  resetProjectAuthUserPassword,
  updateProjectAuthUser,
} from "./api";
import type { AuthEvent, AuthSession, AuthUser } from "./types";

type DetailTab = "profile" | "sessions" | "security";

const TABS: { value: DetailTab; label: string }[] = [
  { value: "profile", label: "Profile Overview" },
  { value: "sessions", label: "Sessions" },
  { value: "security", label: "Security" },
];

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

function ProfileMetadata({ user }: { user: AuthUser }) {
  const items = [
    { label: "User ID", value: user.id },
    { label: "Email address", value: user.email },
    { label: "Role", value: user.role },
    {
      label: "Email verified",
      value: user.emailVerified ? "Yes" : "No",
      verified: user.emailVerified,
    },
    { label: "Created", value: formatDate(user.createdAt) },
    { label: "Last sign in", value: formatDate(user.lastSignInAt) },
  ];

  return (
    <Panel
      component="section"
      aria-labelledby="identity-metadata-title"
      sx={{ flex: 1, minWidth: 0 }}
    >
      <Typography
        id="identity-metadata-title"
        component="h2"
        sx={{ fontWeight: 600 }}
      >
        User identity
      </Typography>
      <Box
        component="dl"
        sx={{ display: "flex", flexDirection: "column", gap: 3, m: 0 }}
      >
        {items.map((item) => (
          <Box key={item.label}>
            <Typography
              component="dt"
              sx={{ fontSize: 11, fontWeight: 600, color: "text.disabled" }}
            >
              {item.label}
            </Typography>
            <Stack
              component="dd"
              direction="row"
              spacing={1}
              sx={{ alignItems: "center", m: 0, mt: 0.5, minWidth: 0 }}
            >
              {item.verified !== undefined &&
                (item.verified ? (
                  <IconCircleCheck size={14} color="currentColor" />
                ) : (
                  <IconX size={14} color="currentColor" />
                ))}
              <Typography
                variant={item.label === "User ID" ? "code" : "body2"}
                sx={{
                  fontSize: item.label === "User ID" ? 11 : 13,
                  fontWeight: 600,
                  overflowWrap: "anywhere",
                }}
              >
                {item.value}
              </Typography>
            </Stack>
          </Box>
        ))}
      </Box>
    </Panel>
  );
}

function formatEventName(eventType: string) {
  return eventType
    .split(".")
    .map((part) => part.replaceAll("_", " "))
    .join(" · ");
}

export function UserDetailPage({
  projectId,
  userId,
}: {
  projectId: string;
  userId: string;
}) {
  const [tab, setTab] = useState<DetailTab>("profile");
  const router = useRouter();
  const [result, setResult] = useState<{
    key: string;
    user?: AuthUser;
    error?: string;
  } | null>(null);
  const requestKey = `${projectId}:${userId}`;
  const isCurrentResult = result?.key === requestKey;
  const user = isCurrentResult ? result.user ?? null : null;
  const error = isCurrentResult ? result.error ?? "" : "";
  const loading = !isCurrentResult;
  const [relatedResult, setRelatedResult] = useState<{
    key: string;
    sessions?: AuthSession[];
    events?: AuthEvent[];
    error?: string;
  } | null>(null);
  const relatedKey = `${requestKey}:${tab}`;
  const hasRelatedResult = relatedResult?.key === relatedKey;
  const sessions = hasRelatedResult ? relatedResult.sessions ?? [] : [];
  const events = hasRelatedResult ? relatedResult.events ?? [] : [];
  const relatedError = hasRelatedResult ? relatedResult.error ?? "" : "";
  const relatedLoading =
    (tab === "sessions" || tab === "security") && !hasRelatedResult;
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [relatedVersion, setRelatedVersion] = useState(0);

  useEffect(() => {
    let active = true;
    fetchProjectAuthUser(projectId, userId)
      .then((response) => {
        if (active) setResult({ key: requestKey, user: response });
      })
      .catch((failure: unknown) => {
        if (active) {
          setResult({
            key: requestKey,
            error: getErrorMessage(failure, "Could not load this project user."),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [projectId, requestKey, userId]);

  useEffect(() => {
    if (!user || (tab !== "sessions" && tab !== "security")) return;
    let active = true;
    const request =
      tab === "sessions"
        ? fetchProjectAuthSessions(projectId, userId).then((value) => {
            if (active) setRelatedResult({ key: relatedKey, sessions: value });
          })
        : fetchProjectAuthEvents(projectId, 50, userId).then((value) => {
            if (active) {
              setRelatedResult({ key: relatedKey, events: value });
            }
          });
    request
      .catch((failure: unknown) => {
        if (active) {
          setRelatedResult({
            key: relatedKey,
            error: getErrorMessage(failure, `Could not load user ${tab}.`),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [projectId, relatedKey, relatedVersion, tab, user, userId]);

  const updateAccount = async (input: {
    emailVerified?: boolean;
    disabled?: boolean;
  }) => {
    setActionLoading(true);
    setActionError("");
    try {
      const updated = await updateProjectAuthUser(projectId, userId, input);
      setResult({ key: requestKey, user: updated });
    } catch (failure) {
      setActionError(
        getErrorMessage(failure, "Could not update project user."),
      );
    } finally {
      setActionLoading(false);
    }
  };

  const revokeSession = async (sessionId: string) => {
    setActionLoading(true);
    setActionError("");
    try {
      await revokeProjectAuthSession(projectId, userId, sessionId);
      setRelatedResult((current) => {
        if (current?.key !== relatedKey || !current.sessions) return current;
        return {
          ...current,
          sessions: current.sessions.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  status: "revoked",
                  revokedAt: new Date().toISOString(),
                }
              : session,
          ),
        };
      });
    } catch (failure) {
      setActionError(
        getErrorMessage(failure, "Could not revoke project-user session."),
      );
    } finally {
      setActionLoading(false);
    }
  };

  const removeUser = async () => {
    setActionLoading(true);
    setActionError("");
    try {
      await deleteProjectAuthUser(projectId, userId);
      router.push(`/dashboard/projects/${encodeURIComponent(projectId)}/auth`);
    } catch (failure) {
      setActionError(getErrorMessage(failure, "Could not delete project user."));
      setActionLoading(false);
      setDeleteOpen(false);
    }
  };

  const resetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionLoading(true);
    setActionError("");
    try {
      await resetProjectAuthUserPassword(
        projectId,
        userId,
        temporaryPassword,
      );
      setTemporaryPassword("");
      setPasswordOpen(false);
      setRelatedVersion((version) => version + 1);
    } catch (failure) {
      setActionError(
        getErrorMessage(failure, "Could not reset the project-user password."),
      );
    } finally {
      setActionLoading(false);
    }
  };

  const name = user ? displayName(user) : "Project user";
  const initials = name.slice(0, 2).toUpperCase();

  return (
    <Stack spacing={{ xs: 4, md: 5 }} useFlexGap sx={{ minWidth: 0 }}>
      <Breadcrumbs
        separator="/"
        aria-label="Breadcrumb"
        sx={{ fontSize: 12, color: "text.disabled" }}
      >
        <Link
          href={`/dashboard/projects/${encodeURIComponent(projectId)}/auth`}
          style={{ color: "inherit", textDecoration: "none" }}
        >
          Authentication
        </Link>
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
          Users
        </Typography>
        <Typography aria-current="page" sx={{ fontSize: 12, color: "text.primary" }}>
          {user?.email ?? "User details"}
        </Typography>
      </Breadcrumbs>

      {error && <Alert severity="error">{error}</Alert>}
      {loading && !user && (
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
          <CircularProgress size={20} />
          <Typography sx={{ color: "text.secondary" }}>Loading user…</Typography>
        </Stack>
      )}
      {!loading && !error && !user && (
        <Alert severity="info">This project user could not be found.</Alert>
      )}

      {user && (
        <>
          {actionError && <Alert severity="error">{actionError}</Alert>}
          <Paper
            variant="outlined"
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              alignItems: { xs: "flex-start", md: "center" },
              justifyContent: "space-between",
              gap: 3,
              p: { xs: 3, sm: 4 },
              bgcolor: "background.default",
              borderColor: "border.default",
              borderRadius: 1.5,
            }}
          >
            <Stack direction="row" spacing={3} sx={{ alignItems: "center", minWidth: 0 }}>
              <Avatar
                sx={{
                  width: 52,
                  height: 52,
                  bgcolor: "background.elevated",
                  color: "text.primary",
                  border: 1,
                  borderColor: "border.default",
                }}
              >
                {initials}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography component="h1" sx={{ fontSize: 20, fontWeight: 700 }}>
                  {name}
                </Typography>
                <Typography
                  sx={{
                    fontSize: 12,
                    color: "text.secondary",
                    overflowWrap: "anywhere",
                  }}
                >
                  {user.email} · {user.role} · {user.disabled ? "Disabled" : "Active"}
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              <Button
                size="small"
                variant="outlined"
                disabled={actionLoading}
                onClick={() =>
                  void updateAccount({ emailVerified: !user.emailVerified })
                }
              >
                {user.emailVerified ? "Mark unverified" : "Mark verified"}
              </Button>
              <Button
                size="small"
                variant="outlined"
                color={user.disabled ? "success" : "warning"}
                disabled={actionLoading}
                onClick={() => void updateAccount({ disabled: !user.disabled })}
              >
                {user.disabled ? "Enable account" : "Disable account"}
              </Button>
              <Button
                size="small"
                variant="outlined"
                disabled={actionLoading}
                onClick={() => setPasswordOpen(true)}
              >
                Set temporary password
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="error"
                disabled={actionLoading}
                onClick={() => setDeleteOpen(true)}
              >
                Delete user
              </Button>
            </Stack>
          </Paper>

          <Tabs
            value={tab}
            onChange={(_, value: string) => {
              if (value === "profile" || value === "sessions" || value === "security") {
                setTab(value);
              }
            }}
            aria-label="User detail sections"
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              minHeight: 38,
              borderBottom: 1,
              borderColor: "border.default",
              "& .MuiTab-root": {
                minHeight: 38,
                minWidth: 0,
                px: 3,
                fontSize: 12,
                textTransform: "none",
              },
            }}
          >
            {TABS.map((item) => (
              <Tab key={item.value} value={item.value} label={item.label} />
            ))}
          </Tabs>

          {tab === "profile" && (
            <ProfileMetadata user={user} />
          )}
          {tab === "sessions" && (
            <Panel component="section" aria-label="User sessions">
              <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <IconRefresh size={18} />
                <Typography component="h2" sx={{ fontWeight: 600 }}>
                  Refresh-token sessions
                </Typography>
              </Stack>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                Revoking a session prevents refresh. An existing access token
                remains usable until its 15-minute expiry.
              </Typography>
              {relatedError && <Alert severity="error">{relatedError}</Alert>}
              {relatedLoading ? (
                <CircularProgress size={20} />
              ) : sessions.length === 0 ? (
                <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                  No sessions found.
                </Typography>
              ) : (
                <Stack spacing={2}>
                  {sessions.map((session) => (
                    <Stack
                      key={session.id}
                      direction={{ xs: "column", sm: "row" }}
                      spacing={2}
                      sx={{
                        alignItems: { sm: "center" },
                        justifyContent: "space-between",
                        borderBottom: 1,
                        borderColor: "border.default",
                        pb: 2,
                      }}
                    >
                      <Box>
                        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
                          {session.status.toUpperCase()}
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
                          Created {formatDate(session.createdAt)} · expires{" "}
                          {formatDate(session.expiresAt)}
                        </Typography>
                      </Box>
                      {session.status === "active" && (
                        <Button
                          size="small"
                          color="error"
                          disabled={actionLoading}
                          onClick={() => void revokeSession(session.id)}
                        >
                          Revoke session
                        </Button>
                      )}
                    </Stack>
                  ))}
                </Stack>
              )}
            </Panel>
          )}
          {tab === "security" && (
            <Panel component="section" aria-label="Security log">
              <Typography component="h2" sx={{ fontWeight: 600 }}>
                Security events
              </Typography>
              {relatedError && <Alert severity="error">{relatedError}</Alert>}
              {relatedLoading ? (
                <CircularProgress size={20} />
              ) : events.length === 0 ? (
                <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                  No recorded security events for this user.
                </Typography>
              ) : (
                <Stack spacing={2}>
                  {events.map((event) => (
                    <Box
                      key={event.id}
                      sx={{
                        borderBottom: 1,
                        borderColor: "border.default",
                        pb: 2,
                      }}
                    >
                      <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
                        {formatEventName(event.eventType)}
                      </Typography>
                      <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
                        {formatDate(event.createdAt)}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </Panel>
          )}
        </>
      )}
      <Dialog
        open={deleteOpen}
        onClose={() => !actionLoading && setDeleteOpen(false)}
        aria-labelledby="delete-project-user-title"
      >
        <DialogTitle id="delete-project-user-title">Delete project user?</DialogTitle>
        <DialogContent>
          <Typography>
            This permanently deletes {user?.email} and revokes their refresh
            sessions. Existing access tokens expire within 15 minutes.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setDeleteOpen(false)} disabled={actionLoading}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => void removeUser()}
            disabled={actionLoading}
          >
            Delete user
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={passwordOpen}
        onClose={() => !actionLoading && setPasswordOpen(false)}
        aria-labelledby="reset-project-user-password-title"
      >
        <form onSubmit={resetPassword}>
          <DialogTitle id="reset-project-user-password-title">
            Set a temporary password
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Alert severity="warning">
                This replaces the user’s password and revokes all refresh
                sessions. Existing access tokens may work for up to 15 minutes.
                Share the temporary password securely.
              </Alert>
              <TextField
                autoFocus
                label="Temporary password"
                type="password"
                required
                value={temporaryPassword}
                onChange={(event) => setTemporaryPassword(event.target.value)}
                slotProps={{ htmlInput: { minLength: 12, maxLength: 128 } }}
              />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3 }}>
            <Button
              onClick={() => setPasswordOpen(false)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={actionLoading}
            >
              Update password
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Stack>
  );
}
