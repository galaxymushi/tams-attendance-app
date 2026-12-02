import { db } from "@/db";
import { schoolSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/attendance";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getSettings();
  return Response.json(s);
}

export async function PUT(req: Request) {
  const u = await getSession();
  if (!u || u.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const allowed = ["schoolName", "logoUrl", "openingTime", "arrivalDeadline", "lateThresholdMinutes", "closingTime", "gracePeriodMinutes", "workingDays", "voiceLanguage", "voiceVolume", "stationTimeoutSeconds"];
  const patch: Record<string, unknown> = {};
  for (const k of allowed) if (body[k] !== undefined) patch[k] = body[k];
  if (patch.voiceLanguage && !["en", "sw"].includes(String(patch.voiceLanguage))) return Response.json({ error: "Voice language must be en or sw" }, { status: 400 });
  if (patch.voiceVolume !== undefined && (Number(patch.voiceVolume) < 0 || Number(patch.voiceVolume) > 100)) return Response.json({ error: "Volume 0-100" }, { status: 400 });
  const [updated] = await db.update(schoolSettings).set({ ...patch, updatedAt: new Date() }).where(eq(schoolSettings.id, 1)).returning();
  await audit(u.id, u.email, "SETTINGS_UPDATED", `Updated: ${Object.keys(patch).join(", ")}`, clientIp(req));
  return Response.json(updated);
}
