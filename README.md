# TraceCare

> **“The AI remembers. The doctor decides.”**

A modern healthcare clinical workspace built with **React, TypeScript, Vite, Tailwind CSS, Lucide Icons, and Recharts**.

> **Note on Client-Side Architecture**  
> All patient records, AI summaries, consultation transcripts, authentication hashes, 2FA OTP challenges, RBAC checks, and reminder delivery logs run locally in browser `localStorage` for demonstration. It is not a substitute for server-side HIPAA-compliant IAM or validated clinical decision support.

---

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default: `http://localhost:5173`).

To build for production:

```bash
npm run build
npm run preview
```

---

## Default Sign-In Accounts

| Role | Email | Password | 2FA |
|---|---|---|---|
| **Doctor** | `doctor@tracecare.demo` | `Doctor@123` | Enabled |
| **Patient** | `patient@tracecare.demo` | `Patient@123` | Disabled |
| **Clinic Admin** | `admin@tracecare.demo` | `Admin@123` | Enabled |

Quick-fill credential buttons are available on the login screen.

---

## Key Modules & Features

1. **Authentication & Security (`/login`, `/security`)** — Salted SHA-256 password hashing (Web Crypto API), optional 6-digit OTP 2FA, brute-force account lockout (60s after 5 failed attempts), idle auto-lock (`5 / 15 / 30 min`), manual lock screen, password rotation, active session token fingerprint, PII contact masking, and **Strict RBAC** enforcement.
2. **Doctor Dashboard (`/doctor`)** — Today's appointment queue, KPI cards, conflict alert callout, searchable patient directory, active patient overview, **Register New Patient**, and **Book Appointment** modals.
3. **Patient Health Record (`/patients/:id`)** — Demographics with PII masking toggle, allergies, medications, previous consultations, uploaded reports, and filterable chronological health timeline.
4. **AI Clinical Summary (`/summary`)** — Overview, changes-since-last-visit delta cards, history, medications, and follow-ups with clickable source citations that open a highlighted **Source Evidence Viewer** (`Esc` to close), plus print/TXT export.
5. **Consultation Memory (`/consultation`)** — Mandatory consent toggle gate, live streaming simulated transcript replay with waveform deck, bookmarks, search, and **English / Hindi / Marathi** switching.
6. **SOAP Notes (`/soap`)** — Patient-dynamic draft generation, inline editing, **Approve & Sign** (unlocks care instructions in Patient Portal and logs revision history), and **Reject** with reason modal.
7. **Ask Patient Record (`/ask`)** — Grounded record chat scoped dynamically to the active patient, clickable evidence pills, **Insufficient Evidence** guardrail, and clear chat control.
8. **Safety & Conflict Detection (`/safety`)** — Side-by-side comparison of cross-document medication discrepancies with explicit physician verification (never recommends dose changes automatically).
9. **Patient Portal (`/portal`)** — Full **English / Hindi / Marathi** interface switching, upcoming appointments, doctor-approved care instructions, simulated voice pre-visit intake, granular consent toggles, searchable health memories, report uploads, and medicine adherence tracking.
10. **Follow-Up Reminders (`/reminders`)** — Dual-gate workflow requiring both **Doctor Approval** and **Patient Confirmation** (plus active reminder consent) before simulated delivery.
11. **Health Progress (`/progress`)** — Interactive Recharts trends (HbA1c, Fasting Glucose, BP, Weight), 7-day adherence chart synced with Patient Portal, measurement logger, and an illustrative predicted-vs-actual glucose chart.
12. **Admin & Audit Dashboard (`/admin`)** — Filterable access audit logs with CSV export (formula-injection safe), appointment queue controls, consent matrix, SOAP sign-off status, user roles directory, and delivery logs.
13. **Global Command Palette (`Ctrl+K` / `⌘K`)** — Quick search across patients, modules, and source documents (RBAC-scoped).
