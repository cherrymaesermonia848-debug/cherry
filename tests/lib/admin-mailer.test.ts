import nodemailer from "nodemailer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendAdminEmailChange, sendAdminInvitation, sendAdminPasswordReset } from "@/lib/admin-mailer";

vi.mock("nodemailer", () => ({
  default: { createTransport: vi.fn() },
}));

const createTransport = vi.mocked(nodemailer.createTransport);

describe("sendAdminInvitation", () => {
  beforeEach(() => {
    createTransport.mockReset();
    vi.stubEnv("SMTP_HOST", "smtp.example.test");
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_USER", "mailer");
    vi.stubEnv("SMTP_PASSWORD", "secret");
    vi.stubEnv("SMTP_FROM", "Pontevedra <admin@example.test>");
    vi.stubEnv("SMTP_SECURE", "false");
    createTransport.mockReturnValue({ sendMail: vi.fn().mockResolvedValue({}) } as never);
  });

  afterEach(() => vi.unstubAllEnvs());

  it("rejects incomplete SMTP configuration before creating a transporter", async () => {
    vi.stubEnv("SMTP_PASSWORD", "");

    await expect(sendAdminInvitation("admin@example.test", null, "https://example.test/invite"))
      .rejects.toThrow("Email delivery is not configured");
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("rejects non-integer or non-positive SMTP ports", async () => {
    vi.stubEnv("SMTP_PORT", "587.5");

    await expect(sendAdminInvitation("admin@example.test", null, "https://example.test/invite"))
      .rejects.toThrow("SMTP_PORT must be a valid port number");
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("rejects SMTP ports above the TCP port range", async () => {
    vi.stubEnv("SMTP_PORT", "65536");

    await expect(sendAdminInvitation("admin@example.test", null, "https://example.test/invite"))
      .rejects.toThrow("SMTP_PORT must be a valid port number");
    expect(createTransport).not.toHaveBeenCalled();
  });

  it("logs only safe transport fields when delivery fails", async () => {
    const sendMail = vi.fn().mockRejectedValue(Object.assign(new Error("password=private token=private"), {
      code: "ETIMEDOUT",
      command: "CONN",
    }));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    createTransport.mockReturnValue({ sendMail } as never);

    await expect(sendAdminInvitation("admin@example.test", null, "https://example.test/invite"))
      .rejects.toThrow("Invitation email could not be delivered");

    expect(log).toHaveBeenCalledWith("Admin invitation SMTP delivery failed", {
      errorType: "Error",
      code: "ETIMEDOUT",
      command: "CONN",
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("private");
    log.mockRestore();
  });

  it("forces secure transport on port 465 and escapes supplied HTML values", async () => {
    vi.stubEnv("SMTP_PORT", "465");
    const sendMail = vi.fn().mockResolvedValue({});
    createTransport.mockReturnValue({ sendMail } as never);

    await sendAdminInvitation("admin@example.test", "<Admin & Co>", "https://example.test/?a=1&b=2");

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ port: 465, secure: true }));
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: "admin@example.test",
      html: expect.stringContaining("&lt;Admin &amp; Co&gt;"),
    }));
    expect(sendMail.mock.calls[0][0].html).toContain("https://example.test/?a=1&amp;b=2");
  });

  it("requires STARTTLS on port 587", async () => {
    vi.stubEnv("SMTP_PORT", "587");
    vi.stubEnv("SMTP_SECURE", "false");

    await sendAdminInvitation("admin@example.test", null, "https://example.test/invite");

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ port: 587, secure: false, requireTLS: true }));
  });

  it("sends password recovery links through the configured server mailer", async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    createTransport.mockReturnValue({ sendMail } as never);
    await sendAdminPasswordReset("admin@example.test", "https://example.test/reset?token=secret-token");
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: "admin@example.test",
      subject: expect.stringContaining("Reset your"),
      text: expect.stringContaining("https://example.test/reset?token=secret-token"),
    }));
  });

  it("sends email-change links through the configured server mailer", async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    createTransport.mockReturnValue({ sendMail } as never);
    await sendAdminEmailChange("new-admin@example.test", "https://example.test/confirm?token=secret-token");
    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      to: "new-admin@example.test",
      subject: expect.stringContaining("Confirm your"),
      text: expect.stringContaining("https://example.test/confirm?token=secret-token"),
    }));
  });

  it("includes a generic greeting when no name is provided", async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    createTransport.mockReturnValue({ sendMail } as never);

    await sendAdminInvitation("admin@example.test", null, "https://example.test/invite");

    expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
      text: expect.stringContaining("Hello,"),
      html: expect.stringContaining("<p>Hello,</p>"),
    }));
  });
});
