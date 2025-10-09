import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types';
import { memoryExtractionService } from '../services/memory/memoryExtractionService';
import { entityRecognitionService } from '../services/memory/entityRecognitionService';
import { supabaseAdmin } from '../services/supabase';

const router = express.Router();

/**
 * Get all facts with relationships
 * GET /api/knowledge-graph/facts
 */
router.get('/facts', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const category = req.query.category as string | undefined;
    const limit = parseInt(req.query.limit as string) || 100;

    console.log(`📊 Fetching knowledge graph facts for ${req.user.email}`);

    let facts = await memoryExtractionService.getUserFacts(req.user.id);

    // Filter by category if specified
    if (category) {
      facts = facts.filter((f: any) => f.category === category);
    }

    // Limit results
    facts = facts.slice(0, limit);

    // Group by category
    const groupedByCategory = facts.reduce((acc: any, fact: any) => {
      const cat = fact.category || 'uncategorized';
      if (!acc[cat]) {
        acc[cat] = [];
      }
      acc[cat].push(fact);
      return acc;
    }, {});

    res.json({
      success: true,
      data: {
        facts,
        count: facts.length,
        groupedByCategory,
        categories: Object.keys(groupedByCategory),
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching facts:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch facts',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get all entities with connections
 * GET /api/knowledge-graph/entities
 */
router.get('/entities', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const type = req.query.type as string | undefined;
    const limit = parseInt(req.query.limit as string) || 100;

    console.log(`🔗 Fetching knowledge graph entities for ${req.user.email}`);

    let entities = await entityRecognitionService.getUserEntities(req.user.id, limit);

    // Filter by type if specified
    if (type) {
      entities = entities.filter((e: any) => e.entity_type === type);
    }

    // Group by type
    const groupedByType = entities.reduce((acc: any, entity: any) => {
      const entityType = entity.entity_type || 'unknown';
      if (!acc[entityType]) {
        acc[entityType] = [];
      }
      acc[entityType].push(entity);
      return acc;
    }, {});

    // Get connection stats
    const connections = entities.map((e: any) => ({
      id: e.id,
      name: e.entity_name,
      type: e.entity_type,
      mentionCount: e.mention_count,
      lastMentioned: e.last_mentioned_at,
    }));

    res.json({
      success: true,
      data: {
        entities,
        count: entities.length,
        groupedByType,
        types: Object.keys(groupedByType),
        connections,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching entities:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch entities',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get temporal timeline view
 * GET /api/knowledge-graph/timeline
 */
router.get('/timeline', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const days = parseInt(req.query.days as string) || 30;

    console.log(`📅 Fetching ${days}-day timeline for ${req.user.email}`);

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Get facts updated in time range
    const { data: facts } = await supabaseAdmin
      .from('user_facts')
      .select('*')
      .eq('user_id', req.user.id)
      .gte('last_updated_at', startDate.toISOString())
      .order('last_updated_at', { ascending: false });

    // Get entities mentioned in time range
    const { data: entities } = await supabaseAdmin
      .from('user_entities')
      .select('*')
      .eq('user_id', req.user.id)
      .gte('last_mentioned_at', startDate.toISOString())
      .order('last_mentioned_at', { ascending: false });

    // Combine and sort by date
    const timeline = [
      ...(facts || []).map((f: any) => ({
        type: 'fact',
        date: f.last_updated_at,
        category: f.category,
        key: f.key,
        value: f.value,
      })),
      ...(entities || []).map((e: any) => ({
        type: 'entity',
        date: e.last_mentioned_at,
        entityType: e.entity_type,
        name: e.entity_name,
        context: e.metadata?.last_context,
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Group by date
    const groupedByDate = timeline.reduce((acc: any, item: any) => {
      const date = new Date(item.date).toISOString().split('T')[0];
      if (!acc[date]) {
        acc[date] = [];
      }
      acc[date].push(item);
      return acc;
    }, {});

    res.json({
      success: true,
      data: {
        timeline,
        count: timeline.length,
        groupedByDate,
        dateRange: {
          start: startDate.toISOString(),
          end: new Date().toISOString(),
          days,
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching timeline:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch timeline',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get fact-entity relationships
 * GET /api/knowledge-graph/relationships
 */
router.get('/relationships', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    console.log(`🔗 Building relationship graph for ${req.user.email}`);

    const [facts, entities] = await Promise.all([
      memoryExtractionService.getUserFacts(req.user.id),
      entityRecognitionService.getUserEntities(req.user.id, 100),
    ]);

    // Build relationships by finding entities mentioned in facts
    const relationships: any[] = [];

    facts.forEach((fact: any) => {
      const factText = `${fact.key} ${fact.value}`.toLowerCase();

      entities.forEach((entity: any) => {
        const entityName = entity.entity_name.toLowerCase();

        if (factText.includes(entityName)) {
          relationships.push({
            type: 'fact-entity',
            factId: fact.id,
            factKey: fact.key,
            factCategory: fact.category,
            entityId: entity.id,
            entityName: entity.entity_name,
            entityType: entity.entity_type,
            strength: entity.mention_count, // Use mention count as relationship strength
          });
        }
      });
    });

    // Build entity-entity relationships (co-occurrence in facts)
    const entityPairs: any[] = [];

    facts.forEach((fact: any) => {
      const factText = `${fact.key} ${fact.value}`.toLowerCase();
      const mentionedEntities = entities.filter((e: any) =>
        factText.includes(e.entity_name.toLowerCase())
      );

      // Create pairs
      for (let i = 0; i < mentionedEntities.length; i++) {
        for (let j = i + 1; j < mentionedEntities.length; j++) {
          entityPairs.push({
            type: 'entity-entity',
            entity1: mentionedEntities[i].entity_name,
            entity1Type: mentionedEntities[i].entity_type,
            entity2: mentionedEntities[j].entity_name,
            entity2Type: mentionedEntities[j].entity_type,
            context: fact.key,
          });
        }
      }
    });

    res.json({
      success: true,
      data: {
        relationships,
        entityPairs,
        stats: {
          totalFacts: facts.length,
          totalEntities: entities.length,
          factEntityRelationships: relationships.length,
          entityEntityRelationships: entityPairs.length,
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error building relationships:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to build relationships',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Export knowledge graph
 * GET /api/knowledge-graph/export
 */
router.get('/export', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const format = (req.query.format as string) || 'json';

    console.log(`📤 Exporting knowledge graph as ${format} for ${req.user.email}`);

    const [facts, entities] = await Promise.all([
      memoryExtractionService.getUserFacts(req.user.id),
      entityRecognitionService.getUserEntities(req.user.id, 500),
    ]);

    const exportData = {
      user: req.user.email,
      exportedAt: new Date().toISOString(),
      stats: {
        totalFacts: facts.length,
        totalEntities: entities.length,
        categories: [...new Set(facts.map((f: any) => f.category))],
        entityTypes: [...new Set(entities.map((e: any) => e.entity_type))],
      },
      facts,
      entities,
    };

    if (format === 'csv') {
      // Convert to CSV
      const factsCSV = convertToCSV(facts, [
        'id',
        'category',
        'key',
        'value',
        'confidence',
        'created_at',
        'last_updated_at',
      ]);

      const entitiesCSV = convertToCSV(entities, [
        'id',
        'entity_type',
        'entity_name',
        'mention_count',
        'last_mentioned_at',
      ]);

      res.setHeader('Content-Type', 'text/plain');
      res.send(`FACTS\n${factsCSV}\n\nENTITIES\n${entitiesCSV}`);
    } else {
      // JSON format
      res.json({
        success: true,
        data: exportData,
        timestamp: new Date().toISOString(),
      });
    }
  } catch (error) {
    console.error('❌ Error exporting knowledge graph:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export knowledge graph',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Search knowledge graph
 * GET /api/knowledge-graph/search
 */
router.get('/search', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const query = req.query.q as string;

    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Search query is required (use ?q=search_term)',
      });
    }

    console.log(`🔍 Searching knowledge graph for "${query}"`);

    const searchTerm = query.toLowerCase();

    const [facts, entities] = await Promise.all([
      memoryExtractionService.getUserFacts(req.user.id),
      entityRecognitionService.getUserEntities(req.user.id, 100),
    ]);

    // Search facts
    const matchingFacts = facts.filter((f: any) => {
      const text = `${f.key} ${f.value} ${f.category}`.toLowerCase();
      return text.includes(searchTerm);
    });

    // Search entities
    const matchingEntities = entities.filter((e: any) => {
      const text = `${e.entity_name} ${e.entity_type}`.toLowerCase();
      return text.includes(searchTerm);
    });

    res.json({
      success: true,
      data: {
        query,
        results: {
          facts: matchingFacts,
          entities: matchingEntities,
        },
        count: {
          facts: matchingFacts.length,
          entities: matchingEntities.length,
          total: matchingFacts.length + matchingEntities.length,
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error searching knowledge graph:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search knowledge graph',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Helper function to convert array of objects to CSV
 */
function convertToCSV(data: any[], columns: string[]): string {
  const header = columns.join(',');
  const rows = data.map(item =>
    columns
      .map(col => {
        let value = item[col];
        if (typeof value === 'object') {
          value = JSON.stringify(value);
        }
        // Escape quotes and wrap in quotes if contains comma
        if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
          value = `"${value.replace(/"/g, '""')}"`;
        }
        return value;
      })
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export default router;
