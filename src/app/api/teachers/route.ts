import { db } from "@/db";
import { teachers, users } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getSession, hashPassword } from "@/lib/auth";
import { generateRawToken, hashToken, qrDataUrl } from "@/lib/qr";
import { audit, clientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

async function nextSystemId(): Promise<string> {
  const rows = await db.select({ systemId: teachers.systemId }).from(teachers).orderBy(desc(teachers.systemId)).limit(1);
  let n = 1;
  if (rows.length) {
    const m = rows[0].systemId.match(/TCH-(\d+)/);
    if (m) n = parseInt(m[1], 10) + 1;
  }
  return `TCH-${String(n).padStart(4, "0")}`;
}

export async function GET(req: Request) {
  const u = await getSession();
  if (!u) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").toLowerCase();
  const dept = searchParams.get("department") || "";
  let rows = await db.select().from(teachers).orderBy(teachers.fullName);
  if (u.role === "TEACHER") rows = rows.filter((t) => t.id === u.teacherId);
  if (q) rows = rows.filter((t) => t.fullName.toLowerCase().includes(q) || t.employeeId.toLowerCase().includes(q) || t.systemId.toLowerCase().includes(q));
  if (dept) rows = rows.filter((t) => t.department === dept);
  // Never expose biometric descriptors or token hashes
  const safe = rows.map(({ biometricDescriptor, qrTokenHash, ...rest }) => ({ ...rest, hasBiometric: !!biometricDescriptor }));
  return Response.json(safe);
}

export async function POST(req: Request) {
  const u = await getSession();
  if (!u || u.role !== "ADMIN") return Response.json({ error: "Admin only" }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const { fullName, employeeId, phone, email, department, subject, employmentStatus, photoUrl, password } = body;
  if (!fullName || !employeeId || !phone || !email || !department || !subject) {
    return Response.json({ error: "Full name, employee ID, phone, email, department and subject are required." }, { status: 400 });
  }
  const dup = await db.select().from(teachers).where(eq(teachers.employeeId, String(employeeId).trim())).limit(1);
  if (dup.length) return Response.json({ error: "Duplicate employee ID. A teacher with this ID already exists." }, { status: 409 });
  const emailDup = await db.select().from(teachers).where(eq(teachers.email, String(email).toLowerCase().trim())).limit(1);
  if (emailDup.length) return Response.json({ error: "A teacher with this email already exists." }, { status: 409 });

  const raw = generateRawToken();
  const systemId = await nextSystemId();
  const [t] = await db.insert(teachers).values({
    systemId, employeeId: String(employeeId).trim(), fullName: String(fullName).trim(), phone: String(phone).trim(),
    email: String(email).toLowerCase().trim(), department: String(department).trim(), subject: String(subject).trim(),
    employmentStatus: employmentStatus || "ACTIVE", photoUrl: photoUrl || null, qrTokenHash: hashToken(raw),
  }).returning();

  // Create login account
  const pw = password || `${String(employeeId).trim()}123`;
  const existingUser = await db.select().from(users).where(eq(users.email, t.email)).limit(1);
  if (!existingUser.length) {
    await db.insert(users).values({ email: t.email, passwordHash: await hashPassword(pw), role: "TEACHER", fullName: t.fullName, teacherId: t.id });
  } else {
    await db.update(users).set({ teacherId: t.id, fullName: t.fullName }).where(eq(users.email, t.email));
  }

  await audit(u.id, u.email, "TEACHER_CREATED", `Created ${t.fullName} (${t.systemId})`, clientIp(req));
  const qr = await qrDataUrl(raw);
  return Response.json({ teacher: { ...t, qrTokenHash: undefined, biometricDescriptor: undefined, hasBiometric: false }, rawToken: raw, qrDataUrl: qr, defaultPassword: pw }, { status: 201 });
}
