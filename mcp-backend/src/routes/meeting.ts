import express from 'express';
import { authenticateToken } from '../middleware/auth';
import { AuthenticatedRequest } from '../types';
import { meetingIntelligenceService } from '../services/meeting/meetingIntelligenceService';
import { queueService } from '../services/queue/queueService';

const router = express.Router();

/**
 * Get pre-meeting brief
 * GET /api/meeting/brief/:meetingId
 */
router.get('/brief/:meetingId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { meetingId } = req.params;

    if (!meetingId) {
      return res.status(400).json({
        success: false,
        error: 'Meeting ID is required',
      });
    }

    console.log(`📅 Generating meeting brief for ${meetingId}`);

    const brief = await meetingIntelligenceService.generateMeetingBrief(req.user.id, meetingId);

    res.json({
      success: true,
      data: brief,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error generating meeting brief:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate meeting brief',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Extract action items from meeting notes
 * POST /api/meeting/extract-actions/:meetingId
 */
router.post('/extract-actions/:meetingId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { meetingId } = req.params;
    const { notes } = req.body;

    if (!meetingId) {
      return res.status(400).json({
        success: false,
        error: 'Meeting ID is required',
      });
    }

    if (!notes) {
      return res.status(400).json({
        success: false,
        error: 'Meeting notes are required',
      });
    }

    console.log(`📋 Extracting action items from meeting ${meetingId}`);

    const actionItems = await meetingIntelligenceService.extractActionItems(
      req.user.id,
      meetingId,
      notes
    );

    res.json({
      success: true,
      data: {
        actionItems,
        count: actionItems.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error extracting action items:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to extract action items',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Generate meeting summary
 * POST /api/meeting/summary/:meetingId
 */
router.post('/summary/:meetingId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { meetingId } = req.params;
    const { notes } = req.body;

    if (!meetingId) {
      return res.status(400).json({
        success: false,
        error: 'Meeting ID is required',
      });
    }

    if (!notes) {
      return res.status(400).json({
        success: false,
        error: 'Meeting notes are required',
      });
    }

    console.log(`📝 Generating meeting summary for ${meetingId}`);

    const summary = await meetingIntelligenceService.generateMeetingSummary(
      req.user.id,
      meetingId,
      notes
    );

    res.json({
      success: true,
      data: summary,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error generating meeting summary:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate meeting summary',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Get meeting history with specific attendee
 * GET /api/meeting/history/:attendeeEmail
 */
router.get('/history/:attendeeEmail', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { attendeeEmail } = req.params;

    if (!attendeeEmail) {
      return res.status(400).json({
        success: false,
        error: 'Attendee email is required',
      });
    }

    console.log(`🔍 Fetching meeting history with ${attendeeEmail}`);

    const history = await meetingIntelligenceService.getMeetingHistory(
      req.user.id,
      attendeeEmail
    );

    res.json({
      success: true,
      data: {
        attendee: attendeeEmail,
        meetings: history,
        count: history.length,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error fetching meeting history:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch meeting history',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Schedule automatic meeting prep jobs
 * POST /api/meeting/schedule-prep
 */
router.post('/schedule-prep', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { minutesBefore } = req.body;

    // How many minutes before meeting to generate brief
    const prepTime = parseInt(minutesBefore) || 30;

    if (prepTime < 5 || prepTime > 120) {
      return res.status(400).json({
        success: false,
        error: 'Prep time must be between 5 and 120 minutes',
      });
    }

    // Schedule recurring check for upcoming meetings
    // Check every 15 minutes for meetings within prep window
    const cronExpression = '*/15 * * * *';

    await queueService.scheduleRecurringJob(
      'meeting-prep-queue',
      'meeting-prep-check',
      {
        userId: req.user.id,
        minutesBefore: prepTime,
      },
      cronExpression
    );

    res.json({
      success: true,
      data: {
        minutesBefore: prepTime,
        cronExpression,
        message: `Meeting prep scheduled ${prepTime} minutes before each meeting`,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error scheduling meeting prep:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to schedule meeting prep',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * Trigger immediate meeting prep (for testing)
 * POST /api/meeting/prep-now/:meetingId
 */
router.post('/prep-now/:meetingId', authenticateToken, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required',
      });
    }

    const { meetingId } = req.params;

    if (!meetingId) {
      return res.status(400).json({
        success: false,
        error: 'Meeting ID is required',
      });
    }

    console.log(`📅 Triggering immediate prep for meeting ${meetingId}`);

    // Add job to queue
    const job = await queueService.addMeetingPrepJob({
      userId: req.user.id,
      meetingId,
      meetingTime: new Date().toISOString(),
      prepTime: 0, // Immediate
    });

    res.json({
      success: true,
      data: {
        jobId: job.id,
        status: 'queued',
        message: 'Meeting prep job queued',
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Error triggering meeting prep:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to trigger meeting prep',
      details: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
