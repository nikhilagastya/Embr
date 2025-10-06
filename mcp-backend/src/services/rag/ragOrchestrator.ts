import { geminiEmbeddingService } from './geminiEmbeddingService';
import { redisCacheService } from '../cache/redisCacheService';
import { vectorSearchService, SearchResult, FactSearchResult } from './vectorSearchService';
import { supabaseAdmin } from '../supabase';

/**
 * RAG Orchestrator - High-Performance Parallel Execution
 * Coordinates caching, embedding, vector search, and context building
 * Target latency: <500ms end-to-end
 */

export interface RAGContext {
  contextSummary: string;
  relevantFacts: string[];
  recentMessages: string[];
  entities: string[];
  retrievalMethod: 'cache' | 'entity-search' | 'semantic-search' | 'hybrid';
  latency: number;
  debugInfo?: {
    cacheHit: boolean;
    memoriesUsed: number;
    factsUsed: number;
    entitiesFound: number;
  };
}

export interface Message {
  id: string;
  role: string;
  content: string;
  created_at: string;
}

export class RAGOrchestrator {
  private readonly SIMPLE_QUERY_THRESHOLD = 5; // words
  private readonly CACHE_FRESHNESS_MINUTES = 10;

  /**
   * Main entry point: Process query with optimal retrieval strategy
   * Uses parallel execution and smart caching for speed
   */
  async processQueryWithRAG(
    userId: string,
    query: string,
    sessionId: string,
    integrationId?: string
  ): Promise<RAGContext> {
    const startTime = performance.now();
    console.log('🧠 RAG Orchestrator: Processing query:', query.substring(0, 50));

    try {
      // STAGE 1: Parallel cache lookups (10-20ms)
      console.time('Cache-Lookup');
      const [cachedContext, cachedEmbedding, recentMessages] = await Promise.all([
        redisCacheService.getContextWindow(userId),
        redisCacheService.getQueryEmbedding(query),
        this.getRecentSessionMessages(sessionId, 3),
      ]);
      console.timeEnd('Cache-Lookup');

      // STAGE 2: Quick decision - do we need full RAG? (1ms)
      const ragStrategy = this.decideRAGStrategy(query, cachedContext);

      if (ragStrategy === 'cache' && cachedContext) {
        console.log('✅ Fast path: Using cached context');
        return {
          contextSummary: cachedContext.summary,
          relevantFacts: cachedContext.topFacts.map((f: any) => `${f.key}: ${f.value}`).slice(0, 5),
          recentMessages: recentMessages.map(m => m.content),
          entities: cachedContext.activeEntities || [],
          retrievalMethod: 'cache',
          latency: performance.now() - startTime,
          debugInfo: {
            cacheHit: true,
            memoriesUsed: 0,
            factsUsed: cachedContext.topFacts?.length || 0,
            entitiesFound: cachedContext.activeEntities?.length || 0,
          },
        };
      }

      // STAGE 3: Parallel embedding + entity extraction (100-150ms)
      console.time('Embedding-Generation');
      const [embedding, entities] = await Promise.all([
        cachedEmbedding || geminiEmbeddingService.generateEmbedding(query),
        this.extractEntitiesFromQuery(query),
      ]);
      console.timeEnd('Embedding-Generation');

      // Cache embedding for future use
      if (!cachedEmbedding) {
        redisCacheService.setQueryEmbedding(query, embedding).catch(console.error);
      }

      // STAGE 4: Parallel retrieval based on strategy (50-150ms)
      let context: RAGContext;

      if (ragStrategy === 'entity-search' && entities.length > 0) {
        context = await this.entityBasedRetrieval(userId, entities, embedding, recentMessages, startTime);
      } else if (ragStrategy === 'semantic-search') {
        context = await this.semanticRetrieval(userId, embedding, entities, recentMessages, startTime);
      } else {
        // Hybrid: combine multiple strategies
        context = await this.hybridRetrieval(userId, embedding, entities, recentMessages, startTime);
      }

      // STAGE 5: Cache the built context (async, non-blocking)
      this.cacheContext(userId, context).catch(console.error);

      const totalLatency = performance.now() - startTime;
      console.log(`📊 RAG Total Latency: ${totalLatency.toFixed(0)}ms`);

      return { ...context, latency: totalLatency };
    } catch (error) {
      console.error('❌ Error in RAG orchestrator:', error);

      // Fallback: return minimal context
      return {
        contextSummary: 'Unable to retrieve full context',
        relevantFacts: [],
        recentMessages: [],
        entities: [],
        retrievalMethod: 'cache',
        latency: performance.now() - startTime,
      };
    }
  }

