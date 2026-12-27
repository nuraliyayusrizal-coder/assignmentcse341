# PPDK Backend API (Node.js + Express)

Separated from the React frontend (`../ppdk-learning-platform`) to match **Assignment 1 Figure 3 (Development View)**:

`Frontend (React) → Backend (Node.js + Express) → Database (Supabase PostgreSQL)`

## Quick Start (Windows PowerShell)

```bash
cd backend
npm.cmd install
npm.cmd run dev
```

Runs on **http://localhost:5000** (check `http://localhost:5000/api/health`).

- Without `backend/.env`, it runs in **Local Demo Mode** (persisted to `data/demo-db.json`, passwords/PINs hashed with Node.js `scrypt`).
- With `backend/.env` filled in (copy from `.env.example`), it connects to **Supabase PostgreSQL**.

## How Module 5 (Teacher Dashboard & Reporting) Connects

Reuse Module 1's authentication and RBAC middleware in `src/middleware/accessControl.js`:

```js
const { requireAuth, requireRole } = require("../middleware/accessControl");

router.get("/progress", requireAuth, requireRole("teacher", "admin"), (req, res) => {
  // req.user has { id, name, email, role, staffCode }
  ...
});
```

See `src/middleware/accessControl.js` for the exported helpers.

## API Endpoints (Module 1)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & Supabase status |
| `GET` | `/api/auth/students/avatars` | Public | Safe avatar picker list |
| `POST` | `/api/auth/student/login` | Public | Student avatar + 4-digit PIN login |
| `POST` | `/api/auth/staff/login` | Public | Teacher / Admin email + password login |
| `GET` | `/api/auth/me` | Logged in | Verify current token & profile |
| `POST` | `/api/auth/logout` | Logged in | End session |
| `PATCH` | `/api/users/me/accessibility` | Logged in | Save accessibility preferences |
| `GET` | `/api/users/students` | Teacher / Admin | Student roster (reusable by Module 5) |
| `POST` | `/api/users/students` | Admin | Create student (hashed PIN) |
| `PUT` | `/api/users/students/:id` | Admin | Update student |
| `PATCH` | `/api/users/students/:id/pin` | Admin | Reset student PIN |
| `DELETE` | `/api/users/students/:id` | Admin | Delete student |
| `GET/POST/PUT/DELETE` | `/api/users/staff` | Admin | Manage Teacher & Admin accounts |
