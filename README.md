# Portal for Academia–Industry Collaboration (PFAC)

PFAC is a full-stack web platform that connects academic institutions, students, corporate recruiters, and skill-development providers. It unifies academic enrollment, skill mapping and gap analysis, ATS-compliant resume generation, internship/job matching, assessment quizzes, and Pre-Placement Offer (PPO) tracking.

---

## 🚀 Quick Start (Installation & Run Commands)

Extract the project, open a terminal inside the root `pfac/` folder, and run:hii

### Development Mode (Recommended)
```bash
# 1. Install backend and frontend dependencies
npm run install:all

# 2. Generate the Prisma Client
npm run prisma:generate

# 3. Start both Backend (port 5000) and Frontend (port 3000)
npm run dev
```
- **Frontend**: [http://localhost:3000](http://localhost:3000)
- **Backend API**: [http://localhost:5000](http://localhost:5000)

### Production Mode
```bash
npm run install:all
npm run build
npm start
```
- **Unified App**: [http://localhost:5000](http://localhost:5000)

> **Plug-and-Play Cloud Setup**: The included `.env` is already connected to your Neon PostgreSQL database, Neon Object Storage (`uploads` bucket), and Gmail SMTP. Built-in public DNS resolution (`8.8.8.8` / `1.1.1.1`) and a local Neon DB proxy in `src/prisma.js` are included, so **no manual OS/Wi-Fi DNS changes are needed** on any device. You do **not** need to run `npm run prisma:db-push` unless you modify `prisma/schema.prisma`.

---

## 👥 Pre-Configured User Accounts (From Database)

The database is populated with ready-to-use accounts across all 7 platform roles:

### 1. Super Administrators
Full platform governance, college/company approvals, audit logs, and user management:
- **Email**: `admin@mail.com` | **Password**: `Admin@123` *(auto-seeded on startup)*
- **Email**: `admin@pfac.gov.in` | **Password**: `Admin@123`
- **Dashboard**: `/dashboard/admin`

### 2. College Administrators
Manage institutional profiles, departments, faculty, and placement analytics:
- **SKSVMACET**: `ca@mail.com` | **Password**: `ca@123`
- **STJIT**: `stjit@mail.com` | **Password**: `stjit@123`
- **Dashboard**: `/dashboard/college`

### 3. Department Administrators
Monitor branch-level enrollment, student readiness, and department reports:
- **CSE (SKSVMACET)**: `csda@mail.com` | **Password**: `csda@123`
- **ISE (STJIT)**: `ac@mail.com` | **Password**: `ac@123`
- **General Dept Admin**: `da@gmail.com` | **Password**: `da@123`
- **Dashboard**: `/dashboard/college`

### 4. Company Administrators & Recruiters
Publish internships and jobs, screen ATS resumes, and manage hiring pipelines:
- **Company Admin**: `cad@mail.com` | **Password**: `cad@123` (`/dashboard/company`)
- **Company Recruiter**: `careq@mail.com` | **Password**: `careq@123` (`/company/recruitment`)

### 5. Skill Providers
Publish training programs, build assessment quizzes, and issue completion certificates:
- **Skill Provider**: `sp@mail.com` | **Password**: `sp@123`
- **Dashboard**: `/dashboard/skill-provider`

### 6. Students
Maintain skill profiles, build/upload ATS resumes, apply to drives, take quizzes, and track PPOs:
- **Rajesh Rajoli**: `rajeshrajoli722@gmail.com` | **Password**: `Rajesh@123`
- **Raj**: `rajeshrajoli166@gmail.com` | **Password**: `Rajesh@123`
- **Lingaraj**: `maraderlingaraj@gmail.com` | **Password**: `123456`
- **Dashboard**: `/dashboard/student`

> You can also register new accounts directly from `/register` or manage/reset any account from the Super Admin dashboard.

---

## 🏗️ Tech Stack & Architecture

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, React Router v6, Tailwind CSS | Role-based SPA dashboards across all personas |
| **Backend** | Node.js, Express.js | Modular REST API with JWT auth & RBAC |
| **Database** | **Neon Serverless PostgreSQL** + Prisma ORM | Relational data store with built-in DNS-resilient proxy |
| **Storage** | **Neon Object Storage** (S3-compatible) | Cloud storage for student resumes (`resumes/`) and avatars (`avatars/`) |
| **Email** | Nodemailer (Gmail SMTP) | Account verification and password reset emails |

---

## 📦 File Storage Flow (Neon Object Storage)

- **Student Resumes** (`POST /api/upload/resume`): Uploaded as PDF/DOCX (max 10 MB) to Neon Object Storage (`uploads` bucket under `resumes/`), and streamed securely via authenticated endpoints (`/api/upload/resume/preview`, `/api/upload/resume/download`).
- **Profile Avatars** (`POST /api/upload/avatar`): Uploaded as PNG/JPG/WebP (max 5 MB) to Neon Object Storage (`avatars/`), and served via `/api/upload/avatar/:userId` with browser caching.
- **Backward Compatibility**: Existing Cloudinary or local `/uploads/` links continue to resolve automatically.

---

## 🧭 Project Structure

```text
pfac/
├── client/                     # React Frontend SPA
│   ├── public/                 # Static HTML template
│   ├── src/
│   │   ├── components/         # Navbar, NotificationsDrawer, ResumeChoice
│   │   ├── layouts/            # MainLayout shell & theme switcher
│   │   ├── pages/              # admin/, auth/, college/, company/, student/
│   │   └── services/           # Axios API clients
│   └── package.json
├── prisma/
│   └── schema.prisma           # Database models, enums, and relations
├── src/                        # Express Backend
│   ├── config/                 # Roles, permissions, skills taxonomy, lifecycles
│   ├── middleware/             # JWT authentication & authorization
│   ├── routes/                 # Modular API endpoints
│   ├── services/               # Matching engine, resume generator, Neon S3, SMTP
│   ├── prisma.js               # Prisma client + automatic Neon DB proxy
│   └── server.js               # Express entry point + Super Admin auto-seed
├── uploads/                    # Local fallback directory
├── .env                        # Pre-configured environment variables
├── neon.ts                     # Neon Object Storage bucket configuration
└── package.json                # Root scripts (install:all, dev, build, start)
```

---

## 📜 Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run install:all` | Installs dependencies for both root backend and `client/` |
| `npm run prisma:generate` | Generates Prisma Client from `prisma/schema.prisma` |
| `npm run prisma:db-push` | Pushes schema changes to PostgreSQL (only needed after schema edits) |
| `npm run dev` | Runs backend (`:5000`) and React frontend (`:3000`) concurrently |
| `npm run build` | Generates Prisma Client and builds production React bundle |
| `npm start` | Starts the production server on port `5000` |
