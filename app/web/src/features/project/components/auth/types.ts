export interface AuthUser {
  id: string;
  email: string;
  role: string;
  metadata: Record<string, unknown>;
  emailVerified: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

export interface AuthUserList {
  items: AuthUser[];
  total: number;
  verifiedCount: number;
  limit: number;
  offset: number;
}
