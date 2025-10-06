import { createClient, RedisClientType } from 'redis';
import crypto from 'crypto';

/**
 * High-performance Redis caching service (L2 cache)
 * Combined with in-memory L1 cache for sub-20ms lookups
 */

interface CacheOptions {
  ttl?: number; // Time to live in seconds
  compress?: boolean; // Compress large JSON objects
}

interface ContextWindow {
  summary: string;
  topFacts: any[];
  activeEntities: any[];
  messagesCount: number;
  builtAt: string;
}

export class RedisCacheService {
  private client: RedisClientType | null = null;
  private isConnected: boolean = false;
  private inMemoryCache: Map<string, { value: any; expires: number }> = new Map();
  private readonly L1_MAX_SIZE = 1000; // L1 cache limit
  private readonly DEFAULT_TTL = 900; // 15 minutes

  // Cache key prefixes
  private readonly KEYS = {
    contextWindow: (userId: string) => `ctx:${userId}`,
    userFacts: (userId: string) => `facts:${userId}`,
    queryEmbedding: (query: string) => `emb:${this.hash(query)}`,
    searchResults: (userId: string, query: string) => `search:${userId}:${this.hash(query)}`,
    entities: (userId: string) => `entities:${userId}`,
    preferences: (userId: string) => `prefs:${userId}`,
    sessionMessages: (sessionId: string) => `session:${sessionId}`,
  };

  // TTL values (in seconds)
  private readonly TTL = {
    contextWindow: 900,      // 15 minutes
    userFacts: 1800,         // 30 minutes
    queryEmbedding: 3600,    // 1 hour
    searchResults: 300,      // 5 minutes
    entities: 1800,          // 30 minutes
    preferences: 3600,       // 1 hour
    sessionMessages: 600,    // 10 minutes
  };

  constructor() {
    this.initializeClient();
  }

  /**
   * Initialize Redis client
   */
  private async initializeClient(): Promise<void> {
    try {
      const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

      this.client = createClient({
        url: redisUrl,
        socket: {
          reconnectStrategy: (retries) => {
            if (retries > 10) {
              console.error('❌ Redis connection failed after 10 retries');
              return new Error('Redis connection failed');
            }
            return Math.min(retries * 100, 3000); // Exponential backoff
          },
        },
      });

      this.client.on('error', (err) => {
        console.error('❌ Redis error:', err);
        this.isConnected = false;
      });

      this.client.on('connect', () => {
        console.log('✅ Redis connected');
        this.isConnected = true;
      });

      this.client.on('disconnect', () => {
        console.warn('⚠️ Redis disconnected');
        this.isConnected = false;
      });

      await this.client.connect();
    } catch (error) {
      console.error('❌ Failed to initialize Redis:', error);
      console.log('⚠️ Running without Redis - using in-memory cache only');
      this.isConnected = false;
    }
  }

  /**
   * L1 + L2 Cache: Get with fallback
   * L1 (in-memory): 1-5ms
   * L2 (Redis): 10-20ms
   */
  async get<T = any>(key: string): Promise<T | null> {
    const startTime = performance.now();

    // L1 cache check (in-memory)
    const l1Result = this.getFromL1<T>(key);
    if (l1Result !== null) {
      console.log(`🚀 L1 cache hit for ${key} (${(performance.now() - startTime).toFixed(1)}ms)`);
      return l1Result;
    }

    // L2 cache check (Redis)
    if (!this.isConnected || !this.client) {
      return null;
    }

    try {
      const value = await this.client.get(key);
      if (value) {
        const parsed = JSON.parse(value) as T;

        // Promote to L1 cache
        this.setToL1(key, parsed, 300); // 5 min L1 TTL

        console.log(`✅ L2 cache hit for ${key} (${(performance.now() - startTime).toFixed(1)}ms)`);
        return parsed;
      }
    } catch (error) {
      console.error('❌ Error getting from Redis:', error);
    }

    console.log(`❌ Cache miss for ${key}`);
    return null;
  }

  /**
   * Set value in both L1 and L2 cache
   */
  async set<T = any>(key: string, value: T, options?: CacheOptions): Promise<void> {
    const ttl = options?.ttl || this.DEFAULT_TTL;

    // Set in L1 cache immediately
    this.setToL1(key, value, Math.min(ttl, 300)); // Max 5 min L1

    // Set in L2 cache (Redis) if connected
    if (this.isConnected && this.client) {
      try {
        const serialized = JSON.stringify(value);
        await this.client.setEx(key, ttl, serialized);
      } catch (error) {
        console.error('❌ Error setting in Redis:', error);
      }
    }
  }

  /**
   * Delete from both caches
   */
  async delete(key: string): Promise<void> {
    // Delete from L1
    this.inMemoryCache.delete(key);

    // Delete from L2 (Redis)
    if (this.isConnected && this.client) {
      try {
        await this.client.del(key);
      } catch (error) {
        console.error('❌ Error deleting from Redis:', error);
      }
    }
  }

