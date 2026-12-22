# University of Rwanda - Digital Exam Practice Platform

A digital examination preparation and computer-based testing (CBT) platform for students across all colleges of the University of Rwanda (UR).

The platform allows undergraduate and postgraduate students to practice with authentic module examinations, timed CBT simulators, and verified past papers under real examination conditions.

---

## Colleges Supported

- College of Science and Technology (CST)
- College of Business and Economics (CBE)
- College of Medicine and Health Sciences (CMHS)
- College of Agriculture, Animal Sciences and Veterinary Medicine (CAVM)
- College of Education (CE)
- College of Arts and Social Sciences (CASS)

---

## Key Features

- **Computer-Based Testing (CBT) Simulator**: Practice under official University examination conditions with server-synchronized timers and anti-tamper safeguards.
- **Autosave Engine**: Real-time background saving of student responses to prevent data loss during network interruptions.
- **Student Verification**: Authentication linked with University student records via 9-digit registration numbers.
- **Past Examination Papers Library**: Module-specific archives categorized by academic year, semester, and department.
- **Live Password Strength Enforcement**: Real-time evaluation enforcing length, uppercase, lowercase, numbers, and special symbols for account protection.
- **Institutional Design System**: Strict adherence to official University of Rwanda brand guidelines (University Blue, Navy, Black, and White).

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
| Student auth | `POST /api/auth/verify`, `GET /api/auth/me`, `POST /api/auth/logout` |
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
| Health | `GET /api/health` |

The full, current list is in Swagger (`/api/docs`).

### Exam flow and security model

1. **Sign-in.** Registration number + PIN, verified against the UR registry. After 5 wrong PINs the account locks for 15 minutes (HTTP 423), whatever IP the attempts come from. A successful sign-in or password reset clears the counter. Each registration number holds one session at a time.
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
│   ├── scripts/smoke-test.mjs
│   └── src/
│       ├── config/          # env, database, swagger
│       ├── data/            # seed data (students, courses, past papers, landing)
│       ├── middleware/      # auth, errors, rate limits
│       ├── models/
│       ├── routes/
│       ├── seed/seed.js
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

Demo accounts (after seeding): student `223452022` / `DemoPass1`; lecturer `jean.uwizeyimana@ur.ac.rw` / `StaffPass1` (own programme only); administrator `aline.kayitesi@ur.ac.rw` / `AdminPass1` (all programmes, exam rules, account actions). Staff sign in at `/staff/login`; the 6-digit code is emailed, or printed in the backend log when email is not configured. Student `223512022` / `2468` has completed every assessment and can claim the certificate.

### Production build

```bash
npm run build   # installs backend + frontend deps and builds frontend/dist
npm start       # serves the API and the SPA from one Node process
```

`render.yaml` deploys exactly this as one Render web service. Set `MONGODB_URI` (and optional AI/email settings) in the Render dashboard.

### Verification

The API smoke test exercises auth, exams, past papers, analytics, credentials and staff endpoints. It mutates data, so it only runs against a database whose name contains `test`:

```bash
MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test npm run seed
MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test PORT=5055 npm start
MONGODB_URI=mongodb://127.0.0.1:27017/ur_exam_test API_URL=http://localhost:5055/api npm run smoke
```

---

## Academic Regulations

Examinations taken on this platform adhere to the University of Rwanda General Academic Regulations and Examination Integrity Guidelines.