export interface SendVerificationEmailPayload {
  email: string;
  token: string;
  projectId?: string;
}

export interface SendPasswordResetEmailPayload {
  email: string;
  token: string;
  projectId?: string;
}

export interface SendAccountDeletedEmailPayload {
  email: string;
}
