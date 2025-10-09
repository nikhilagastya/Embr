-- Migration: Create briefings table
-- Description: Stores generated briefings (morning, evening, weekly) for historical tracking
-- Author: System
-- Date: 2025-10-06

-- Create briefings table
CREATE TABLE IF NOT EXISTS briefings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Briefing metadata
  type VARCHAR(20) NOT NULL CHECK (type IN ('morning', 'evening', 'weekly')),

  -- Briefing content (full JSON structure)
  content JSONB NOT NULL,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),

  -- Indexes
  CONSTRAINT briefings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_briefings_user_id ON briefings(user_id);
CREATE INDEX IF NOT EXISTS idx_briefings_created_at ON briefings(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_briefings_type ON briefings(type);
CREATE INDEX IF NOT EXISTS idx_briefings_user_type ON briefings(user_id, type);
CREATE INDEX IF NOT EXISTS idx_briefings_user_date ON briefings(user_id, created_at DESC);

-- Add GIN index on content JSONB for fast queries
CREATE INDEX IF NOT EXISTS idx_briefings_content ON briefings USING GIN (content);

-- Add RLS (Row Level Security) policies
ALTER TABLE briefings ENABLE ROW LEVEL SECURITY;

-- Users can only see their own briefings
CREATE POLICY "Users can view own briefings"
  ON briefings
  FOR SELECT
  USING (auth.uid() = user_id);

-- System can insert briefings (via service role)
CREATE POLICY "System can insert briefings"
  ON briefings
  FOR INSERT
  WITH CHECK (true);

-- Users can delete their own briefings
CREATE POLICY "Users can delete own briefings"
  ON briefings
  FOR DELETE
  USING (auth.uid() = user_id);

-- Add comments for documentation
COMMENT ON TABLE briefings IS 'Stores historical briefings (morning, evening, weekly) for users';
COMMENT ON COLUMN briefings.type IS 'Type of briefing: morning, evening, or weekly';
COMMENT ON COLUMN briefings.content IS 'Full briefing content as JSONB (greeting, summary, calendar, emails, reminders, insights, suggestions)';

-- Create view for recent briefings per user
CREATE OR REPLACE VIEW recent_briefings AS
SELECT
  user_id,
  type,
  content,
  created_at,
  ROW_NUMBER() OVER (PARTITION BY user_id, type ORDER BY created_at DESC) as recency_rank
FROM briefings;

COMMENT ON VIEW recent_briefings IS 'View showing briefings with recency ranking per user and type';
