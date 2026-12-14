"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Avatar,
  Box,
  Breadcrumbs,
  CircularProgress,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { IconCircleCheck, IconX } from "@tabler/icons-react";
import { getErrorMessage } from "@/lib/get-error-message";
import { Panel } from "./detail/Panel";
import { fetchProjectAuthUser } from "./api";
import type { AuthUser } from "./types";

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

function UnavailablePanel({ title, message }: { title: string; message: string }) {
  return (
    <Panel component="section" aria-label={title}>
      <Typography component="h2" sx={{ fontWeight: 600 }}>
        {title}
      </Typography>
      <Alert severity="info">{message}</Alert>
    </Panel>
  );
}

export function UserDetailPage({
  projectId,
  userId,
}: {
  projectId: string;
  userId: string;
}) {
  const [tab, setTab] = useState<DetailTab>("profile");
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
                  {user.email} · {user.role}
                </Typography>
              </Box>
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
            <UnavailablePanel
              title="Sessions"
              message="Project refresh tokens are rotated and revocable, but device/session history is not currently exposed in the dashboard."
            />
          )}
          {tab === "security" && (
            <UnavailablePanel
              title="Security events"
              message="Project-user security event history is not currently recorded."
            />
          )}
        </>
      )}
    </Stack>
  );
}
