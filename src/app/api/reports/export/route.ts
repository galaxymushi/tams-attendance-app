import { db } from "@/db";
import { teachers, attendanceRecords } from "@/db/schema";
import { eq, gte, lte, and } from "drizzle-orm";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = await getSession();
  if (!u || u.role === "TEACHER") return Response.json({ error: "Forbidden" }, { status: 403 });
  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format") || "csv";
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const recs = await db.select().from(attendanceRecords).where(and(gte(attendanceRecords.date, from || "1970-01-01"), lte(attendanceRecords.date, to || "2999-12-31"))).orderBy(attendanceRecords.date);
  const tRows = await db.select().from(teachers).orderBy(teachers.fullName);
  const tMap = new Map(tRows.map((t) => [t.id, t]));
  const rows = recs.map((r) => {
    const t = tMap.get(r.teacherId);
    return { date: r.date, systemId: t?.systemId || "", name: t?.fullName || "", department: t?.department || "", checkIn: r.checkInTime ? new Date(r.checkInTime).toISOString() : "", checkOut: r.checkOutTime ? new Date(r.checkOutTime).toISOString() : "", status: r.status, method: r.identificationMethod, durationMin: r.workingDurationMinutes ?? "" };
  });

  if (format === "csv") {
    const header = "Date,System ID,Name,Department,Check-In,Check-Out,Status,Method,Duration (min)";
    const csv = [header, ...rows.map((r) => [r.date, r.systemId, `"${r.name}"`, `"${r.department}"`, r.checkIn, r.checkOut, r.status, r.method, r.durationMin].join(","))].join("\n");
    return new Response(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="tams-attendance-${from || "all"}.csv"` } });
  }
  if (format === "xlsx") {
    const XLSX = await import("xlsx");
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Attendance");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    return new Response(buf, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="tams-attendance-${from || "all"}.xlsx"` } });
  }
  if (format === "pdf") {
    const { default: jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF({ orientation: "landscape" });
    doc.text(`TAMS Attendance Report (${from || "all"} to ${to || "all"})`, 14, 14);
    autoTable(doc, { startY: 20, head: [["Date", "ID", "Name", "Dept", "Check-In", "Check-Out", "Status", "Method"]], body: rows.map((r) => [r.date, r.systemId, r.name, r.department, r.checkIn.slice(11, 16), r.checkOut.slice(11, 16), r.status, r.method]) });
    const buf = Buffer.from(doc.output("arraybuffer"));
    return new Response(buf, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="tams-attendance-${from || "all"}.pdf"` } });
  }
  return Response.json({ error: "format must be csv|xlsx|pdf" }, { status: 400 });
}
