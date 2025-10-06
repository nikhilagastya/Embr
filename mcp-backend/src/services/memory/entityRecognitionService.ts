import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '../supabase';
import { geminiEmbeddingService } from '../rag/geminiEmbeddingService';

/**
 * Entity Recognition Service
 * Extracts named entities (people, places, organizations, events) from user messages
 * Stores them in user_entities table for relationship mapping
 */

export interface ExtractedEntity {
  type: 'person' | 'place' | 'organization' | 'event';
  name: string;
  context?: string;
  confidence: number;
}

export class EntityRecognitionService {
  private genAI: GoogleGenerativeAI;
  private model: any;
  private entityCache: Map<string, ExtractedEntity[]> = new Map();

  constructor() {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    this.genAI = new GoogleGenerativeAI(geminiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
  }

  /**
   * Extract named entities from a message
   */
  async extractEntities(
    userId: string,
    message: string,
    role: 'user' | 'assistant'
  ): Promise<ExtractedEntity[]> {
    try {
      // Only extract from user messages
      if (role !== 'user') {
        return [];
      }

      // Skip very short messages
      if (message.length < 5) {
        return [];
      }

      console.log(`🏷️  Extracting entities from message: "${message.substring(0, 50)}..."`);

      // Check cache
      const cacheKey = `${userId}:${message}`;
      if (this.entityCache.has(cacheKey)) {
        console.log('📋 Using cached entity extraction');
        return this.entityCache.get(cacheKey)!;
      }

      // Use AI to extract entities
      const extractionPrompt = `
You are a named entity recognition system. Extract people, places, organizations, and events mentioned by the user.

IMPORTANT RULES:
1. ONLY extract entities that are clearly mentioned
2. Extract: people's names, places, companies/organizations, events
3. DO NOT extract: common nouns, pronouns, or generic terms
4. Provide context when helpful

User Message: "${message}"

Extract entities in this JSON format:
{
  "entities": [
    {
      "type": "person" | "place" | "organization" | "event",
      "name": "entity name",
      "context": "brief context (optional)",
      "confidence": 0.0-1.0
    }
  ]
}

Examples:

Message: "I'm meeting Sarah at the Google office in Mountain View next Tuesday"
{
  "entities": [
    {"type": "person", "name": "Sarah", "context": "meeting with", "confidence": 0.95},
    {"type": "organization", "name": "Google", "context": "office location", "confidence": 1.0},
    {"type": "place", "name": "Mountain View", "context": "Google office location", "confidence": 0.9},
    {"type": "event", "name": "Meeting next Tuesday", "context": "with Sarah", "confidence": 0.85}
  ]
}

Message: "My mom lives in Paris"
{
  "entities": [
    {"type": "person", "name": "mom", "context": "lives in Paris", "confidence": 0.9},
    {"type": "place", "name": "Paris", "context": "where mom lives", "confidence": 1.0}
  ]
}

Message: "I like cooking"
{
  "entities": []
}

Extract entities now (respond ONLY with valid JSON):
`;

      const result = await this.model.generateContent(extractionPrompt, {
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 400,
        }
      });

      let responseText = (await result.response).text().trim();

      // Clean markdown code blocks
      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      } else if (responseText.startsWith('```')) {
        responseText = responseText.replace(/^```\s*/, '').replace(/```\s*$/, '');
      }

      const extraction = JSON.parse(responseText);
      const entities: ExtractedEntity[] = extraction.entities || [];

      console.log(`✅ Extracted ${entities.length} entities`);
      entities.forEach(entity => {
        console.log(`  - [${entity.type}] ${entity.name} (confidence: ${entity.confidence})`);
      });

      // Cache the result
      this.entityCache.set(cacheKey, entities);

      return entities;
    } catch (error) {
      console.error('❌ Error extracting entities:', error);
      return [];
    }
  }

  /**
   * Store extracted entities in the database
   */
  async storeEntities(userId: string, entities: ExtractedEntity[]): Promise<void> {
    try {
      if (entities.length === 0) {
        return;
      }

      console.log(`💾 Storing ${entities.length} entities for user ${userId}`);

      // Generate embeddings for entities
      const entitiesWithEmbeddings = await Promise.all(
        entities.map(async (entity) => {
          const text = entity.context
            ? `${entity.name} (${entity.context})`
            : entity.name;
          const embedding = await geminiEmbeddingService.generateEmbedding(text);
          return {
            ...entity,
            embedding,
          };
        })
      );

      // Insert/update entities in database
      for (const entityWithEmbedding of entitiesWithEmbeddings) {
        try {
          // Check if entity already exists
          const { data: existingEntity, error: fetchError } = await supabaseAdmin
            .from('user_entities')
            .select('id, mention_count, metadata')
            .eq('user_id', userId)
            .eq('entity_type', entityWithEmbedding.type)
            .eq('entity_name', entityWithEmbedding.name)
            .single();

          if (fetchError && fetchError.code !== 'PGRST116') {
            // PGRST116 is "not found" which is expected for new entities
            console.error('❌ Error checking existing entity:', fetchError);
            continue;
          }

          if (existingEntity) {
            // Update existing entity - increment mention count
            const { error: updateError } = await supabaseAdmin
              .from('user_entities')
              .update({
                mention_count: (existingEntity.mention_count || 1) + 1,
                last_mentioned_at: new Date().toISOString(),
                metadata: {
                  ...(existingEntity.metadata || {}),
                  last_context: entityWithEmbedding.context,
                },
              })
              .eq('id', existingEntity.id);

            if (updateError) {
              console.error(`❌ Error updating entity [${entityWithEmbedding.name}]:`, updateError);
            } else {
              console.log(`✅ Updated entity: ${entityWithEmbedding.name} (mentions: ${(existingEntity.mention_count || 1) + 1})`);
            }
          } else {
            // Insert new entity
            const { error: insertError } = await supabaseAdmin
              .from('user_entities')
              .insert({
                user_id: userId,
                entity_type: entityWithEmbedding.type,
                entity_name: entityWithEmbedding.name,
                embedding: entityWithEmbedding.embedding,
                metadata: {
                  context: entityWithEmbedding.context,
                },
                mention_count: 1,
                first_mentioned_at: new Date().toISOString(),
                last_mentioned_at: new Date().toISOString(),
              });

            if (insertError) {
              console.error(`❌ Error inserting entity [${entityWithEmbedding.name}]:`, insertError);
            } else {
              console.log(`✅ Stored new entity: [${entityWithEmbedding.type}] ${entityWithEmbedding.name}`);
            }
          }
        } catch (err) {
          console.error(`❌ Exception storing entity [${entityWithEmbedding.name}]:`, err);
        }
      }

      console.log(`✅ Successfully processed ${entities.length} entities`);
    } catch (error) {
      console.error('❌ Error in storeEntities:', error);
      throw error;
    }
  }

  /**
   * Extract and store entities from a message (all-in-one)
   */
  async processMessage(
    userId: string,
    message: string,
    role: 'user' | 'assistant'
  ): Promise<void> {
    try {
      const entities = await this.extractEntities(userId, message, role);
      if (entities.length > 0) {
        await this.storeEntities(userId, entities);
      }
    } catch (error) {
      console.error('❌ Error processing message for entity extraction:', error);
      // Don't throw - entity extraction is best-effort
    }
  }

  /**
   * Get all entities for a user
   */
  async getUserEntities(userId: string, limit: number = 50): Promise<any[]> {
    try {
      const { data, error } = await supabaseAdmin
        .from('user_entities')
        .select('*')
        .eq('user_id', userId)
        .order('mention_count', { ascending: false })
        .order('last_mentioned_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('❌ Error fetching user entities:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Error in getUserEntities:', error);
      return [];
    }
  }

  /**
   * Get entities by type
   */
  async getEntitiesByType(
    userId: string,
    type: 'person' | 'place' | 'organization' | 'event',
    limit: number = 20
  ): Promise<any[]> {
    try {
      const { data, error } = await supabaseAdmin
        .from('user_entities')
        .select('*')
        .eq('user_id', userId)
        .eq('entity_type', type)
        .order('mention_count', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('❌ Error fetching entities by type:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Error in getEntitiesByType:', error);
      return [];
    }
  }

  /**
   * Clear entity cache
   */
  clearCache(): void {
    this.entityCache.clear();
    console.log('🧹 Cleared entity extraction cache');
  }
}

// Export singleton instance
export const entityRecognitionService = new EntityRecognitionService();
