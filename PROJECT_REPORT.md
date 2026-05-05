# 🏥 Hospital Management System (HMS)
## Final Project Report

---

## 1. Project Overview

The **Hospital Management System (HMS)** is a full-stack web application designed to streamline and digitize the day-to-day operations of a hospital. It provides a centralized platform for managing patients, doctors, appointments, and billing — with role-based dashboards, secure authentication, and a unique **Natural Language Query (Smart Query)** feature that allows users to retrieve data by typing questions in plain English.

### 🎯 Objective

To develop a modern, responsive, and secure hospital management system that:
- Replaces manual record-keeping with a digital solution
- Provides role-specific dashboards (Admin, Doctor, Staff)
- Enables CRUD operations for patients, doctors, appointments, and billing
- Implements a Natural Language Query engine that interprets English queries and maps them to database operations
- Ensures data security through JWT authentication and role-based access control (RBAC)

---

## 2. Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Frontend Framework** | React.js | 19.x | Component-based UI development |
| **Build Tool** | Vite | 8.x | Fast development server & bundling |
| **Routing** | React Router DOM | 7.x | Client-side navigation & protected routes |
| **Styling** | Vanilla CSS | — | Custom design system with CSS variables |
| **Typography** | Google Fonts (Inter) | — | Modern, clean typography |
| **Backend Runtime** | Node.js | 20.x+ | Server-side JavaScript execution |
| **Backend Framework** | Express.js | 4.18 | REST API framework |
| **Database** | SQLite (via sql.js) | — | Lightweight embedded relational database |
| **Authentication** | JSON Web Tokens (JWT) | 9.x | Stateless user authentication |
| **Password Hashing** | bcrypt.js | 2.x | Secure password encryption |
| **Security** | Helmet | 7.x | HTTP security headers |
| **Rate Limiting** | express-rate-limit | 7.x | API abuse prevention |
| **CORS** | cors | 2.x | Cross-origin resource sharing |
| **Data Seeding** | csv-parse | 5.x | CSV file parsing for initial data |
| **File Upload** | Multer | 1.4.x | Multipart form handling |

---

## 3. System Architecture

```
┌──────────────────────────────────────────────────────┐
│                    CLIENT (React + Vite)              │
│  ┌─────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ │
│  │Dashboard│ │ Patients │ │ Doctors  │ │Appoint-  │ │
│  │  (x3)   │ │   CRUD   │ │   CRUD   │ │ments CRUD│ │
│  └─────────┘ └──────────┘ └──────────┘ └──────────┘ │
│  ┌──────────┐ ┌──────────────────────────────────┐   │
│  │ Billing  │ │     🔍 Smart Query (NLQ)         │   │
│  │   CRUD   │ │   Natural Language → SQL Engine   │   │
│  └──────────┘ └──────────────────────────────────┘   │
│                         │ HTTP/REST                   │
└─────────────────────────┼────────────────────────────┘
                          │
┌─────────────────────────┼────────────────────────────┐
│                  SERVER (Node.js + Express)           │
│  ┌──────────┐ ┌─────────┐ ┌────────────────────────┐ │
│  │  Auth    │ │  RBAC   │ │  Security Middleware    │ │
│  │  (JWT)   │ │ Guard   │ │ Helmet/CORS/RateLimit  │ │
│  └──────────┘ └─────────┘ └────────────────────────┘ │
│  ┌─────────────────────────────────────────────────┐  │
│  │              REST API Routes                    │  │
│  │  /auth  /patients  /doctors  /appointments      │  │
│  │  /billing  /dashboard  /nlq                     │  │
│  └─────────────────────────────────────────────────┘  │
│                         │                             │
│  ┌─────────────────────────────────────────────────┐  │
│  │           SQLite Database (sql.js)              │  │
│  │  users │ patients │ doctors │ appointments      │  │
│  │                   │ billing                     │  │
│  └─────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────┘
```

---

## 4. Database Schema

### 4.1 Entity-Relationship Design

The database consists of **5 interrelated tables** with full referential integrity:

```
┌──────────┐        ┌────────────┐        ┌──────────┐
│  USERS   │───1:1──│  DOCTORS   │──1:N──│APPOINTMENTS│
└──────────┘        └────────────┘        └──────────┘
                                               │
                    ┌────────────┐             N:1
                    │  PATIENTS  │──────────────┘
                    └────────────┘
                         │
                        1:N
                         │
                    ┌────────────┐
                    │  BILLING   │
                    └────────────┘
```

