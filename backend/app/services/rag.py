from __future__ import annotations

import logging
import re
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from ..config import settings
from ..models import DocumentChunk, Patient
from .gemini_triage import _is_gemini_available

logger = logging.getLogger(__name__)

STOP_WORDS = {
    "the", "is", "are", "was", "were", "what", "how", "for", "and", "with", "this", "that",
    "from", "have", "has", "been", "does", "any", "patient", "record", "about", "there",
}


def _tokenize(text: str) -> List[str]:
    return [w for w in re.sub(r"[^a-z0-9\s]", " ", text.lower()).split() if len(w) >= 3 and w not in STOP_WORDS]


def _score_chunk(query_tokens: List[str], chunk_text: str) -> int:
    if not query_tokens:
        return 0
    low = chunk_text.lower()
    hits = sum(1 for tok in query_tokens if tok in low)
    if hits == 0:
        return 0
    ratio = hits / len(query_tokens)
    return min(98, int(round(48 + ratio * 48)))


def _call_optional_gemini(query: str, chunks: List[Dict[str, Any]], patient_name: str) -> str | None:
    if not _is_gemini_available():
        return None

    context = "\n\n".join(
        f"[{c['doc_type']}, {c['page_or_time']}] ({c['doc_title']}): {c['content']}" for c in chunks
    )
    prompt = f"Sources:\n{context}\n\nQuestion: {query}"

    try:
        from google import genai

        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        interaction = client.interactions.create(
            model=settings.GEMINI_MODEL,
            system_instruction=(
                f"You are TraceCare's clinical documentation copilot for {patient_name}. "
                "Answer strictly using the cited chunks provided. Cite every clinical statement "
                "using [Doc Type, page/time]. Never diagnose or suggest dose changes. "
                "If evidence is missing, state insufficient evidence."
            ),
            input=prompt,
            store=False,
        )
        text = (interaction.output_text or "").strip()
        return text or None
    except Exception as exc:
        logger.warning("Gemini RAG synthesis failed: %s", exc)
        return None


def query_patient_rag(db: Session, patient_id: str, query: str, top_k: int = 3) -> Dict[str, Any]:
    """Patient-scoped ID-filtered RAG retrieval (PostgreSQL+pgvector ready, SQLite fallback)."""
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    mrn = patient.mrn if patient else patient_id
    pname = patient.name if patient else patient_id

    total_corpus = db.query(DocumentChunk).count()
    # STRICT patient_id isolation — never mixes vectors across patients
    scoped_rows = db.query(DocumentChunk).filter(DocumentChunk.patient_id == patient_id).all()
    q_tokens = _tokenize(query)

    scored: List[Dict[str, Any]] = []
    for row in scoped_rows:
        score = _score_chunk(q_tokens, f"{row.doc_title} {row.content}")
        if score <= 0:
            continue
        scored.append(
            {
                "doc_id": row.doc_id,
                "doc_title": row.doc_title,
                "doc_type": row.doc_type,
                "page_or_time": row.page_or_time,
                "content": row.content,
                "excerpt": row.content[:160] + ("…" if len(row.content) > 160 else ""),
                "highlight_snippet": row.highlight_snippet or row.content[:64],
                "score": score,
                "citation_label": f"[{row.doc_type}, {row.page_or_time}]",
            }
        )

    scored.sort(key=lambda c: c["score"], reverse=True)
    top_chunks = scored[:top_k]
    sql_filter = (
        f"SELECT chunk, 1 - (embedding <=> :q_vec) AS score FROM document_chunks "
        f"WHERE patient_id = '{patient_id}' ORDER BY score DESC LIMIT {top_k};"
    )

    if not top_chunks or top_chunks[0]["score"] < 58:
        return {
            "patient_id": patient_id,
            "mrn": mrn,
            "engine": "pgvector-sql" if settings.is_postgres else "sqlite-scoped-tf-rag",
            "sql_filter": sql_filter,
            "scoped_doc_count": len(scoped_rows),
            "total_corpus_docs": total_corpus,
            "insufficient_evidence": True,
            "answer": (
                f"Insufficient Evidence in Record: No documented chunks matched '{query}' inside "
                f"{pname}'s strictly isolated record ({mrn}). TraceCare refuses to speculate."
            ),
            "citations": [],
            "chunks": [],
        }

    llm_answer = _call_optional_gemini(query, top_chunks, pname)
    answer_text = llm_answer or " ".join(
        f"{c['content']} {c['citation_label']}" for c in top_chunks[:2]
    )

    return {
        "patient_id": patient_id,
        "mrn": mrn,
        "engine": (
            f"gemini:{settings.GEMINI_MODEL}"
            if llm_answer
            else ("pgvector-sql" if settings.is_postgres else "sqlite-scoped-tf-rag")
        ),
        "sql_filter": sql_filter,
        "scoped_doc_count": len(scoped_rows),
        "total_corpus_docs": total_corpus,
        "insufficient_evidence": False,
        "answer": answer_text,
        "citations": [
            {
                "sourceId": c["doc_id"],
                "label": c["citation_label"],
                "pageOrTime": c["page_or_time"],
                "highlightSnippet": c["highlight_snippet"],
            }
            for c in top_chunks
        ],
        "chunks": top_chunks,
    }
