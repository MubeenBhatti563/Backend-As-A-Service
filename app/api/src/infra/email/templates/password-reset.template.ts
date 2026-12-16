import { renderBaseEmailTemplate } from './base.template';
import { EmailTemplateResult } from './verification.template';

export function getPasswordResetEmailTemplate(
  resetLink: string,
  isProjectUser = false,
): EmailTemplateResult {
  const subject = 'Reset your password — DevStack';

  const html = renderBaseEmailTemplate({
    title: 'Reset your password',
    badgeText: 'PASSWORD RESET',
    badgeBg: 'rgba(245, 158, 11, 0.15)',
    badgeColor: '#FBBF24',
    badgeBorder: 'rgba(245, 158, 11, 0.25)',
    heading: 'Reset your password',
    subtitle: isProjectUser
      ? 'We received a request to reset your project account password.'
      : 'We received a request to change your DevStack password.',
    description: isProjectUser
      ? 'To set a new password for your project account, click the button below.'
      : 'A password reset request was initiated for your DevStack account. To set a new secure password, click the button below.',
    actionText: 'Reset Password',
    actionUrl: resetLink,
    expiryText:
      'For security reasons, this link is valid for only <strong>15 minutes</strong>.',
    securityNotice: isProjectUser
      ? 'If you did not request a password reset, you can safely ignore this email. Your password will not change.'
      : 'If you did not request a password reset, no further action is required and your account remains safe. We recommend reviewing your account activity if you suspect unauthorized access.',
  });

  const text = isProjectUser
    ? `Reset your project account password\n\nClick the link below to reset your password (expires in 15 minutes):\n${resetLink}\n\nIf you did not request a password reset, you can safely ignore this email.`
    : `Reset your DevStack password\n\nClick the link below to reset your password (expires in 15 minutes):\n${resetLink}\n\nIf you did not request a password reset, you can safely ignore this email.`;

  return { subject, html, text };
}
