from __future__ import annotations

import logging
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field

from ..config import settings

logger = logging.getLogger(__name__)


DoctorCategoryLiteral = Literal[
    "Allopathy",
    "Homeopathy",
    "Ayurvedic",
    "Naturopathy",
    "Physiotherapy",
]


class GeminiDoctorCategorization(BaseModel):
    recommended_category: DoctorCategoryLiteral = Field(
        description="Primary doctor category best suited to the patient's input."
    )
    secondary_categories: List[DoctorCategoryLiteral] = Field(
        default_factory=list,
        description="Other relevant doctor categories to also surface if helpful.",
    )
    matched_doctor_ids: List[str] = Field(
        default_factory=list,
        description="Doctor IDs from the provided list ranked from best match to least match.",
    )
    detected_symptoms: List[str] = Field(
        default_factory=list,
        description="Short symptom or care-goal phrases extracted from the patient's input.",
    )
    reasoning: str = Field(
        description="Concise 1-2 sentence explanation of why this category and these doctors fit."
    )


class HistoryFactorItem(BaseModel):
    label: str = Field(description="Short category label, e.g., Chronic Condition or Drug Conflict.")
    detail: str = Field(description="Concrete finding linked from the patient's old records or upload.")


class GeminiAppointmentTriage(BaseModel):
    predicted_cause: str = Field(
        description="Likely clinical cause/explanation grounded in the patient's previous records, uploaded report, current symptoms, and duration. Do not claim a definitive diagnosis."
    )
    cause_confidence: Literal["High", "Moderate", "Preliminary"] = Field(
        description="Confidence based on how strongly current symptoms align with existing records."
    )
    treatment_needed: Literal["Urgent", "Today"] = Field(
        description="Urgent if red-flag symptoms, active drug conflicts, severe allergies, or rapid worsening are present; otherwise Today for same-day routine/priority review."
    )
    urgency_reasons: List[str] = Field(
        description="2-4 short bullet reasons explaining the Urgent or Today classification."
    )
    matched_history_factors: List[HistoryFactorItem] = Field(
        default_factory=list,
        description="Key facts from past records or the uploaded previous appointment report that support the assessment.",
    )
    recommended_questions: List[str] = Field(
        default_factory=list,
        description="2-3 concise follow-up questions the doctor should ask during the consultation.",
    )
    clinical_summary_note: str = Field(
        description="1-2 sentence handoff summary prepared for the doctor."
    )


def _has_real_gemini_key() -> bool:
    key = settings.GEMINI_API_KEY.strip()
    if not key:
        return False
    return not key.lower().startswith(("your_gemini", "replace_with", "changeme"))


def _is_gemini_available() -> bool:
    if not _has_real_gemini_key():
        return False
    try:
        from google import genai  # noqa: F401
        return True
    except Exception:
        return False


def gemini_status() -> Dict[str, Any]:
    sdk_installed = False
    try:
        from google import genai  # noqa: F401
        sdk_installed = True
    except Exception:
        sdk_installed = False
    key_ok = _has_real_gemini_key()
    return {
        "gemini_configured": key_ok and sdk_installed,
        "gemini_key_present": key_ok,
        "gemini_sdk_installed": sdk_installed,
        "gemini_model": settings.GEMINI_MODEL,
    }


