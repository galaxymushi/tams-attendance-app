import path from "path";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL,
  full_name text NOT NULL,
  teacher_id uuid,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  system_id text NOT NULL UNIQUE,
  employee_id text NOT NULL UNIQUE,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  department text NOT NULL,
  subject text NOT NULL,
  employment_status text NOT NULL DEFAULT 'ACTIVE',
  photo_url text,
  qr_token_hash text NOT NULL,
  qr_revoked boolean NOT NULL DEFAULT false,
  qr_version integer NOT NULL DEFAULT 1,
  biometric_descriptor jsonb,
  biometric_consent boolean NOT NULL DEFAULT false,
  biometric_registered_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS teachers_employee_id_unique ON teachers (employee_id);
CREATE UNIQUE INDEX IF NOT EXISTS teachers_system_id_unique ON teachers (system_id);
CREATE INDEX IF NOT EXISTS teachers_qr_hash_idx ON teachers (qr_token_hash);

CREATE TABLE IF NOT EXISTS attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  date date NOT NULL,
  check_in_time timestamptz,
  check_out_time timestamptz,
  status text NOT NULL DEFAULT 'PRESENT',
  identification_method text NOT NULL DEFAULT 'QR',
  verification_status text NOT NULL DEFAULT 'VERIFIED',
  working_duration_minutes integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS attendance_teacher_date_unique ON attendance_records (teacher_id, date);
CREATE INDEX IF NOT EXISTS attendance_date_idx ON attendance_records (date);

CREATE TABLE IF NOT EXISTS leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING',
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS school_settings (
  id integer PRIMARY KEY DEFAULT 1,
  school_name text NOT NULL DEFAULT 'TAMS School',
  logo_url text,
  opening_time text NOT NULL DEFAULT '07:00',
  arrival_deadline text NOT NULL DEFAULT '07:30',
  late_threshold_minutes integer NOT NULL DEFAULT 15,
  closing_time text NOT NULL DEFAULT '16:30',
  grace_period_minutes integer NOT NULL DEFAULT 5,
  working_days jsonb NOT NULL DEFAULT '[1,2,3,4,5]'::jsonb,
  voice_language text NOT NULL DEFAULT 'en',
  voice_volume integer NOT NULL DEFAULT 80,
  station_timeout_seconds integer NOT NULL DEFAULT 6,
  timezone text NOT NULL DEFAULT 'Africa/Dar_es_Salaam',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  teacher_id uuid,
  type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  user_email text,
  action text NOT NULL,
  details text,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);
`;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __tamsPglitePromise?: Promise<PGlite>;
  __tamsDrizzleDb?: NodePgDatabase;
};

async function getEmbeddedPglite(): Promise<PGlite> {
  if (!globalForDb.__tamsPglitePromise) {
    globalForDb.__tamsPglitePromise = (async () => {
      const dataDir = path.join(process.cwd(), ".tams-pgdata");
      const client = new PGlite(dataDir);
      await client.exec(SCHEMA_SQL);
      return client;
    })().catch((err) => {
      globalForDb.__tamsPglitePromise = undefined;
      throw err;
    });
  }
  return globalForDb.__tamsPglitePromise;
}

function createDb(): NodePgDatabase {
  const databaseUrl = process.env.DATABASE_URL;
  const useEmbedded = !databaseUrl || process.env.USE_EMBEDDED_DB === "true";

  if (!useEmbedded && databaseUrl) {
    const pool =
      globalForDb.__arenaNextJsPostgresqlPool ??
      new Pool({ connectionString: databaseUrl, max: 5 });
    if (process.env.NODE_ENV !== "production") {
      globalForDb.__arenaNextJsPostgresqlPool = pool;
    }
    return drizzlePg(pool);
  }

  // Lazy PGlite proxy: opens .tams-pgdata only when a query actually executes,
  // avoiding file-lock collisions during `next build` worker imports.
  const lazyClient = {
    async query(...args: unknown[]) {
      const client = await getEmbeddedPglite();
      return (client.query as (...a: unknown[]) => Promise<unknown>)(...args);
    },
    async exec(sql: string) {
      const client = await getEmbeddedPglite();
      return client.exec(sql);
    },
  };

  return drizzlePglite(lazyClient as unknown as PGlite) as unknown as NodePgDatabase;
}

export const db: NodePgDatabase =
  globalForDb.__tamsDrizzleDb ?? (globalForDb.__tamsDrizzleDb = createDb());