### 4.2 Table Definitions

#### `users` — System Authentication
| Column | Type | Constraints |
|--------|------|-------------|
| user_id | INTEGER | PRIMARY KEY, AUTOINCREMENT |
| username | TEXT | NOT NULL, UNIQUE |
| password_hash | TEXT | NOT NULL |
| role | TEXT | CHECK IN ('Admin', 'Doctor', 'Staff') |
| full_name | TEXT | NOT NULL |
| created_at | TEXT | DEFAULT datetime('now') |
| last_login | TEXT | — |

#### `patients` — Patient Records
| Column | Type | Constraints |
|--------|------|-------------|
| patient_id | INTEGER | PRIMARY KEY, AUTOINCREMENT |
| name | TEXT | NOT NULL |
| age | INTEGER | CHECK(age > 0 AND age < 150) |
| gender | TEXT | CHECK IN ('Male', 'Female', 'Other') |
| contact | TEXT | NOT NULL |
| medical_history | TEXT | DEFAULT '' |
| created_at | TEXT | DEFAULT datetime('now') |
| updated_at | TEXT | DEFAULT datetime('now') |

#### `doctors` — Doctor Profiles
| Column | Type | Constraints |
|--------|------|-------------|
| doctor_id | INTEGER | PRIMARY KEY, AUTOINCREMENT |
| name | TEXT | NOT NULL |
| specialization | TEXT | NOT NULL |
| contact | TEXT | NOT NULL |
| availability | TEXT | DEFAULT 'Available' |
| user_id | INTEGER | UNIQUE, FOREIGN KEY → users |

#### `appointments` — Scheduling
| Column | Type | Constraints |
|--------|------|-------------|
| appointment_id | INTEGER | PRIMARY KEY, AUTOINCREMENT |
| patient_id | INTEGER | FK → patients (CASCADE) |
| doctor_id | INTEGER | FK → doctors (CASCADE) |
| date | TEXT | NOT NULL |
| time | TEXT | NOT NULL |
| status | TEXT | CHECK IN ('Scheduled','Completed','Cancelled') |
| created_at | TEXT | DEFAULT datetime('now') |

#### `billing` — Financial Records
| Column | Type | Constraints |
|--------|------|-------------|
| bill_id | INTEGER | PRIMARY KEY, AUTOINCREMENT |
| patient_id | INTEGER | FK → patients (CASCADE) |
| amount | REAL | CHECK(amount >= 0) |
| payment_status | TEXT | CHECK IN ('Pending', 'Paid', 'Overdue') |
| description | TEXT | DEFAULT '' |
| created_at | TEXT | DEFAULT datetime('now') |

---

## 5. Features Implemented

### 5.1 Authentication & Authorization

| Feature | Details |
|---------|---------|
| JWT Authentication | Stateless token-based auth with 8-hour expiry |
| Password Hashing | bcrypt with 10 salt rounds |
| Role-Based Access Control (RBAC) | 3 roles: Admin, Doctor, Staff |
| Auto Logout | 30-minute inactivity timer on client |
| Protected Routes | All API endpoints require valid JWT |
| Input Sanitization | XSS prevention via HTML tag stripping |

**Login Credentials (Seeded):**
| Role | Username | Password |
|------|----------|----------|
| Admin | admin | admin123 |
| Staff | staff1 | staff123 |
| Doctor | dr.mehta | doctor123 |
| Doctor | dr.desai | doctor123 |

### 5.2 Role-Based Dashboards

**Admin Dashboard** — Full hospital overview:
- 8 stat cards (patients, doctors, appointments, revenue, pending/overdue bills)
- Recent appointments table
- Recent patients table
- Pending/overdue bills table
- Doctors by specialization (visual bar chart)

**Doctor Dashboard** — Personal schedule:
- 4 personalized stat cards (my appointments, upcoming, completed, my patients)
- Upcoming appointments with patient details
- Recent patients list with medical history

**Staff Dashboard** — Daily operations:
- 6 stat cards (patients, appointments, billing statistics)
- Upcoming appointments to manage
- Recent patients and pending bills

### 5.3 CRUD Modules

