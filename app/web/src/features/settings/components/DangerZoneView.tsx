"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import type { OverviewProjectStatus } from "@baas/types";
import { ACCOUNT_ROUTES } from "@/config/routes";
import { getErrorMessage } from "@/lib/get-error-message";
import {
  deleteProject,
  pauseProject,
  resetProjectDatabase,
  resumeProject,
} from "@/features/project/settings.client-api";
import { DangerCard } from "./DangerCard";
import { SettingsPageHeader } from "./SettingsPageHeader";

interface DangerZoneProps {
  projectId: string;
  projectName: string;
  initialStatus: OverviewProjectStatus;
}

export function DangerZoneView({
  projectId,
  projectName,
  initialStatus,
}: DangerZoneProps) {
  const router = useRouter();
  const [status, setStatus] = useState<OverviewProjectStatus>(initialStatus);
  const [activeAction, setActiveAction] = useState<
    "pause" | "resume" | "reset" | "delete" | null
  >(null);
  const [confirmText, setConfirmText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const isPaused = status === "paused";
  const isPending = status === "pending";
  const requiresTyping = activeAction === "reset" || activeAction === "delete";
  const canConfirm = !requiresTyping || confirmText.trim() === projectName;

  const closeDialog = () => {
    if (submitting) return;
    setActiveAction(null);
    setConfirmText("");
  };

  const executeAction = async () => {
    if (!activeAction) return;
    setSubmitting(true);
    setError("");
    try {
      if (activeAction === "pause") {
        await pauseProject(projectId);
        setStatus("paused");
        setNotice("Project paused.");
        closeDialog();
        router.refresh();
      } else if (activeAction === "resume") {
        await resumeProject(projectId);
        setStatus("active");
        setNotice("Project resumed.");
        closeDialog();
        router.refresh();
      } else if (activeAction === "reset") {
        const res = await resetProjectDatabase(projectId);
        setNotice(
          `Database reset completed (${res.droppedTables} ${res.droppedTables === 1 ? "table" : "tables"} dropped).`,
        );
        closeDialog();
        router.refresh();
      } else if (activeAction === "delete") {
        await deleteProject(projectId);
        router.push(ACCOUNT_ROUTES.projects);
        router.refresh();
      }
    } catch (err) {
      setError(getErrorMessage(err, "Could not complete action."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stack spacing={{ xs: 5, md: 8 }} useFlexGap>
      <SettingsPageHeader
        title="Danger Zone"
        description="Critical actions that can permanently damage your project, database, or delete everything."
      />

      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <Stack spacing={{ xs: 2, sm: 4 }} useFlexGap>
        <DangerCard
          title={isPaused ? "Resume Project" : "Pause Project"}
          description={
            isPaused
              ? "Restore project availability so client APIs accept requests again."
              : "Temporarily pause your project. Client APIs will return 503."
          }
          actionLabel={isPaused ? "Resume Project" : "Pause Project"}
          emphasis="outlined"
          onAction={
            isPending
              ? undefined
              : () => setActiveAction(isPaused ? "resume" : "pause")
          }
        />
        <Divider />
        <DangerCard
          title="Reset Database"
          description="Delete all tables and data inside this project's schema. This cannot be undone."
          actionLabel="Reset Database"
          emphasis="outlined"
          onAction={() => {
            setConfirmText("");
            setActiveAction("reset");
          }}
        />
        <Divider />
        <DangerCard
          title="Delete Project"
          description="Permanently delete this project, its database schema, API keys, and stored files. This action is irreversible."
          actionLabel="Delete Project"
          emphasis="filled"
          onAction={() => {
            setConfirmText("");
            setActiveAction("delete");
          }}
        />
      </Stack>

      <Dialog
        open={activeAction !== null}
        onClose={closeDialog}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {activeAction === "pause" && "Pause Project?"}
          {activeAction === "resume" && "Resume Project?"}
          {activeAction === "reset" && "Reset Project Database?"}
          {activeAction === "delete" && "Permanently Delete Project?"}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
              {activeAction === "pause" &&
                `Pause "${projectName}"? Client requests will be rejected until resumed.`}
              {activeAction === "resume" &&
                `Resume "${projectName}" so it accepts client traffic again?`}
              {activeAction === "reset" &&
                `All tables and rows inside "${projectName}" will be permanently dropped.`}
              {activeAction === "delete" &&
                `This permanently deletes "${projectName}", its database schema, API keys, and uploaded storage files.`}
            </Typography>
            {requiresTyping && (
              <TextField
                autoFocus
                fullWidth
                size="small"
                label={`Type "${projectName}" to confirm`}
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                disabled={submitting}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={closeDialog} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => void executeAction()}
            disabled={submitting || !canConfirm}
          >
            {submitting
              ? "Working…"
              : activeAction === "pause"
                ? "Pause Project"
                : activeAction === "resume"
                  ? "Resume Project"
                  : activeAction === "reset"
                    ? "Reset Database"
                    : "Delete Project"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={4000}
        onClose={() => setNotice("")}
      >
        <Alert severity="success" onClose={() => setNotice("")}>
          {notice}
        </Alert>
      </Snackbar>
    </Stack>
  );
}
