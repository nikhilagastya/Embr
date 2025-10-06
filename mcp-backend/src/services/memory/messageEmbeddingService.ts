import { supabaseAdmin } from '../supabase';
import { geminiEmbeddingService } from '../rag/geminiEmbeddingService';

/**
 * Message Embedding Service
 * Stores message embeddings in the message_embeddings table for semantic search
 * This enables the RAG system to find similar past conversations
 */

export interface MessageEmbeddingData {
  userId: string;
  sessionId: string;
  messageId?: string;
  content: string;
  role: 'user' | 'assistant';
  importanceScore?: number;
  metadata?: any;
}

export class MessageEmbeddingService {
  /**
   * Store a message with its embedding
   */
  async storeMessageEmbedding(data: MessageEmbeddingData): Promise<boolean> {
    try {
      console.log(`💾 Storing message embedding for: "${data.content.substring(0, 50)}..."`);

      // Generate embedding
      const embedding = await geminiEmbeddingService.generateEmbedding(data.content);

      // Calculate importance score (simple heuristic)
      const importanceScore = data.importanceScore || this.calculateImportanceScore(data.content, data.role);

      // Store in database
      const { error } = await supabaseAdmin
        .from('message_embeddings')
        .insert({
          user_id: data.userId,
          session_id: data.sessionId,
          message_id: data.messageId,
          content: data.content,
          embedding: embedding,
          importance_score: importanceScore,
          metadata: data.metadata || {},
        });

      if (error) {
        console.error('❌ Error storing message embedding:', error);
        return false;
      }

      console.log(`✅ Stored message embedding (importance: ${importanceScore.toFixed(2)})`);
      return true;
    } catch (error) {
      console.error('❌ Exception storing message embedding:', error);
      return false;
    }
  }

  /**
   * Store multiple messages in batch
   */
  async storeMessageEmbeddingsBatch(messages: MessageEmbeddingData[]): Promise<number> {
    try {
      console.log(`💾 Batch storing ${messages.length} message embeddings...`);

      // Generate embeddings in parallel
      const embeddingsData = await Promise.all(
        messages.map(async (msg) => {
          const embedding = await geminiEmbeddingService.generateEmbedding(msg.content);
          const importanceScore = msg.importanceScore || this.calculateImportanceScore(msg.content, msg.role);

          return {
            user_id: msg.userId,
            session_id: msg.sessionId,
            message_id: msg.messageId,
            content: msg.content,
            embedding: embedding,
            importance_score: importanceScore,
            metadata: msg.metadata || {},
          };
        })
      );

      // Batch insert
      const { error, count } = await supabaseAdmin
        .from('message_embeddings')
        .insert(embeddingsData);

      if (error) {
        console.error('❌ Error in batch insert:', error);
        return 0;
      }

      console.log(`✅ Successfully stored ${count || messages.length} message embeddings`);
      return count || messages.length;
    } catch (error) {
      console.error('❌ Exception in batch storage:', error);
      return 0;
    }
  }

