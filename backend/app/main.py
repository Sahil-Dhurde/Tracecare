from __future__ import annotations

import json
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, Response
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine, get_db, init_pgvector_if_available
from .models import (
    AuditLogRecord,
    ConsentRecord,
    DocumentChunk,
    MedicationConflictRecord,
    Patient,
    ReminderRecord,
    SoapNoteRecord,
    TranscriptTurn,
    User,
)
from .schemas import (
    AppointmentCategorizeRequest,
    AppointmentTriageRequest,
    AuditCreateRequest,
    ConflictVerifyRequest,
    ConsentUpdateRequest,
    LoginRequest,
    OcrFallbackRequest,
    PatientCreateRequest,
    RagQueryRequest,
    ReminderCreateRequest,
    SoapUpdateRequest,
    VerifyOtpRequest,
)
from .security import (
    LOCKOUT_DURATION_SEC,
    MAX_FAILED_ATTEMPTS,
    create_access_token,
    generate_otp_code,
    get_optional_user,
    mask_email,
    mask_phone,
    verify_password,
)
from .seed import seed_database
from .services.gemini_triage import (
    categorize_doctors_with_gemini,
    gemini_status,
    triage_appointment_with_gemini,
)
from .services.rag import query_patient_rag
from .services.rules import evaluate_sql_rules
from .services.voice_ocr import (
    apply_vlm_fallback_lines,
    check_ai_capabilities,
    run_layout_ocr,
    transcribe_audio_dpdp,
)

STARTED_AT = time.time()
PGVECTOR_ENABLED = False


def _audit(db: Session, actor: str, role: str, patient_id: str, module: str, action: str, details: str, severity: str = "info"):
    db.add(
        AuditLogRecord(
            id=f"aud-{uuid.uuid4().hex[:10]}",
            actor=actor,
            role=role,
            patient_id=patient_id,
            module=module,
            action=action,
            details=details,
            severity=severity,
        )
    )
    db.commit()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global PGVECTOR_ENABLED
    PGVECTOR_ENABLED = init_pgvector_if_available()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "TraceCare FastAPI backend implementing RBAC auth + 6-digit 2FA, PII masking, "
        "audit logging, Whisper + diarization (DPDP auto-delete audio), Layout/VLM OCR, "
        "patient-scoped RAG (PostgreSQL + pgvector ready), and deterministic SQL dose-conflict rules."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Root Landing & Favicon (prevents 404 in browser) ─────────────────────────