All modules support **Create, Read, Update, Delete** operations with proper validation:

| Module | Features |
|--------|----------|
| **Patients** | Search by name/contact, filter by gender, age range filtering, medical history tracking |
| **Doctors** | Search, specialization filter, availability tracking, linked to user accounts |
| **Appointments** | Search, status filter, doctor filter, date filter, **conflict detection** (prevents double-booking) |
| **Billing** | Search, payment status filter, patient linking, amount tracking, billing summaries |

### 5.4 🔍 Natural Language Query (Smart Query) — Key Feature

This is the **highlight feature** of the project. Users can type queries in plain English and the system interprets them, generates SQL, and displays filtered results dynamically.

#### How It Works (Architecture):

```
User Input (English)
        │
        ▼
┌─────────────────────┐
│  Table Detection     │  ← Keyword/alias matching
│  (patients? doctors? │     "patient", "dr.", "bill",
│   appointments?      │     "schedule", "visit"...
│   billing?)          │
└────────┬────────────┘
         ▼
┌─────────────────────┐
│  Filter Extraction   │  ← Pattern/regex matching
│  • Age conditions    │     "above 50", "between 30-60"
│  • Gender            │     "male", "female"
│  • Names             │     "Dr. Mehta", "patient Rajesh"
│  • Dates             │     "today", "this week", "tomorrow"
│  • Status            │     "scheduled", "cancelled"
│  • Payment status    │     "paid", "pending", "overdue"
│  • Amounts           │     "above 5000", "between 1000 and 3000"
│  • Specializations   │     "cardiology", "neurology"
│  • Sort/Limit        │     "top 5", "oldest", "cheapest"
│  • Count queries     │     "how many", "total number of"
└────────┬────────────┘
         ▼
┌─────────────────────┐
│  SQL Generation      │  ← Dynamic query building
│  SELECT ... FROM ... │     with parameterized queries
│  WHERE ... ORDER ... │     (SQL injection safe)
│  LIMIT ...           │
└────────┬────────────┘
         ▼
┌─────────────────────┐
│  Result Display      │  ← Dynamic table rendering
│  • Data tables       │     with styled badges, formatted
│  • Count cards       │     amounts, filter explanations
│  • Filter tags       │
└─────────────────────┘
```

#### Example Queries Supported:

| Natural Language Query | What It Does |
|----------------------|--------------|
| "Show all patients above age 50" | Filters patients with age >= 50 |
| "List female patients" | Filters by gender = Female |
| "Find patients with diabetes" | Searches medical_history LIKE '%diabetes%' |
| "Show youngest 5 patients" | ORDER BY age ASC LIMIT 5 |
| "Count all male patients" | SELECT COUNT(*) WHERE gender = 'Male' |
| "List all doctors" | SELECT * FROM doctors |
| "Show cardiology doctors" | Filters by specialization |
| "Find available doctors" | Filters availability = 'Available' |
| "Show today's appointments" | Filters by today's date |
| "List cancelled appointments" | Filters status = 'Cancelled' |
| "Upcoming appointments for Dr. Mehta" | Filters by doctor name + future dates |
| "Show pending bills" | Filters payment_status = 'Pending' |
| "Top 5 highest bills" | ORDER BY amount DESC LIMIT 5 |
| "Bills above 5000" | Filters amount >= 5000 |
| "How many appointments are scheduled" | Returns COUNT with status filter |

#### NLQ Frontend — Chat-Style Interface:
- **AI-style conversation UI** with user/AI message bubbles
- **24 pre-built suggestion chips** organized by category
- **Typing animation** while processing queries
- **Dynamic result tables** with sticky headers, styled badges
- **Count display cards** with large gradient numbers
- **Filter explanation tags** showing applied conditions
- **Query history** with timestamps and clear option

### 5.5 Security Features

| Feature | Implementation |
|---------|---------------|
| Helmet | HTTP security headers (XSS protection, etc.) |
| CORS | Restricted to localhost:5173 origin |
| Rate Limiting | 200 requests per 15 minutes per IP |
| JWT Verification | All API routes require valid Bearer token |
| Input Sanitization | HTML tags stripped from all inputs |
| SQL Parameterization | Prevents SQL injection attacks |
| Password Hashing | bcrypt with salted hashes |
| Foreign Keys | PRAGMA foreign_keys = ON |

