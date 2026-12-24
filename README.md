# TraceCare

> **“The AI remembers. The doctor decides.”**

A modern healthcare clinical workspace built with **React, TypeScript, Vite, Tailwind CSS, Lucide Icons, and Recharts**.

> **Architecture Note**  
> TraceCare runs entirely client-side with browser `localStorage` persistence so it works cleanly anywhere with zero backend setup. Password hashing uses the Web Crypto API (**PBKDF2-SHA256, 100,000 iterations** with random per-user 16-byte salts and constant-time comparison). For real clinical deployment, replace local persistence with a HIPAA/DISHA-compliant backend IAM and database.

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

Role quick-fill pills, **Create Account**, **2FA OTP**, and **Forgot Password / OTP Recovery** are all built into `/login`.

---

## 3-Minute Real-World Hackathon Pitch (“The Prevented Double-Dose”)

Click the **Pitch Guide** button in the top navigation bar at any time to open the interactive presenter drawer with a live `03:00` stopwatch and jump buttons:

1. **Doctor Dashboard (`/doctor`)** — Introduce **Aarav Mehta** (`TC-2026-1042`): 54-year-old diabetic patient returning after an ER dehydration stay. Point to the live safety alert, **Queue Breakdown** chart, and **New Patient / Book Visit** workflows.
2. **Patient Portal (`/portal`)** — Switch languages **English → हिन्दी → मराठी**, show **live Web Speech microphone intake** (`en-IN`, `hi-IN`, `mr-IN` with graceful fallback), upload a real `.txt/.csv/.md` file, and inspect granular consent toggles.
3. **Consultation Memory (`/consultation`)** — Toggle consent **Off** to prove the recorder is locked. Toggle **On**, click **Start Sim**, and stream the trilingual speaker-labelled transcript.
4. **AI Clinical Summary (`/summary`)** — Click `[Discharge Summary, p.1]` or `[Transcript, 01:49]` to open the highlighted **Source Evidence Viewer** (`Esc` to close). Emphasize 100% traceability.
5. **Safety & Conflicts (`/safety`)** — Show the side-by-side **Metformin 500 mg vs 1000 mg** discrepancy (`Rx-204` vs `City Care Discharge`). Verify & log as physician — TraceCare **never** prescribes automatically. *(Bonus: switch to **Vikram Nair** to show a second conflict: external `Ibuprofen 400 mg` vs documented NSAID sensitivity & Aspirin.)*
6. **SOAP Notes & Reminders (`/soap`, `/reminders`)** — Edit & **Approve & Sign** the SOAP note to unlock patient portal instructions and show dual-gate reminders (**Gate 1: Doctor** + **Gate 2: Patient**).
7. **Security Center & Audit (`/security`, `/admin`)** — Showcase **PBKDF2-SHA256**, 6-digit **2FA**, brute-force lockout (`5` tries / `60s`), idle auto-lock, **Strict RBAC**, PII contact masking, **Sign-In History**, and formula-safe **CSV Audit Export**.

---

## Key Features & Modules

- **Authentication & Security (`/login`, `/security`)**: PBKDF2-SHA256 (100k iterations, random 16-byte salts, constant-time compare), transparent upgrade from legacy hashes, 6-digit 2FA OTP, **Forgot Password OTP Recovery**, brute-force lockout + admin clear-lockout control, idle auto-lock (`5 / 15 / 30 min`), **Session Lock** modal with 5-attempt auto-logout, **Strict RBAC** (`RoleGuard` across `/doctor`, `/consultation`, `/soap`, `/safety`, `/admin`), PII masking (phone & email), active session token fingerprint, and sign-in history.
- **Clinical CRUD & Real Browser APIs**: Add/remove allergies, prescribe/discontinue medications (synced to adherence tracker), register new patients, book appointments, read real uploaded text/CSV/JSON/MD reports via `FileReader`, and capture real voice dictation via the browser **Web Speech API**.
- **Global Command Palette (`Ctrl+K` / `⌘K`)**: RBAC-scoped instant search across patients, modules, and source documents.
- **Multilingual Patient Experience**: English, Hindi, and Marathi UI switching and consultation transcripts.
