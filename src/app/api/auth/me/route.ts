import { getSession } from "@/lib/auth";
export const dynamic = "force-dynamic";
export async function GET() {
  const u = await getSession();
  if (!u) return Response.json({ error: "Not authenticated" }, { status: 401 });
  return Response.json(u);
}
