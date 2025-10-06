import { supabaseAdmin } from '../supabase';

/**
 * Vector Search Service using pgvector
 * High-performance semantic search with HNSW indexes
 */

export interface SearchResult {
  id: string;
  content: string;
  similarity: number;
  metadata?: any;
  created_at?: string;
  importance_score?: number;
}

export interface FactSearchResult {
  id: string;
  category: string;
  key: string;
  value: string;
  similarity: number;
  access_count: number;
  confidence: number;
}

export interface EntitySearchResult {
  id: string;
  entity_type: string;
  entity_name: string;
  mention_count: number;
  metadata?: any;
}

export class VectorSearchService {
  /**
   * Search for similar messages using vector similarity
   * Uses HNSW index for ultra-fast search (50-100ms)
   */
  async searchSimilarMessages(
    userId: string,
    queryEmbedding: number[],
    limit: number = 10,
    minSimilarity: number = 0.7
  ): Promise<SearchResult[]> {
    const startTime = performance.now();

    try {
      // Call PostgreSQL function for optimized vector search
      const { data, error } = await supabaseAdmin.rpc('get_similar_messages', {
        target_user_id: userId,
        query_embedding: queryEmbedding,
        limit_count: limit,
        min_similarity: minSimilarity,
      });

      if (error) {
        console.error('❌ Error searching messages:', error);
        return [];
      }

      const latency = performance.now() - startTime;
      console.log(`✅ Vector search (messages) completed in ${latency.toFixed(0)}ms, found ${data?.length || 0} results`);

      return data || [];
    } catch (error) {
      console.error('❌ Exception in vector search (messages):', error);
      return [];
    }
  }

  /**
   * Search for similar facts using vector similarity
   * Fast retrieval of relevant user knowledge
   */
  async searchSimilarFacts(
    userId: string,
    queryEmbedding: number[],
    limit: number = 10,
    minSimilarity: number = 0.7
  ): Promise<FactSearchResult[]> {
    const startTime = performance.now();

    try {
      const { data, error } = await supabaseAdmin.rpc('get_similar_facts', {
        target_user_id: userId,
        query_embedding: queryEmbedding,
        limit_count: limit,
        min_similarity: minSimilarity,
      });

      if (error) {
        console.error('❌ Error searching facts:', error);
        return [];
      }

      const latency = performance.now() - startTime;
      console.log(`✅ Vector search (facts) completed in ${latency.toFixed(0)}ms, found ${data?.length || 0} results`);

      return data || [];
    } catch (error) {
      console.error('❌ Exception in vector search (facts):', error);
      return [];
    }
  }

  /**
   * Get top frequently accessed facts (popularity-based)
   */
  async getTopAccessedFacts(userId: string, limit: number = 10): Promise<FactSearchResult[]> {
    const startTime = performance.now();

    try {
      const { data, error } = await supabaseAdmin
        .from('user_facts')
        .select('id, category, key, value, access_count, confidence')
        .eq('user_id', userId)
        .order('access_count', { ascending: false })
        .order('last_updated_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('❌ Error getting top facts:', error);
        return [];
      }

      const latency = performance.now() - startTime;
      console.log(`✅ Retrieved ${data?.length || 0} top facts in ${latency.toFixed(0)}ms`);

      return (data || []).map(f => ({ ...f, similarity: 0 }));
    } catch (error) {
      console.error('❌ Exception getting top facts:', error);
      return [];
    }
  }

  /**
   * Get facts by entity names (exact match)
   */
  async getFactsByEntities(userId: string, entityNames: string[]): Promise<FactSearchResult[]> {
    if (!entityNames || entityNames.length === 0) {
      return [];
    }

    const startTime = performance.now();

    try {
      // Search for facts that mention any of the entities in value or key
      const { data, error } = await supabaseAdmin
        .from('user_facts')
        .select('id, category, key, value, access_count, confidence')
        .eq('user_id', userId)
        .or(
          entityNames
            .map(name => `value.ilike.%${name}%,key.ilike.%${name}%`)
            .join(',')
        )
        .limit(20);

      if (error) {
        console.error('❌ Error getting facts by entities:', error);
        return [];
      }

      const latency = performance.now() - startTime;
      console.log(`✅ Retrieved ${data?.length || 0} entity-related facts in ${latency.toFixed(0)}ms`);

      return (data || []).map(f => ({ ...f, similarity: 0 }));
    } catch (error) {
      console.error('❌ Exception getting facts by entities:', error);
      return [];
    }
  }