  /**
   * Smart decision: which RAG strategy to use?
   */
  private decideRAGStrategy(
    query: string,
    cachedContext: any
  ): 'cache' | 'entity-search' | 'semantic-search' | 'hybrid' {
    const wordCount = query.split(' ').length;

    // Simple queries: use cache if available
    if (wordCount < this.SIMPLE_QUERY_THRESHOLD && cachedContext) {
      return 'cache';
    }

    // Preference queries: cache is good enough
    if (query.match(/what (is|are) my|show me my|tell me about my/i) && cachedContext) {
      return 'cache';
    }

    // Questions with entities: entity-based search
    if (query.match(/who|when|where|which/i)) {
      return 'entity-search';
    }

    // Complex analytical queries: semantic search
    if (query.match(/why|how|explain|analyze|compare/i)) {
      return 'semantic-search';
    }

    // Default: hybrid approach
    return 'hybrid';
  }

  /**
   * Entity-based retrieval (fast, precise)
   */
  private async entityBasedRetrieval(
    userId: string,
    entities: string[],
    embedding: number[],
    recentMessages: Message[],
    startTime: number
  ): Promise<RAGContext> {
    console.time('Entity-Search');

    const [relatedFacts, relatedMemories] = await Promise.all([
      vectorSearchService.getFactsByEntities(userId, entities),
      vectorSearchService.getActiveEntities(userId, 10),
    ]);

    console.timeEnd('Entity-Search');

    return {
      contextSummary: this.buildContextSummary(relatedFacts, [], recentMessages),
      relevantFacts: relatedFacts.slice(0, 8).map(f => `${f.key}: ${f.value}`),
      recentMessages: recentMessages.map(m => m.content),
      entities,
      retrievalMethod: 'entity-search',
      latency: performance.now() - startTime,
      debugInfo: {
        cacheHit: false,
        memoriesUsed: 0,
        factsUsed: relatedFacts.length,
        entitiesFound: entities.length,
      },
    };
  }

  /**
   * Semantic retrieval (comprehensive, slower)
   */
  private async semanticRetrieval(
    userId: string,
    embedding: number[],
    entities: string[],
    recentMessages: Message[],
    startTime: number
  ): Promise<RAGContext> {
    console.time('Semantic-Search');

    const [similarMemories, similarFacts, topFacts] = await Promise.all([
      vectorSearchService.searchSimilarMessages(userId, embedding, 8, 0.7),
      vectorSearchService.searchSimilarFacts(userId, embedding, 5, 0.7),
      vectorSearchService.getTopAccessedFacts(userId, 5),
    ]);

    console.timeEnd('Semantic-Search');

    // Combine and deduplicate facts
    const allFacts = this.deduplicateFacts([...similarFacts, ...topFacts]);

    return {
      contextSummary: this.buildContextSummary(allFacts, similarMemories, recentMessages),
      relevantFacts: allFacts.slice(0, 8).map(f => `${f.key}: ${f.value}`),
      recentMessages: recentMessages.map(m => m.content),
      entities,
      retrievalMethod: 'semantic-search',
      latency: performance.now() - startTime,
      debugInfo: {
        cacheHit: false,
        memoriesUsed: similarMemories.length,
        factsUsed: allFacts.length,
        entitiesFound: entities.length,
      },
    };
  }

  /**
   * Hybrid retrieval (best accuracy, medium speed)
   */
  private async hybridRetrieval(
    userId: string,
    embedding: number[],
    entities: string[],
    recentMessages: Message[],
    startTime: number
  ): Promise<RAGContext> {
    console.time('Hybrid-Search');

    // Parallel execution of all retrieval methods
    const [similarMemories, similarFacts, entityFacts, topFacts, activeEntities] = await Promise.all([
      vectorSearchService.searchSimilarMessages(userId, embedding, 10, 0.65),
      vectorSearchService.searchSimilarFacts(userId, embedding, 5, 0.65),
      entities.length > 0 ? vectorSearchService.getFactsByEntities(userId, entities) : Promise.resolve([]),
      vectorSearchService.getTopAccessedFacts(userId, 5),
      vectorSearchService.getActiveEntities(userId, 10),
    ]);

    console.timeEnd('Hybrid-Search');

    // Combine and rank all facts
    const allFacts = this.deduplicateFacts([...similarFacts, ...entityFacts, ...topFacts]);
    const rankedFacts = this.rankFacts(allFacts, entities);

    return {
      contextSummary: this.buildContextSummary(rankedFacts, similarMemories, recentMessages),
      relevantFacts: rankedFacts.slice(0, 10).map(f => `${f.key}: ${f.value}`),
      recentMessages: recentMessages.map(m => m.content),
      entities: [...entities, ...activeEntities.map(e => e.entity_name)].slice(0, 15),
      retrievalMethod: 'hybrid',
      latency: performance.now() - startTime,
      debugInfo: {
        cacheHit: false,
        memoriesUsed: similarMemories.length,
        factsUsed: rankedFacts.length,
        entitiesFound: entities.length,
      },
    };
  }