### 5.6 UI/UX Design

| Aspect | Details |
|--------|---------|
| Design System | Dark theme with glassmorphism effects |
| Color Palette | Deep navy backgrounds (#0a0e1a), indigo/purple accents |
| CSS Variables | 30+ design tokens for consistency |
| Animations | fadeIn, slideUp, float, typing bounce, sparkle pulse |
| Typography | Inter font family (300-800 weights) |
| Responsive | 3 breakpoints: 1024px, 768px, 480px |
| Sidebar | Fixed left navigation with brand + user info |
| Modals | Backdrop blur overlay with slide-up animation |
| Tables | Hover effects, sticky headers, status badges |

---

## 6. Project Structure

```
hms/
├── start_hms.bat              # One-click startup script
├── client/                    # Frontend (React + Vite)
│   ├── index.html             # HTML entry point
│   ├── package.json           # Dependencies
│   ├── vite.config.js         # Vite configuration
│   └── src/
│       ├── main.jsx           # React entry point
│       ├── App.jsx            # Router & routes
│       ├── api.js             # API client (fetch wrapper)
│       ├── index.css          # Global styles (design system)
│       ├── context/
│       │   └── AuthContext.jsx # Auth state management
│       ├── components/
│       │   ├── Layout.jsx     # Protected layout wrapper
│       │   └── Sidebar.jsx    # Navigation sidebar
│       └── pages/
│           ├── Login.jsx      # Login page
│           ├── Dashboard.jsx  # Role-based dashboard (Admin/Doctor/Staff)
│           ├── Patients.jsx   # Patient management
│           ├── Doctors.jsx    # Doctor management
│           ├── Appointments.jsx # Appointment scheduling
│           ├── Billing.jsx    # Billing management
│           └── NLQuery.jsx    # 🔍 Natural Language Query page
│
└── server/                    # Backend (Node.js + Express)
    ├── index.js               # Server entry point
    ├── database.js            # SQLite setup & helpers
    ├── seed.js                # Database seeding script
    ├── package.json           # Dependencies
    ├── hms.db                 # SQLite database file
    ├── middleware/
    │   └── auth.js            # JWT auth, RBAC, sanitization
    ├── routes/
    │   ├── auth.js            # Login & token verification
    │   ├── patients.js        # Patient CRUD API
    │   ├── doctors.js         # Doctor CRUD API
    │   ├── appointments.js    # Appointment CRUD API
    │   ├── billing.js         # Billing CRUD API
    │   ├── dashboard.js       # Role-based dashboard data
    │   └── nlq.js             # 🔍 Natural Language Query engine
    └── data/
        ├── patients.csv       # 20 patient records
        ├── doctors.csv        # 10 doctor records
        ├── appointments.csv   # 15 appointment records
        └── billing.csv        # 15 billing records
```

---

## 7. Dataset Description

All data is pre-loaded via CSV files and seeded into SQLite on first run:

| Dataset | Records | Key Fields |
|---------|---------|------------|
| **Patients** | 20 | Names, ages (25-72), genders, Indian phone numbers, diverse medical histories |
| **Doctors** | 10 | 10 specializations (Cardiology → Endocrinology), Indian doctor names |
| **Appointments** | 15 | Dates from April 5-10, 2026; varied time slots; all initially "Scheduled" |
| **Billing** | 15 | Amounts ₹800 to ₹45,000; mix of Paid/Pending/Overdue; procedure descriptions |
| **Users** | 4 | 1 Admin, 1 Staff, 2 Doctors (linked to doctor profiles) |

---

## 8. API Endpoints

### Authentication
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/auth/login` | Login with credentials | Public |
| GET | `/api/auth/me` | Verify current token | Authenticated |

### Patients
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/patients` | List all (with search/filter) | Authenticated |
| GET | `/api/patients/:id` | Get single patient | Authenticated |
| POST | `/api/patients` | Create new patient | Admin, Staff |
| PUT | `/api/patients/:id` | Update patient | Admin, Staff |
| DELETE | `/api/patients/:id` | Delete patient | Admin only |

### Doctors
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/doctors` | List all (with search/filter) | Authenticated |
| GET | `/api/doctors/specializations` | List unique specializations | Authenticated |
| GET | `/api/doctors/:id` | Get single doctor | Authenticated |
| POST | `/api/doctors` | Create new doctor | Admin only |
| PUT | `/api/doctors/:id` | Update doctor | Admin only |
| DELETE | `/api/doctors/:id` | Delete doctor | Admin only |

### Appointments
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/appointments` | List all (with filters) | Authenticated |
| GET | `/api/appointments/:id` | Get single appointment | Authenticated |
| POST | `/api/appointments` | Create (with conflict check) | Admin, Staff |
| PUT | `/api/appointments/:id` | Update (with conflict check) | Admin, Staff |
| DELETE | `/api/appointments/:id` | Delete appointment | Admin only |

### Billing
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/billing` | List all (with filters) | Authenticated |
| GET | `/api/billing/:id` | Get single bill | Authenticated |
| POST | `/api/billing` | Create new bill | Admin, Staff |
| PUT | `/api/billing/:id` | Update bill | Admin, Staff |
| DELETE | `/api/billing/:id` | Delete bill | Admin only |

### Dashboard & Smart Query
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/dashboard` | Role-based dashboard data | Authenticated |
| POST | `/api/nlq` | Natural Language Query | Authenticated |
| GET | `/api/nlq/suggestions` | Example query suggestions | Authenticated |

**Total: 24 API endpoints**

---

## 9. How to Run

### Prerequisites
- Node.js 18+ installed
- npm (comes with Node.js)

### Step 1: Install Dependencies
```bash
# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### Step 2: Seed the Database
```bash
cd server
npm run seed
```

### Step 3: Start the Application
```bash
# Option A: One-click (Windows)
double-click start_hms.bat

# Option B: Manual
# Terminal 1 - Backend
cd server
npm start          # Runs on http://localhost:3001

# Terminal 2 - Frontend
cd client
npm run dev        # Runs on http://localhost:5173
```

### Step 4: Access the Application
Open browser at: **http://localhost:5173**
Login with: `admin / admin123`

---

## 10. Key Highlights & Differentiators

| # | Highlight | Description |
|---|-----------|-------------|
| 1 | **Natural Language Query Engine** | Users can query data in plain English — no SQL knowledge needed. Built entirely with rule-based NLP (no external AI APIs required). |
| 2 | **Role-Based Dashboards** | Three distinct dashboard views (Admin/Doctor/Staff) with role-specific data and permissions. |
| 3 | **Conflict Detection** | Appointment scheduling prevents double-booking of doctors at the same date/time. |
| 4 | **Zero External Dependencies for NLP** | The Smart Query engine runs entirely on-server using pattern matching — no OpenAI, no cloud APIs, fully offline-capable. |
| 5 | **Production-Grade Security** | JWT + bcrypt + Helmet + CORS + Rate Limiting + Input Sanitization + RBAC. |
| 6 | **Realistic Dataset** | 20 patients with authentic Indian names and medical conditions, 10 doctors across 10 specializations. |
| 7 | **Modern Dark UI** | Glassmorphism, gradient accents, micro-animations, responsive design. |
| 8 | **One-Click Startup** | Desktop shortcut to launch both servers simultaneously. |

---

## 11. Future Enhancements

- Integration with AI-powered NLP (e.g., Gemini API) for more complex queries
- Medical report PDF generation
- Real-time notifications via WebSockets
- Email/SMS appointment reminders
- Patient portal for self-service booking
- Data export to Excel/PDF
- Audit logging for all operations
- Multi-hospital/branch support

---

## 12. Conclusion

The Hospital Management System is a complete, production-ready web application that demonstrates:
- **Full-stack development** with React and Node.js
- **Database design** with relational constraints and normalized schema
- **Security best practices** with JWT, RBAC, and defense-in-depth
- **Innovative feature development** with the Natural Language Query engine
- **Modern UI/UX** with responsive, animated, dark-themed design

The Natural Language Query feature is the standout innovation — enabling non-technical hospital staff to retrieve data by simply asking questions in English, making the system accessible and efficient for all users.

---

> **Project:** Hospital Management System (HMS)
> **Tech Stack:** React 19 · Vite 8 · Node.js · Express 4 · SQLite · JWT
> **Total Files:** 25+ source files
> **Total API Endpoints:** 24
> **Total Database Tables:** 5
> **Pre-loaded Records:** 64 (20 patients + 10 doctors + 15 appointments + 15 bills + 4 users)
