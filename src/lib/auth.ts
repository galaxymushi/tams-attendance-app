import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

export type Role = "ADMIN" | "HEADTEACHER" | "TEACHER";

export interface SessionUser {
  id: string;
  email: string;
  role: Role;
  fullName: string;
  teacherId: string | null;
}

function secret() {
  const s = process.env.SESSION_SECRET || process.env.AUTH_SECRET || "tams-dev-secret-change-in-production-please-set-SESSION_SECRET";
  return new TextEncoder().encode(s);
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function createSession(u: SessionUser) {
  const token = await new SignJWT({ ...u })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(secret());
  const store = await cookies();
  store.set("tams_session", token, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === "true",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return token;
}

export async function clearSession() {
  const store = await cookies();
  store.delete("tams_session");
}

export async function getSession(): Promise<SessionUser | null> {
  try {
    const store = await cookies();
    const token = store.get("tams_session")?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, secret());
    const email = String(payload.email || "");
    if (!email) return null;
    // verify user still active
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!rows.length || !rows[0].isActive) return null;
    return {
      id: String(payload.id),
      email,
      role: payload.role as Role,
      fullName: String(payload.fullName || rows[0].fullName),
      teacherId: (payload.teacherId as string | null) || rows[0].teacherId || null,
    };
  } catch {
    return null;
  }
}

export function requireRole(u: SessionUser | null, roles: Role[]) {
  if (!u) return false;
  return roles.includes(u.role);
}