@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def root() -> str:
    db_mode = "PostgreSQL + pgvector" if settings.is_postgres else "SQLite Fallback (zero-Docker)"
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>TraceCare API</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; background: #f4f5fb; color: #181d36; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; }}
    .card {{ background: #fff; border: 1px solid #e0e4f1; border-radius: 18px; padding: 32px; max-width: 520px; width: 100%; box-shadow: 0 18px 42px -18px rgba(35,45,114,0.22); }}
    .badge {{ display: inline-block; background: #eefaf5; color: #135b49; border: 1px solid #a9e7d0; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; margin-bottom: 12px; }}
    h1 {{ margin: 0 0 6px; font-size: 24px; color: #1a2145; }}
    p {{ margin: 0 0 20px; font-size: 14px; color: #474f73; line-height: 1.5; }}
    .links {{ display: grid; gap: 10px; }}
    a {{ display: block; text-decoration: none; font-weight: 700; font-size: 13px; padding: 12px 16px; border-radius: 12px; text-align: center; }}
    .primary {{ background: linear-gradient(135deg,#5367db,#4457d4); color: #fff; }}
    .secondary {{ background: #f7f8fc; color: #1a2145; border: 1px solid #e0e4f1; }}
  </style>
</head>
<body>
  <div class="card">
    <span class="badge">● Backend Online · {db_mode}</span>
    <h1>TraceCare FastAPI Server</h1>
    <p>This is the backend API running on port 8000. Open the interactive API docs below, or start the React frontend (<code>npm run dev</code>) and open <strong>localhost:5173</strong>.</p>
    <div class="links">
      <a class="primary" href="/docs">Open Swagger API Docs (/docs)</a>
      <a class="secondary" href="/api/health">View Live Health JSON (/api/health)</a>
      <a class="secondary" href="http://localhost:5173">Open React Frontend (localhost:5173)</a>
    </div>
  </div>
</body>
</html>"""


@app.get("/favicon.ico", include_in_schema=False)
def favicon() -> Response:
    return Response(status_code=204)


# ── Health & Diagnostics ─────────────────────────────────────────────────────
@app.get("/api/health")
def health(db: Session = Depends(get_db)) -> Dict[str, Any]:
    gem = gemini_status()
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "uptime_seconds": int(time.time() - STARTED_AT),
        "database": "postgresql" if settings.is_postgres else "sqlite-fallback",
        "pgvector_enabled": PGVECTOR_ENABLED,
        "dpdp_delete_raw_audio": settings.DPDP_DELETE_RAW_AUDIO,
        **gem,
        "llm_configured": gem["gemini_configured"],
        "ai_modules": check_ai_capabilities(),
        "counts": {
            "patients": db.query(Patient).count(),
            "chunks": db.query(DocumentChunk).count(),
            "conflicts": db.query(MedicationConflictRecord).count(),
            "audit_logs": db.query(AuditLogRecord).count(),
        },
    }


# ── Auth: RBAC Login + 6-Digit 2FA + Lockout ─────────────────────────────────
@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not user.active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    now = int(time.time())
    if user.locked_until and now < user.locked_until:
        wait_sec = user.locked_until - now
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Account temporarily locked after repeated failures. Retry in {wait_sec}s.",
        )

    if not verify_password(payload.password, user.salt, user.password_hash):
        user.failed_attempts = (user.failed_attempts or 0) + 1
        if user.failed_attempts >= MAX_FAILED_ATTEMPTS:
            user.locked_until = now + LOCKOUT_DURATION_SEC
            user.failed_attempts = 0
            _audit(db, user.email, user.role, "system", "Security & Auth", "Account Locked (Brute Force)", f"Locked for {LOCKOUT_DURATION_SEC}s.", "warning")
        else:
            db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    user.failed_attempts = 0
    user.locked_until = None

    if user.two_factor_enabled:
        otp = generate_otp_code()
        user.pending_otp = otp
        user.otp_expires_at = now + 300
        db.commit()
        _audit(db, user.name, user.role, "system", "Security & Auth", "2FA OTP Issued", f"6-digit OTP issued for {user.email}.", "info")
        return {
            "requires_2fa": True,
            "user_id": user.id,
            "role": user.role,
            "demo_otp_preview": otp,  # Exposed only for local hackathon demo convenience
        }

    token = create_access_token({"sub": user.id, "email": user.email, "role": user.role, "name": user.name})
    db.commit()
    _audit(db, user.name, user.role, "system", "Security & Auth", "Signed In", f"Authenticated as {user.role}.", "success")
    return {
        "requires_2fa": False,
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role, "title": user.title},
    }


@app.post("/api/auth/verify-2fa")
def verify_2fa(payload: VerifyOtpRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    user = db.query(User).filter(User.id == payload.user_id).first()
    now = int(time.time())
    if not user or not user.pending_otp or (user.otp_expires_at or 0) < now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="OTP expired or missing")
    if payload.otp_code.strip() != user.pending_otp:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid 6-digit OTP")

    user.pending_otp = None
    user.otp_expires_at = None
    token = create_access_token({"sub": user.id, "email": user.email, "role": user.role, "name": user.name})
    db.commit()
    _audit(db, user.name, user.role, "system", "Security & Auth", "2FA Verified", f"Completed 6-digit OTP login for {user.role}.", "success")
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role, "title": user.title},
    }


# ── Patients (with optional PII masking) ─────────────────────────────────────
@app.get("/api/patients")
def list_patients(mask_pii: bool = True, db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    rows = db.query(Patient).all()
    return [
        {
            "id": p.id,
            "mrn": p.mrn,
            "name": p.name,
            "age": p.age,
            "sex": p.sex,
            "blood_group": p.blood_group,
            "phone": mask_phone(p.phone, mask_pii),
            "email": mask_email(p.email, mask_pii),
            "primary_physician": p.primary_physician,
            "conditions": json.loads(p.conditions_json or "[]"),
            "allergies": json.loads(p.allergies_json or "[]"),
            "medications": json.loads(p.medications_json or "[]"),
            "risk_level": p.risk_level,
        }
        for p in rows
    ]


@app.post("/api/patients", status_code=201)
def create_patient(payload: PatientCreateRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    pid = f"pat-{uuid.uuid4().hex[:8]}"
    mrn = f"TC-2026-{uuid.uuid4().int % 9000 + 1000}"
    allergies = [{"substance": payload.allergy, "severity": "Moderate", "reaction": "Reported at intake"}] if payload.allergy else []
    patient = Patient(
        id=pid,
        mrn=mrn,
        name=payload.name.strip(),
        age=payload.age,
        sex=payload.sex,
        blood_group=payload.blood_group,
        phone=payload.phone,
        email=payload.email,
        conditions_json=json.dumps([payload.primary_condition]),
        allergies_json=json.dumps(allergies),
        medications_json="[]",
        risk_level="Low",
    )
    db.add(patient)
    db.add(ConsentRecord(patient_id=pid, recording_consent=False))
    db.commit()
    _audit(db, "Clinic Staff", "doctor", pid, "Patient Record", "Patient Registered", f"Created {patient.name} ({mrn}).", "success")
    return {"id": pid, "mrn": mrn, "name": patient.name}


# ── Consents & DPDP Audio Privacy ────────────────────────────────────────────
@app.get("/api/consents/{patient_id}")
def get_consent(patient_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    rec = db.query(ConsentRecord).filter(ConsentRecord.patient_id == patient_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Consent record not found")
    return {
        "patient_id": rec.patient_id,
        "recording_consent": rec.recording_consent,
        "ai_summary_consent": rec.ai_summary_consent,
        "reminder_consent": rec.reminder_consent,
        "cross_doc_safety_consent": rec.cross_doc_safety_consent,
        "auto_delete_audio": rec.auto_delete_audio,
    }


@app.put("/api/consents/{patient_id}")
def update_consent(patient_id: str, payload: ConsentUpdateRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    rec = db.query(ConsentRecord).filter(ConsentRecord.patient_id == patient_id).first()
    if not rec:
        rec = ConsentRecord(patient_id=patient_id)
        db.add(rec)
    for field, val in payload.model_dump(exclude_none=True).items():
        setattr(rec, field, val)
    db.commit()
    _audit(db, "User", "patient", patient_id, "Consent Management", "Consent Updated", json.dumps(payload.model_dump(exclude_none=True)), "success")
    return get_consent(patient_id, db)


# ── Whisper + Diarization (DPDP Consent Gate + Immediate Audio Deletion) ─────
@app.post("/api/voice/transcribe")
async def transcribe_voice(
    patient_id: str = Form("pat-aarav"),
    language: str = Form("en"),
    audio: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    consent = db.query(ConsentRecord).filter(ConsentRecord.patient_id == patient_id).first()
    if not consent or not consent.recording_consent:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="DPDP Consent Gate: Recording consent must be enabled before transcription.",
        )

    raw_bytes = await audio.read()
    result = transcribe_audio_dpdp(raw_bytes, audio.filename or "consult.webm", language)

    for turn in result["turns"]:
        db.add(
            TranscriptTurn(
                id=f"tr-{uuid.uuid4().hex[:10]}",
                patient_id=patient_id,
                timestamp=turn["timestamp"],
                speaker=turn["speaker"],
                speaker_name="Dr. Ananya Deshmukh" if turn["speaker"] == "Doctor" else patient_id,
                language=language,
                text=turn["text"],
            )
        )
    db.commit()
    _audit(
        db,
        "Whisper Pipeline",
        "System",
        patient_id,
        "Consultation Memory",
        "Audio Transcribed & Purged (DPDP)",
        f"Engine: {result['engine']}. Raw audio deleted: {result['raw_audio_deleted']}.",
        "success",
    )
    return result


# ── Layout OCR + VLM Fallback ────────────────────────────────────────────────
@app.post("/api/ocr/scan")
async def ocr_scan(
    patient_id: str = Form("pat-aarav"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    raw_bytes = await file.read()
    result = run_layout_ocr(raw_bytes, file.filename or "report.pdf", file.content_type or "")
    _audit(
        db,
        "OCR Pipeline",
        "System",
        patient_id,
        "Smart Report OCR",
        "Scan Processed",
        f"{result['file_name']} via {result['engine']} ({result['flagged_count']} low-confidence lines).",
        "warning" if result["flagged_count"] > 0 else "success",
    )
    return result


@app.post("/api/ocr/vlm-fallback")
def ocr_vlm_fallback(payload: OcrFallbackRequest) -> Dict[str, Any]:
    return apply_vlm_fallback_lines(payload.file_name, payload.lines)


# ── Patient-Scoped ID-Filtered RAG (pgvector ready) ──────────────────────────
@app.post("/api/rag/query")
def rag_query(payload: RagQueryRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    res = query_patient_rag(db, payload.patient_id, payload.query, payload.top_k)
    _audit(
        db,
        "RAG Engine",
        "System",
        payload.patient_id,
        "Ask Patient Record",
        "Insufficient Evidence" if res["insufficient_evidence"] else "Cited RAG Query",
        f"Query: {payload.query[:80]} | Scoped docs: {res['scoped_doc_count']}/{res['total_corpus_docs']}",
        "warning" if res["insufficient_evidence"] else "info",
    )
    return res


# ── SQL Dose-Conflict & Allergy Rules + Verification ─────────────────────────
@app.get("/api/safety/rules/{patient_id}")
def safety_rules(patient_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    return evaluate_sql_rules(db, patient_id)


@app.get("/api/conflicts")
def list_conflicts(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    rows = db.query(MedicationConflictRecord).all()
    return [
        {
            "id": c.id,
            "patient_id": c.patient_id,
            "medication_name": c.medication_name,
            "severity": c.severity,
            "summary": c.summary,
            "source_a_title": c.source_a_title,
            "source_a_entry": c.source_a_entry,
            "source_b_title": c.source_b_title,
            "source_b_entry": c.source_b_entry,
            "status": c.status,
            "verified_by": c.verified_by,
            "verification_note": c.verification_note,
        }
        for c in rows
    ]


@app.post("/api/conflicts/{conflict_id}/verify")
def verify_conflict(
    conflict_id: str,
    payload: ConflictVerifyRequest,
    user: Dict[str, Any] | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    row = db.query(MedicationConflictRecord).filter(MedicationConflictRecord.id == conflict_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Conflict not found")
    actor = user.get("name") if user else "Dr. Ananya Deshmukh"
    row.status = payload.status
    row.verified_by = actor
    row.verification_note = payload.note
    db.commit()
    _audit(db, actor, "doctor", row.patient_id, "Safety & Conflicts", f"Verified {row.medication_name}", payload.note, "success")
    return {"id": row.id, "status": row.status, "verified_by": row.verified_by}


# ── SOAP Notes ───────────────────────────────────────────────────────────────
@app.get("/api/soap/{patient_id}")
def get_soap(patient_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    row = db.query(SoapNoteRecord).filter(SoapNoteRecord.patient_id == patient_id).first()
    if not row:
        return {"patient_id": patient_id, "status": "Not Generated", "version": 0, "subjective": "", "objective": "", "assessment": "", "plan": ""}
    return {
        "patient_id": row.patient_id,
        "status": row.status,
        "version": row.version,
        "subjective": row.subjective,
        "objective": row.objective,
        "assessment": row.assessment,
        "plan": row.plan,
        "approved_by": row.approved_by,
    }


@app.put("/api/soap/{patient_id}")
def update_soap(patient_id: str, payload: SoapUpdateRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    row = db.query(SoapNoteRecord).filter(SoapNoteRecord.patient_id == patient_id).first()
    if not row:
        row = SoapNoteRecord(patient_id=patient_id, version=1)
        db.add(row)
    else:
        row.version += 1
    row.status = payload.status
    row.subjective = payload.subjective
    row.objective = payload.objective
    row.assessment = payload.assessment
    row.plan = payload.plan
    if payload.status == "Approved":
        row.approved_by = payload.approved_by or "Dr. Ananya Deshmukh"
        row.approved_at = datetime.now(timezone.utc)
    db.commit()
    _audit(db, row.approved_by or "Dr. Ananya Deshmukh", "doctor", patient_id, "SOAP Notes", f"SOAP {payload.status} (v{row.version})", "", "success")
    return get_soap(patient_id, db)


# ── Dual-Gate Reminders with Retry Recovery ──────────────────────────────────
@app.get("/api/reminders")
def list_reminders(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    rows = db.query(ReminderRecord).all()
    return [
        {
            "id": r.id,
            "patient_id": r.patient_id,
            "category": r.category,
            "title": r.title,
            "scheduled_for": r.scheduled_for,
            "channel": r.channel,
            "doctor_approved": r.doctor_approved,
            "patient_confirmed": r.patient_confirmed,
            "delivery_status": r.delivery_status,
            "retry_count": r.retry_count,
            "last_action_note": r.last_action_note,
        }
        for r in rows
    ]


@app.post("/api/reminders", status_code=201)
def create_reminder(payload: ReminderCreateRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    rid = f"rem-{uuid.uuid4().hex[:8]}"
    row = ReminderRecord(
        id=rid,
        patient_id=payload.patient_id,
        category=payload.category,
        title=payload.title,
        scheduled_for=payload.scheduled_for,
        channel=payload.channel,
        last_action_note="Created as draft — requires both doctor approval and patient confirmation.",
    )
    db.add(row)
    db.commit()
    _audit(db, "User", "doctor", payload.patient_id, "Follow-Up Reminders", "Draft Created", payload.title, "info")
    return {"id": rid, "delivery_status": row.delivery_status}


@app.post("/api/reminders/{reminder_id}/approve")
def approve_reminder(reminder_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    r = db.query(ReminderRecord).filter(ReminderRecord.id == reminder_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reminder not found")
    r.doctor_approved = True
    r.delivery_status = "Ready to Queue" if r.patient_confirmed else "Awaiting Approvals"
    r.last_action_note = "Doctor approval recorded."
    db.commit()
    _audit(db, "Dr. Ananya Deshmukh", "doctor", r.patient_id, "Follow-Up Reminders", "Gate 1 Approved", r.title, "success")
    return {"id": r.id, "delivery_status": r.delivery_status}


@app.post("/api/reminders/{reminder_id}/confirm")
def confirm_reminder(reminder_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    r = db.query(ReminderRecord).filter(ReminderRecord.id == reminder_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reminder not found")
    r.patient_confirmed = True
    r.delivery_status = "Ready to Queue" if r.doctor_approved else "Awaiting Approvals"
    r.last_action_note = "Patient confirmation recorded."
    db.commit()
    _audit(db, "Patient", "patient", r.patient_id, "Follow-Up Reminders", "Gate 2 Confirmed", r.title, "success")
    return {"id": r.id, "delivery_status": r.delivery_status}


@app.post("/api/reminders/{reminder_id}/retry")
def retry_reminder(reminder_id: str, db: Session = Depends(get_db)) -> Dict[str, Any]:
    r = db.query(ReminderRecord).filter(ReminderRecord.id == reminder_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reminder not found")
    if not (r.doctor_approved and r.patient_confirmed):
        raise HTTPException(status_code=400, detail="Both doctor approval and patient confirmation are required")
    r.retry_count = (r.retry_count or 0) + 1
    r.delivery_status = "Delivered (Simulated)"
    r.last_action_note = f"Retry #{r.retry_count} succeeded (simulated)."
    db.commit()
    _audit(db, "System", "System", r.patient_id, "Follow-Up Reminders", "Reminder Retry Succeeded", f"{r.title} (attempt #{r.retry_count})", "success")
    return {"id": r.id, "retry_count": r.retry_count, "delivery_status": r.delivery_status}


# ── Gemini AI Appointment Categorization & Triage ────────────────────────────
@app.post("/api/appointments/categorize")
def appointment_categorize(payload: AppointmentCategorizeRequest) -> Dict[str, Any]:
    return categorize_doctors_with_gemini(
        user_input=payload.user_input,
        language=payload.language,
        doctors=[d.model_dump() for d in payload.doctors],
    )


@app.post("/api/appointments/triage")
def appointment_triage(payload: AppointmentTriageRequest, db: Session = Depends(get_db)) -> Dict[str, Any]:
    res = triage_appointment_with_gemini(payload.model_dump())
    engine_label = f"Gemini ({res.get('model')})" if res.get("used_gemini") else "Local Fallback Needed"
    _audit(
        db,
        "Gemini Triage Service",
        "System",
        payload.patient_id,
        "Appointment Booking",
        "Pre-Visit AI Triage Requested",
        f"Doctor: {payload.doctor_name or payload.doctor_category} | Engine: {engine_label}",
        "success" if res.get("used_gemini") else "info",
    )
    return res


# ── Audit Logs ───────────────────────────────────────────────────────────────
@app.get("/api/audit")
def list_audit_logs(limit: int = 100, db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    rows = db.query(AuditLogRecord).order_by(AuditLogRecord.timestamp.desc()).limit(limit).all()
    return [
        {
            "id": a.id,
            "timestamp": a.timestamp.isoformat() if a.timestamp else "",
            "actor": a.actor,
            "role": a.role,
            "patient_id": a.patient_id,
            "module": a.module,
            "action": a.action,
            "details": a.details,
            "severity": a.severity,
        }
        for a in rows
    ]


@app.post("/api/audit", status_code=201)
def create_audit_log(payload: AuditCreateRequest, db: Session = Depends(get_db)) -> Dict[str, str]:
    _audit(db, payload.actor, payload.role, payload.patient_id, payload.module, payload.action, payload.details, payload.severity)
    return {"status": "logged"}
