"use client";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { API_ENDPOINTS } from "@/config/endpoints";
import { apiClient } from "@/lib/api-client";

export function ProjectUserVerifyEmail() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get("projectId");
  const token = searchParams.get("token");
  const [status, setStatus] = useState<
    "ready" | "pending" | "success" | "error"
  >(projectId && token ? "ready" : "error");
  const [error, setError] = useState("This verification link is invalid.");

  const verify = async () => {
    if (!projectId || !token || status === "pending") return;
    setStatus("pending");
    try {
      await apiClient.post(
        API_ENDPOINTS.PROJECT_USER_AUTH.VERIFY_EMAIL(projectId),
        {
          token,
        },
      );
      setStatus("success");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "This verification link is invalid or has expired.",
      );
      setStatus("error");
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
      <Stack spacing={2.5} sx={{ alignItems: "center", textAlign: "center" }}>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>
          {status === "success" ? "Email verified" : "Verify your email"}
        </Typography>
        {status === "ready" && (
          <>
            <Typography color="text.secondary">
              Confirm your email address to activate your project account.
            </Typography>
            <Button fullWidth variant="contained" onClick={verify}>
              Verify email address
            </Button>
          </>
        )}
        {status === "pending" && (
          <CircularProgress aria-label="Verifying email" />
        )}
        {status === "success" && (
          <>
            <Alert severity="success" sx={{ width: "100%" }}>
              Your email address is verified. You can now sign in to the app.
            </Alert>
          </>
        )}
        {status === "error" && (
          <>
            <Alert severity="error" sx={{ width: "100%" }}>
              {error}
            </Alert>
            <Typography color="text.secondary">
              Request a fresh verification link from the application you signed
              up with.
            </Typography>
          </>
        )}
      </Stack>
    </Box>
  );
}
