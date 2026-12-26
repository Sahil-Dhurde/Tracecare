from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True)
    name = Column(String(120), nullable=False)
    email = Column(String(160), unique=True, index=True, nullable=False)
    role = Column(String(24), nullable=False, index=True)  # doctor | patient | admin
    title = Column(String(120), default="")
    salt = Column(String(64), nullable=False)
    password_hash = Column(String(128), nullable=False)
    two_factor_enabled = Column(Boolean, default=False)
    pending_otp = Column(String(12), nullable=True)
    otp_expires_at = Column(Integer, nullable=True)
    failed_attempts = Column(Integer, default=0)
    locked_until = Column(Integer, nullable=True)
    active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=utcnow)


class Patient(Base):
    __tablename__ = "patients"

    id = Column(String(64), primary_key=True)
    mrn = Column(String(48), unique=True, index=True, nullable=False)
    name = Column(String(120), nullable=False)
    age = Column(Integer, nullable=False)
    sex = Column(String(16), nullable=False)
    blood_group = Column(String(12), default="O+")
    phone = Column(String(64), default="")
    email = Column(String(160), default="")
    primary_physician = Column(String(120), default="Dr. Ananya Deshmukh")
    conditions_json = Column(Text, default="[]")
    allergies_json = Column(Text, default="[]")
    medications_json = Column(Text, default="[]")
    risk_level = Column(String(24), default="Moderate")
    created_at = Column(DateTime, default=utcnow)


class ConsentRecord(Base):
    __tablename__ = "consents"

    patient_id = Column(String(64), ForeignKey("patients.id"), primary_key=True)
    recording_consent = Column(Boolean, default=False)
    ai_summary_consent = Column(Boolean, default=True)
    reminder_consent = Column(Boolean, default=True)
    cross_doc_safety_consent = Column(Boolean, default=True)
    auto_delete_audio = Column(Boolean, default=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class DocumentChunk(Base):
    """Patient-scoped document chunks backing ID-filtered RAG retrieval."""

    __tablename__ = "document_chunks"

    id = Column(String(64), primary_key=True)
    patient_id = Column(String(64), ForeignKey("patients.id"), index=True, nullable=False)
    doc_id = Column(String(64), index=True, nullable=False)
    doc_title = Column(String(200), nullable=False)
    doc_type = Column(String(64), nullable=False)
    page_or_time = Column(String(32), default="p.1")
    content = Column(Text, nullable=False)
    highlight_snippet = Column(String(240), default="")
    embedding_json = Column(Text, default="[]")
    confidence = Column(Integer, default=96)
    created_at = Column(DateTime, default=utcnow)


class TranscriptTurn(Base):
    __tablename__ = "transcript_turns"

    id = Column(String(64), primary_key=True)
    patient_id = Column(String(64), ForeignKey("patients.id"), index=True, nullable=False)
    timestamp = Column(String(16), nullable=False)
    speaker = Column(String(24), nullable=False)  # Doctor | Patient
    speaker_name = Column(String(120), nullable=False)
    language = Column(String(8), default="en")
    text = Column(Text, nullable=False)
    tag = Column(String(32), nullable=True)
    created_at = Column(DateTime, default=utcnow)


class SoapNoteRecord(Base):
    __tablename__ = "soap_notes"

    patient_id = Column(String(64), ForeignKey("patients.id"), primary_key=True)
    status = Column(String(32), default="Pending Review")
    version = Column(Integer, default=1)
    subjective = Column(Text, default="")
    objective = Column(Text, default="")
    assessment = Column(Text, default="")
    plan = Column(Text, default="")
    approved_by = Column(String(120), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class MedicationConflictRecord(Base):
    __tablename__ = "medication_conflicts"

    id = Column(String(64), primary_key=True)
    patient_id = Column(String(64), ForeignKey("patients.id"), index=True, nullable=False)
    medication_name = Column(String(120), nullable=False)
    severity = Column(String(24), default="High")
    summary = Column(Text, nullable=False)
    source_a_title = Column(String(200), nullable=False)
    source_a_entry = Column(Text, nullable=False)
    source_b_title = Column(String(200), nullable=False)
    source_b_entry = Column(Text, nullable=False)
    status = Column(String(64), default="Needs Doctor Verification")
    verified_by = Column(String(120), nullable=True)
    verification_note = Column(Text, nullable=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class ReminderRecord(Base):
    __tablename__ = "reminders"

    id = Column(String(64), primary_key=True)
    patient_id = Column(String(64), ForeignKey("patients.id"), index=True, nullable=False)
    category = Column(String(64), nullable=False)
    title = Column(String(200), nullable=False)
    scheduled_for = Column(String(64), nullable=False)
    channel = Column(String(48), default="Simulated In-App")
    doctor_approved = Column(Boolean, default=False)
    patient_confirmed = Column(Boolean, default=False)
    delivery_status = Column(String(48), default="Awaiting Approvals")
    retry_count = Column(Integer, default=0)
    last_action_note = Column(Text, default="")
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class AuditLogRecord(Base):
    __tablename__ = "audit_logs"

    id = Column(String(64), primary_key=True)
    timestamp = Column(DateTime, default=utcnow, index=True)
    actor = Column(String(120), nullable=False)
    role = Column(String(24), nullable=False)
    patient_id = Column(String(64), default="system", index=True)
    module = Column(String(80), nullable=False)
    action = Column(String(140), nullable=False)
    details = Column(Text, default="")
    severity = Column(String(16), default="info")
