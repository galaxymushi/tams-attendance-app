import { db } from "@/db";
import { users, teachers, attendanceRecords, schoolSettings } from "@/db/schema";
import { and, eq, sql } from "drizzle-orm";
import { getSession, hashPassword } from "@/lib/auth";
import { generateRawToken, hashToken } from "@/lib/qr";
import { todayInTz, addDays } from "@/lib/time";

export const dynamic = "force-dynamic";

/** Bootstrap endpoint: allowed unauthenticated only on an empty database, otherwise Admin only. */
export async function POST() {
  try {
    const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
    if (count > 0) {
      const u = await getSession();
      if (!u || u.role !== "ADMIN") {
        return Response.json({ ok: false, error: "Forbidden: Admin sign-in required." }, { status: 403 });
      }
    }
    await db
      .insert(schoolSettings)
      .values({ id: 1, schoolName: "TAMS Demonstration School", arrivalDeadline: "07:30", closingTime: "16:30" })
      .onConflictDoNothing();

    const adminEmail = "admin@tams.school";
    const existing = await db.select().from(users).where(eq(users.email, adminEmail)).limit(1);
    if (!existing.length) {
      await db.insert(users).values({
        email: adminEmail,
        passwordHash: await hashPassword("Admin123!"),
        role: "ADMIN",
        fullName: "System Administrator",
      });
    }
    const headEmail = "head@tams.school";
    const existingHead = await db.select().from(users).where(eq(users.email, headEmail)).limit(1);
    if (!existingHead.length) {
      await db.insert(users).values({
        email: headEmail,
        passwordHash: await hashPassword("Head123!"),
        role: "HEADTEACHER",
        fullName: "Head Teacher",
      });
    }

    const demo = [
      { employeeId: "EMP-001", fullName: "Amina Juma", phone: "+255712345001", email: "amina.juma@tams.school", department: "Mathematics", subject: "Mathematics" },
      { employeeId: "EMP-002", fullName: "Baraka Mushi", phone: "+255712345002", email: "baraka.mushi@tams.school", department: "Science", subject: "Physics" },
      { employeeId: "EMP-003", fullName: "Zawadi Kimaro", phone: "+255712345003", email: "zawadi.kimaro@tams.school", department: "Languages", subject: "English" },
      { employeeId: "EMP-004", fullName: "Juma Said", phone: "+255712345004", email: "juma.said@tams.school", department: "Humanities", subject: "History" },
      { employeeId: "EMP-005", fullName: "Neema Lyimo", phone: "+255712345005", email: "neema.lyimo@tams.school", department: "Mathematics", subject: "Mathematics" },
      { employeeId: "EMP-006", fullName: "Peter Mwangi", phone: "+255712345006", email: "peter.mwangi@tams.school", department: "Science", subject: "Chemistry" },
    ];

    const createdTeachers = [];
    for (const d of demo) {
      const dup = await db.select().from(teachers).where(eq(teachers.employeeId, d.employeeId)).limit(1);
      if (dup.length) {
        createdTeachers.push(dup[0]);
        continue;
      }
      const all = await db.select({ systemId: teachers.systemId }).from(teachers);
      const n = all.length + 1;
      const systemId = `TCH-${String(n).padStart(4, "0")}`;
      const raw = generateRawToken();
      const [t] = await db.insert(teachers).values({ ...d, systemId, qrTokenHash: hashToken(raw) }).returning();
      const uDup = await db.select().from(users).where(eq(users.email, d.email)).limit(1);
      if (!uDup.length) {
        await db.insert(users).values({
          email: d.email,
          passwordHash: await hashPassword(`${d.employeeId}123`),
          role: "TEACHER",
          fullName: d.fullName,
          teacherId: t.id,
        });
      }
      createdTeachers.push(t);
    }

    // Real attendance history for the past 14 days (working days only)
    const today = todayInTz();
    let seeded = 0;
    for (let i = 13; i >= 0; i--) {
      const date = addDays(today, -i);
      const [y, m, dd] = date.split("-").map(Number);
      const wd = new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
      if (wd === 0 || wd === 6) continue;
      for (const t of createdTeachers) {
        const dup = await db
          .select({ id: attendanceRecords.id })
          .from(attendanceRecords)
          .where(and(eq(attendanceRecords.teacherId, t.id), eq(attendanceRecords.date, date)))
          .limit(1);
        if (dup.length) continue;
        // Deterministic pseudo-random: ~85% present, ~10% late, ~5% absent
        const seed = (t.employeeId.charCodeAt(4) + i * 7) % 20;
        if (seed === 19) continue; // absent
        const late = seed >= 17;
        const inH = 7;
        const inM = late ? 45 : 10 + (seed % 10);
        const checkIn = new Date(`${date}T${String(inH).padStart(2, "0")}:${String(inM).padStart(2, "0")}:00+03:00`);
        const checkedOut = i !== 0; // today: still on duty
        const checkOut = checkedOut ? new Date(`${date}T16:35:00+03:00`) : null;
        const duration = checkedOut ? 8 * 60 + 25 : null;
        await db
          .insert(attendanceRecords)
          .values({
            teacherId: t.id,
            date,
            checkInTime: checkIn,
            checkOutTime: checkOut,
            status: late ? "LATE" : checkedOut ? "CHECKED_OUT" : "PRESENT",
            identificationMethod: seed % 2 ? "QR" : "FACE",
            verificationStatus: "VERIFIED",
            workingDurationMinutes: duration,
          })
          .onConflictDoNothing();
        seeded++;
      }
    }

    return Response.json({
      ok: true,
      admin: adminEmail,
      adminPassword: "Admin123!",
      head: headEmail,
      headPassword: "Head123!",
      teachers: createdTeachers.length,
      attendanceSeeded: seeded,
      note: "Demo teacher logins: email + EMP-00X123 (e.g. amina.juma@tams.school / EMP-001123). Change all passwords after first login.",
    });
  } catch (err) {
    console.error("Seed error:", err);
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to seed demo data." },
      { status: 500 }
    );
  }
}