  /**
   * Get active entities for a user (recently mentioned)
   */
  async getActiveEntities(userId: string, limit: number = 15): Promise<EntitySearchResult[]> {
    const startTime = performance.now();

    try {
      const { data, error} = await supabaseAdmin
        .from('user_entities')
        .select('id, entity_type, entity_name, mention_count, metadata')
        .eq('user_id', userId)
        .order('last_mentioned_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('❌ Error getting active entities:', error);
        return [];
      }

      const latency = performance.now() - startTime;
      console.log(`✅ Retrieved ${data?.length || 0} active entities in ${latency.toFixed(0)}ms`);

      return data || [];
    } catch (error) {
      console.error('❌ Exception getting active entities:', error);
      return [];
    }
  }

  /**
   * Hybrid search: Combine vector search with keyword matching
   * For better precision on specific queries
   */
  async hybridSearch(
    userId: string,
    queryEmbedding: number[],
    keywords: string[],
    limit: number = 10
  ): Promise<SearchResult[]> {
    const startTime = performance.now();

    try {
      // Parallel execution: vector search + keyword search
      const [vectorResults, keywordResults] = await Promise.all([
        this.searchSimilarMessages(userId, queryEmbedding, limit * 2, 0.6),
        this.keywordSearchMessages(userId, keywords, limit),
      ]);

      // Merge and deduplicate results
      const mergedResults = this.mergeSearchResults(vectorResults, keywordResults, limit);

      const latency = performance.now() - startTime;
      console.log(`✅ Hybrid search completed in ${latency.toFixed(0)}ms, found ${mergedResults.length} results`);

      return mergedResults;
    } catch (error) {
      console.error('❌ Exception in hybrid search:', error);
      return [];
    }
  }

  /**
   * Keyword search (exact match fallback)
   */
  private async keywordSearchMessages(
    userId: string,
    keywords: string[],
    limit: number
  ): Promise<SearchResult[]> {
    if (!keywords || keywords.length === 0) {
      return [];
    }

    try {
      const { data, error } = await supabaseAdmin
        .from('message_embeddings')
        .select('id, content, importance_score, created_at')
        .eq('user_id', userId)
        .or(keywords.map(kw => `content.ilike.%${kw}%`).join(','))
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('❌ Error in keyword search:', error);
        return [];
      }

      return (data || []).map(m => ({
        id: m.id,
        content: m.content,
        similarity: 0.9, // High score for exact matches
        importance_score: m.importance_score || 0.5,
        created_at: m.created_at,
      }));
    } catch (error) {
      console.error('❌ Exception in keyword search:', error);
      return [];
    }
  }

  /**
   * Merge and deduplicate search results
   * Prioritize higher similarity scores
   */
  private mergeSearchResults(
    vectorResults: SearchResult[],
    keywordResults: SearchResult[],
    limit: number
  ): SearchResult[] {
    const seen = new Set<string>();
    const merged: SearchResult[] = [];

    // Add vector results first
    for (const result of vectorResults) {
      if (!seen.has(result.id)) {
        merged.push(result);
        seen.add(result.id);
      }
    }

    // Add keyword results
    for (const result of keywordResults) {
      if (!seen.has(result.id)) {
        merged.push(result);
        seen.add(result.id);
      }
    }

    // Sort by similarity and limit
    return merged
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit);
  }

  /**
   * Increment access count for a fact (for popularity tracking)
   */
  async incrementFactAccess(factId: string): Promise<void> {
    try {
      await supabaseAdmin.rpc('increment_fact_access', { fact_id: factId });
    } catch (error) {
      console.error('❌ Error incrementing fact access:', error);
    }
  }
}

// Export singleton instance
export const vectorSearchService = new VectorSearchService();
