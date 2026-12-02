import { db } from "@/db";
import { auditLogs, notifications } from "@/db/schema";

export async function audit(userId: string | null, userEmail: string | null, action: string, details: string, ip?: string) {
  try {
    await db.insert(auditLogs).values({ userId, userEmail, action, details, ipAddress: ip || null });
  } catch { /* never break main flow */ }
}

export async function notify(userId: string | null, teacherId: string | null, type: string, title: string, message: string) {
  try {
    await db.insert(notifications).values({ userId, teacherId, type, title, message });
  } catch { /* noop */ }
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