  /**
   * Delete multiple keys matching pattern
   */
  async deletePattern(pattern: string): Promise<void> {
    // Clear matching L1 entries
    for (const key of this.inMemoryCache.keys()) {
      if (key.includes(pattern)) {
        this.inMemoryCache.delete(key);
      }
    }

    // Clear from Redis
    if (this.isConnected && this.client) {
      try {
        const keys = await this.client.keys(pattern);
        if (keys.length > 0) {
          await this.client.del(keys);
        }
      } catch (error) {
        console.error('❌ Error deleting pattern from Redis:', error);
      }
    }
  }

  // ========== Specialized Cache Methods ==========

  /**
   * Get/Set user context window
   */
  async getContextWindow(userId: string): Promise<ContextWindow | null> {
    return this.get<ContextWindow>(this.KEYS.contextWindow(userId));
  }

  async setContextWindow(userId: string, context: ContextWindow): Promise<void> {
    await this.set(this.KEYS.contextWindow(userId), context, { ttl: this.TTL.contextWindow });
  }

  async invalidateContextWindow(userId: string): Promise<void> {
    await this.delete(this.KEYS.contextWindow(userId));
  }

  /**
   * Get/Set query embedding
   */
  async getQueryEmbedding(query: string): Promise<number[] | null> {
    return this.get<number[]>(this.KEYS.queryEmbedding(query));
  }

  async setQueryEmbedding(query: string, embedding: number[]): Promise<void> {
    await this.set(this.KEYS.queryEmbedding(query), embedding, { ttl: this.TTL.queryEmbedding });
  }

  /**
   * Get/Set user facts
   */
  async getUserFacts(userId: string): Promise<any[] | null> {
    return this.get<any[]>(this.KEYS.userFacts(userId));
  }

  async setUserFacts(userId: string, facts: any[]): Promise<void> {
    await this.set(this.KEYS.userFacts(userId), facts, { ttl: this.TTL.userFacts });
  }

  /**
   * Get/Set search results
   */
  async getSearchResults(userId: string, query: string): Promise<any | null> {
    return this.get(this.KEYS.searchResults(userId, query));
  }

  async setSearchResults(userId: string, query: string, results: any): Promise<void> {
    await this.set(this.KEYS.searchResults(userId, query), results, { ttl: this.TTL.searchResults });
  }

  /**
   * Get/Set user entities
   */
  async getUserEntities(userId: string): Promise<any[] | null> {
    return this.get<any[]>(this.KEYS.entities(userId));
  }

  async setUserEntities(userId: string, entities: any[]): Promise<void> {
    await this.set(this.KEYS.entities(userId), entities, { ttl: this.TTL.entities });
  }

  /**
   * Get/Set user preferences
   */
  async getUserPreferences(userId: string): Promise<any | null> {
    return this.get(this.KEYS.preferences(userId));
  }

  async setUserPreferences(userId: string, preferences: any): Promise<void> {
    await this.set(this.KEYS.preferences(userId), preferences, { ttl: this.TTL.preferences });
  }

  /**
   * Invalidate all caches for a user (on logout or data change)
   */
  async invalidateUserCache(userId: string): Promise<void> {
    await Promise.all([
      this.delete(this.KEYS.contextWindow(userId)),
      this.delete(this.KEYS.userFacts(userId)),
      this.delete(this.KEYS.entities(userId)),
      this.delete(this.KEYS.preferences(userId)),
      this.deletePattern(`search:${userId}:*`),
    ]);
    console.log(`🧹 Invalidated all cache for user ${userId}`);
  }

  // ========== L1 Cache (In-Memory) Methods ==========

  private getFromL1<T>(key: string): T | null {
    const cached = this.inMemoryCache.get(key);
    if (!cached) {
      return null;
    }

    // Check if expired
    if (Date.now() > cached.expires) {
      this.inMemoryCache.delete(key);
      return null;
    }

    return cached.value as T;
  }

  private setToL1<T>(key: string, value: T, ttlSeconds: number): void {
    // Implement LRU eviction
    if (this.inMemoryCache.size >= this.L1_MAX_SIZE) {
      const firstKey = this.inMemoryCache.keys().next().value;
      if (firstKey) {
        this.inMemoryCache.delete(firstKey);
      }
    }

    this.inMemoryCache.set(key, {
      value,
      expires: Date.now() + ttlSeconds * 1000,
    });
  }

  // ========== Utility Methods ==========

  private hash(text: string): string {
    return crypto.createHash('sha256').update(text).digest('hex').substring(0, 16);
  }

  /**
   * Get cache statistics
   */
  getStats(): { l1Size: number; l1MaxSize: number; isConnected: boolean } {
    return {
      l1Size: this.inMemoryCache.size,
      l1MaxSize: this.L1_MAX_SIZE,
      isConnected: this.isConnected,
    };
  }

  /**
   * Clear all caches (L1 + L2)
   */
  async clearAll(): Promise<void> {
    this.inMemoryCache.clear();

    if (this.isConnected && this.client) {
      try {
        await this.client.flushDb();
        console.log('🧹 All caches cleared');
      } catch (error) {
        console.error('❌ Error clearing Redis:', error);
      }
    }
  }

  /**
   * Close Redis connection
   */
  async close(): Promise<void> {
    if (this.client) {
      await this.client.quit();
      console.log('👋 Redis connection closed');
    }
  }
}

// Export singleton instance
export const redisCacheService = new RedisCacheService();
