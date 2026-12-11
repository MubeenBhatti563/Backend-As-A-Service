"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import type { ProjectSettingsData } from "@baas/types";
import { getErrorMessage } from "@/lib/get-error-message";
import {
  createProjectEnvVar,
  deleteProjectEnvVar,
  regenerateProjectApiKeys,
  updateProjectEnvVar,
  updateProjectSettings,
} from "../../settings.client-api";
import GeneralSettingsPage from "../settings-general/GeneralSettingsPage";
import type { EnvVar, EnvVisibility, GeneralSettingsData } from "../settings-general/types";

export function ProjectGeneralSettingsPage({
  settings: initialSettings,
}: {
  settings: ProjectSettingsData;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [revealedKeys, setRevealedKeys] = useState<{
    anon: string;
    service: string;
  } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Rename project dialog state
  const [renameOpen, setRenameOpen] = useState(false);
  const [nextName, setNextName] = useState(initialSettings.project.name);
  const [nextDescription, setNextDescription] = useState(
    initialSettings.project.description ?? "",
  );
  const [savingProject, setSavingProject] = useState(false);

  // Regenerate keys dialog state
  const [regenOpen, setRegenOpen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  // Env var add / edit / delete dialogs
  const [envDialogOpen, setEnvDialogOpen] = useState(false);
  const [editingEnv, setEditingEnv] = useState<EnvVar | null>(null);
  const [envName, setEnvName] = useState("");
  const [envValue, setEnvValue] = useState("");
  const [envVisibility, setEnvVisibility] = useState<EnvVisibility>("Secret");
  const [savingEnv, setSavingEnv] = useState(false);
  const [deletingEnv, setDeletingEnv] = useState<EnvVar | null>(null);
  const [removingEnv, setRemovingEnv] = useState(false);

  const status =
    settings.project.status === "active"
      ? "Active"
      : settings.project.status === "paused"
        ? "Paused"
        : "Pending";

  const latestAnon = settings.apiKeys.find((k) => k.role === "anon");
  const latestService = settings.apiKeys.find((k) => k.role === "service");

  const data: GeneralSettingsData = {
    project: {
      name: settings.project.name,
      id: settings.project.id,
      region: settings.project.region,
      status,
    },
    keys: {
      endpointUrl: settings.endpointUrl,
      anonKey: revealedKeys?.anon ?? latestAnon?.maskedKey ?? null,
      secretKey: revealedKeys?.service ?? latestService?.maskedKey ?? null,
    },
    envVars: settings.envVars.map((v) => ({
      id: v.id,
      name: v.name,
      value: v.value,
      visibility: v.visibility,
    })),
  };

  const copy = (value: string, label = "Value") => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
      setNotice(`${label} copied to clipboard.`);
    }
  };

  const handleRenameSubmit = async () => {
    setSavingProject(true);
    setError("");
    try {
      const updated = await updateProjectSettings(settings.project.id, {
        name: nextName.trim(),
        description: nextDescription.trim(),
      });
      setSettings((prev) => ({
        ...prev,
        project: {
          ...prev.project,
          name: updated.name,
          description: updated.description,
        },
      }));
      setRenameOpen(false);
      setNotice("Project details updated.");
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err, "Could not update project details."));
    } finally {
      setSavingProject(false);
    }
  };

  const handleRegenerateKeys = async () => {
    setRegenerating(true);
    setError("");
    try {
      const result = await regenerateProjectApiKeys(settings.project.id);
      setRevealedKeys({ anon: result.anon, service: result.service });
      setSettings((prev) => ({
        ...prev,
        apiKeys: result.apiKeys,
      }));
      setRegenOpen(false);
      setNotice(
        "New API keys generated. Save your secret key now — it will be masked after leaving this page.",
      );
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err, "Could not regenerate API keys."));
    } finally {
      setRegenerating(false);
    }
  };

  const openAddEnv = () => {
    setEditingEnv(null);
    setEnvName("");
    setEnvValue("");
    setEnvVisibility("Secret");
    setEnvDialogOpen(true);
  };

  const openEditEnv = (variable: EnvVar) => {
    setEditingEnv(variable);
    setEnvName(variable.name);
    setEnvValue(variable.visibility === "Secret" ? "" : variable.value);
    setEnvVisibility(variable.visibility);
    setEnvDialogOpen(true);
  };

  const handleSaveEnv = async () => {
    setSavingEnv(true);
    setError("");
    try {
      if (editingEnv) {
        const updated = await updateProjectEnvVar(
          settings.project.id,
          editingEnv.id,
          {
            name: envName.trim().toUpperCase(),
            ...(envValue ? { value: envValue } : {}),
            visibility: envVisibility,
          },
        );
        setSettings((prev) => ({
          ...prev,
          envVars: prev.envVars.map((v) => (v.id === updated.id ? updated : v)),
        }));
        setNotice(`Updated ${updated.name}.`);
      } else {
        const created = await createProjectEnvVar(settings.project.id, {
          name: envName.trim().toUpperCase(),
          value: envValue,
          visibility: envVisibility,
        });
        setSettings((prev) => ({
          ...prev,
          envVars: [...prev.envVars, created].sort((a, b) =>
            a.name.localeCompare(b.name),
          ),
        }));
        setNotice(`Added ${created.name}.`);
      }
      setEnvDialogOpen(false);
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save environment variable."));
    } finally {
      setSavingEnv(false);
    }
  };

  const handleDeleteEnv = async () => {
    if (!deletingEnv) return;
    setRemovingEnv(true);
    setError("");
    try {
      await deleteProjectEnvVar(settings.project.id, deletingEnv.id);
      setSettings((prev) => ({
        ...prev,
        envVars: prev.envVars.filter((v) => v.id !== deletingEnv.id),
      }));
      setNotice(`Deleted ${deletingEnv.name}.`);
      setDeletingEnv(null);
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete environment variable."));
    } finally {
      setRemovingEnv(false);
    }
  };

  return (
    <Stack spacing={3} useFlexGap sx={{ minWidth: 0 }}>
      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {revealedKeys && (
        <Alert severity="warning" onClose={() => setRevealedKeys(null)}>
          <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
            New keys generated — store your secret key safely
          </Typography>
          <Typography sx={{ fontSize: 12, mt: 0.5 }}>
            Your previous active API keys have been revoked. Use the copy icons
            below to save the new keys before leaving this page.
          </Typography>
        </Alert>
      )}

      <GeneralSettingsPage
        data={data}
        onCopy={copy}
        onEditProjectName={() => {
          setNextName(settings.project.name);
          setNextDescription(settings.project.description ?? "");
          setRenameOpen(true);
        }}
        onRegenerateKeys={() => setRegenOpen(true)}
        onAddVariable={openAddEnv}
        onEditVariable={openEditEnv}
        onDeleteVariable={(variable) => setDeletingEnv(variable)}
      />

      {/* Rename / Update Project Dialog */}
      <Dialog
        open={renameOpen}
        onClose={() => !savingProject && setRenameOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Edit Project Details</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="Project name"
              value={nextName}
              onChange={(e) => setNextName(e.target.value)}
              helperText="Lowercase letters, numbers, and hyphens (3–40 chars)."
              disabled={savingProject}
            />
            <TextField
              fullWidth
              size="small"
              multiline
              minRows={2}
              label="Description"
              value={nextDescription}
              onChange={(e) => setNextDescription(e.target.value)}
              disabled={savingProject}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setRenameOpen(false)} disabled={savingProject}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void handleRenameSubmit()}
            disabled={savingProject || nextName.trim().length < 3}
          >
            {savingProject ? "Saving…" : "Save Changes"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Regenerate Keys Confirmation */}
      <Dialog
        open={regenOpen}
        onClose={() => !regenerating && setRegenOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Regenerate Project API Keys?</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            This will revoke all currently active <code>anon</code> and{" "}
            <code>service</code> keys for <strong>{settings.project.name}</strong>{" "}
            and issue new credentials. Any connected client using old keys will
            stop working immediately.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setRegenOpen(false)} disabled={regenerating}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => void handleRegenerateKeys()}
            disabled={regenerating}
          >
            {regenerating ? "Regenerating…" : "Regenerate Keys"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add / Edit Env Var Dialog */}
      <Dialog
        open={envDialogOpen}
        onClose={() => !savingEnv && setEnvDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {editingEnv ? `Edit ${editingEnv.name}` : "Add Environment Variable"}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="Variable name"
              placeholder="STRIPE_SECRET_KEY"
              value={envName}
              onChange={(e) => setEnvName(e.target.value.toUpperCase())}
              helperText="Uppercase letters, numbers, and underscores."
              disabled={savingEnv}
            />
            <TextField
              fullWidth
              size="small"
              label={editingEnv && editingEnv.visibility === "Secret" ? "New value (leave blank to keep current)" : "Value"}
              type={envVisibility === "Secret" ? "password" : "text"}
              value={envValue}
              onChange={(e) => setEnvValue(e.target.value)}
              disabled={savingEnv}
            />
            <FormControl fullWidth size="small">
              <InputLabel id="env-visibility-label">Visibility</InputLabel>
              <Select
                labelId="env-visibility-label"
                label="Visibility"
                value={envVisibility}
                onChange={(e) =>
                  setEnvVisibility(e.target.value as EnvVisibility)
                }
                disabled={savingEnv}
              >
                <MenuItem value="Secret">
                  Secret (encrypted at rest, masked in UI)
                </MenuItem>
                <MenuItem value="Public">
                  Public (readable in project settings)
                </MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setEnvDialogOpen(false)} disabled={savingEnv}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void handleSaveEnv()}
            disabled={
              savingEnv ||
              !envName.trim() ||
              (!editingEnv && !envValue)
            }
          >
            {savingEnv ? "Saving…" : editingEnv ? "Save Changes" : "Add Variable"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Env Var Confirmation */}
      <Dialog
        open={deletingEnv !== null}
        onClose={() => !removingEnv && setDeletingEnv(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Delete Environment Variable?</DialogTitle>
        <DialogContent>
          <Box sx={{ fontSize: 13, color: "text.secondary" }}>
            Remove <code>{deletingEnv?.name}</code> from{" "}
            <strong>{settings.project.name}</strong>? This action cannot be
            undone.
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setDeletingEnv(null)} disabled={removingEnv}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => void handleDeleteEnv()}
            disabled={removingEnv}
          >
            {removingEnv ? "Deleting…" : "Delete"}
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
