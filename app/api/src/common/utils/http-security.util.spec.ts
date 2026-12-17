import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  applyDefaultSecurityHeaders,
  validateCsrfOrigin,
} from './http-security.util';

const ALLOWED_ORIGINS = ['http://localhost:4000', 'https://app.example.com'];

function mockReq(
  overrides: Partial<{
    method: string;
    url: string;
    protocol: string;
    headers: Record<string, string | undefined>;
    cookies: Record<string, string>;
  }>,
): FastifyRequest {
  return {
    method: 'POST',
    url: '/api/v1/project',
    protocol: 'http',
    headers: { host: 'localhost:3000', ...overrides.headers },
    cookies: overrides.cookies ?? {},
    ...overrides,
  } as unknown as FastifyRequest;
}

describe('http-security.util', () => {
  describe('validateCsrfOrigin', () => {
    it('allows safe read methods regardless of cookies', () => {
      const req = mockReq({
        method: 'GET',
        headers: { cookie: 'sessionId=abc' },
      });
      expect(validateCsrfOrigin(req, ALLOWED_ORIGINS)).toEqual({
        allowed: true,
      });
    });

    it('rejects cookie-authenticated mutations missing Origin and Referer', () => {
      const req = mockReq({
        method: 'POST',
        headers: { cookie: 'sessionId=abc' },
      });
      expect(validateCsrfOrigin(req, ALLOWED_ORIGINS)).toEqual({
        allowed: false,
        reason: 'Missing or untrusted Origin for session-authenticated request',
      });
    });

    it('rejects cookie-authenticated mutations from an untrusted Origin', () => {
      const req = mockReq({
        method: 'DELETE',
        headers: {
          cookie: 'sessionId=abc',
          origin: 'https://evil.example.com',
        },
      });
      expect(validateCsrfOrigin(req, ALLOWED_ORIGINS)).toEqual({
        allowed: false,
        reason: 'Missing or untrusted Origin for session-authenticated request',
      });
    });

    it('allows cookie-authenticated mutations from a configured CORS origin', () => {
      const req = mockReq({
        method: 'PATCH',
        headers: {
          cookie: 'sessionId=abc',
          origin: 'http://localhost:4000',
        },
      });
      expect(validateCsrfOrigin(req, ALLOWED_ORIGINS)).toEqual({
        allowed: true,
      });
    });

    it('allows cookie-authenticated mutations from same-origin Swagger UI', () => {
      const req = mockReq({
        method: 'POST',
        headers: {
          host: 'localhost:3000',
          cookie: 'sessionId=abc',
          origin: 'http://localhost:3000',
        },
      });
      expect(validateCsrfOrigin(req, ALLOWED_ORIGINS)).toEqual({
        allowed: true,
      });
    });

    it('allows Bearer / x-api-key mutations without Origin', () => {
      const req = mockReq({
        method: 'POST',
        headers: { 'x-api-key': 'pk_test_123' },
      });
      expect(validateCsrfOrigin(req, ALLOWED_ORIGINS)).toEqual({
        allowed: true,
      });
    });
  });

  describe('applyDefaultSecurityHeaders', () => {
    it('sets standard security headers without overwriting existing headers', () => {
      const headers = new Map<string, string>([
        ['Content-Security-Policy', "default-src 'self'"],
      ]);
      const reply = {
        hasHeader: (name: string) => headers.has(name),
        header: (name: string, value: string) => {
          headers.set(name, value);
        },
      } as unknown as FastifyReply;

      applyDefaultSecurityHeaders(
        mockReq({ url: '/api/v1/storage/public/file.png' }),
        reply,
        true,
      );

      expect(headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(headers.get('X-Frame-Options')).toBe('DENY');
      expect(headers.get('Referrer-Policy')).toBe('no-referrer');
      expect(headers.get('Strict-Transport-Security')).toBe(
        'max-age=31536000; includeSubDomains',
      );
      expect(headers.get('Content-Security-Policy')).toBe("default-src 'self'");
    });
  });
});