  /**
   * Calculate importance score for a message
   * Higher score = more important to remember
   */
  private calculateImportanceScore(content: string, role: 'user' | 'assistant'): number {
    let score = 0.5; // Base score

    // User messages are generally more important (contain user's info)
    if (role === 'user') {
      score += 0.2;
    }

    // Longer messages tend to be more informative
    const wordCount = content.split(/\s+/).length;
    if (wordCount > 50) {
      score += 0.15;
    } else if (wordCount > 20) {
      score += 0.1;
    }

    // Messages with certain keywords are more important
    const importantPatterns = [
      /\b(i am|i'm|my name is)\b/i,          // Self-identification
      /\b(i like|i love|i enjoy|i prefer)\b/i, // Preferences
      /\b(i work|my job|profession)\b/i,      // Professional info
      /\b(i live|my home|my family)\b/i,      // Personal info
      /\b(my goal|i want to|planning to)\b/i, // Goals
      /\b(important|remember|don't forget)\b/i, // Explicit importance
    ];

    for (const pattern of importantPatterns) {
      if (pattern.test(content)) {
        score += 0.1;
        break; // Only add once
      }
    }

    // Questions are less important to remember
    if (content.trim().endsWith('?')) {
      score -= 0.1;
    }

    // Very short messages are less important
    if (wordCount < 5) {
      score -= 0.2;
    }

    // Clamp between 0 and 1
    return Math.max(0, Math.min(1, score));
  }

  /**
   * Get message embeddings for a user
   */
  async getUserMessageEmbeddings(userId: string, limit: number = 100): Promise<any[]> {
    try {
      const { data, error } = await supabaseAdmin
        .from('message_embeddings')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('❌ Error fetching message embeddings:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Exception fetching message embeddings:', error);
      return [];
    }
  }

  /**
   * Get message embeddings for a specific session
   */
  async getSessionMessageEmbeddings(sessionId: string): Promise<any[]> {
    try {
      const { data, error } = await supabaseAdmin
        .from('message_embeddings')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('❌ Error fetching session embeddings:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Exception fetching session embeddings:', error);
      return [];
    }
  }

  /**
   * Delete message embeddings for a session (cleanup)
   */
  async deleteSessionEmbeddings(sessionId: string): Promise<boolean> {
    try {
      const { error } = await supabaseAdmin
        .from('message_embeddings')
        .delete()
        .eq('session_id', sessionId);

      if (error) {
        console.error('❌ Error deleting session embeddings:', error);
        return false;
      }

      console.log(`✅ Deleted embeddings for session: ${sessionId}`);
      return true;
    } catch (error) {
      console.error('❌ Exception deleting session embeddings:', error);
      return false;
    }
  }

  /**
   * Get total embedding count for a user
   */
  async getUserEmbeddingCount(userId: string): Promise<number> {
    try {
      const { count, error } = await supabaseAdmin
        .from('message_embeddings')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId);

      if (error) {
        console.error('❌ Error counting embeddings:', error);
        return 0;
      }

      return count || 0;
    } catch (error) {
      console.error('❌ Exception counting embeddings:', error);
      return 0;
    }
  }

  /**
   * Backfill embeddings for existing messages
   * Run this once to populate embeddings for old messages
   */
  async backfillSessionEmbeddings(userId: string, sessionId: string): Promise<number> {
    try {
      console.log(`🔄 Backfilling embeddings for session: ${sessionId}`);

      // Get all messages from the session that don't have embeddings yet
      const { data: messages, error } = await supabaseAdmin
        .from('messages')
        .select('id, content, role, created_at, session_id')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });

      if (error || !messages || messages.length === 0) {
        console.log('No messages to backfill');
        return 0;
      }

      // Check which messages already have embeddings
      const { data: existingEmbeddings } = await supabaseAdmin
        .from('message_embeddings')
        .select('message_id')
        .eq('session_id', sessionId);

      const existingMessageIds = new Set(
        (existingEmbeddings || []).map((e: any) => e.message_id)
      );

      // Filter out messages that already have embeddings
      const messagesToProcess = messages.filter(
        (msg) => !existingMessageIds.has(msg.id)
      );

      if (messagesToProcess.length === 0) {
        console.log('All messages already have embeddings');
        return 0;
      }

      console.log(`📝 Processing ${messagesToProcess.length} messages...`);

      // Store embeddings
      const embeddingData: MessageEmbeddingData[] = messagesToProcess.map((msg) => ({
        userId,
        sessionId: msg.session_id,
        messageId: msg.id,
        content: msg.content,
        role: msg.role as 'user' | 'assistant',
      }));

      const count = await this.storeMessageEmbeddingsBatch(embeddingData);
      console.log(`✅ Backfill complete: ${count} embeddings created`);

      return count;
    } catch (error) {
      console.error('❌ Error in backfill:', error);
      return 0;
    }
  }
}

// Export singleton instance
export const messageEmbeddingService = new MessageEmbeddingService();
