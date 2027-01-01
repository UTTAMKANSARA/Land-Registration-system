import { env } from '../config/env.js';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  mode: 'smtp' | 'dev_log';
}

export interface EmailSender {
  send(message: EmailMessage): Promise<EmailDeliveryResult>;
}

function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_PORT && env.SMTP_USER && env.SMTP_PASSWORD);
}

/**
 * Reusable email service abstraction.
 * When SMTP is not configured, prints a development-only email preview to the terminal
 * when NODE_ENV !== 'production'. Raw tokens are never exposed in production logs or API responses.
 */
class DefaultEmailService implements EmailSender {
  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    if (isSmtpConfigured()) {
      // SMTP transport adapter point (e.g., Nodemailer / transactional provider).
      // Intentionally not claiming live SMTP delivery until a provider transport is configured and tested.
      throw new Error(
        'SMTP variables are present, but no SMTP transport driver is wired yet. Configure a mail transport before enabling production email delivery.',
      );
    }

    if (env.NODE_ENV !== 'production') {
      console.info(
        `\n[EmailService:dev_preview]\n` +
          `  To:      ${message.to}\n` +
          `  Subject: ${message.subject}\n` +
          `  Body:    ${message.text}\n`,
      );
    }

    return { delivered: false, mode: 'dev_log' };
  }
}

let emailService: EmailSender = new DefaultEmailService();

export function setEmailService(customService: EmailSender): void {
  emailService = customService;
}

export async function sendVerificationEmail(to: string, rawToken: string): Promise<EmailDeliveryResult> {
  const verificationUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/verify-email?token=${encodeURIComponent(rawToken)}`;

  return emailService.send({
    to,
    subject: 'Verify your eLand email address',
    text: `Welcome to eLand. Verify your email using this link: ${verificationUrl}`,
    html: `<p>Welcome to <strong>eLand</strong>.</p><p>Verify your email by clicking <a href="${verificationUrl}">this link</a>.</p>`,
  });
}

export async function sendPasswordResetEmail(to: string, rawToken: string): Promise<EmailDeliveryResult> {
  const resetUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;

  return emailService.send({
    to,
    subject: 'Reset your eLand password',
    text: `Reset your eLand password using this link: ${resetUrl}. If you did not request this, ignore this email.`,
    html: `<p>Reset your <strong>eLand</strong> password using <a href="${resetUrl}">this link</a>.</p><p>If you did not request this, you can safely ignore this email.</p>`,
  });
}
