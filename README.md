# TraceCare — by Team MedMinds (TechFiesta 2027)

> **“The AI remembers. The doctor decides.”**

A high-fidelity, interactive healthcare SaaS frontend prototype built with **React, TypeScript, Vite, Tailwind CSS, Lucide Icons, and Recharts**.

> **Prototype / Synthetic Data Disclaimer**  
> TraceCare uses 100% fictional patient records, simulated AI summaries, simulated consultation transcripts, and mock reminder delivery logs persisted in browser `localStorage`. It does **not** use real medical records, real transcription, paid APIs, live SMS/email delivery, or clinical validation.

---

## Quick Start

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite (default: `http://localhost:5173`).

To create a production build:

```bash
npm run build
npm run preview
```

---

## Included Screens & Modules

1. **Role Login (`/login`)** — One-click demo sign-in for **Doctor**, **Patient**, and **Clinic Admin** plus direct launch to flagship fictional patient **Aarav Mehta**.
2. **Doctor Dashboard (`/doctor`)** — Today’s appointments, pending notes KPIs, safety conflict callout, searchable patient directory, active patient overview, recent clinical & AI activity, and end-to-end journey stepper.
3. **Patient Health Record (`/patients/:id`)** — Profile header, allergies, current medications, uploaded reports, mock report uploader, and filterable chronological health timeline.
4. **AI Clinical Summary (`/summary`)** — Overview, changes since last visit (delta cards), history, current medications, and follow-ups. **Every clinical fact includes a clickable citation badge** (e.g., `[Visit Note, p.1]`, `[Transcript, 02:15]`) that opens a slide-over **Source Viewer** with highlighted evidence, plus simulated **Generate Summary** and **Export / Print Preview**.
5. **Consultation Memory (`/consultation`)** — Mandatory **Consent Toggle** gate, simulated recording controls (Start / Pause / Stop & Save), live timer, animated waveform, searchable speaker-labelled transcript, bookmarks, and **English / Hindi / Marathi** switching.
6. **SOAP Notes (`/soap`)** — Simulated draft generation from Consultation Memory, inline editing, **Approve & Sign** (unlocks patient portal care instructions & records audit entry), and **Reject** with reason modal.
7. **Ask Patient Record (`/ask`)** — Grounded mock Q&A chat with suggested demo queries, clickable source citations, and explicit **Insufficient Evidence** guardrail response (try the MRI lumbar spine query).
8. **Safety & Conflict Detection (`/safety`)** — Side-by-side comparison of conflicting medication entries (**Metformin 500 mg BID** on Rx-204 vs. **1000 mg BID** on City Care Discharge Summary; plus **Atorvastatin 10 mg vs 20 mg**). Never automatically recommends a dose change; requires explicit doctor verification.
9. **Patient Portal (`/portal`)** — Full **English / Hindi / Marathi** UI language switching, upcoming appointments, doctor-approved care instructions, simulated voice-based pre-visit intake, granular consent toggles (synced live with clinic), searchable health memories, report upload, daily medicine adherence tracking, and reminder confirmations.
10. **Follow-Up Reminders (`/reminders`)** — Dual-gate workflow (**Doctor Approval** + **Simulated Patient Confirmation** required before dispatch) across Appointment, Lab Test, Medicine Schedule, and Prescription Renewal reminders, with mock delivery history.
11. **Health Progress (`/progress`)** — Interactive Recharts line charts (HbA1c, Fasting Glucose, Blood Pressure, Weight), 7-day Medication Adherence bar chart synced with Patient Portal, synthetic measurement logger, and an explicitly labelled **Simulated / Non-Clinical / Not Validated** predicted-vs-actual glucose chart.
12. **Admin & Audit Dashboard (`/admin`)** — Live filterable Access Audit Logs, Appointment Queue status controls, Consent Records matrix, Note Approval Status, User Roles directory, and Simulated Delivery Logs.

---

## Coherent Demo Journey (Flagship Patient: Aarav Mehta)

1. Sign in as **Patient** (`/portal`) → toggle **English / Hindi / Marathi**, submit **Voice Intake**, verify consents, confirm reminders.
2. Switch to **Doctor** (`/consultation`) → note consent gate, test simulated recorder, switch transcript language (`en` / `hi` / `mr`).
3. Open **AI Clinical Summary** (`/summary`) → click citations such as `[Discharge Summary, p.1]` and `[Transcript, 01:49]` to inspect highlighted evidence.
4. Open **Safety & Conflicts** (`/safety`) → compare Metformin 500 mg vs 1000 mg and submit physician verification.
5. Open **SOAP Notes** (`/soap`) → edit and **Approve & Sign**.
6. Open **Follow-Up Reminders** (`/reminders`) → satisfy both gates and click **Simulate Send**.
7. Open **Admin & Audit** (`/admin`) → inspect every action logged live in the audit trail.
8. Click **Reset Demo** in the top bar anytime to restore the clean presentation state.
