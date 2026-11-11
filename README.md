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

### Frontend
- **Framework**: React 19 with TypeScript
- **Build Tool**: Vite 6
- **Styling**: Tailwind CSS v4
- **Routing**: React Router DOM v7
- **HTTP Client**: Axios with Bearer token interceptors
- **Icons**: Lucide React

### Backend Integration
- **Architecture**: RESTful API with JSON Web Token (JWT) Bearer authentication
- **Base Endpoint**: `https://ur-examtest.onrender.com/api`
- **Core Endpoints**:
  - `POST /api/auth/login` - Student authentication
  - `POST /api/auth/register` - Student account registration
  - `GET /api/auth/me` - Authenticated student profile
  - `POST /api/students/profile-picture` - Student profile photo upload
  - `GET /api/courses` - Modules filtered by student study year and department
  - `GET /api/past-papers` - Past examination papers filtered by study year and level
  - `POST /api/exams/start` - Initialize CBT examination session
  - `GET /api/exams/:id/questions` - Fetch questions for an active exam session
  - `POST /api/exams/:id/answer` - Autosave student answer selections
  - `POST /api/exams/:id/integrity` - Tab-switch and exam security event logging
  - `POST /api/exams/:id/submit` - Submit and grade exam session
  - `GET /api/analytics` - Student readiness metrics
  - `GET /api/credentials/eligibility` - Readiness certificate eligibility

---

## Project Structure

```
ur-exam-platform/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/              # Institutional logos and campus photography
│   │   ├── components/
│   │   │   ├── dashboard/       # StudentDashboard workspace tabs and modals
│   │   │   └── landing/         # Hero, workflow, pillars, navbar, footer
│   │   ├── data/                # Past paper fallback banks for local preview
│   │   ├── hooks/               # Exam session and countdown timer hooks
│   │   ├── pages/               # Index, Dashboard, Exam, Guidelines, Login, Register
│   │   ├── services/            # Axios client, auth, student, and exam APIs
│   │   ├── types/               # TypeScript domain interfaces
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites
- Node.js (v18.0.0 or higher)
- npm (v9.0.0 or higher)

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/stevenimanzi/ur-exam-platform.git
   cd ur-exam-platform
   ```

2. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

3. Install project dependencies:
   ```bash
   npm install
   ```

4. Configure environment variables:
   Create a `.env` file in the `frontend` directory:
   ```env
   VITE_API_URL=https://ur-examtest.onrender.com/api
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```

   The application will be accessible at `http://localhost:3000`.

### Building for Production

To create an optimized production build:

```bash
cd frontend
npm run build
```

The output will be generated in `frontend/dist`.

---

## Academic Regulations

Examinations taken on this platform adhere to the University of Rwanda General Academic Regulations and Examination Integrity Guidelines.
