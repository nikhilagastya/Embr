import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '../supabase';
import { geminiEmbeddingService } from '../rag/geminiEmbeddingService';

/**
 * Memory Extraction Service
 * Automatically extracts facts, preferences, hobbies, and interests from user messages
 * Stores them in the user_facts table with embeddings for semantic search
 */

export interface ExtractedFact {
  category: 'personal' | 'preference' | 'hobby' | 'interest' | 'goal' | 'relationship' | 'event';
  key: string;
  value: string;
  confidence: number;
}

export class MemoryExtractionService {
  private genAI: GoogleGenerativeAI;
  private model: any;
  private extractionCache: Map<string, ExtractedFact[]> = new Map();

  constructor() {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    this.genAI = new GoogleGenerativeAI(geminiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
  }

  /**
   * Extract facts from a user message
   */
  async extractFactsFromMessage(
    userId: string,
    message: string,
    role: 'user' | 'assistant'
  ): Promise<ExtractedFact[]> {
    try {
      // Only extract from user messages (not assistant responses)
      if (role !== 'user') {
        return [];
      }

      // Skip very short messages
      if (message.length < 10) {
        return [];
      }

      console.log(`🧠 Extracting facts from message: "${message.substring(0, 50)}..."`);

      // Check cache
      const cacheKey = `${userId}:${message}`;
      if (this.extractionCache.has(cacheKey)) {
        console.log('📋 Using cached fact extraction');
        return this.extractionCache.get(cacheKey)!;
      }

      // Use AI to extract facts
      const extractionPrompt = `
You are a memory extraction system. Extract factual information about the user from their message.

IMPORTANT RULES:
1. ONLY extract facts that are EXPLICITLY stated by the user
2. Focus on: hobbies, interests, preferences, personal info, goals, relationships
3. DO NOT extract facts from questions (e.g., "what are my hobbies?" is NOT a fact)
4. DO NOT make assumptions or inferences
5. Return empty array if no clear facts are present

User Message: "${message}"

Extract facts in this JSON format:
{
  "facts": [
    {
      "category": "hobby" | "interest" | "preference" | "personal" | "goal" | "relationship" | "event",
      "key": "short descriptive key",
      "value": "the actual fact",
      "confidence": 0.0-1.0 (how confident you are this is a fact)
    }
  ]
}

Examples:

Message: "I love cooking and watching anime"
{
  "facts": [
    {"category": "hobby", "key": "cooking", "value": "enjoys cooking", "confidence": 0.95},
    {"category": "hobby", "key": "watching_anime", "value": "enjoys watching anime", "confidence": 0.95}
  ]
}

Message: "I'm a software engineer at Google"
{
  "facts": [
    {"category": "personal", "key": "profession", "value": "software engineer", "confidence": 1.0},
    {"category": "personal", "key": "employer", "value": "Google", "confidence": 1.0}
  ]
}

Message: "What are my hobbies?"
{
  "facts": []
}

Message: "I prefer formal communication"
{
  "facts": [
    {"category": "preference", "key": "communication_style", "value": "prefers formal communication", "confidence": 0.9}
  ]
}

Extract facts now (respond ONLY with valid JSON):
`;

      const result = await this.model.generateContent(extractionPrompt, {
        generationConfig: {
          temperature: 0.1, // Low temperature for consistent extraction
          maxOutputTokens: 500,
        }
      });

      let responseText = (await result.response).text().trim();

      // Clean markdown code blocks if present
      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      } else if (responseText.startsWith('```')) {
        responseText = responseText.replace(/^```\s*/, '').replace(/```\s*$/, '');
      }

      const extraction = JSON.parse(responseText);
      const facts: ExtractedFact[] = extraction.facts || [];

      console.log(`✅ Extracted ${facts.length} facts from message`);
      facts.forEach(fact => {
        console.log(`  - [${fact.category}] ${fact.key}: ${fact.value} (confidence: ${fact.confidence})`);
      });

      // Cache the result
      this.extractionCache.set(cacheKey, facts);

      return facts;
    } catch (error) {
      console.error('❌ Error extracting facts from message:', error);
      return [];
    }
  }

