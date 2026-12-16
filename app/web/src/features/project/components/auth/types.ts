export interface AuthUser {
  id: string;
  email: string;
  role: string;
  metadata: Record<string, unknown>;
  emailVerified: boolean;
  disabled: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

export interface AuthUserList {
  items: AuthUser[];
  total: number;
  verifiedCount: number;
  disabledCount: number;
  limit: number;
  offset: number;
}

export interface AuthSettings {
  allowSignups: boolean;
  requireEmailVerification: boolean;
  updatedAt: string | null;
  userRole: "authenticated";
}

export interface AuthSession {
  id: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  status: "active" | "expired" | "revoked";
}

export interface AuthEvent {
  id: string;
  userId: string | null;
  eventType: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}
