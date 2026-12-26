/**
 * Patient-Scoped, ID-Filtered RAG Retriever (Client-Side Simulation of PostgreSQL + pgvector).
 * Enforces strict `patientId` isolation before computing token similarity scores so queries
 * never leak chunks from another patient's chart.
 */
import { CitationRef, SourceDocument } from '../types';

export interface RetrievedChunk {
  docId: string;
  docTitle: string;
  docType: SourceDocument['type'];
  pageOrTime: string;
  excerpt: string;
  score: number; // 0..100 simulated cosine match %
  citation: CitationRef;
}

export interface RagRetrievalTrace {
  sqlFilter: string;
  scopedDocCount: number;
  totalCorpusDocs: number;
  chunks: RetrievedChunk[];
  hasStrongEvidence: boolean;
}

const STOP_WORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'what', 'how', 'for', 'and', 'with', 'this', 'that',
  'from', 'have', 'has', 'been', 'does', 'any', 'patient', 'record', 'about', 'there', 'their',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

export function retrievePatientScopedChunks(
  query: string,
  patientId: string,
  patientMrn: string,
  allDocuments: SourceDocument[],
  topK = 3
): RagRetrievalTrace {
  const scopedDocs = allDocuments.filter((d) => d.patientId === patientId);
  const queryTokens = tokenize(query);

  const scored: RetrievedChunk[] = [];

  for (const doc of scopedDocs) {
    for (const section of doc.fullText) {
      const hay = `${doc.title} ${section.heading} ${section.content}`.toLowerCase();
      let hits = 0;
      for (const tok of queryTokens) {
        if (hay.includes(tok)) hits++;
      }
      if (hits === 0 && queryTokens.length > 0) continue;
      const ratio = queryTokens.length > 0 ? hits / queryTokens.length : 0.2;
      const score = Math.min(98, Math.round(48 + ratio * 48));
      const snippet = section.highlightTokens?.[0] ?? section.content.slice(0, 72);
      scored.push({
        docId: doc.id,
        docTitle: doc.title,
        docType: doc.type,
        pageOrTime: section.pageOrTime,
        excerpt: section.content.slice(0, 145) + (section.content.length > 145 ? '…' : ''),
        score,
        citation: {
          sourceId: doc.id,
          label: `[${doc.type}, ${section.pageOrTime}]`,
          pageOrTime: section.pageOrTime,
          highlightSnippet: snippet,
        },
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const chunks = scored.slice(0, topK);

  return {
    sqlFilter: `SELECT chunk, 1 - (embedding <=> $q) AS score FROM doc_vectors WHERE patient_id = '${patientMrn}' ORDER BY score DESC LIMIT ${topK};`,
    scopedDocCount: scopedDocs.length,
    totalCorpusDocs: allDocuments.length,
    chunks,
    hasStrongEvidence: chunks.some((c) => c.score >= 62),
  };
}
