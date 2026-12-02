import { db } from "@/db";
import { teachers, attendanceRecords, schoolSettings, leaveRequests } from "@/db/schema";
import { eq, and, gte, lte } from "drizzle-orm";
import { todayInTz, localTimeHHMM, parseHHMM, weekdayInTz } from "./time";

export async function getSettings() {
  const rows = await db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)).limit(1);
  if (rows.length) return rows[0];
  const [created] = await db.insert(schoolSettings).values({ id: 1 }).returning();
  return created;
}

export function isLate(checkIn: Date, deadline: string, grace: number): boolean {
  const t = localTimeHHMM(checkIn);
  return parseHHMM(t) > parseHHMM(deadline) + grace;
}

export function isEarlyDeparture(checkOut: Date, closing: string, grace: number): boolean {
  const t = localTimeHHMM(checkOut);
  return parseHHMM(t) < parseHHMM(closing) - grace;
}

export type EngineResult =
  | { ok: true; action: "CHECK_IN" | "CHECK_OUT"; teacher: typeof teachers.$inferSelect; record: typeof attendanceRecords.$inferSelect; status: string; late: boolean; earlyDeparture: boolean; workingDurationMinutes: number | null }
  | { ok: false; error: string; code: string };

/** Core attendance engine — atomic-ish via unique constraint + re-read. */
export async function processAttendance(teacherId: string, method: "QR" | "FACE"): Promise<EngineResult> {
  const settings = await getSettings();
  const now = new Date();
  const today = todayInTz(now);
  const wd = weekdayInTz(now);
  const workingDays = (settings.workingDays as number[]) || [1, 2, 3, 4, 5];
  if (!workingDays.includes(wd)) {
    return { ok: false, error: "Today is not a working day according to school settings.", code: "NOT_WORKING_DAY" };
  }
  // on leave?
  const leaves = await db.select().from(leaveRequests).where(and(eq(leaveRequests.teacherId, teacherId), eq(leaveRequests.status, "APPROVED"), lte(leaveRequests.startDate, today), gte(leaveRequests.endDate, today)));
  if (leaves.length) {
    return { ok: false, error: "You are on approved leave today. Attendance cannot be recorded.", code: "ON_LEAVE" };
  }

  const existing = await db.select().from(attendanceRecords).where(and(eq(attendanceRecords.teacherId, teacherId), eq(attendanceRecords.date, today))).limit(1);
  const tRows = await db.select().from(teachers).where(eq(teachers.id, teacherId)).limit(1);
  if (!tRows.length) return { ok: false, error: "Teacher not found.", code: "NOT_FOUND" };
  const teacher = tRows[0];
  if (!teacher.isActive) return { ok: false, error: "Teacher account is inactive.", code: "INACTIVE" };

  if (!existing.length) {
    // CHECK-IN
    const late = isLate(now, settings.arrivalDeadline, settings.gracePeriodMinutes);
    const status = late ? "LATE" : "PRESENT";
    try {
      const [rec] = await db.insert(attendanceRecords).values({
        teacherId, date: today, checkInTime: now, checkOutTime: null, status, identificationMethod: method, verificationStatus: "VERIFIED",
      }).returning();
      return { ok: true, action: "CHECK_IN", teacher, record: rec, status, late, earlyDeparture: false, workingDurationMinutes: null };
    } catch {
      return { ok: false, error: "Duplicate check-in prevented. You already checked in today.", code: "DUPLICATE_CHECKIN" };
    }
  }

  const rec = existing[0];
  if (!rec.checkInTime) {
    return { ok: false, error: "Invalid state: no check-in found. Please contact administration.", code: "NO_CHECKIN" };
  }
  if (rec.checkOutTime) {
    return { ok: false, error: "You have already checked out today. Duplicate check-out prevented.", code: "DUPLICATE_CHECKOUT" };
  }
  // CHECK-OUT
  const duration = Math.max(0, Math.round((now.getTime() - new Date(rec.checkInTime).getTime()) / 60000));
  const early = isEarlyDeparture(now, settings.closingTime, settings.gracePeriodMinutes);
  const newStatus = rec.status === "LATE" ? "LATE" : "CHECKED_OUT";
  const [updated] = await db.update(attendanceRecords).set({
    checkOutTime: now, status: newStatus, identificationMethod: method, verificationStatus: "VERIFIED", workingDurationMinutes: duration, updatedAt: now,
  }).where(eq(attendanceRecords.id, rec.id)).returning();
  return { ok: true, action: "CHECK_OUT", teacher, record: updated, status: newStatus, late: rec.status === "LATE", earlyDeparture: early, workingDurationMinutes: duration };
}

export function cosineDistance(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  if (!denom) return 1;
  return 1 - dot / denom;
}

export const FACE_THRESHOLD = 0.6;
