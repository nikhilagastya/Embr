-- RAG (Retrieval-Augmented Generation) Memory System Tables
-- Optimized for speed with HNSW vector indexes and smart caching

-- 1. MESSAGE EMBEDDINGS (Semantic search on all messages)
CREATE TABLE IF NOT EXISTS message_embeddings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id UUID,
    message_id UUID,
    content TEXT NOT NULL,
    embedding vector(768),  -- Gemini text-embedding-004 (768 dimensions)
    importance_score FLOAT DEFAULT 0.5 CHECK (importance_score >= 0 AND importance_score <= 1),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'::jsonb
);

-- HNSW index for ultra-fast vector similarity search (10x faster than IVFFlat)
-- m=16 and ef_construction=64 are optimized for speed vs accuracy tradeoff
CREATE INDEX IF NOT EXISTS idx_message_embeddings_vector
ON message_embeddings USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Additional indexes for filtering
CREATE INDEX IF NOT EXISTS idx_message_embeddings_user ON message_embeddings(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_message_embeddings_session ON message_embeddings(session_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_message_embeddings_importance ON message_embeddings(user_id, importance_score DESC, created_at DESC);

-- 2. USER FACTS (Extracted knowledge from conversations)
CREATE TABLE IF NOT EXISTS user_facts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,  -- personal, preference, goal, relationship, event
    key VARCHAR(255) NOT NULL,
    value TEXT NOT NULL,
    embedding vector(768),
    confidence FLOAT DEFAULT 0.8 CHECK (confidence >= 0 AND confidence <= 1),
    source VARCHAR(50) DEFAULT 'chat',  -- chat, email, calendar, manual
    first_seen_at TIMESTAMPTZ DEFAULT NOW(),
    last_updated_at TIMESTAMPTZ DEFAULT NOW(),
    access_count INT DEFAULT 0,
    UNIQUE(user_id, category, key)
);

-- Vector index for semantic fact search
CREATE INDEX IF NOT EXISTS idx_user_facts_vector
ON user_facts USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Indexes for fast filtering and sorting
CREATE INDEX IF NOT EXISTS idx_user_facts_user_category ON user_facts(user_id, category, access_count DESC);
CREATE INDEX IF NOT EXISTS idx_user_facts_accessed ON user_facts(user_id, access_count DESC, last_updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_facts_updated ON user_facts(user_id, last_updated_at DESC);

-- 3. USER ENTITIES (People, places, organizations, events)
CREATE TABLE IF NOT EXISTS user_entities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    entity_type VARCHAR(50) NOT NULL,  -- person, place, organization, event
    entity_name VARCHAR(255) NOT NULL,
    embedding vector(768),
    metadata JSONB DEFAULT '{}'::jsonb,  -- relationships, context, etc.
    mention_count INT DEFAULT 1,
    first_mentioned_at TIMESTAMPTZ DEFAULT NOW(),
    last_mentioned_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, entity_type, entity_name)
);

-- Vector index for entity similarity
CREATE INDEX IF NOT EXISTS idx_user_entities_vector
ON user_entities USING hnsw (embedding vector_cosine_ops)
WITH (m = 16, ef_construction = 64);

-- Indexes for entity retrieval
CREATE INDEX IF NOT EXISTS idx_user_entities_user_type ON user_entities(user_id, entity_type, mention_count DESC);
CREATE INDEX IF NOT EXISTS idx_user_entities_mentions ON user_entities(user_id, mention_count DESC, last_mentioned_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_entities_recent ON user_entities(user_id, last_mentioned_at DESC);

-- 4. USER CONTEXT WINDOWS (Pre-built context summaries for fast retrieval)
CREATE TABLE IF NOT EXISTS user_context_windows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    context_summary TEXT NOT NULL,  -- Pre-built summary of last 50 messages
    top_facts JSONB DEFAULT '[]'::jsonb,  -- Top 20 facts array
    active_entities JSONB DEFAULT '[]'::jsonb,  -- Recent entities array
    embedding vector(768),  -- Embedding of entire context
    messages_count INT DEFAULT 0,
    built_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '15 minutes'
);

-- Indexes for context window management
CREATE INDEX IF NOT EXISTS idx_context_windows_user ON user_context_windows(user_id);
CREATE INDEX IF NOT EXISTS idx_context_windows_expires ON user_context_windows(expires_at);
CREATE INDEX IF NOT EXISTS idx_context_windows_built ON user_context_windows(built_at DESC);

-- 5. AUTO-UPDATE TRIGGERS

