-- TraceCare Production PostgreSQL + pgvector Schema
-- Enables patient-scoped vector RAG retrieval & SQL dose-conflict safety views.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS doc_vectors (
  id              VARCHAR(64) PRIMARY KEY,
  patient_id      VARCHAR(64) NOT NULL,
  doc_id          VARCHAR(64) NOT NULL,
  doc_title       VARCHAR(200) NOT NULL,
  doc_type        VARCHAR(64) NOT NULL,
  page_or_time    VARCHAR(32) DEFAULT 'p.1',
  content         TEXT NOT NULL,
  embedding       vector(1536),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Strict patient-scoped lookup index
CREATE INDEX IF NOT EXISTS idx_doc_vectors_patient_id
  ON doc_vectors (patient_id);

-- Approximate cosine similarity index (HNSW)
CREATE INDEX IF NOT EXISTS idx_doc_vectors_embedding_hnsw
  ON doc_vectors USING hnsw (embedding vector_cosine_ops);

-- Example patient-scoped RAG query (strictly prevents cross-patient leakage):
-- SELECT doc_id, page_or_time, content, 1 - (embedding <=> $1::vector) AS score
-- FROM doc_vectors
-- WHERE patient_id = $2
-- ORDER BY embedding <=> $1::vector
-- LIMIT 3;
