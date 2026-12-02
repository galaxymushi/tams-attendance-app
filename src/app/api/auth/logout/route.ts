import { clearSession, getSession } from "@/lib/auth";
import { audit, clientIp } from "@/lib/audit";
import { redirect } from "next/navigation";

export async function POST(req: Request) {
  const u = await getSession();
  if (u) await audit(u.id, u.email, "LOGOUT", "User signed out", clientIp(req));
  await clearSession();
  return redirect("/login");
}
