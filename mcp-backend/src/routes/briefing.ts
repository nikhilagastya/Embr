import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types';
import { briefingService } from '../services/briefing/briefingService';
import { queueService } from '../services/queue/queueService';

const router = express.Router();

/**
 * Get morning briefing
 * GET /api/briefing/morning
 */
router.get('/morning', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    console.log(`📋 Generating morning briefing for ${req.user.email}`);

    const briefing = await briefingService.generateMorningBriefing(req.user.id);

    res.json({
      success: true,
      data: briefing,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error generating morning briefing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate morning briefing',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get evening briefing
 * GET /api/briefing/evening
 */
router.get('/evening', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    console.log(`🌆 Generating evening briefing for ${req.user.email}`);

    const briefing = await briefingService.generateEveningBriefing(req.user.id);

    res.json({
      success: true,
      data: briefing,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error generating evening briefing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate evening briefing',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get weekly briefing
 * GET /api/briefing/weekly
 */
router.get('/weekly', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    console.log(`📊 Generating weekly briefing for ${req.user.email}`);

    const briefing = await briefingService.generateWeeklyBriefing(req.user.id);

    res.json({
      success: true,
      data: briefing,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error generating weekly briefing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate weekly briefing',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Schedule recurring briefings
 * POST /api/briefing/schedule
 */
router.post('/schedule', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { type, time, timezone } = req.body;

    if (!type || !['morning', 'evening', 'weekly'].includes(type)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid briefing type. Must be: morning, evening, or weekly',
      });
    }

    if (!time) {
      return res.status(400).json({
        success: false,
        error: 'Time is required (format: HH:MM)',
      });
    }

    // Parse time
    const [hours, minutes] = time.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
      return res.status(400).json({
        success: false,
        error: 'Invalid time format. Use HH:MM (24-hour format)',
      });
    }

    // Convert to cron expression
    let cronExpression: string;
    if (type === 'weekly') {
      // Every Monday at specified time
      cronExpression = `${minutes} ${hours} * * 1`;
    } else {
      // Daily at specified time
      cronExpression = `${minutes} ${hours} * * *`;
    }

    // Schedule the recurring job
    await queueService.scheduleRecurringJob(
      'briefing-queue',
      `${type}-briefing`,
      {
        userId: req.user.id,
        type,
      },
      cronExpression
    );

    res.json({
      success: true,
      data: {
        type,
        time,
        timezone: timezone || 'UTC',
        cronExpression,
        message: `${type} briefing scheduled for ${time} daily`,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error scheduling briefing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to schedule briefing',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Trigger immediate briefing (for testing)
 * POST /api/briefing/trigger
 */
router.post('/trigger', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { type } = req.body;

    if (!type || !['morning', 'evening', 'weekly'].includes(type)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid briefing type',
      });
    }

    // Add job to queue
    const job = await queueService.addBriefingJob({
      userId: req.user.id,
      type: type as 'morning' | 'evening' | 'weekly',
    });

    res.json({
      success: true,
      data: {
        jobId: job.id,
        type,
        status: 'queued',
        message: `${type} briefing queued for generation`,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error triggering briefing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to trigger briefing',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get briefing history
 * GET /api/briefing/history
 */
router.get('/history', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const limit = parseInt(req.query.limit as string) || 10;
    const type = req.query.type as string;

    // This would query the briefings table (to be created in migration)
    // For now, return empty array
    res.json({
      success: true,
      data: {
        briefings: [],
        count: 0,
        message: 'Briefings table not yet migrated. Run migrations first.',
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching briefing history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch briefing history',
    });
  }
});

export default router;