def categorize_doctors_with_gemini(
    user_input: str,
    language: str,
    doctors: List[Dict[str, Any]],
) -> Dict[str, Any]:
    if not _is_gemini_available():
        return {
            "used_gemini": False,
            "reason": "GEMINI_API_KEY not configured or google-genai SDK not installed.",
        }

    from google import genai

    doctor_lines = "\n".join(
        f"- id={d.get('id')} | name={d.get('name')} | category={d.get('category')} | "
        f"specialization={d.get('specialization')} | keywords={', '.join(d.get('keywords', [])[:12])}"
        for d in doctors
    )

    prompt = (
        f"Patient input (language={language}): {user_input}\n\n"
        f"Available doctors:\n{doctor_lines}\n\n"
        "Task: Categorize the patient's request into the best matching medical system "
        "(Allopathy, Homeopathy, Ayurvedic, Naturopathy, or Physiotherapy) and rank the most "
        "relevant doctor IDs from the available list. If the user explicitly names a system "
        "(including spellings like 'aurvedik', 'homeo', 'allopathy', or Hindi/Marathi terms), "
        "prioritize that category. If symptoms are acute/severe (e.g. chest pain, diabetes dose conflict, "
        "high fever, breathing difficulty), prefer Allopathy."
    )

    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        interaction = client.interactions.create(
            model=settings.GEMINI_MODEL,
            system_instruction=(
                "You are TraceCare's multilingual medical routing assistant. "
                "Always respond strictly in JSON matching the schema. Do not diagnose or prescribe."
            ),
            input=prompt,
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": GeminiDoctorCategorization.model_json_schema(),
            },
            store=False,
        )
        parsed = GeminiDoctorCategorization.model_validate_json(interaction.output_text)
        return {
            "used_gemini": True,
            "model": settings.GEMINI_MODEL,
            "result": parsed.model_dump(),
        }
    except Exception as exc:
        logger.warning("Gemini categorization failed: %s", exc)
        return {
            "used_gemini": False,
            "reason": f"Gemini call failed: {exc}",
        }


def triage_appointment_with_gemini(payload: Dict[str, Any]) -> Dict[str, Any]:
    if not _is_gemini_available():
        return {
            "used_gemini": False,
            "reason": "GEMINI_API_KEY not configured or google-genai SDK not installed.",
        }

    from google import genai

    context_parts = [
        f"Patient: {payload.get('patient_name') or payload.get('patient_id')} "
        f"(Age: {payload.get('age') or 'Unknown'}, Sex: {payload.get('sex') or 'Unknown'})",
        f"Selected Doctor: {payload.get('doctor_name') or 'Assigned Doctor'} ({payload.get('doctor_category')})",
        f"Current Issue (voice/text): {payload.get('symptom_description')}",
        f"Duration: {payload.get('duration') or 'Not specified'}",
        f"Known Conditions: {', '.join(payload.get('conditions') or []) or 'None documented'}",
        f"Allergies: {', '.join(payload.get('allergies') or []) or 'None documented'}",
        f"Active Medications: {', '.join(payload.get('medications') or []) or 'None documented'}",
        f"Open Safety/Medication Conflicts: {', '.join(payload.get('conflicts') or []) or 'None'}",
        f"Latest Vitals: {payload.get('latest_vitals') or 'Not available'}",
    ]

    prev_consults: List[str] = payload.get("previous_consultations") or []
    if prev_consults:
        context_parts.append("Previous Consultations:\n- " + "\n- ".join(prev_consults[:6]))

    if payload.get("uploaded_file_name"):
        context_parts.append(
            f"Uploaded Last Appointment Details ({payload['uploaded_file_name']}):\n"
            f"{(payload.get('uploaded_file_excerpt') or 'File attached without text preview.')[:1500]}"
        )

    prompt = (
        "\n".join(context_parts)
        + "\n\nAnalyze this pre-visit booking for the assigned doctor. "
        "Predict the most likely underlying cause strictly based on the previous data + current input + uploaded details, "
        "and classify treatment_needed as either 'Urgent' (needs immediate/priority attention today due to red flags, conflicts, "
        "neurological/cardiac/respiratory risk, severe allergies, or uncontrolled condition) or 'Today' (safe for scheduled same-day review). "
        "Keep every explanation concise, factual, and clearly grounded in the provided patient records."
    )

    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        interaction = client.interactions.create(
            model=settings.GEMINI_MODEL,
            system_instruction=(
                "You are TraceCare's clinical pre-visit triage assistant. "
                "The AI remembers; the doctor decides. Never invent medical history facts that are not in the input. "
                "Always output strict JSON matching the schema."
            ),
            input=prompt,
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": GeminiAppointmentTriage.model_json_schema(),
            },
            store=False,
        )
        parsed = GeminiAppointmentTriage.model_validate_json(interaction.output_text)
        return {
            "used_gemini": True,
            "model": settings.GEMINI_MODEL,
            "result": parsed.model_dump(),
        }
    except Exception as exc:
        logger.warning("Gemini triage failed: %s", exc)
        return {
            "used_gemini": False,
            "reason": f"Gemini call failed: {exc}",
        }
