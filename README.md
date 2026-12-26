# Joineazy — Student, Group & Assignment Management System

Joineazy is a full-stack academic workspace for managing student groups, assignment deadlines, OneDrive submission links, and professor-facing completion tracking. Its interface prioritizes readable status, clear next actions, and aligned progress data.

## Key features

- **Students:** create and join groups, search classmates by email or student ID, review assignments, confirm OneDrive uploads through a server-verified two-step flow, and review progress and earned milestones.
- **Professors:** create assignments for all students or selected groups, view class and group analytics, inspect group-wise and student-wise status, and export tracker results as CSV.
- **Access control:** student and professor accounts have distinct route access; authenticated API calls use JWT bearer tokens.
- **External submission workflow:** Joineazy tracks the confirmation and timestamp; students upload the actual assignment file through the configured OneDrive link.

### Screenshots and demo

Add product screenshots or a hosted demo recording here when available.

## Tech stack

| Area | Technologies |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, React Router 7 (declarative API), Axios, Recharts, Lucide React |
| Backend | Node.js 20, Express, PostgreSQL (`pg`), Zod, bcryptjs, JWT |
| Operations | Docker Compose, PostgreSQL 16, Nginx; Vercel and Netlify SPA rewrites |

## Architecture

```mermaid
flowchart LR
  Browser[React SPA] -->|HTTPS JSON + Bearer JWT| API[Express REST API]
  API --> Auth[JWT authentication and role checks]
  Auth --> Services[Validation and application services]
  Services -->|Parameterized SQL| DB[(PostgreSQL)]
  Browser -->|Student opens shared link and uploads file| OneDrive[External OneDrive workflow]
  Browser -->|Two-step confirmation| API
  API -->|Persist status and timestamp| DB
```

## Database schema and relationships

The schema is created idempotently by `backend/src/db/schema.sql`. Indexes support user/group membership, assignment targeting, and submission lookup.

| Table | Purpose |
|---|---|
| `users` | Student and administrator profiles; stores only password hashes. Student IDs are required for students. |
| `groups` | Student work groups and their creator. |
| `group_members` | Unique user/group membership and leader/member role. |
| `assignments` | Assignment metadata, OneDrive URL, deadline, and all-students or group targeting. |
| `assignment_groups` | Groups selected for a specific-groups assignment. |
| `submissions` | Per-assignment, per-student confirmation state, timestamp, notes, and associated group. |

```mermaid
erDiagram
  USERS {
    int id PK
    varchar full_name
    varchar email UK
    varchar student_id UK
    text password_hash
    varchar role
  }
  GROUPS {
    int id PK
    varchar name
    text description
    int created_by FK
  }
  GROUP_MEMBERS {
    int id PK
    int group_id FK
    int user_id FK
    varchar member_role
  }
  ASSIGNMENTS {
    int id PK
    varchar title
    timestamptz due_date
    text onedrive_link
    varchar target_type
    int created_by FK
  }
  ASSIGNMENT_GROUPS {
    int id PK
    int assignment_id FK
    int group_id FK
  }
  SUBMISSIONS {
    int id PK
    int assignment_id FK
    int student_id FK
    int group_id FK
    varchar status
    timestamptz confirmed_at
  }
  USERS ||--o{ GROUPS : creates
  USERS ||--o{ GROUP_MEMBERS : joins
  GROUPS ||--o{ GROUP_MEMBERS : contains
  USERS ||--o{ ASSIGNMENTS : creates
  ASSIGNMENTS ||--o{ ASSIGNMENT_GROUPS : targets
  GROUPS ||--o{ ASSIGNMENT_GROUPS : selected_for
  USERS ||--o{ SUBMISSIONS : confirms
  ASSIGNMENTS ||--o{ SUBMISSIONS : receives
  GROUPS o|--o{ SUBMISSIONS : associates
```

### Progress calculation

- An `all` assignment targets every student. A `specific_groups` assignment targets the distinct students who belong to any selected group.
- Group completion counts confirmed submissions for the assignment among current group members. A non-empty group is **Completed** only if all its members confirmed; **In Progress** means some but not all confirmed; otherwise it is **Pending**.
- An unconfirmed assignment past its due time is **Overdue**. Completion rates use confirmed target-student submissions divided by the number of targeted students.

## Setup and run

### Docker Compose (quickstart)

1. Copy `.env.example` to `.env` and set a strong `JWT_SECRET` and `POSTGRES_PASSWORD`.
2. From the project root, run:

   ```sh
   docker compose up --build -d
   docker compose exec backend npm run db:seed
   ```

3. Open the frontend at `http://localhost:3000`; the API health check is at `http://localhost:5000/api/health`.
4. To stop the application, run `docker compose down`. The named database volume is retained. Use `docker compose down -v` only when intentionally deleting local database data.

The database schema is mounted into PostgreSQL's initialization directory and is also applied by the backend because `AUTO_INIT_DB=true`.

### Local development

Requirements: Node.js 20+, npm, and PostgreSQL 16+.

