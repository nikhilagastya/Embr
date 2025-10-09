import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types';
import { emailTriageService } from '../services/email/emailTriageService';
import { queueService } from '../services/queue/queueService';

const router = express.Router();

/**
 * Categorize a specific email
 * POST /api/email/categorize/:emailId
 */
router.post('/categorize/:emailId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { emailId } = req.params;

    if (!emailId) {
      return res.status(400).json({
        success: false,
        error: 'Email ID is required',
      });
    }

    console.log(`📧 Categorizing email ${emailId} for ${req.user.email}`);

    const category = await emailTriageService.categorizeEmail(req.user.id, emailId);

    res.json({
      success: true,
      data: category,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error categorizing email:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to categorize email',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Generate smart reply suggestions for email
 * POST /api/email/suggest-reply/:emailId
 */
router.post('/suggest-reply/:emailId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { emailId } = req.params;
    const { styles } = req.body;

    if (!emailId) {
      return res.status(400).json({
        success: false,
        error: 'Email ID is required',
      });
    }

    console.log(`💬 Generating reply suggestions for email ${emailId}`);

    const suggestions = await emailTriageService.suggestReplies(
      req.user.id,
      emailId,
      styles || ['formal', 'casual', 'brief']
    );

    res.json({
      success: true,
      data: {
        suggestions,
        count: suggestions.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error generating reply suggestions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate reply suggestions',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Extract action items from email
 * POST /api/email/extract-tasks/:emailId
 */
router.post('/extract-tasks/:emailId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { emailId } = req.params;

    if (!emailId) {
      return res.status(400).json({
        success: false,
        error: 'Email ID is required',
      });
    }

    console.log(`📋 Extracting tasks from email ${emailId}`);

    const actionItems = await emailTriageService.extractActionItems(req.user.id, emailId);

    res.json({
      success: true,
      data: {
        actionItems,
        count: actionItems.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error extracting tasks:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to extract action items',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Triage entire inbox
 * GET /api/email/triage
 */
router.get('/triage', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    console.log(`📬 Triaging inbox for ${req.user.email}`);

    const triaged = await emailTriageService.triageInbox(req.user.id);

    res.json({
      success: true,
      data: {
        summary: {
          urgent: triaged.urgent.length,
          important: triaged.important.length,
          fyi: triaged.fyi.length,
          spam: triaged.spam.length,
        },
        emails: triaged,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error triaging inbox:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to triage inbox',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Schedule automatic email processing
 * POST /api/email/schedule-processing
 */
router.post('/schedule-processing', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { interval } = req.body;

    // Validate interval (in hours)
    const intervalHours = parseInt(interval) || 1;

    if (intervalHours < 1 || intervalHours > 24) {
      return res.status(400).json({
        success: false,
        error: 'Interval must be between 1 and 24 hours',
      });
    }

    // Convert to cron expression (every N hours)
    const cronExpression = `0 */${intervalHours} * * *`;

    // Schedule recurring email processing job
    await queueService.scheduleRecurringJob(
      'email-processing-queue',
      'email-triage',
      {
        userId: req.user.id,
      },
      cronExpression
    );

    res.json({
      success: true,
      data: {
        interval: intervalHours,
        cronExpression,
        message: `Email processing scheduled every ${intervalHours} hour(s)`,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error scheduling email processing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to schedule email processing',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Trigger immediate email processing (for testing)
 * POST /api/email/process-now
 */
router.post('/process-now', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    console.log(`📧 Triggering immediate email triage for ${req.user.email}`);

    // Triage is not a background job - run directly
    const triaged = await emailTriageService.triageInbox(req.user.id);

    res.json({
      success: true,
      data: {
        summary: {
          urgent: triaged.urgent.length,
          important: triaged.important.length,
          fyi: triaged.fyi.length,
          spam: triaged.spam.length,
        },
        message: 'Email triage completed',
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error triggering email processing:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to trigger email processing',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