  /**
   * Store extracted facts in the database
   */
  async storeFacts(userId: string, facts: ExtractedFact[]): Promise<void> {
    try {
      if (facts.length === 0) {
        return;
      }

      console.log(`💾 Storing ${facts.length} facts for user ${userId}`);

      // Generate embeddings for all facts in parallel
      const factEmbeddings = await Promise.all(
        facts.map(async (fact) => {
          const text = `${fact.key}: ${fact.value}`;
          const embedding = await geminiEmbeddingService.generateEmbedding(text);
          return {
            ...fact,
            embedding,
            text,
          };
        })
      );

      // Insert facts into database (upsert to avoid duplicates)
      for (const factWithEmbedding of factEmbeddings) {
        try {
          const { error } = await supabaseAdmin
            .from('user_facts')
            .upsert(
              {
                user_id: userId,
                category: factWithEmbedding.category,
                key: factWithEmbedding.key,
                value: factWithEmbedding.value,
                embedding: factWithEmbedding.embedding,
                confidence: factWithEmbedding.confidence,
                source: 'chat',
                last_updated_at: new Date().toISOString(),
              },
              {
                onConflict: 'user_id,category,key',
                ignoreDuplicates: false, // Update if exists
              }
            );

          if (error) {
            console.error(`❌ Error storing fact [${factWithEmbedding.key}]:`, error);
          } else {
            console.log(`✅ Stored fact: [${factWithEmbedding.category}] ${factWithEmbedding.key}`);
          }
        } catch (err) {
          console.error(`❌ Exception storing fact [${factWithEmbedding.key}]:`, err);
        }
      }

      console.log(`✅ Successfully stored ${facts.length} facts`);
    } catch (error) {
      console.error('❌ Error in storeFacts:', error);
      throw error;
    }
  }

  /**
   * Extract and store facts from a message (all-in-one)
   */
  async processMessage(
    userId: string,
    message: string,
    role: 'user' | 'assistant'
  ): Promise<void> {
    try {
      const facts = await this.extractFactsFromMessage(userId, message, role);
      if (facts.length > 0) {
        await this.storeFacts(userId, facts);
      }
    } catch (error) {
      console.error('❌ Error processing message for fact extraction:', error);
      // Don't throw - fact extraction is best-effort
    }
  }

  /**
   * Get all facts for a user
   */
  async getUserFacts(userId: string): Promise<any[]> {
    try {
      const { data, error } = await supabaseAdmin
        .from('user_facts')
        .select('*')
        .eq('user_id', userId)
        .order('access_count', { ascending: false })
        .order('confidence', { ascending: false });

      if (error) {
        console.error('❌ Error fetching user facts:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Error in getUserFacts:', error);
      return [];
    }
  }

  /**
   * Get facts by category
   */
  async getFactsByCategory(userId: string, category: string): Promise<any[]> {
    try {
      const { data, error } = await supabaseAdmin
        .from('user_facts')
        .select('*')
        .eq('user_id', userId)
        .eq('category', category)
        .order('confidence', { ascending: false });

      if (error) {
        console.error('❌ Error fetching facts by category:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Error in getFactsByCategory:', error);
      return [];
    }
  }

  /**
   * Delete a specific fact
   */
  async deleteFact(userId: string, factId: string): Promise<boolean> {
    try {
      const { error } = await supabaseAdmin
        .from('user_facts')
        .delete()
        .eq('user_id', userId)
        .eq('id', factId);

      if (error) {
        console.error('❌ Error deleting fact:', error);
        return false;
      }

      console.log(`✅ Deleted fact: ${factId}`);
      return true;
    } catch (error) {
      console.error('❌ Error in deleteFact:', error);
      return false;
    }
  }

  /**
   * Clear extraction cache
   */
  clearCache(): void {
    this.extractionCache.clear();
    console.log('🧹 Cleared fact extraction cache');
  }
}

// Export singleton instance
export const memoryExtractionService = new MemoryExtractionService();
