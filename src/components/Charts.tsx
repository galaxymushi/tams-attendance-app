"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

export function AttendanceBar({
  data,
}: {
  data: { day: string; present: number; late: number; absent: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: -18, bottom: 0 }} barSize={26}>
        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
        <XAxis
          dataKey="day"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: "#64748b", fontWeight: 500 }}
          dy={6}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 12, fill: "#64748b" }}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ fill: "#f1f5f9", radius: 8 }}
          contentStyle={{
            backgroundColor: "#ffffff",
            borderColor: "#e2e8f0",
            borderRadius: "12px",
            boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.12)",
            fontSize: "12px",
            padding: "10px 14px",
          }}
        />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ paddingTop: "12px", fontSize: "12px" }}
        />
        <Bar dataKey="present" stackId="a" fill="#2563eb" name="Present" radius={[0, 0, 0, 0]} />
        <Bar dataKey="late" stackId="a" fill="#f59e0b" name="Late" />
        <Bar dataKey="absent" stackId="a" fill="#f43f5e" name="Absent" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
