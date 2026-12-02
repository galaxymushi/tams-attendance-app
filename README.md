# TAMS — Teacher Attendance Management System

Production-ready digital attendance platform for schools. Teachers identify at a shared station with a personal QR card or face recognition; the server verifies identity, records check-in/check-out, announces the teacher by voice (English/Kiswahili), and powers admin/headteacher dashboards, reports and a teacher portal.

## Stack (this build)
- **Frontend:** Next.js (App Router) + React + TypeScript + Tailwind CSS + Lucide icons + Recharts
- **Backend:** Next.js API routes (Node.js) + Drizzle ORM
- **Database:** PostgreSQL (local `app_db` in sandbox; any Postgres in production)
- **Auth:** bcrypt password hashing + signed JWT session cookie (`jose`), role-based access (ADMIN / HEADTEACHER / TEACHER) enforced server-side
- **Camera:** Browser MediaDevices API
- **QR:** `qrcode` (generation) + `jsqr` (scanning). Tokens are 32-byte random secrets; only SHA-256 hashes are stored. QR payload `TAMS-V1:<token>` exposes no personal data. Revocable / regeneratable.
- **Facial verification:** `face-api.js` (TinyFaceDetector + 68-point landmarks + FaceRecognitionNet, models from CDN). Registration captures a 128-float descriptor after quality + liveness checks (nose micro-movement across frames defeats static photos). Verification sends a transient descriptor to the server, which cosine-matches against stored references (threshold 0.6) and rejects unknown faces. Raw photos are never stored; templates never leave the server except transiently during matching. Consent, deletion and revocation are built in. QR remains the fallback.
- **Voice:** Web Speech API (`speechSynthesis`), English + Kiswahili, volume configurable.
- **Reports:** CSV (native), Excel (`xlsx`), PDF (`jspdf` + `jspdf-autotable`).
- **Timezone:** All attendance dates/times use `Africa/Dar_es_Salaam`.

> Note on the original Firebase brief: this sandbox provides PostgreSQL via Drizzle, so the same domain model (schools/users/teachers/biometricReferences/qrCredentials/attendanceRecords/leaveRequests/schoolSettings/notifications/auditLogs) is implemented as Postgres tables with identical server-side rules. The API contract and security model are unchanged.

## Environment
```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
SESSION_SECRET=<long-random-secret>   # required in production
```
`SESSION_SECRET` signs session JWTs. Generate with `openssl rand -hex 32`.

## Setup
```bash
npm install
npx drizzle-kit push          # create tables
# seed demo accounts + teachers + 14 days of real attendance history:
curl -X POST http://localhost:3000/api/seed
npm run dev                    # http://localhost:3000
```

### Demo accounts (change after first login)
| Role | Email | Password |
|---|---|---|
| Admin | admin@tams.school | Admin123! |
| Headteacher | head@tams.school | Head123! |
| Teacher | amina.juma@tams.school | EMP-001123 |

Other demo teachers: `baraka.mushi@`, `zawadi.kimaro@`, `juma.said@`, `neema.lyimo@`, `peter.mwangi@` (all `@tams.school`, password `EMP-00X123`).

## Workflows
1. **Register teacher (Admin):** Teachers → Add Teacher → fill details (duplicate employee ID is rejected) → account + QR created → optionally obtain consent and register face (webcam, liveness) → print/download QR card.
2. **Attendance station:** Open `/station` on the shared computer → Scan QR (camera + frame) or Face Recognition (oval guide, move slightly) → server verifies → name + photo shown, voice announcement, auto-reset after configurable timeout.
3. **Attendance engine:** First scan = check-in (late if after deadline+grace), second = check-out (duration calculated). Duplicates, check-out without check-in, non-working days and approved-leave days are rejected server-side. Every event is audit-logged.
4. **Dashboards:** `/dashboard` (stats, weekly chart, today table, activity), `/attendance` (filters), `/reports` (daily/weekly/monthly + CSV/XLSX/PDF export), `/settings` (school name, times, grace, working days, voice language/volume, station timeout), `/leave` (approve/reject), `/notifications`, `/audit`.
5. **Teacher portal:** `/portal` — personal history, stats, QR regenerate/print, leave requests. Teachers cannot edit timestamps or approve leave (enforced in API).

## Security
- Passwords bcrypt-hashed; sessions httpOnly JWT (12h); RBAC checked in every API route.
- QR secrets hashed (SHA-256); raw token returned once at generation.
- Biometric descriptors stored server-side only; matching server-side; unknown faces rejected; liveness required; deletion/revocation supported.
- Input validation, audit log for logins/attendance/QR/biometric/settings/leave, rate-limit-ready (add reverse-proxy limits in production).
- Tanzanian Personal Data Protection: collect biometric consent explicitly, minimise stored data (descriptor only, no photos), support withdrawal/deletion, restrict access by role.

## Facial provider configuration
No API key needed — models load from `https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights` in the browser. For offline/air-gapped deployment, self-host the `tiny_face_detector`, `face_landmark_68`, `face_recognition` weights and update `MODEL_URL` in `src/lib/face.ts`. If models cannot load, the UI reports the error and directs teachers to QR — it never fakes a match.

## Deployment
- **Frontend/backend:** `npm run build && npm start` (or Vercel with `DATABASE_URL` + `SESSION_SECRET` set; ensure the Postgres DB is reachable).
- **Database:** `npx drizzle-kit push` against the production `DATABASE_URL`, then seed once via `POST /api/seed` (or create the first admin manually) and rotate passwords.
- **HTTPS required** for camera access (MediaDevices). Test camera permissions on the station device.

## Testing checklist
- Duplicate employee ID → 409; revoked QR → rejected; unknown face → rejected; static photo → liveness fails; double check-in → rejected; check-out without check-in → rejected; late calculation vs deadline+grace; role checks (teacher cannot access admin APIs); camera denied → clear error; offline → network error message, no fake success.
