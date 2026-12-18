import type { Metadata } from "next";
import NextLink from "next/link";
import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import {
  IconBook,
  IconBrandGithub,
  IconDatabase,
  IconKey,
  IconLayoutDashboard,
  IconShieldLock,
} from "@tabler/icons-react";
import { EXTERNAL_LINKS, ROUTES } from "@/config/routes";

export const metadata: Metadata = { title: "Help & Support" };

const GUIDE_CARDS = [
  {
    title: "Project Dashboard & Quickstart",
    description:
      "Create a project, inspect your PostgreSQL schema, and copy your project ID and API keys.",
    href: ROUTES.dashboard,
    cta: "Open Projects",
    icon: IconLayoutDashboard,
  },
  {
    title: "Database, SQL Editor & RLS",
    description:
      "Design tables, manage foreign-key relationships, and enforce Row-Level Security policies directly in PostgreSQL.",
    href: ROUTES.architecture,
    cta: "View Architecture",
    icon: IconDatabase,
  },
  {
    title: "Tenant Authentication & Keys",
    description:
      "Use anon keys (pk_live_...) for client apps, service keys (sk_live_...) only on trusted servers, and project-user JWTs for RLS.",
    href: ROUTES.security,
    cta: "Security Overview",
    icon: IconShieldLock,
  },
  {
    title: "Interactive API Reference",
    description:
      "Explore every platform and tenant REST endpoint via OpenAPI/Swagger or per-project API Endpoints inside your project.",
    href: ROUTES.apiSpecs,
    cta: "Open Swagger Docs",
    icon: IconBook,
    external: true,
  },
];

export default function HelpPage() {
  return (
    <Box
      component="main"
      sx={{
        minHeight: "100dvh",
        py: { xs: 8, sm: 12 },
        px: { xs: 4, sm: 8 },
        bgcolor: "background.input",
      }}
    >
      <Stack spacing={6} useFlexGap sx={{ width: "100%", maxWidth: 960, mx: "auto" }}>
        <Box>
          <Typography
            component="h1"
            sx={{ fontSize: { xs: 28, sm: 34 }, fontWeight: 700 }}
          >
            Help &amp; Support
          </Typography>
          <Typography sx={{ mt: 1.5, color: "text.secondary", maxWidth: 680 }}>
            Guides, API references, and troubleshooting steps for building on
            your BaaS projects.
          </Typography>
        </Box>

        <Box
          sx={{
            display: "grid",
            gap: 4,
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
          }}
        >
          {GUIDE_CARDS.map((card) => {
            const IconCmp = card.icon;
            return (
              <Paper
                key={card.title}
                variant="outlined"
                sx={{
                  p: 5,
                  borderRadius: 2,
                  bgcolor: "background.paper",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 4,
                }}
              >
                <Stack spacing={2} useFlexGap>
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: 1.5,
                      display: "grid",
                      placeItems: "center",
                      bgcolor: "background.elevated",
                      color: "primary.main",
                    }}
                  >
                    <IconCmp size={20} />
                  </Box>
                  <Typography variant="h6" sx={{ fontSize: 17, fontWeight: 600 }}>
                    {card.title}
                  </Typography>
                  <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
                    {card.description}
                  </Typography>
                </Stack>
                <Box>
                  {card.external ? (
                    <Button
                      component="a"
                      href={card.href}
                      target="_blank"
                      rel="noreferrer"
                      variant="outlined"
                      size="small"
                    >
                      {card.cta}
                    </Button>
                  ) : (
                    <Button
                      component={NextLink}
                      href={card.href}
                      variant="outlined"
                      size="small"
                    >
                      {card.cta}
                    </Button>
                  )}
                </Box>
              </Paper>
            );
          })}
        </Box>

        <Paper
          variant="outlined"
          sx={{ p: 5, borderRadius: 2, bgcolor: "background.paper" }}
        >
          <Stack spacing={2.5} useFlexGap>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
              <IconKey size={18} />
              <Typography variant="h6" sx={{ fontSize: 16, fontWeight: 600 }}>
                Common Troubleshooting
              </Typography>
            </Stack>
            <Typography component="div" sx={{ fontSize: 14, color: "text.secondary" }}>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>
                  <strong>Empty query results with RLS enabled:</strong> PostgreSQL denies all rows when RLS is enabled without policies. Add a policy in{" "}
                  <em>Database → Tables → Policies</em>.
                </li>
                <li>
                  <strong>401/403 on Client Data API:</strong> Send your project{" "}
                  <code>x-api-key</code> header, and include an{" "}
                  <code>Authorization: Bearer &lt;token&gt;</code> header for{" "}
                  <code>authenticated</code> policies.
                </li>
                <li>
                  <strong>Storage upload errors:</strong> Verify MinIO/S3 is running and file size is within the 50 MiB upload limit.
                </li>
              </ul>
            </Typography>
            <Stack direction="row" spacing={2} sx={{ pt: 1 }}>
              <Button
                component="a"
                href={EXTERNAL_LINKS.github}
                target="_blank"
                rel="noreferrer"
                variant="contained"
                size="small"
                startIcon={<IconBrandGithub size={16} />}
              >
                GitHub Repository &amp; Issues
              </Button>
              <Button
                component={NextLink}
                href={ROUTES.dashboard}
                variant="text"
                size="small"
              >
                Back to Projects
              </Button>
            </Stack>
          </Stack>
        </Paper>
      </Stack>
    </Box>
  );
}
