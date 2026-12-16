"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from "@mui/material";
import { getErrorMessage } from "@/lib/get-error-message";
import { createProjectAuthUser } from "./api";

export function CreateAuthUserDialog({
  projectId,
  open,
  onClose,
  onCreated,
}: {
  projectId: string;
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const close = () => {
    if (saving) return;
    setEmail("");
    setPassword("");
    setError("");
    onClose();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await createProjectAuthUser(projectId, { email, password });
      setEmail("");
      setPassword("");
      onClose();
      onCreated();
    } catch (failure) {
      setError(getErrorMessage(failure, "Could not create project user."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="sm"
      aria-labelledby="create-auth-user-title"
    >
      <form onSubmit={submit}>
        <DialogTitle id="create-auth-user-title">Add project user</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <Alert severity="info">
              This creates a password account immediately. Share its credentials
                with the user securely.
            </Alert>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              autoFocus
              label="Email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              slotProps={{ htmlInput: { maxLength: 254 } }}
            />
            <TextField
              label="Temporary password"
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              slotProps={{ htmlInput: { minLength: 12, maxLength: 128 } }}
              helperText="At least 12 characters. Password-reset flow is not available yet."
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? "Creating…" : "Create user"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
