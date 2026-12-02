import { db } from "@/db";
import { teachers } from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashToken, parseQrPayload } from "@/lib/qr";
import { processAttendance, cosineDistance, FACE_THRESHOLD, getSettings } from "@/lib/attendance";
import { audit, notify, clientIp } from "@/lib/audit";
import { checkRateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/**
 * Unified identification endpoint for the shared station (no login required —
 * identity is proven by QR secret or face match, never by a browser-supplied ID).
 * Body: { method: "QR", qrText } | { method: "FACE", descriptor: number[128] }
 */
export async function POST(req: Request) {
  const ip = clientIp(req) || "unknown";
  const rl = checkRateLimit(`checkin:${ip}`, 30, 60 * 1000);
  if (!rl.ok) {
    return Response.json(
      { ok: false, error: `Too many verification requests. Please wait ${rl.retryAfterSeconds}s.`, code: "RATE_LIMITED" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }
  const body = await req.json().catch(() => ({}));
  const method = body.method;
  let teacherId: string | null = null;

  if (method === "QR") {
    const raw = parseQrPayload(String(body.qrText || ""));
    if (!raw) return Response.json({ ok: false, error: "Invalid QR code. Please scan your TAMS QR card.", code: "BAD_QR" }, { status: 400 });
    const hash = hashToken(raw);
    const rows = await db.select().from(teachers).where(eq(teachers.qrTokenHash, hash)).limit(1);
    const t = rows[0];
    if (!t) return Response.json({ ok: false, error: "QR code not recognized. It may be revoked or from another system.", code: "QR_UNKNOWN" }, { status: 401 });
    if (t.qrRevoked) return Response.json({ ok: false, error: "This QR code has been revoked. Please get a new one from administration.", code: "QR_REVOKED" }, { status: 401 });
    teacherId = t.id;
  } else if (method === "FACE") {
    const d = body.descriptor;
    if (!Array.isArray(d) || d.length !== 128) return Response.json({ ok: false, error: "Invalid face capture. Please try again.", code: "BAD_FACE" }, { status: 400 });
    const all = await db.select().from(teachers).where(eq(teachers.isActive, true));
    let best: { id: string; dist: number } | null = null;
    for (const t of all) {
      const ref = t.biometricDescriptor as number[] | null;
      if (!ref || ref.length !== 128) continue;
      const dist = cosineDistance(d, ref);
      if (!best || dist < best.dist) best = { id: t.id, dist };
    }
    if (!best || best.dist > FACE_THRESHOLD) {
      return Response.json({ ok: false, error: "Face not recognized. Unknown faces are never accepted. Please use your QR code instead.", code: "FACE_UNKNOWN" }, { status: 401 });
    }
    teacherId = best.id;
  } else {
    return Response.json({ ok: false, error: "Method must be QR or FACE." }, { status: 400 });
  }

  const result = await processAttendance(teacherId, method);
  if (!result.ok) {
    await audit(null, null, "ATTENDANCE_FAILED", `${method} ${result.code}: ${result.error}`, clientIp(req));
    return Response.json({ ok: false, error: result.error, code: result.code }, { status: 400 });
  }

  const settings = await getSettings();
  await audit(null, result.teacher.email, "ATTENDANCE_" + result.action, `${result.teacher.fullName} via ${method} (${result.status})`, clientIp(req));
  if (result.action === "CHECK_IN" && result.late) {
    await notify(null, result.teacher.id, "LATE_ARRIVAL", "Late arrival", `${result.teacher.fullName} checked in late at ${new Date(result.record.checkInTime!).toLocaleTimeString()}.`);
  }
  await notify(null, result.teacher.id, result.action === "CHECK_IN" ? "CHECK_IN" : "CHECK_OUT", result.action === "CHECK_IN" ? "Check-in recorded" : "Check-out recorded", `${result.teacher.fullName} — ${result.action.replace("_", "-")} at ${new Date(result.action === "CHECK_IN" ? result.record.checkInTime! : result.record.checkOutTime!).toLocaleTimeString()}.`);

  return Response.json({
    ok: true,
    action: result.action,
    status: result.status,
    late: result.late,
    earlyDeparture: result.earlyDeparture,
    workingDurationMinutes: result.workingDurationMinutes,
    teacher: { id: result.teacher.id, systemId: result.teacher.systemId, fullName: result.teacher.fullName, photoUrl: result.teacher.photoUrl, department: result.teacher.department },
    record: result.record,
    voiceLanguage: settings.voiceLanguage,
    voiceVolume: settings.voiceVolume,
    stationTimeoutSeconds: settings.stationTimeoutSeconds,
  });
}
