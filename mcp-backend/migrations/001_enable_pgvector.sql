-- Enable pgvector extension for vector similarity search
-- This enables high-performance semantic search with embeddings

-- Enable the pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Verify installation
SELECT extname, extversion FROM pg_extension WHERE extname = 'vector';

-- Grant permissions
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;

-- Create custom vector similarity functions for easier use
CREATE OR REPLACE FUNCTION cosine_similarity(a vector, b vector)
RETURNS float AS $$
  SELECT 1 - (a <=> b);
$$ LANGUAGE SQL IMMUTABLE STRICT PARALLEL SAFE;

CREATE OR REPLACE FUNCTION euclidean_similarity(a vector, b vector)
RETURNS float AS $$
  SELECT 1 / (1 + (a <-> b));
$$ LANGUAGE SQL IMMUTABLE STRICT PARALLEL SAFE;

COMMENT ON EXTENSION vector IS 'Vector similarity search for semantic memory retrieval';
COMMENT ON FUNCTION cosine_similarity IS 'Returns cosine similarity score (0-1, higher is more similar)';
COMMENT ON FUNCTION euclidean_similarity IS 'Returns normalized euclidean similarity (0-1, higher is more similar)';
