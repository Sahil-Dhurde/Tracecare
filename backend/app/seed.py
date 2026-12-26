from __future__ import annotations

import json
import uuid

from sqlalchemy.orm import Session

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
from .security import generate_salt, hash_password


def _make_audit(db: Session, actor: str, role: str, patient_id: str, module: str, action: str, details: str, severity: str = "info"):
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


def seed_database(db: Session) -> None:
    if db.query(User).first() is not None:
        return

    # 1. Default RBAC Users (salted PBKDF2-SHA256)
    default_users = [
        ("usr-doc-1", "Dr. Ananya Deshmukh", "doctor@tracecare.demo", "doctor", "MD, Internal Medicine", "Doctor@123", True),
        ("usr-pat-1", "Aarav Mehta", "patient@tracecare.demo", "patient", "Registered Patient", "Patient@123", False),
        ("usr-adm-1", "Rohan Kulkarni", "admin@tracecare.demo", "admin", "Clinic Operations Admin", "Admin@123", True),
    ]
    for uid, name, email, role, title, raw_pw, two_fa in default_users:
        salt = generate_salt(16)
        db.add(
            User(
                id=uid,
                name=name,
                email=email,
                role=role,
                title=title,
                salt=salt,
                password_hash=hash_password(raw_pw, salt),
                two_factor_enabled=two_fa,
                active=True,
            )
        )

    # 2. Seed 5 Synthetic Patients aligned with Frontend IDs
    patients_seed = [
        {
            "id": "pat-aarav",
            "mrn": "TC-2026-1042",
            "name": "Aarav Mehta",
            "age": 54,
            "sex": "Male",
            "blood_group": "B+",
            "phone": "+91 98230 00421",
            "email": "patient@tracecare.demo",
            "conditions": ["Type 2 Diabetes Mellitus", "Stage 1 Hypertension"],
            "allergies": [
                {"substance": "Penicillin", "severity": "Severe", "reaction": "Anaphylactic rash & swelling (2014)"},
                {"substance": "Sulfonamides (Sulfa drugs)", "severity": "Moderate", "reaction": "Generalized hives (2018)"},
            ],
            "medications": [
                {"name": "Metformin", "dosage": "500 mg (vs 1000 mg conflict)", "frequency": "Twice daily", "status": "Conflict"},
                {"name": "Telmisartan", "dosage": "40 mg", "frequency": "Once daily (Morning)", "status": "Active"},
                {"name": "Atorvastatin", "dosage": "10 mg (20 mg suggested at ER)", "frequency": "Once daily (Bedtime)", "status": "Conflict"},
            ],
            "risk_level": "Moderate",
            "recording_consent": True,
        },
        {
            "id": "pat-meera",
            "mrn": "TC-2026-1088",
            "name": "Meera Joshi",
            "age": 39,
            "sex": "Female",
            "blood_group": "O+",
            "phone": "+91 98230 01881",
            "email": "meera.joshi@tracecare.demo",
            "conditions": ["Hypothyroidism", "Iron Deficiency Anemia"],
            "allergies": [],
            "medications": [
                {"name": "Levothyroxine", "dosage": "50 mcg", "frequency": "Once daily (Morning)", "status": "Active"},
                {"name": "Ferrous Ascorbate", "dosage": "100 mg", "frequency": "Once daily (4h apart)", "status": "Active"},
            ],
            "risk_level": "Low",
            "recording_consent": True,
        },
        {
            "id": "pat-vikram",
            "mrn": "TC-2026-1114",
            "name": "Vikram Nair",
            "age": 62,
            "sex": "Male",
            "blood_group": "A+",
            "phone": "+91 98230 01141",
            "email": "vikram.nair@tracecare.demo",
            "conditions": ["Post-PCI Stent (2024)", "Dyslipidemia"],
            "allergies": [
                {"substance": "Ibuprofen (NSAIDs)", "severity": "Moderate", "reaction": "Gastric irritation"},
            ],
            "medications": [
                {"name": "Aspirin", "dosage": "75 mg", "frequency": "Once daily", "status": "Active"},
                {"name": "Rosuvastatin", "dosage": "20 mg", "frequency": "Once daily (Night)", "status": "Active"},
                {"name": "Ibuprofen", "dosage": "400 mg PRN (External Walk-In)", "frequency": "As needed", "status": "Conflict"},
            ],
            "risk_level": "Elevated",
            "recording_consent": False,
        },
        {
            "id": "pat-priya",
            "mrn": "TC-2026-1160",
            "name": "Priya Kulkarni",
            "age": 28,
            "sex": "Female",
            "blood_group": "AB+",
            "phone": "+91 98230 01160",
            "email": "priya.k@tracecare.demo",
            "conditions": ["Mild Seasonal Asthma", "Migraine"],
            "allergies": [],
            "medications": [
                {"name": "Budesonide Inhaler", "dosage": "200 mcg", "frequency": "PRN winter pollen", "status": "Active"},
            ],
            "risk_level": "Low",
            "recording_consent": True,
        },
        {
            "id": "pat-rajesh",
            "mrn": "TC-2026-1203",
            "name": "Rajesh Patil",
            "age": 48,
            "sex": "Male",
            "blood_group": "O+",
            "phone": "+91 98230 01203",
            "email": "rajesh.patil@tracecare.demo",
            "conditions": ["Elevated Blood Pressure", "Pre-Diabetes"],
            "allergies": [],
            "medications": [
                {"name": "Amlodipine", "dosage": "5 mg", "frequency": "Once daily (Morning)", "status": "Active"},
            ],
            "risk_level": "Moderate",
            "recording_consent": True,
        },
    ]

    for p in patients_seed:
        db.add(
            Patient(
                id=p["id"],
                mrn=p["mrn"],
                name=p["name"],
                age=p["age"],
                sex=p["sex"],
                blood_group=p["blood_group"],
                phone=p["phone"],
                email=p["email"],
                conditions_json=json.dumps(p["conditions"]),
                allergies_json=json.dumps(p["allergies"]),
                medications_json=json.dumps(p["medications"]),
                risk_level=p["risk_level"],
            )
        )
        db.add(
            ConsentRecord(
                patient_id=p["id"],
                recording_consent=p["recording_consent"],
                ai_summary_consent=True,
                reminder_consent=True,
                cross_doc_safety_consent=True,
                auto_delete_audio=True,
            )
        )

    # 3. Patient-Scoped Document Chunks (for ID-filtered RAG)
    chunks = [
        ("chk-1", "pat-aarav", "doc-visit-oct", "Clinic Visit Note — Oct 12, 2026", "Visit Note", "p.1",
         "54-year-old male with Type 2 Diabetes Mellitus (diagnosed 2019) and Stage 1 Hypertension. Severe allergy to Penicillin (anaphylactic rash, 2014) and moderate allergy to Sulfonamides (hives, 2018).",
         "severe allergy to Penicillin"),
        ("chk-2", "pat-aarav", "doc-rx-204", "Clinic Prescription Rx-204", "Prescription", "p.1",
         "Tab. Metformin 500 mg — 1 tablet twice daily after meals. Tab. Telmisartan 40 mg once daily morning. Tab. Atorvastatin 10 mg once daily bedtime.",
         "Tab. Metformin 500 mg"),
        ("chk-3", "pat-aarav", "doc-discharge-nov", "City Care Discharge Summary — Nov 04, 2026", "Discharge Summary", "p.1",
         "Urgent care admission for mild dehydration; capillary glucose on arrival: 242 mg/dL. Discharge medication line lists Metformin 1000 mg twice daily (2000 mg/day) and suggests reassessing Atorvastatin 20 mg HS.",
         "Metformin 1000 mg twice daily"),
        ("chk-4", "pat-aarav", "doc-lab-dec", "Biochemistry Lab Panel — Dec 02, 2026", "Lab Report", "p.2",
         "HbA1c 7.4% (down from 7.7% in Oct 2026). Fasting glucose 138 mg/dL. LDL cholesterol 108 mg/dL. Urine microalbumin/creatinine ratio NOT included — recommended before March 2027 follow-up.",
         "Urine microalbumin/creatinine ratio NOT included"),
        ("chk-5", "pat-aarav", "doc-transcript-today", "Consultation Transcript — Dec 20, 2026", "Transcript", "01:49",
         "Patient reports occasional morning fatigue and mild tingling in toes at night. Wife noticed discharge paper listed Metformin 1000 mg BID while clinic Rx says 500 mg BID; patient continued 500 mg BID. Re-confirmed Penicillin and Sulfa allergies.",
         "continued taking 500 mg twice daily"),
        ("chk-6", "pat-meera", "doc-meera-visit", "Endocrinology Follow-Up — Nov 18, 2026", "Visit Note", "p.1",
         "TSH 3.1 mIU/L on Levothyroxine 50 mcg daily. Hemoglobin 10.6 g/dL (up from 9.8 g/dL), ferritin 14 ng/mL on oral ferrous ascorbate 100 mg daily separated by 4 hours.",
         "TSH 3.1 mIU/L"),
        ("chk-7", "pat-vikram", "doc-vikram-cardio", "Cardiology Preventive Review — Oct 30, 2026", "Visit Note", "p.1",
         "62-year-old male post-PCI stent (Feb 2024), BP 130/78 mmHg, LDL 72 mg/dL on Rosuvastatin 20 mg nightly and Aspirin 75 mg daily. Documented moderate allergy/sensitivity to Ibuprofen (NSAIDs).",
         "Ibuprofen (NSAIDs)"),
        ("chk-8", "pat-vikram", "doc-vikram-ortho", "External Urgent Walk-In Note — Dec 09, 2026", "Discharge Summary", "p.1",
         "Acute knee strain discharge advice: topical gel and PRN Ibuprofen 400 mg after food. External clinic did not list NSAID gastric sensitivity or concurrent Aspirin therapy.",
         "PRN Ibuprofen 400 mg"),
        ("chk-9", "pat-priya", "doc-priya-visit", "Pulmonology & Wellness Visit — Sep 24, 2026", "Visit Note", "p.1",
         "Mild seasonal asthma, peak flow 410 L/min. Uses Budesonide Inhaler 200 mcg PRN. No known drug allergies.",
         "Budesonide Inhaler 200 mcg PRN"),
        ("chk-10", "pat-rajesh", "doc-rajesh-visit", "Internal Medicine Baseline Note — Nov 28, 2026", "Visit Note", "p.1",
         "Average home BP 138/86 mmHg. HbA1c 6.1% (pre-diabetes range). Started Amlodipine 5 mg once daily morning and advised DASH diet.",
         "Amlodipine 5 mg once daily"),
    ]
    for cid, pid, did, title, dtype, pt, content, snip in chunks:
        db.add(
            DocumentChunk(
                id=cid,
                patient_id=pid,
                doc_id=did,
                doc_title=title,
                doc_type=dtype,
                page_or_time=pt,
                content=content,
                highlight_snippet=snip,
            )
        )

    # 4. Transcript turns
    db.add(
        TranscriptTurn(
            id="tr-seed-1",
            patient_id="pat-aarav",
            timestamp="01:49",
            speaker="Patient",
            speaker_name="Aarav Mehta",
            language="en",
            text="After my City Care discharge, my wife noticed the paper listed Metformin 1000 mg twice daily, while my October prescription says 500 mg twice daily.",
            tag="Safety",
        )
    )

    # 5. Medication Conflicts
    db.add(
        MedicationConflictRecord(
            id="cnf-metformin",
            patient_id="pat-aarav",
            medication_name="Metformin (Strength Discrepancy)",
            severity="High",
            summary="Clinic prescription lists 500 mg twice daily while City Care discharge summary lists 1000 mg twice daily.",
            source_a_title="Clinic Prescription Rx-204",
            source_a_entry="Metformin 500 mg BID after meals",
            source_b_title="City Care Discharge Summary (Nov 2026)",
            source_b_entry="Metformin 1000 mg BID (2000 mg/day)",
            status="Needs Doctor Verification",
        )
    )
    db.add(
        MedicationConflictRecord(
            id="cnf-nsaid",
            patient_id="pat-vikram",
            medication_name="Ibuprofen 400 mg (Allergy / Interaction)",
            severity="High",
            summary="External walk-in clinic advised PRN Ibuprofen despite documented NSAID gastric sensitivity and concurrent Aspirin 75 mg.",
            source_a_title="Cardiology Review (Oct 2026)",
            source_a_entry="Avoid OTC NSAIDs; on Aspirin 75 mg daily",
            source_b_title="External Walk-In Note (Dec 2026)",
            source_b_entry="PRN Ibuprofen 400 mg after food",
            status="Needs Doctor Verification",
        )
    )

    # 6. SOAP Notes
    db.add(
        SoapNoteRecord(
            patient_id="pat-aarav",
            status="Pending Review",
            version=1,
            subjective="54M diabetic presenting for quarterly review with mild nocturnal toe tingling and morning fatigue [Transcript, 00:42]. Reports Metformin strength confusion.",
            objective="BP 134/84 mmHg, HbA1c 7.4% (down from 7.7%), Fasting Glucose 138 mg/dL, Weight 78.1 kg.",
            assessment="Draft working assessment only — NOT a confirmed diagnosis. Unresolved Metformin dose conflict across Rx-204 & Nov discharge.",
            plan="1. Reconcile Metformin dose directly from source documents.\n2. Order urine microalbumin/creatinine ratio.\n3. Repeat HbA1c before March 2027 follow-up.",
        )
    )

    # 7. Reminders
    db.add(
        ReminderRecord(
            id="rem-1",
            patient_id="pat-aarav",
            category="Laboratory Test",
            title="Urine Microalbumin & Repeat HbA1c",
            scheduled_for="2027-02-25 · 08:30 AM",
            channel="Simulated SMS",
            doctor_approved=True,
            patient_confirmed=False,
            delivery_status="Awaiting Approvals",
            last_action_note="Doctor approved — awaiting patient confirmation gate.",
        )
    )

    _make_audit(
        db,
        actor="System Bootstrap",
        role="System",
        patient_id="pat-aarav",
        module="Backend Startup",
        action="Database Initialized",
        details="Seeded 3 RBAC accounts, 5 synthetic patients, document chunks, SQL conflicts & dual-gate reminders.",
        severity="success",
    )
    db.commit()