  /**
   * Build context summary from retrieved data
   */
  private buildContextSummary(
    facts: FactSearchResult[],
    memories: SearchResult[],
    recentMessages: Message[]
  ): string {
    let summary = '';

    // Add user facts
    if (facts.length > 0) {
      summary += 'User Profile:\n';
      facts.slice(0, 8).forEach(fact => {
        summary += `- ${fact.key}: ${fact.value}\n`;
      });
      summary += '\n';
    }

    // Add relevant memories
    if (memories.length > 0) {
      summary += 'Relevant Context:\n';
      memories.slice(0, 5).forEach(memory => {
        summary += `- ${memory.content.substring(0, 150)}\n`;
      });
      summary += '\n';
    }

    // Add recent conversation
    if (recentMessages.length > 0) {
      summary += 'Recent Conversation:\n';
      recentMessages.forEach(msg => {
        summary += `${msg.role}: ${msg.content.substring(0, 100)}\n`;
      });
    }

    return summary;
  }

  /**
   * Rank facts by relevance (entity matching, access count, confidence)
   */
  private rankFacts(facts: FactSearchResult[], entities: string[]): FactSearchResult[] {
    return facts
      .map(fact => {
        let score = fact.similarity || 0;

        // Boost if fact mentions any entity
        const mentionsEntity = entities.some(entity =>
          fact.value.toLowerCase().includes(entity.toLowerCase()) ||
          fact.key.toLowerCase().includes(entity.toLowerCase())
        );
        if (mentionsEntity) score += 0.3;

        // Boost popular facts
        score += Math.min(fact.access_count / 100, 0.2);

        // Boost by confidence
        score += fact.confidence * 0.1;

        return { ...fact, score };
      })
      .sort((a: any, b: any) => b.score - a.score);
  }

  /**
   * Deduplicate facts by key
   */
  private deduplicateFacts(facts: FactSearchResult[]): FactSearchResult[] {
    const seen = new Set<string>();
    return facts.filter(fact => {
      const key = `${fact.category}:${fact.key}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * Extract entities from query (simple NER)
   */
  private async extractEntitiesFromQuery(query: string): Promise<string[]> {
    // Simple entity extraction: capitalized words, names, dates
    const entities: string[] = [];

    // Capitalized words (potential names)
    const capitalizedWords = query.match(/\b[A-Z][a-z]+\b/g) || [];
    entities.push(...capitalizedWords);

    // Common named patterns
    const namePatterns = [
      /\bmy (\w+)/gi, // "my mom", "my friend"
      /\bwith (\w+)/gi, // "with Sarah"
      /\babout (\w+)/gi, // "about John"
    ];

    namePatterns.forEach(pattern => {
      const matches = query.matchAll(pattern);
      for (const match of matches) {
        if (match[1]) entities.push(match[1]);
      }
    });

    // Remove duplicates and common words
    const commonWords = new Set(['the', 'my', 'with', 'about', 'from', 'what', 'when', 'where', 'how']);
    return [...new Set(entities)].filter(e => !commonWords.has(e.toLowerCase()));
  }

  /**
   * Get recent messages from session
   */
  private async getRecentSessionMessages(sessionId: string, limit: number): Promise<Message[]> {
    try {
      const { data, error } = await supabaseAdmin
        .from('messages')
        .select('id, role, content, created_at')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('❌ Error getting recent messages:', error);
        return [];
      }

      return (data || []).reverse(); // Reverse to chronological order
    } catch (error) {
      console.error('❌ Exception getting recent messages:', error);
      return [];
    }
  }

  /**
   * Cache context (async, non-blocking)
   */
  private async cacheContext(userId: string, context: RAGContext): Promise<void> {
    await redisCacheService.setContextWindow(userId, {
      summary: context.contextSummary,
      topFacts: context.relevantFacts.map(f => {
        const [key, value] = f.split(': ');
        return { key, value };
      }),
      activeEntities: context.entities,
      messagesCount: context.recentMessages.length,
      builtAt: new Date().toISOString(),
    });
  }
}

// Export singleton instance
export const ragOrchestrator = new RAGOrchestrator();
