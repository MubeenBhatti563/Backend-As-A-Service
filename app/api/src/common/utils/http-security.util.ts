import type { FastifyReply, FastifyRequest } from 'fastify';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function normalizeOrigin(raw: string | undefined): string | null {
  if (!raw || raw === 'null') return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function hasSessionCookie(req: FastifyRequest): boolean {
  const cookies = (req as FastifyRequest & { cookies?: Record<string, string> })
    .cookies;
  if (cookies && typeof cookies.sessionId === 'string' && cookies.sessionId) {
    return true;
  }
  const cookieHeader = req.headers.cookie;
  if (typeof cookieHeader !== 'string') return false;
  return /(?:^|;\s*)sessionId=/.test(cookieHeader);
}

function getRequestServerOrigin(req: FastifyRequest): string | null {
  const host = req.headers.host;
  if (!host || typeof host !== 'string') return null;
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto =
    typeof protoHeader === 'string' && protoHeader.trim()
      ? protoHeader.split(',')[0].trim()
      : req.protocol || 'http';
  return normalizeOrigin(`${proto}://${host}`);
}

/**
 * Verifies that cookie-authenticated state-changing requests originate from a
 * trusted frontend or the API's own origin (CSRF defense-in-depth alongside CORS).
 */
export function validateCsrfOrigin(
  req: FastifyRequest,
  allowedOrigins: readonly string[],
): { allowed: true } | { allowed: false; reason: string } {
  const method = req.method.toUpperCase();
  if (!STATE_CHANGING_METHODS.has(method)) {
    return { allowed: true };
  }

  // Token/API-key requests are not vulnerable to ambient browser cookie CSRF.
  const hasApiKey = Boolean(req.headers['x-api-key']);
  const hasBearerAuth =
    typeof req.headers.authorization === 'string' &&
    req.headers.authorization.trim().toLowerCase().startsWith('bearer ');
  if (hasApiKey || hasBearerAuth) {
    return { allowed: true };
  }

  const rawOrigin =
    typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const rawReferer =
    typeof req.headers.referer === 'string' ? req.headers.referer : undefined;
  const requestOrigin =
    normalizeOrigin(rawOrigin) ?? normalizeOrigin(rawReferer);

  const trustedOrigins = new Set(
    allowedOrigins.map((o) => normalizeOrigin(o)).filter(Boolean) as string[],
  );
  const serverOrigin = getRequestServerOrigin(req);
  if (serverOrigin) {
    trustedOrigins.add(serverOrigin);
  }

  if (rawOrigin === 'null') {
    return { allowed: false, reason: 'Untrusted null Origin' };
  }

  const cookieAuthenticated = hasSessionCookie(req);
  if (cookieAuthenticated) {
    if (!requestOrigin || !trustedOrigins.has(requestOrigin)) {
      return {
        allowed: false,
        reason: 'Missing or untrusted Origin for session-authenticated request',
      };
    }
    return { allowed: true };
  }

  // Even without a session cookie (e.g. login/register), block explicit untrusted
  // browser Origins on state-changing routes while still allowing non-browser CLI/SDK calls.
  if (rawOrigin && (!requestOrigin || !trustedOrigins.has(requestOrigin))) {
    return { allowed: false, reason: 'Untrusted cross-site Origin' };
  }

  return { allowed: true };
}

/**
 * Applies defensive HTTP security headers globally without overriding route-specific
 * policies (e.g., Swagger UI or public storage file CSP).
 */
export function applyDefaultSecurityHeaders(
  req: FastifyRequest,
  reply: FastifyReply,
  isProduction: boolean,
): void {
  const setIfMissing = (name: string, value: string) => {
    if (!reply.hasHeader(name)) {
      reply.header(name, value);
    }
  };

  setIfMissing('X-Content-Type-Options', 'nosniff');
  setIfMissing('X-Frame-Options', 'DENY');
  setIfMissing('Referrer-Policy', 'no-referrer');
  setIfMissing('X-Permitted-Cross-Domain-Policies', 'none');
  setIfMissing(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()',
  );

  if (isProduction) {
    setIfMissing(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains',
    );
  }

  if (!req.url.startsWith('/api/v1/docs')) {
    setIfMissing(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'",
    );
  }
}
