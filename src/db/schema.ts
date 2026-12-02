import { pgTable, uuid, text, boolean, integer, timestamp, date, jsonb, uniqueIndex, index } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(), // ADMIN | HEADTEACHER | TEACHER
  fullName: text("full_name").notNull(),
  teacherId: uuid("teacher_id"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const teachers = pgTable("teachers", {
  id: uuid("id").primaryKey().defaultRandom(),
  systemId: text("system_id").notNull().unique(), // TCH-0001
  employeeId: text("employee_id").notNull().unique(),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  department: text("department").notNull(),
  subject: text("subject").notNull(),
  employmentStatus: text("employment_status").notNull().default("ACTIVE"), // ACTIVE | ON_LEAVE | TERMINATED
  photoUrl: text("photo_url"), // data URL or URL
  qrTokenHash: text("qr_token_hash").notNull(),
  qrRevoked: boolean("qr_revoked").notNull().default(false),
  qrVersion: integer("qr_version").notNull().default(1),
  biometricDescriptor: jsonb("biometric_descriptor"), // number[128]
  biometricConsent: boolean("biometric_consent").notNull().default(false),
  biometricRegisteredAt: timestamp("biometric_registered_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("teachers_qr_hash_idx").on(t.qrTokenHash),
]);

export const attendanceRecords = pgTable("attendance_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  teacherId: uuid("teacher_id").notNull().references(() => teachers.id, { onDelete: "cascade" }),
  date: date("date").notNull(), // YYYY-MM-DD in Africa/Dar_es_Salaam
  checkInTime: timestamp("check_in_time", { withTimezone: true }),
  checkOutTime: timestamp("check_out_time", { withTimezone: true }),
  status: text("status").notNull().default("PRESENT"), // PRESENT | LATE | CHECKED_OUT | INCOMPLETE
  identificationMethod: text("identification_method").notNull().default("QR"), // QR | FACE
  verificationStatus: text("verification_status").notNull().default("VERIFIED"),
  workingDurationMinutes: integer("working_duration_minutes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("attendance_teacher_date_unique").on(t.teacherId, t.date),
  index("attendance_date_idx").on(t.date),
]);

export const leaveRequests = pgTable("leave_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  teacherId: uuid("teacher_id").notNull().references(() => teachers.id, { onDelete: "cascade" }),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("PENDING"), // PENDING | APPROVED | REJECTED
  reviewedBy: uuid("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const schoolSettings = pgTable("school_settings", {
  id: integer("id").primaryKey().default(1),
  schoolName: text("school_name").notNull().default("TAMS School"),
  logoUrl: text("logo_url"),
  openingTime: text("opening_time").notNull().default("07:00"),
  arrivalDeadline: text("arrival_deadline").notNull().default("07:30"),
  lateThresholdMinutes: integer("late_threshold_minutes").notNull().default(15),
  closingTime: text("closing_time").notNull().default("16:30"),
  gracePeriodMinutes: integer("grace_period_minutes").notNull().default(5),
  workingDays: jsonb("working_days").notNull().default([1, 2, 3, 4, 5]), // 0=Sun..6=Sat
  voiceLanguage: text("voice_language").notNull().default("en"), // en | sw
  voiceVolume: integer("voice_volume").notNull().default(80), // 0-100
  stationTimeoutSeconds: integer("station_timeout_seconds").notNull().default(6),
  timezone: text("timezone").notNull().default("Africa/Dar_es_Salaam"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id"),
  teacherId: uuid("teacher_id"),
  type: text("type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id"),
  userEmail: text("user_email"),
  action: text("action").notNull(),
  details: text("details"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
export type Teacher = typeof teachers.$inferSelect;
export type AttendanceRecord = typeof attendanceRecords.$inferSelect;
export type LeaveRequest = typeof leaveRequests.$inferSelect;
export type SchoolSettings = typeof schoolSettings.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
