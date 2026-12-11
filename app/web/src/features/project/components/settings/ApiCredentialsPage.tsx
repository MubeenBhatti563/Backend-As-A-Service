"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { IconCopy, IconKey, IconPlus, IconTrash } from "@tabler/icons-react";
import type { ProjectApiKeyRole, ProjectSettingsData } from "@baas/types";
import { getErrorMessage } from "@/lib/get-error-message";
import {
  createProjectApiKey,
  revokeProjectApiKey,
} from "../../settings.client-api";

export function ApiCredentialsPage({
  settings: initialSettings,
}: {
  settings: ProjectSettingsData;
}) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [createdSecret, setCreatedSecret] = useState<{
    name: string;
    role: ProjectApiKeyRole;
    rawKey: string;
  } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [keyRole, setKeyRole] = useState<ProjectApiKeyRole>("anon");
  const [creating, setCreating] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const copyText = (value: string, label: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
      setNotice(`${label} copied to clipboard.`);
    }
  };

  const handleCreateKey = async () => {
    setCreating(true);
    setError("");
    try {
      const res = await createProjectApiKey(settings.project.id, {
        name: keyName.trim(),
        role: keyRole,
      });
      setSettings((prev) => ({
        ...prev,
        apiKeys: [res.apiKey, ...prev.apiKeys],
      }));
      setCreatedSecret({
        name: res.apiKey.name,
        role: res.apiKey.role,
        rawKey: res.rawKey,
      });
      setKeyName("");
      setCreateOpen(false);
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err, "Could not create API key."));
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    setError("");
    try {
      await revokeProjectApiKey(settings.project.id, revokeTarget.id);
      setSettings((prev) => ({
        ...prev,
        apiKeys: prev.apiKeys.filter((k) => k.id !== revokeTarget.id),
      }));
      setNotice(`Revoked "${revokeTarget.name}".`);
      setRevokeTarget(null);
      router.refresh();
    } catch (err) {
      setError(getErrorMessage(err, "Could not revoke API key."));
    } finally {
      setRevoking(false);
    }
  };

  return (
    <Stack spacing={4} useFlexGap sx={{ minWidth: 0 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{
          justifyContent: "space-between",
          alignItems: { xs: "flex-start", sm: "center" },
        }}
      >
        <Box>
          <Typography variant="h4" component="h1" sx={{ fontSize: 28, lineHeight: "35px" }}>
            API Credentials
          </Typography>
          <Typography sx={{ mt: 0.5, fontSize: 13, color: "text.secondary" }}>
            Manage publishable (<code>anon</code>) and secret (
            <code>service</code>) keys for <strong>{settings.project.name}</strong>.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<IconPlus size={16} />}
          onClick={() => setCreateOpen(true)}
          sx={{ textTransform: "none", whiteSpace: "nowrap" }}
        >
          Create API Key
        </Button>
      </Stack>

      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {createdSecret && (
        <Alert
          severity="warning"
          onClose={() => setCreatedSecret(null)}
          action={
            <Button
              size="small"
              color="inherit"
              startIcon={<IconCopy size={14} />}
              onClick={() => copyText(createdSecret.rawKey, "API key")}
            >
              Copy key
            </Button>
          }
        >
          <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
            Save &ldquo;{createdSecret.name}&rdquo; ({createdSecret.role}) now
          </Typography>
          <Typography
            sx={{
              mt: 0.5,
              fontSize: 12,
              typography: "code",
              wordBreak: "break-all",
            }}
          >
            {createdSecret.rawKey}
          </Typography>
        </Alert>
      )}

      {/* Client Endpoint URL */}
      <Paper
        variant="outlined"
        sx={{
          p: 3,
          bgcolor: "background.default",
          borderColor: "border.default",
          borderRadius: "12px",
        }}
      >
        <Typography sx={{ fontSize: 12, color: "text.disabled", textTransform: "uppercase", fontWeight: 600 }}>
          Project Client Endpoint Base URL
        </Typography>
        <Stack
          direction="row"
          spacing={1.5}
          sx={{ mt: 1, alignItems: "center", justifyContent: "space-between" }}
        >
          <Typography
            sx={{
              typography: "code",
              fontSize: 13,
              color: "secondary.main",
              overflowWrap: "anywhere",
            }}
          >
            {settings.endpointUrl}
          </Typography>
          <IconButton
            aria-label="Copy endpoint URL"
            size="small"
            onClick={() => copyText(settings.endpointUrl, "Endpoint URL")}
          >
            <IconCopy size={16} />
          </IconButton>
        </Stack>
      </Paper>

      {/* Active Keys Table */}
      <Paper
        variant="outlined"
        sx={{
          bgcolor: "background.default",
          borderColor: "border.default",
          borderRadius: "12px",
          overflowX: "auto",
        }}
      >
        <Table sx={{ minWidth: 640 }} aria-label="Project API keys">
          <TableHead>
            <TableRow sx={{ bgcolor: "background.elevated" }}>
              {["Name", "Role", "Prefix", "Created", "Last Used", "Actions"].map(
                (label) => (
                  <TableCell
                    key={label}
                    sx={{
                      color: "text.disabled",
                      fontSize: 11,
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                    }}
                  >
                    {label}
                  </TableCell>
                ),
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {settings.apiKeys.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 5, color: "text.disabled" }}>
                  No active API keys. Create one to authenticate client requests.
                </TableCell>
              </TableRow>
            ) : (
              settings.apiKeys.map((key) => (
                <TableRow key={key.id} hover sx={{ "&:last-child td": { borderBottom: 0 } }}>
                  <TableCell>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                      <IconKey size={15} />
                      <Typography sx={{ fontSize: 13, fontWeight: 600 }}>
                        {key.name}
                      </Typography>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={key.role}
                      size="small"
                      color={key.role === "service" ? "warning" : "info"}
                      variant="outlined"
                      sx={{ height: 22, fontSize: 11, fontWeight: 600 }}
                    />
                  </TableCell>
                  <TableCell sx={{ typography: "code", fontSize: 12, color: "text.secondary" }}>
                    {key.maskedKey}
                  </TableCell>
                  <TableCell sx={{ fontSize: 12, color: "text.secondary", whiteSpace: "nowrap" }}>
                    {new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(
                      new Date(key.createdAt),
                    )}
                  </TableCell>
                  <TableCell sx={{ fontSize: 12, color: "text.disabled", whiteSpace: "nowrap" }}>
                    {key.lastUsedAt
                      ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(
                          new Date(key.lastUsedAt),
                        )
                      : "Never"}
                  </TableCell>
                  <TableCell>
                    <IconButton
                      aria-label={`Revoke ${key.name}`}
                      size="small"
                      color="error"
                      onClick={() => setRevokeTarget({ id: key.id, name: key.name })}
                    >
                      <IconTrash size={16} />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Paper>

      {/* Create Key Dialog */}
      <Dialog
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Create API Key</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField
              autoFocus
              fullWidth
              size="small"
              label="Key name"
              placeholder="e.g. Mobile App Client"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              disabled={creating}
            />
            <FormControl fullWidth size="small">
              <InputLabel id="new-key-role-label">Role</InputLabel>
              <Select
                labelId="new-key-role-label"
                label="Role"
                value={keyRole}
                onChange={(e) => setKeyRole(e.target.value as ProjectApiKeyRole)}
                disabled={creating}
              >
                <MenuItem value="anon">
                  anon — Publishable browser/mobile key (enforces RLS)
                </MenuItem>
                <MenuItem value="service">
                  service — Secret backend key (bypasses RLS)
                </MenuItem>
              </Select>
            </FormControl>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setCreateOpen(false)} disabled={creating}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void handleCreateKey()}
            disabled={creating || keyName.trim().length < 2}
          >
            {creating ? "Creating…" : "Create Key"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Revoke Key Confirmation */}
      <Dialog
        open={revokeTarget !== null}
        onClose={() => !revoking && setRevokeTarget(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Revoke API Key?</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            Revoking <strong>{revokeTarget?.name}</strong> immediately stops any
            client using this key from authenticating.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setRevokeTarget(null)} disabled={revoking}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => void handleRevoke()}
            disabled={revoking}
          >
            {revoking ? "Revoking…" : "Revoke Key"}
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
