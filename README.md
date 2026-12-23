# Isuzuma - Digital Exam Practice Platform

A multi-school examination preparation and computer-based testing (CBT) platform for universities (public and private) and secondary schools. Each partner school gets its own students, modules, past papers, staff, exam rules, branding and certificates on one shared platform.

The University of Rwanda (UR) is the first partner school. The seed also creates a demo private university (DPU) and a demo secondary school (DSS).

> **Name:** "Isuzuma" is a placeholder. Set `APP_NAME` (server) and `VITE_APP_NAME` (client) to rename the product. The name appears in the UI, emails, certificates and API docs.

---

## Schools (tenants)

- Every student, module, past paper, exam session and certificate belongs to one school. Every query is scoped to the signed-in user's school; another school's data returns 404.
- Each school sets its own wording (for example "Registration number" / "Year" at a university, "Student code" / "Senior" at a secondary school), levels, student-ID format, logo, colour and exam rules.
- Students choose their school on the sign-in page (remembered on the device). A school's own link is `/login?school=CODE`.
- The **platform super-admin** (`/platform`, signs in at `/staff/login`) registers schools, edits their branding and wording, adds school administrators, and suspends or reactivates schools. Suspending a school blocks its sign-ins and existing sessions immediately.
- School administrators and lecturers only ever see their own school.

---

## Key Features

- **Computer-Based Testing (CBT) Simulator**: Practice under official University examination conditions with server-synchronized timers and anti-tamper safeguards.
- **Autosave Engine**: Real-time background saving of student responses to prevent data loss during network interruptions.
- **Student Verification**: Sign-in checked against each school's student records, with that school's ID format.
- **Past Examination Papers Library**: Module-specific archives categorized by academic year, semester, and department.
- **Live Password Strength Enforcement**: Real-time evaluation enforcing length, uppercase, lowercase, numbers, and special symbols for account protection.
- **Per-school branding**: Each school's logo, colour and name appear on its students' screens and certificates, "powered by" the platform.

---


## Technology Stack

### Frontend (`frontend/`)
- React 19 with TypeScript, Vite, Tailwind CSS v4, React Router v7
- Axios client with Bearer-token interceptors; Lucide icons

### Backend (`backend/`)
- Node.js (ESM), Express 4, MongoDB with Mongoose 8
- JWT (HS256) sessions with single-session lock; staff sign-in uses an emailed 6-digit code
- Server-side grading for choice, true/false and short answers; integrity events; signed readiness credentials
- Optional AI study hints (any OpenAI-compatible API, e.g. Groq)
- Swagger UI at `/api/docs`

In production a single Node service serves both the API (`/api/*`) and the built frontend (`frontend/dist`).

### Main API endpoints

| Area | Endpoints |
| --- | --- |
| Platform (public) | `GET /api/platform`, `GET /api/institutions`, `GET /api/institutions/:code` |
| Student auth | `POST /api/auth/verify` (with `institutionCode`), `GET /api/auth/me`, `POST /api/auth/logout` |
| Staff auth | `POST /api/auth/staff/login`, `POST /api/auth/staff/otp/verify` |
| Courses | `GET /api/courses` |
| Past papers | `GET /api/past-papers`, `GET /api/past-papers/:slug`, `POST /api/past-papers/:slug/start` |
| Exam sessions | `POST /api/exams/start`, `GET /api/exams/active`, `POST /api/exams/:id/begin`, `GET /api/exams/:id`, `GET /api/exams/:id/clock`, `PATCH /api/exams/:id/answer`, `POST /api/exams/:id/integrity`, `POST /api/exams/:id/submit` |
| AI | `GET /api/ai/status`, `POST /api/ai/hint` (practice mode only) |
| Analytics | `GET /api/analytics/overview` |
| Credentials | `GET /api/credentials/eligibility`, `GET /api/credentials/verify/:code` |
| Staff | `GET /api/staff/overview`, `GET /api/staff/students`, `GET /api/staff/students/:registrationNumber`, `GET /api/staff/courses`, `GET /api/staff/integrity?include=active` |
| Staff management | `GET /api/staff/modules`, `GET/POST /api/staff/assessments`, `PATCH/DELETE /api/staff/assessments/:id`, `GET/POST /api/staff/modules/:courseId/questions` (bulk import, all-or-nothing), `PATCH /api/staff/questions/:id` |
| Admin only | `PUT /api/staff/settings` (exam rules; `GET` is open to all staff), `POST /api/staff/students/:reg/unlock`, `POST /api/staff/students/:reg/revoke-sessions` |
| Platform super-admin | `GET /api/platform-admin/overview`, `GET/POST /api/platform-admin/institutions`, `PATCH /api/platform-admin/institutions/:id`, `PUT/DELETE /api/platform-admin/institutions/:id/logo`, `GET/POST /api/platform-admin/institutions/:id/(staff\|admins)` |
| Health | `GET /api/health` |

The full, current list is in Swagger (`/api/docs`).

### Exam flow and security model

