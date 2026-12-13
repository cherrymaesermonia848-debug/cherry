import { createHash } from "node:crypto";
import { supabaseServer } from "@/lib";
import type { AdminSession } from "@/lib/admin-session";

type AdminActivityInput = {
  actor: AdminSession;
  activityType: string;
  description: string;
  targetUserId?: string | null;
  targetEmail?: string | null;
  notifyMainAdmin?: boolean;
};

export async function recordAdminActivity(input: AdminActivityInput) {
  try {
    const { error } = await supabaseServer.from("admin_activity_log").insert({
    actor_user_id: input.actor.user_id,
    actor_email: input.actor.email,
    target_user_id: input.targetUserId ?? null,
    target_email: input.targetEmail ?? null,
    activity_type: input.activityType,
    description: input.description,
    });
    if (error) {
      console.error("Admin activity record failed", { code: error.code || "unknown" });
      return;
    }

  if (input.notifyMainAdmin) {
    const { error: notificationError } = await supabaseServer.from("admin_notifications").insert({
      notification_type: input.activityType,
      title: input.activityType.replaceAll("_", " "),
      message: input.description,
      target_email: input.targetEmail ?? null,
    });
      if (notificationError) console.error("Admin notification record failed", { code: notificationError.code || "unknown" });
    }
  } catch {
    console.error("Admin activity record failed", { code: "unknown" });
  }
}

export async function recordAdminLogin(input: {
  email: string;
  eventType: "login_success" | "login_failed" | "logout";
  userId?: string | null;
  userAgent?: string | null;
}) {
  const normalizedEmail = input.email.trim().toLowerCase().slice(0, 320);
  try {
    const { error } = await supabaseServer.from("admin_login_history").insert({
      email: normalizedEmail,
      user_id: input.userId ?? null,
      event_type: input.eventType,
      user_agent: input.userAgent?.slice(0, 500) ?? null,
    });
    if (error) console.error("Admin login history record failed", { code: error.code || "unknown" });
    if (!error && input.eventType === "login_failed" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) await maybeNotifyRepeatedFailures(normalizedEmail);
  } catch {
    console.error("Admin login history record failed", { code: "unknown" });
  }
}

async function maybeNotifyRepeatedFailures(email: string) {
  const { data: profile } = await supabaseServer.from("admin_profiles").select("user_id").ilike("email", email).maybeSingle();
  if (!profile) return;
  const bucket = Math.floor(Date.now() / (15 * 60 * 1000));
  const since = new Date(bucket * 15 * 60 * 1000).toISOString();
  const { count, error: countError } = await supabaseServer.from("admin_login_history")
    .select("id", { count: "exact", head: true })
    .eq("email", email)
    .eq("event_type", "login_failed")
    .gte("created_at", since);
  if (countError || (count ?? 0) < 5) return;
  const { data: existing } = await supabaseServer.from("admin_notifications").select("id")
    .eq("notification_type", "repeated_failed_logins")
    .ilike("target_email", email)
    .gte("created_at", since)
    .maybeSingle();
  if (existing) return;
  const description = `Repeated failed login attempts detected for ${email} in the last 15 minutes.`;
  const dedupeKey = createHash("sha256").update(`${email}:${bucket}`).digest("hex");
  const { error: activityError } = await supabaseServer.from("admin_activity_log").insert({
    actor_user_id: null,
    actor_email: "system",
    target_user_id: profile.user_id,
    target_email: email,
    activity_type: "repeated_failed_logins",
    description,
    dedupe_key: dedupeKey,
  });
  if (activityError && activityError.code !== "23505") console.error("Security activity record failed", { code: activityError.code || "unknown" });
  const { error: notificationError } = await supabaseServer.from("admin_notifications").insert({
    notification_type: "repeated_failed_logins",
    title: "Repeated failed administrator logins",
    message: description,
    target_email: email,
    dedupe_key: dedupeKey,
  });
  if (notificationError && notificationError.code !== "23505") console.error("Security notification record failed", { code: notificationError.code || "unknown" });
}

export async function recordSystemAdminActivity(input: {
  activityType: string;
  description: string;
  targetUserId?: string | null;
  targetEmail?: string | null;
}) {
  try {
    const { error } = await supabaseServer.from("admin_activity_log").insert({
      actor_user_id: null,
      actor_email: "system",
      target_user_id: input.targetUserId ?? null,
      target_email: input.targetEmail ?? null,
      activity_type: input.activityType,
      description: input.description,
    });
    if (error) {
      console.error("Admin system activity record failed", { code: error.code || "unknown" });
      return;
    }
    const { error: notificationError } = await supabaseServer.from("admin_notifications").insert({
      notification_type: input.activityType,
      title: input.activityType.replaceAll("_", " "),
      message: input.description,
      target_email: input.targetEmail ?? null,
    });
    if (notificationError) console.error("Admin notification record failed", { code: notificationError.code || "unknown" });
  } catch {
    console.error("Admin system activity record failed", { code: "unknown" });
  }
}