1. Create a local PostgreSQL database and user, then copy `backend/.env.example` to `backend/.env`. Set `DATABASE_URL`, `JWT_SECRET` (at least 24 characters), and `CLIENT_URL=http://localhost:5173`. Keep `DB_SSL=false` for local PostgreSQL.
2. Initialize the schema and seed demonstration accounts:

   ```sh
   cd backend
   npm install
   npm run db:init
   npm run db:seed
   npm run dev
   ```

3. In a separate terminal, install and start the frontend:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

4. Visit the Vite URL shown in the terminal (normally `http://localhost:5173`).

For frontend builds, run `npm run build` in `frontend/`. The backend syntax check is `npm run check` in `backend/`. A real PostgreSQL service is required for API and seed execution.

## Demo credentials

| Role | Email | Password |
|---|---|---|
| Professor | `prof.sharma@joineazy.edu` | `Admin@123` |
| Student (Alice, STU-1001) | `alice@joineazy.edu` | `Student@123` |
| Other students | `ben@joineazy.edu` through `henry@joineazy.edu` | `Student@123` |

These are local demonstration credentials. The demo seeder refuses remote database hosts unless `ALLOW_DEMO_SEED=true` is explicitly set, and always refuses when `NODE_ENV=production`. Only enable it for a development database branch; never use these credentials or sample records on a public deployment.

## Create a professor account on a deployed database

To create a real professor account without demo students, groups, assignments, or submissions:

1. Create a private `backend/.env.production` file containing the deployed database's `DATABASE_URL` and `DB_SSL=true`. Keep this file local and never commit or share it.
2. From `backend`, run `DOTENV_CONFIG_PATH=.env.production npm run db:create-admin` (in PowerShell: `$env:DOTENV_CONFIG_PATH='.env.production'; npm run db:create-admin; Remove-Item Env:DOTENV_CONFIG_PATH`).
3. Enter the professor's name and email. The password prompt is hidden. Confirm the displayed database host exactly when prompted.
4. Use the chosen email and password on the deployed site's normal sign-in page. The command creates only a professor user and refuses to overwrite an existing account.

## API reference

All protected routes require `Authorization: Bearer <token>`. Request bodies are JSON.

| Method | Path | Auth / role | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Checks API and PostgreSQL connectivity. |
| POST | `/api/auth/register` | Public | Registers a student; administrator registration requires the configured invite code. |
| POST | `/api/auth/login` | Public | Returns a JWT and safe user profile. |
| GET | `/api/auth/me` | Authenticated | Returns the profile and group memberships. |
| GET | `/api/assignments` | Authenticated | Lists assignments visible to the account, counts, target groups, and student status. |
| GET | `/api/assignments/:id` | Authenticated | Returns assignment details and visible group member status. |
| POST | `/api/assignments` | Admin | Creates an assignment and optional target groups. |
| PUT | `/api/assignments/:id` | Admin | Updates assignment fields and replaces target groups. |
| DELETE | `/api/assignments/:id` | Admin | Deletes the assignment and dependent records. |
| POST | `/api/groups` | Student | Creates a group with the creator as leader. |
| GET | `/api/groups/my` | Student | Lists groups, roster, and progress for the current student. |
| GET | `/api/groups` | Admin | Lists groups with leader, membership, and completion data. |
| GET | `/api/groups/:groupId` | Member or admin | Reads a group roster. |
| POST | `/api/groups/:groupId/members` | Member or admin | Adds an existing student by email or student ID. |
| DELETE | `/api/groups/:groupId/members/:userId` | Leader or admin | Removes a member without orphaning a group. |
| GET | `/api/students/search?q=` | Student | Searches students by email or student ID (up to 10 results). |
| POST | `/api/submissions/:assignmentId/confirm` | Student | Confirms both verification steps, recording timestamp and note. |
| GET | `/api/submissions/my` | Student | Returns summary, group stats, badges, upcoming deadlines, and history. |
| GET | `/api/admin/tracking/assignments/:assignmentId` | Admin | Returns filtered group-wise and student-wise tracking data. |
| GET | `/api/admin/analytics/overview` | Admin | Returns KPIs, chart series, status totals, and recent confirmations. |

## Security and deployment decisions

- Passwords use bcrypt with 10 salt rounds. User-facing queries do not return password hashes.
- JWTs expire after seven days by default. Routes enforce role checks server-side; the UI route guards are an additional navigation safeguard.
- SQL values are passed through PostgreSQL parameter placeholders. Zod validates request data, including HTTPS OneDrive links and both confirmation booleans.
- Helmet, a restricted comma-separated CORS origin list, and a rate limit on authentication endpoints are enabled.
- React Router 7 is used instead of the requested v6 because current advisories cover the v6 line and the patched release is v7.18.8; the app retains the declarative `BrowserRouter`/`Routes` APIs.
- The two-step confirmation screen is not treated as sufficient by itself: the API requires `confirmed_step_one` and `confirmed_step_two` to both be `true`.
- For deployment, host the SPA on Vercel or Netlify, the API on Render or Railway, and PostgreSQL on Neon or Supabase. Set `CLIENT_URL` to the deployed frontend origin(s), `DATABASE_URL` to the managed database URL, and `DB_SSL=true` for managed PostgreSQL. Set a unique secret and remove demo credentials before production.
