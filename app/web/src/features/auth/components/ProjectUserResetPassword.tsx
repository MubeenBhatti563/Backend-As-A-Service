"use client";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { API_ENDPOINTS } from "@/config/endpoints";
import { apiClient } from "@/lib/api-client";

export function ProjectUserResetPassword() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId");
  const token = searchParams.get("token");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(
    projectId && token ? "" : "This password reset link is invalid.",
  );

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!projectId || !token || pending) return;
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 12) {
      setError("Password must contain at least 12 characters.");
      return;
    }

    setError("");
    setPending(true);
    try {
      await apiClient.post(
        API_ENDPOINTS.PROJECT_USER_AUTH.RESET_PASSWORD(projectId),
        { token, password },
      );
      setSuccess(true);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "This password reset link is invalid or has expired.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 440,
        m: "auto",
        p: { xs: 3, sm: 4 },
        borderRadius: 2,
        bgcolor: "background.paper",
        border: "1px solid",
        borderColor: "divider",
      }}
    >
      <Stack component="form" spacing={2.5} onSubmit={submit}>
        <Typography variant="h5" sx={{ fontWeight: 600, textAlign: "center" }}>
          {success ? "Password updated" : "Reset your password"}
        </Typography>
        {success ? (
          <>
            <Alert severity="success">
              Your password was updated and existing refresh sessions were
              revoked.
            </Alert>
          </>
        ) : projectId && token ? (
          <>
            <Typography sx={{ color: "text.secondary", textAlign: "center" }}>
              Choose a new password for your project account.
            </Typography>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="New password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              slotProps={{ htmlInput: { minLength: 12, maxLength: 128 } }}
              required
              disabled={pending}
            />
            <TextField
              label="Confirm new password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              slotProps={{ htmlInput: { minLength: 12, maxLength: 128 } }}
              required
              disabled={pending}
            />
            <Button type="submit" variant="contained" disabled={pending}>
              {pending ? <CircularProgress size={22} /> : "Update password"}
            </Button>
          </>
        ) : (
          <>
            <Alert severity="error">{error}</Alert>
            <Typography sx={{ color: "text.secondary", textAlign: "center" }}>
              Request a new password reset link from the application you use.
            </Typography>
          </>
        )}
      </Stack>
    </Box>
  );
}
