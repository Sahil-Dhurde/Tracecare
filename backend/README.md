# TraceCare FastAPI Backend

Implements the complete **WCE Hackathon 2027 (Team CodeMedics)** backend architecture from Slide 6:

- **Server:** Python 3.11+ & **FastAPI**
- **Database:** **PostgreSQL + `pgvector`** (via `docker-compose.yml` & `sql/init_pgvector.sql`) with automatic **SQLite fallback** for instant zero-Docker startup
- **AI & Voice:**
  - `POST /api/voice/transcribe` — Consent-gated Whisper + diarization (`faster-whisper` when installed, fallback otherwise) with **DPDP immediate raw-audio deletion**
  - `POST /api/ocr/scan` & `POST /api/ocr/vlm-fallback` — Layout OCR + low-confidence flagging + VLM fallback recovery
  - `POST /api/rag/query` — **Patient-scoped, ID-filtered RAG** (`WHERE patient_id = :pid`) with optional `GEMINI_API_KEY` LLM synthesis
  - `GET /api/safety/rules/{patient_id}` — Deterministic **SQL dose-conflict & allergy cross-reactivity** rules
- **Safety:** Salted **PBKDF2-SHA256** hashing, HS256 JWT **RBAC** login, **6-digit 2FA OTP**, brute-force lockout, **PII masking**, and persisted **audit logs**.

---

## Option A: Instant Local Run (Zero Docker Needed)

Open PowerShell inside `backend/`:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Interactive Swagger docs: **http://127.0.0.1:8000/docs**  
Health check: **http://127.0.0.1:8000/api/health**

Then run the React frontend in a second terminal from the repo root:

```powershell
npm run dev
```

*(Vite automatically proxies `/api/*` → `http://127.0.0.1:8000`.)*

---

## Option B: Full PostgreSQL + `pgvector` Stack (Docker)

From the repository root:

```powershell
docker compose up --build
```

This starts:
- `tracecare-pgvector` on `localhost:5432` (runs `sql/init_pgvector.sql` automatically)
- `tracecare-fastapi` on `http://localhost:8000`

---

## Optional Real AI Models (Whisper + Tesseract + Gemini)

```powershell
pip install -r requirements-ai.txt
```

Set `GEMINI_API_KEY` in `backend/.env` (copy from `backend/.env.example`) to enable live Gemini synthesis inside `POST /api/rag/query`, appointment categorization, and pre-visit triage.
