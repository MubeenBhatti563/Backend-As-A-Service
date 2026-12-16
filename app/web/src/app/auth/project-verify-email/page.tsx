import { Box, CircularProgress } from "@mui/material";
import { ProjectUserVerifyEmail } from "@/features/auth/components/ProjectUserVerifyEmail";
import { TerminalPane } from "@/features/auth/components/TerminalPane";
import { Suspense } from "react";

export default function ProjectUserVerifyEmailPage() {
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
          <ProjectUserVerifyEmail />
        </Suspense>
      </Box>
    </Box>
  );
}
