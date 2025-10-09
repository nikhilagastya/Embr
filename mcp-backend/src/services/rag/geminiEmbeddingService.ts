import { GoogleGenerativeAI } from '@google/generative-ai';
import * as crypto from 'crypto';

/**
 * High-performance Gemini Embedding Service
 * Uses text-embedding-004 model (768 dimensions)
 * Optimized for speed with batching and caching
 */
export class GeminiEmbeddingService {
  private genAI: GoogleGenerativeAI;
  private embeddingModel: string = 'text-embedding-004'; // 768 dims, fast & cheap
  private batchSize: number = 100; // Max batch size for parallel processing
  private cache: Map<string, number[]> = new Map(); // In-memory cache for hot embeddings
  private maxCacheSize: number = 10000; // LRU cache limit

  constructor(apiKey?: string) {
    const key = apiKey || process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('GEMINI_API_KEY is required for embedding service');
    }
    this.genAI = new GoogleGenerativeAI(key);
  }

  /**
   * Generate embedding for a single text (100-200ms)
   * Uses in-memory cache for repeated queries
   */
  async generateEmbedding(text: string): Promise<number[]> {
    if (!text || text.trim().length === 0) {
      throw new Error('Text cannot be empty');
    }

    // Check cache first (1ms lookup)
    const cacheKey = this.getCacheKey(text);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      console.log('🚀 Cache hit for embedding');
      return cached;
    }

    const startTime = performance.now();

    try {
      const model = this.genAI.getGenerativeModel({
        model: this.embeddingModel
      });

      const result = await model.embedContent(text);
      const embedding = result.embedding.values;

      // Cache the result
      this.cacheEmbedding(cacheKey, embedding);

      const latency = performance.now() - startTime;
      console.log(`✅ Generated embedding in ${latency.toFixed(0)}ms`);

      return embedding;
    } catch (error) {
      console.error('❌ Error generating embedding:', error);
      throw new Error(`Failed to generate embedding: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate embeddings for multiple texts in parallel (batch processing)
   * Significantly faster than individual calls
   */
  async generateBatchEmbeddings(texts: string[]): Promise<number[][]> {
    if (!texts || texts.length === 0) {
      return [];
    }

    const startTime = performance.now();
    console.log(`📦 Generating ${texts.length} embeddings in batch...`);

    // Filter out cached embeddings
    const uncachedTexts: string[] = [];
    const uncachedIndices: number[] = [];
    const results: (number[] | null)[] = new Array(texts.length).fill(null);

    texts.forEach((text, index) => {
      const cacheKey = this.getCacheKey(text);
      const cached = this.cache.get(cacheKey);
      if (cached) {
        results[index] = cached;
      } else {
        uncachedTexts.push(text);
        uncachedIndices.push(index);
      }
    });

    console.log(`🚀 ${texts.length - uncachedTexts.length} cache hits, ${uncachedTexts.length} to generate`);

    if (uncachedTexts.length === 0) {
      return results as number[][];
    }

    try {
      const model = this.genAI.getGenerativeModel({
        model: this.embeddingModel
      });

      // Process in chunks for parallel execution
      const chunks = this.chunkArray(uncachedTexts, this.batchSize);

      // Parallel batch processing
      const chunkPromises = chunks.map(chunk =>
        Promise.all(chunk.map(text => model.embedContent(text)))
      );

      const chunkResults = await Promise.all(chunkPromises);
      const embeddings = chunkResults.flat().map(r => r.embedding.values);

      // Cache all generated embeddings
      embeddings.forEach((embedding, i) => {
        const text = uncachedTexts[i];
        const cacheKey = this.getCacheKey(text);
        this.cacheEmbedding(cacheKey, embedding);
      });

      // Fill in the results array
      embeddings.forEach((embedding, i) => {
        const originalIndex = uncachedIndices[i];
        results[originalIndex] = embedding;
      });

      const latency = performance.now() - startTime;
      console.log(`✅ Generated ${uncachedTexts.length} embeddings in ${latency.toFixed(0)}ms (${(latency / uncachedTexts.length).toFixed(1)}ms avg)`);

      return results as number[][];
    } catch (error) {
      console.error('❌ Error generating batch embeddings:', error);
      throw new Error(`Failed to generate batch embeddings: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get embedding dimension (768 for text-embedding-004)
   */
  getEmbeddingDimension(): number {
    return 768;
  }

  /**
   * Clear embedding cache
   */
  clearCache(): void {
    this.cache.clear();
    console.log('🧹 Embedding cache cleared');
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; maxSize: number; hitRate: number } {
    return {
      size: this.cache.size,
      maxSize: this.maxCacheSize,
      hitRate: 0 // TODO: Track hits/misses
    };
  }

  /**
   * Generate cache key from text (SHA256 hash)
   */
  private getCacheKey(text: string): string {
    // Normalize text: trim, lowercase, remove extra whitespace
    const normalized = text.trim().toLowerCase().replace(/\s+/g, ' ');
    return crypto.createHash('sha256').update(normalized).digest('hex');
  }

  /**
   * Cache embedding with LRU eviction
   */
  private cacheEmbedding(key: string, embedding: number[]): void {
    // Implement simple LRU: if cache full, remove oldest (first) entry
    if (this.cache.size >= this.maxCacheSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    this.cache.set(key, embedding);
  }

  /**
   * Split array into chunks for batch processing
   */
  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }

  /**
   * Calculate cosine similarity between two embeddings
   * Returns a score from 0 (different) to 1 (identical)
   */
  static cosineSimilarity(embedding1: number[], embedding2: number[]): number {
    if (embedding1.length !== embedding2.length) {
      throw new Error('Embeddings must have the same dimension');
    }

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < embedding1.length; i++) {
      dotProduct += embedding1[i] * embedding2[i];
      norm1 += embedding1[i] * embedding1[i];
      norm2 += embedding2[i] * embedding2[i];
    }

    const magnitude = Math.sqrt(norm1) * Math.sqrt(norm2);

    if (magnitude === 0) {
      return 0;
    }

    return dotProduct / magnitude;
  }
}

// Export singleton instance
export const geminiEmbeddingService = new GeminiEmbeddingService();