-- Update last_updated_at on user_facts changes
CREATE OR REPLACE FUNCTION update_user_facts_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.last_updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_user_facts_timestamp
    BEFORE UPDATE ON user_facts
    FOR EACH ROW
    EXECUTE FUNCTION update_user_facts_timestamp();

-- Update last_mentioned_at and increment mention_count on user_entities
CREATE OR REPLACE FUNCTION update_user_entities_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.last_mentioned_at = NOW();
    IF TG_OP = 'UPDATE' THEN
        NEW.mention_count = OLD.mention_count + 1;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_user_entities_timestamp
    BEFORE UPDATE ON user_entities
    FOR EACH ROW
    EXECUTE FUNCTION update_user_entities_timestamp();

-- Increment access_count when user_fact is retrieved
CREATE OR REPLACE FUNCTION increment_fact_access(fact_id UUID)
RETURNS void AS $$
BEGIN
    UPDATE user_facts SET access_count = access_count + 1 WHERE id = fact_id;
END;
$$ LANGUAGE plpgsql;

-- 6. HELPER FUNCTIONS

-- Get top N most similar messages for a user
CREATE OR REPLACE FUNCTION get_similar_messages(
    target_user_id UUID,
    query_embedding vector(768),
    limit_count INT DEFAULT 10,
    min_similarity FLOAT DEFAULT 0.7
)
RETURNS TABLE (
    id UUID,
    content TEXT,
    similarity FLOAT,
    created_at TIMESTAMPTZ,
    importance_score FLOAT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        me.id,
        me.content,
        (1 - (me.embedding <=> query_embedding))::FLOAT as similarity,
        me.created_at,
        me.importance_score
    FROM message_embeddings me
    WHERE me.user_id = target_user_id
        AND me.embedding IS NOT NULL
        AND (1 - (me.embedding <=> query_embedding)) >= min_similarity
    ORDER BY
        me.embedding <=> query_embedding ASC,
        importance_score DESC,
        created_at DESC
    LIMIT limit_count;
END;
$$ LANGUAGE plpgsql STABLE;

-- Get top N most similar facts for a user
CREATE OR REPLACE FUNCTION get_similar_facts(
    target_user_id UUID,
    query_embedding vector(768),
    limit_count INT DEFAULT 10,
    min_similarity FLOAT DEFAULT 0.7
)
RETURNS TABLE (
    id UUID,
    category VARCHAR(50),
    key VARCHAR(255),
    value TEXT,
    similarity FLOAT,
    access_count INT,
    confidence FLOAT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        uf.id,
        uf.category,
        uf.key,
        uf.value,
        (1 - (uf.embedding <=> query_embedding))::FLOAT as similarity,
        uf.access_count,
        uf.confidence
    FROM user_facts uf
    WHERE uf.user_id = target_user_id
        AND uf.embedding IS NOT NULL
        AND (1 - (uf.embedding <=> query_embedding)) >= min_similarity
    ORDER BY
        uf.embedding <=> query_embedding ASC,
        access_count DESC,
        confidence DESC
    LIMIT limit_count;
END;
$$ LANGUAGE plpgsql STABLE;

-- 7. ROW LEVEL SECURITY

ALTER TABLE message_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_context_windows ENABLE ROW LEVEL SECURITY;

-- Users can only access their own data
CREATE POLICY "Users can view own message embeddings" ON message_embeddings
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own message embeddings" ON message_embeddings
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own facts" ON user_facts
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own facts" ON user_facts
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view own entities" ON user_entities
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own entities" ON user_entities
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view own context window" ON user_context_windows
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own context window" ON user_context_windows
    FOR ALL USING (auth.uid() = user_id);

-- 8. COMMENTS FOR DOCUMENTATION

COMMENT ON TABLE message_embeddings IS 'Vector embeddings of all messages for semantic search';
COMMENT ON TABLE user_facts IS 'Extracted facts and preferences from user conversations';
COMMENT ON TABLE user_entities IS 'Named entities (people, places, etc) mentioned by user';
COMMENT ON TABLE user_context_windows IS 'Pre-built context summaries for fast retrieval';

COMMENT ON COLUMN message_embeddings.embedding IS 'Gemini text-embedding-004 vector (768 dims)';
COMMENT ON COLUMN message_embeddings.importance_score IS 'AI-scored importance (0-1, higher = more important)';
COMMENT ON COLUMN user_facts.access_count IS 'Number of times this fact was retrieved (popularity metric)';
COMMENT ON COLUMN user_entities.mention_count IS 'Number of times entity was mentioned';
COMMENT ON COLUMN user_context_windows.expires_at IS 'Context expires after 15 minutes for freshness';
