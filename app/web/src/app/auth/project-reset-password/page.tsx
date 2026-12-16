import { Box, CircularProgress } from "@mui/material";
import { ProjectUserResetPassword } from "@/features/auth/components/ProjectUserResetPassword";
import { TerminalPane } from "@/features/auth/components/TerminalPane";
import { Suspense } from "react";

export default function ProjectUserResetPasswordPage() {
  return (
    <Box
      component="main"
      sx={{
        display: "flex",
        minHeight: "100dvh",
        bgcolor: "background.input",
      }}
    >
      <TerminalPane />
      <Box
        sx={{
          flex: 1,
          display: "flex",
          px: { xs: 2, sm: 4 },
          py: 4,
        }}
      >
        <Suspense
          fallback={
            <Box sx={{ m: "auto" }}>
              <CircularProgress />
            </Box>
          }
        >
          <ProjectUserResetPassword />
        </Suspense>
      </Box>
    </Box>
  );
}
