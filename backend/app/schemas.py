from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str
    password: str


class VerifyOtpRequest(BaseModel):
    user_id: str
    otp_code: str


class ConsentUpdateRequest(BaseModel):
    recording_consent: Optional[bool] = None
    ai_summary_consent: Optional[bool] = None
    reminder_consent: Optional[bool] = None
    cross_doc_safety_consent: Optional[bool] = None
    auto_delete_audio: Optional[bool] = None


class RagQueryRequest(BaseModel):
    patient_id: str
    query: str = Field(..., min_length=2)
    top_k: int = Field(default=3, ge=1, le=10)


class ConflictVerifyRequest(BaseModel):
    status: str
    note: str = "Source documents reviewed directly by physician."


class SoapUpdateRequest(BaseModel):
    status: str
    subjective: str
    objective: str
    assessment: str
    plan: str
    approved_by: Optional[str] = None


class ReminderCreateRequest(BaseModel):
    patient_id: str
    category: str
    title: str
    scheduled_for: str
    channel: str = "Simulated In-App"


class AuditCreateRequest(BaseModel):
    actor: str = "Workspace User"
    role: str = "doctor"
    patient_id: str = "pat-aarav"
    module: str
    action: str
    details: str = ""
    severity: str = "info"


class OcrFallbackRequest(BaseModel):
    file_name: str
    lines: List[dict]


class PatientCreateRequest(BaseModel):
    name: str
    age: int = Field(..., ge=0, le=120)
    sex: str
    blood_group: str = "O+"
    phone: str = ""
    email: str = ""
    primary_condition: str
    allergy: Optional[str] = None
