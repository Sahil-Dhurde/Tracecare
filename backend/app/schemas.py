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


class DoctorSummaryInput(BaseModel):
    id: str
    name: str
    category: str
    specialization: str
    keywords: List[str] = []


class AppointmentCategorizeRequest(BaseModel):
    user_input: str = Field(..., min_length=2)
    language: str = "en"
    doctors: List[DoctorSummaryInput] = []


class AppointmentTriageRequest(BaseModel):
    patient_id: str
    patient_name: str = ""
    age: Optional[int] = None
    sex: Optional[str] = None
    conditions: List[str] = []
    allergies: List[str] = []
    medications: List[str] = []
    conflicts: List[str] = []
    latest_vitals: Optional[str] = None
    previous_consultations: List[str] = []
    symptom_description: str = Field(..., min_length=2)
    duration: str = "Not specified"
    doctor_category: str = "Allopathy"
    doctor_name: str = ""
    uploaded_file_name: Optional[str] = None
    uploaded_file_excerpt: Optional[str] = None
