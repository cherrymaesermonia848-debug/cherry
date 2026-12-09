import nodemailer from "nodemailer";

export async function sendAdminInvitation(email: string, name: string | null, invitationUrl: string) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM) {
    throw new Error("Email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM.");
  }
  const port = Number(SMTP_PORT);
  if (!Number.isInteger(port) || port <= 0) throw new Error("SMTP_PORT must be a valid port number.");
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  });
  await transporter.sendMail({
    from: SMTP_FROM,
    to: email,
    subject: "Invitation to Tourism SmartHeritage Pontevedra Admin",
    text: `${name ? `Hello ${name},` : "Hello,"}\n\nYou have been invited to join the Tourism SmartHeritage Pontevedra admin dashboard. This invitation expires in 48 hours. Set up your account here:\n${invitationUrl}\n\nIf you did not expect this invitation, you can ignore this email.`,
    html: `<p>${name ? `Hello ${escapeHtml(name)},` : "Hello,"}</p><p>You have been invited to join the Tourism SmartHeritage Pontevedra admin dashboard. This invitation expires in 48 hours.</p><p><a href="${escapeHtml(invitationUrl)}">Set up your admin account</a></p><p>If you did not expect this invitation, you can ignore this email.</p>`,
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
}
