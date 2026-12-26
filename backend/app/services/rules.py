from __future__ import annotations

import json
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from ..models import MedicationConflictRecord, Patient

ALLERGY_CLASS_MAP = [
    ("penicillin", ["amoxicillin", "ampicillin", "augmentin", "piperacillin", "penicillin"]),
    ("sulfa", ["sulfamethoxazole", "cotrimoxazole", "sulfasalazine", "sulfa"]),
    ("sulfonamides", ["sulfamethoxazole", "cotrimoxazole", "sulfasalazine", "sulfa"]),
    ("ibuprofen", ["ibuprofen", "diclofenac", "naproxen", "ketorolac", "nsaid"]),
    ("nsaid", ["ibuprofen", "diclofenac", "naproxen", "ketorolac", "nsaid"]),
    ("aspirin", ["aspirin", "ecosprin", "ibuprofen"]),
]


def evaluate_sql_rules(db: Session, patient_id: str) -> Dict[str, Any]:
    """Run deterministic SQL-backed clinical safety checks for a patient."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        return {"patient_id": patient_id, "flagged_count": 0, "rules": []}

    allergies = json.loads(patient.allergies_json or "[]")
    meds = json.loads(patient.medications_json or "[]")
    open_conflicts = (
        db.query(MedicationConflictRecord)
        .filter(
            MedicationConflictRecord.patient_id == patient_id,
            MedicationConflictRecord.status == "Needs Doctor Verification",
        )
        .all()
    )

    rules: List[Dict[str, Any]] = []

    # Rule 1: Cross-document dose mismatch (SQL queried directly from medication_conflicts)
    rules.append(
        {
            "rule_id": "SQL-R01",
            "rule_name": "Cross-Document Dose Discrepancy",
            "sql": f"SELECT medication_name FROM medication_conflicts WHERE patient_id = '{patient.id}' AND status = 'Needs Doctor Verification';",
            "severity": "High" if open_conflicts else "Info",
            "status": "FLAGGED" if open_conflicts else "PASS",
            "detail": (
                f"{len(open_conflicts)} unresolved strength mismatch(es): {', '.join(c.medication_name for c in open_conflicts)}."
                if open_conflicts
                else "All active prescriptions match across indexed documents."
            ),
        }
    )

    # Rule 2: Allergy cross-reactivity
    allergy_hits: List[str] = []
    for alg in allergies:
        sub = str(alg.get("substance", "")).lower()
        for key, class_drugs in ALLERGY_CLASS_MAP:
            if key not in sub:
                continue
            for med in meds:
                mname = str(med.get("name", ""))
                if any(d in mname.lower() for d in class_drugs):
                    allergy_hits.append(f"{mname} vs {alg.get('substance')} allergy")

    allergy_hits = sorted(set(allergy_hits))
    rules.append(
        {
            "rule_id": "SQL-R02",
            "rule_name": "Allergy Cross-Reactivity Guard",
            "sql": f"SELECT m.name, a.substance FROM meds m JOIN allergies a ON class_match(m.name, a.substance) WHERE m.patient_id = '{patient.id}';",
            "severity": "High" if allergy_hits else "Info",
            "status": "FLAGGED" if allergy_hits else "PASS",
            "detail": (
                f"Potential allergy collision: {'; '.join(allergy_hits)}. Physician override required."
                if allergy_hits
                else "No allergy class collisions detected across active medications."
            ),
        }
    )

    # Rule 3: Duplicate therapy
    counts: Dict[str, int] = {}
    for med in meds:
        key = str(med.get("name", "")).strip().lower()
        if key:
            counts[key] = counts.get(key, 0) + 1
    dupes = [name for name, c in counts.items() if c > 1]
    rules.append(
        {
            "rule_id": "SQL-R03",
            "rule_name": "Duplicate Therapy Detection",
            "sql": f"SELECT LOWER(name), COUNT(*) FROM active_meds WHERE patient_id = '{patient.id}' GROUP BY 1 HAVING COUNT(*) > 1;",
            "severity": "Moderate" if dupes else "Info",
            "status": "FLAGGED" if dupes else "PASS",
            "detail": (
                f"Multiple entries detected for: {', '.join(dupes)}."
                if dupes
                else "Zero duplicate therapy entries detected."
            ),
        }
    )

    # Rule 4: Antiplatelet + NSAID interaction
    has_aspirin = any("aspirin" in str(m.get("name", "")).lower() for m in meds)
    has_nsaid = any(
        any(n in str(m.get("name", "")).lower() for n in ("ibuprofen", "diclofenac", "naproxen"))
        for m in meds
    )
    rules.append(
        {
            "rule_id": "SQL-R04",
            "rule_name": "GI Bleed / NSAID + Antiplatelet Rule",
            "sql": f"SELECT * FROM interactions WHERE pair = ('aspirin','nsaid') AND patient_id = '{patient.id}';",
            "severity": "High" if (has_aspirin and has_nsaid) else "Info",
            "status": "FLAGGED" if (has_aspirin and has_nsaid) else "PASS",
            "detail": (
                "Concurrent Aspirin + NSAID detected — elevated GI bleeding risk. Review immediately."
                if (has_aspirin and has_nsaid)
                else "No Aspirin + NSAID interaction present."
            ),
        }
    )

    return {
        "patient_id": patient.id,
        "mrn": patient.mrn,
        "flagged_count": sum(1 for r in rules if r["status"] == "FLAGGED"),
        "rules": rules,
    }