1. **Sign-in.** School + student ID + PIN, verified against that school's registry. After 5 wrong PINs the account locks for 15 minutes (HTTP 423), whatever IP the attempts come from. A successful sign-in or password reset clears the counter. Each registration number holds one session at a time.
2. **Registered modules.** `GET /api/courses` returns only the modules of the student's programme and year, each with a practice track (AI hints), a mock and a final simulation. Verified past papers are listed separately.
3. **Start → instructions → begin.** Starting creates the session but **not** the clock. The clock starts on `POST /exams/:id/begin`, after the candidate accepts the rules. Only one exam can be open at a time; a second start returns `409 ACTIVE_SESSION` with the open session's id so the UI can offer to resume it.
4. **Server clock.** The UI shows the server's `remainingSeconds` and re-syncs every 30 s, so device clock changes and refreshes do not matter. Expired sessions are graded by a background sweep even if the browser never returns.
5. **Integrity.** Only `tab_hidden` counts as a strike (repeats within 2 s count once). After `MAX_TAB_SWITCHES` strikes (default 3) the server auto-submits. Focus loss, leaving full screen, copy/paste, screenshot and DevTools keys are logged, not counted. Clients cannot send server-only event types. Staff see live sessions and an event log under **Live Monitoring**.
6. **Review.** Answers, explanations, AI feedback and the per-topic breakdown are only sent after submission.

---

## Project Structure

```
ur-exam-platform/
├── backend/                 # Express + MongoDB API
│   ├── scripts/            # smoke-test.mjs, tenant-test.mjs
│   └── src/
│       ├── config/          # env, database, swagger
│       ├── data/            # seed data (students, courses, past papers, landing)
│       ├── middleware/      # auth, errors, rate limits
│       ├── models/
│       ├── routes/
│       ├── seed/            # seed.js, migrateInstitutions.js
│       ├── services/        # grading, sessions, analytics, credentials, AI
│       └── index.js
├── frontend/                # React + TypeScript SPA
│   └── src/
│       ├── components/  hooks/  pages/  services/  types/
│       └── main.tsx
├── docker-compose.yml       # local MongoDB
├── package.json             # root scripts for both apps
├── render.yaml              # single-service Render deploy
└── .env.example
```

---

## Getting Started

### Prerequisites
- Node.js 18 or newer
- A MongoDB database (local via `docker compose up -d`, or MongoDB Atlas)

### Setup

```bash
git clone https://github.com/etech4life/ur-exam-platform.git
cd ur-exam-platform
npm install            # root tools (concurrently)
npm run install:all    # backend + frontend dependencies
```

Create `backend/.env` from `.env.example` and set at least:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam
JWT_SECRET=change-me
CLIENT_ORIGIN=http://localhost:3000
```

Seed demo data, then start both apps:

```bash
npm run seed
npm run dev
```

- Frontend: `http://localhost:3000` (Vite proxies `/api` to the backend)
- Backend: `http://localhost:5000`, Swagger at `http://localhost:5000/api/docs`

Demo accounts (after seeding). Students choose the school first at `/login`; staff sign in at `/staff/login` and get a 6-digit code by email, or in the backend log when email is not configured.

| School | Account | Password / PIN | Role |
| --- | --- | --- | --- |
| UR | `223452022` | `DemoPass1` | student |
| UR | `223512022` | `2468` | student who can claim the certificate |
| UR | `jean.uwizeyimana@ur.ac.rw` | `StaffPass1` | lecturer (own programme) |
| UR | `aline.kayitesi@ur.ac.rw` | `AdminPass1` | school administrator |
| DPU | `DPU240101` | `DemoPass7` | student |
| DPU | `admin@dpu.example` / `lecturer@dpu.example` | `AdminPass2` / `StaffPass3` | admin / lecturer |
| DSS | `S5-0142` | `DemoPass8` | student |
| DSS | `admin@dss.example` / `teacher@dss.example` | `AdminPass3` / `StaffPass4` | admin / teacher |
| — | `platform.admin@example.org` | `PlatformPass1` | platform super-admin (`/platform`) |

### Upgrading an existing (UR-only) database

Run the migration once. It creates the UR school, links all existing records to it, moves the exam rules, and updates indexes. It deletes nothing and is safe to run again:

```bash
SUPERADMIN_EMAIL=you@example.org SUPERADMIN_PASSWORD='StrongPass1!' npm run migrate:institutions --prefix backend
```

The two `SUPERADMIN_*` variables are optional; set them to create the first platform super-admin.

### Production build

```bash
npm run build   # installs backend + frontend deps and builds frontend/dist
npm start       # serves the API and the SPA from one Node process
```

`render.yaml` deploys exactly this as one Render web service. Set `MONGODB_URI` (and optional AI/email settings) in the Render dashboard.

### Verification

The API smoke test exercises auth, exams, past papers, analytics, credentials and staff endpoints; `tenant-test.mjs` checks school isolation and the platform console. It mutates data, so it only runs against a database whose name contains `test`:

```bash
MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test npm run seed
MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test PORT=5055 npm start
MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test API_URL=http://localhost:5055/api npm run smoke
# restart the server first (sign-in rate limits are in memory), then:
MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test API_URL=http://localhost:5055/api node backend/scripts/tenant-test.mjs
```

---

## Academic Regulations

Practice examinations follow the academic regulations and examination integrity guidelines of each partner school.