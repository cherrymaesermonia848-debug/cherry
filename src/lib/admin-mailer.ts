import nodemailer from "nodemailer";

export class AdminInvitationEmailError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "AdminInvitationEmailError";
  }
}

export async function sendAdminInvitation(email: string, name: string | null, invitationUrl: string) {
  const transporter = getTransporter();
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: email,
      subject: "Invitation to Tourism SmartHeritage Pontevedra Admin",
      text: `${name ? `Hello ${name},` : "Hello,"}\n\nYou have been invited to join the Tourism SmartHeritage Pontevedra admin dashboard. This invitation expires in 48 hours. Set up your account here:\n${invitationUrl}\n\nIf you did not expect this invitation, you can ignore this email.`,
      html: `<p>${name ? `Hello ${escapeHtml(name)},` : "Hello,"}</p><p>You have been invited to join the Tourism SmartHeritage Pontevedra admin dashboard. This invitation expires in 48 hours.</p><p><a href="${escapeHtml(invitationUrl)}">Set up your admin account</a></p><p>If you did not expect this invitation, you can ignore this email.</p>`,
    });
  } catch (error) {
    logDeliveryFailure(error, "Admin invitation SMTP delivery failed");
    throw new AdminInvitationEmailError("Invitation email could not be delivered. Check the SMTP settings and server logs.", { cause: error });
  }
}

export async function sendAdminPasswordReset(email: string, resetUrl: string) {
  const transporter = getTransporter();
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: email,
      subject: "Reset your Tourism SmartHeritage Pontevedra admin password",
      text: `A password reset was requested for your administrator account. This link expires in 30 minutes. Reset your password here:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
      html: `<p>A password reset was requested for your administrator account. This link expires in 30 minutes.</p><p><a href="${escapeHtml(resetUrl)}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`,
    });
  } catch (error) {
    logDeliveryFailure(error, "Admin password reset SMTP delivery failed");
    throw new AdminInvitationEmailError("Password reset email could not be delivered.", { cause: error });
  }
}

export async function sendAdminEmailChange(email: string, confirmationUrl: string) {
  const transporter = getTransporter();
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: email,
      subject: "Confirm your Tourism SmartHeritage Pontevedra admin email",
      text: `A Main Admin requested this email address for your administrator account. Confirm the change within 30 minutes:\n${confirmationUrl}\n\nIf you did not expect this request, you can ignore this email.`,
      html: `<p>A Main Admin requested this email address for your administrator account. Confirm the change within 30 minutes.</p><p><a href="${escapeHtml(confirmationUrl)}">Confirm email address</a></p><p>If you did not expect this request, you can ignore this email.</p>`,
    });
  } catch (error) {
    logDeliveryFailure(error, "Admin email change SMTP delivery failed");
    throw new AdminInvitationEmailError("Email confirmation could not be delivered.", { cause: error });
  }
}

function getTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    throw new Error("Email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM.");
  }
  const port = Number(SMTP_PORT);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error("SMTP_PORT must be a valid port number.");
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    ...(port === 587 ? { requireTLS: true } : {}),
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });
}

function logDeliveryFailure(error: unknown, message: string) {
  console.error(message, safeSmtpErrorDetails(error));
}

function safeSmtpErrorDetails(error: unknown) {
  if (!error || typeof error !== "object") return { errorType: "UnknownError" };
  const smtpError = error as { name?: unknown; code?: unknown; command?: unknown; responseCode?: unknown; syscall?: unknown };
  return {
    errorType: typeof smtpError.name === "string" ? smtpError.name : "Error",
    ...(typeof smtpError.code === "string" ? { code: smtpError.code } : {}),
    ...(typeof smtpError.command === "string" ? { command: smtpError.command } : {}),
    ...(typeof smtpError.responseCode === "number" ? { responseCode: smtpError.responseCode } : {}),
    ...(typeof smtpError.syscall === "string" ? { syscall: smtpError.syscall } : {}),
  };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
}
