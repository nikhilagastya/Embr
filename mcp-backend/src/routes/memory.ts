import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types';
import { memoryExtractionService } from '../services/memory/memoryExtractionService';
import { entityRecognitionService } from '../services/memory/entityRecognitionService';
import { messageEmbeddingService } from '../services/memory/messageEmbeddingService';

const router = express.Router();

// Helper functions
function groupByCategory(facts: any[]): Record<string, number> {
  return facts.reduce((acc: Record<string, number>, fact: any) => {
    const category = fact.category || 'uncategorized';
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {});
}

function groupByType(entities: any[]): Record<string, number> {
  return entities.reduce((acc: Record<string, number>, entity: any) => {
    const type = entity.entity_type || 'unknown';
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {});
}

/**
 * Get all stored facts for the current user
 * GET /api/memory/facts
 */
router.get('/facts', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const facts = await memoryExtractionService.getUserFacts(req.user.id);

    res.json({
      success: true,
      data: {
        facts,
        count: facts.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching user facts:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch facts',
    });
  }
});

/**
 * Get facts by category
 * GET /api/memory/facts/:category
 */
router.get('/facts/:category', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { category } = req.params;
    const facts = await memoryExtractionService.getFactsByCategory(req.user.id, category);

    res.json({
      success: true,
      data: {
        category,
        facts,
        count: facts.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching facts by category:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch facts',
    });
  }
});

/**
 * Manually extract facts from a message (for testing)
 * POST /api/memory/extract
 */
router.post('/extract', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { message, storeResults = false } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Message is required and must be a string',
      });
    }

    console.log(`🧪 Manual extraction request: "${message.substring(0, 50)}..."`);

    // Extract facts and entities
    const [facts, entities] = await Promise.all([
      memoryExtractionService.extractFactsFromMessage(req.user.id, message, 'user'),
      entityRecognitionService.extractEntities(req.user.id, message, 'user'),
    ]);

    // Optionally store results
    if (storeResults) {
      await Promise.all([
        memoryExtractionService.storeFacts(req.user.id, facts),
        entityRecognitionService.storeEntities(req.user.id, entities),
      ]);
      console.log('✅ Stored extraction results');
    }

    res.json({
      success: true,
      data: {
        message,
        facts: facts.map(f => ({
          category: f.category,
          key: f.key,
          value: f.value,
          confidence: f.confidence,
        })),
        entities: entities.map(e => ({
          type: e.type,
          name: e.name,
          context: e.context,
          confidence: e.confidence,
        })),
        stored: storeResults,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error in manual extraction:', error);
    res.status(500).json({
      success: false,
      error: 'Extraction failed',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Delete a specific fact
 * DELETE /api/memory/facts/:factId
 */
router.delete('/facts/:factId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { factId } = req.params;
    const success = await memoryExtractionService.deleteFact(req.user.id, factId);

    if (success) {
      res.json({
        success: true,
        message: 'Fact deleted successfully',
        timestamp: new Date().toISOString(),
      });
    } else {
      res.status(404).json({
        success: false,
        error: 'Fact not found or could not be deleted',
      });
    }
  } catch (error) {
    console.error('❌ Error deleting fact:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete fact',
    });
  }
});

/**
 * Get all entities for the current user
 * GET /api/memory/entities
 */
router.get('/entities', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const limit = parseInt(req.query.limit as string) || 50;
    const entities = await entityRecognitionService.getUserEntities(req.user.id, limit);

    res.json({
      success: true,
      data: {
        entities,
        count: entities.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching entities:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch entities',
    });
  }
});

/**
 * Get entities by type
 * GET /api/memory/entities/:type
 */
router.get('/entities/:type', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { type } = req.params;
    const validTypes = ['person', 'place', 'organization', 'event'];

    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        error: `Invalid entity type. Must be one of: ${validTypes.join(', ')}`,
      });
    }

    const limit = parseInt(req.query.limit as string) || 20;
    const entities = await entityRecognitionService.getEntitiesByType(
      req.user.id,
      type as any,
      limit
    );

    res.json({
      success: true,
      data: {
        type,
        entities,
        count: entities.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching entities by type:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch entities',
    });
  }
});

/**
 * Clear extraction cache (for testing)
 * POST /api/memory/clear-cache
 */
router.post('/clear-cache', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    memoryExtractionService.clearCache();
    entityRecognitionService.clearCache();

    res.json({
      success: true,
      message: 'Extraction cache cleared',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error clearing cache:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to clear cache',
    });
  }
});

/**
 * Get message embeddings for user
 * GET /api/memory/embeddings
 */
router.get('/embeddings', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const limit = parseInt(req.query.limit as string) || 100;
    const embeddings = await messageEmbeddingService.getUserMessageEmbeddings(req.user.id, limit);
    const count = await messageEmbeddingService.getUserEmbeddingCount(req.user.id);

    res.json({
      success: true,
      data: {
        embeddings,
        count,
        showing: embeddings.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching embeddings:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch embeddings',
    });
  }
});

/**
 * Backfill embeddings for a session
 * POST /api/memory/backfill/:sessionId
 */
router.post('/backfill/:sessionId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { sessionId } = req.params;

    console.log(`🔄 Starting backfill for session: ${sessionId}`);
    const count = await messageEmbeddingService.backfillSessionEmbeddings(req.user.id, sessionId);

    res.json({
      success: true,
      data: {
        sessionId,
        embeddingsCreated: count,
      },
      message: `Backfill completed: ${count} embeddings created`,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error in backfill:', error);
    res.status(500).json({
      success: false,
      error: 'Backfill failed',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get memory statistics for user
 * GET /api/memory/stats
 */
router.get('/stats', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const [facts, entities, embeddingCount] = await Promise.all([
      memoryExtractionService.getUserFacts(req.user.id),
      entityRecognitionService.getUserEntities(req.user.id, 100),
      messageEmbeddingService.getUserEmbeddingCount(req.user.id),
    ]);

    res.json({
      success: true,
      data: {
        facts: {
          total: facts.length,
          byCategory: groupByCategory(facts),
        },
        entities: {
          total: entities.length,
          byType: groupByType(entities),
        },
        messageEmbeddings: {
          total: embeddingCount,
        },
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching stats:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch stats',
    });
  }
});

export default router;
