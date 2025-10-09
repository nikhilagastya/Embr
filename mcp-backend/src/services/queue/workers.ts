import { Job } from 'bullmq';
import {
  queueService,
  Queues,
  BriefingJobData,
  EmailProcessingJobData,
  MeetingPrepJobData,
  ReminderJobData,
  InsightsJobData,
} from './queueService';

/**
 * Queue Workers
 * Process background jobs for briefings, emails, meetings, etc.
 */

/**
 * Briefing Worker
 * Generates morning/evening/weekly briefings
 */
async function processBriefingJob(job: Job<BriefingJobData>) {
  const { userId, type } = job.data;
  console.log(`📋 Processing ${type} briefing for user ${userId}`);

  try {
    // Import services (lazy load to avoid circular dependencies)
    const { briefingService } = await import('../briefing/briefingService');

    let result;
    switch (type) {
      case 'morning':
        result = await briefingService.generateMorningBriefing(userId);
        break;
      case 'evening':
        result = await briefingService.generateEveningBriefing(userId);
        break;
      case 'weekly':
        result = await briefingService.generateWeeklyBriefing(userId);
        break;
      default:
        throw new Error(`Unknown briefing type: ${type}`);
    }

    console.log(`✅ Generated ${type} briefing for user ${userId}`);
    return result;
  } catch (error) {
    console.error(`❌ Failed to generate ${type} briefing:`, error);
    throw error;
  }
}

/**
 * Email Processing Worker
 * Categorizes emails, suggests replies, extracts tasks
 */
async function processEmailJob(job: Job<EmailProcessingJobData>) {
  const { userId, emailId, action } = job.data;
  console.log(`📧 Processing email ${emailId} (${action}) for user ${userId}`);

  try {
    const { emailTriageService } = await import('../email/emailTriageService');

    let result;
    switch (action) {
      case 'categorize':
        result = await emailTriageService.categorizeEmail(userId, emailId);
        break;
      case 'suggest-reply':
        result = await emailTriageService.suggestReplies(userId, emailId);
        break;
      case 'extract-tasks':
        result = await emailTriageService.extractActionItems(userId, emailId);
        break;
      default:
        throw new Error(`Unknown email action: ${action}`);
    }

    console.log(`✅ Processed email ${emailId} (${action})`);
    return result;
  } catch (error) {
    console.error(`❌ Failed to process email ${emailId}:`, error);
    throw error;
  }
}

/**
 * Meeting Prep Worker
 * Generates pre-meeting briefs
 */
async function processMeetingPrepJob(job: Job<MeetingPrepJobData>) {
  const { userId, meetingId, meetingTime } = job.data;
  console.log(`📅 Preparing brief for meeting ${meetingId}`);

  try {
    const { meetingIntelligenceService } = await import('../meeting/meetingIntelligenceService');

    const result = await meetingIntelligenceService.generateMeetingBrief(
      userId,
      meetingId
    );

    console.log(`✅ Generated pre-meeting brief for ${meetingId}`);
    return result;
  } catch (error) {
    console.error(`❌ Failed to generate meeting brief:`, error);
    throw error;
  }
}

/**
 * Reminder Worker
 * Sends smart reminders based on context
 */
async function processReminderJob(job: Job<ReminderJobData>) {
  const { userId, type, context } = job.data;
  console.log(`🔔 Processing ${type} reminder for user ${userId}`);

  try {
    const { reminderService } = await import('../proactive/reminderService');

    const result = await reminderService.sendReminder(userId, type, context);

    console.log(`✅ Sent ${type} reminder to user ${userId}`);
    return result;
  } catch (error) {
    console.error(`❌ Failed to send reminder:`, error);
    throw error;
  }
}

/**
 * Insights Worker
 * Generates personal insights and analytics
 */
async function processInsightsJob(job: Job<InsightsJobData>) {
  const { userId, period } = job.data;
  console.log(`📊 Generating ${period} insights for user ${userId}`);

  try {
    // TODO: Implement insights service
    // const { insightsService } = await import('../insights/insightsService');
    // const result = await insightsService.generateInsights(userId, period);

    console.log(`⚠️ Insights service not yet implemented`);
    return { success: false, message: 'Insights service not yet implemented' };
  } catch (error) {
    console.error(`❌ Failed to generate insights:`, error);
    throw error;
  }
}

/**
 * Register all workers
 */
export function registerAllWorkers() {
  console.log('🔧 Registering all queue workers...');

  // Register briefing worker
  queueService.registerWorker(Queues.BRIEFING, processBriefingJob);

  // Register email processing worker
  queueService.registerWorker(Queues.EMAIL_PROCESSING, processEmailJob);

  // Register meeting prep worker
  queueService.registerWorker(Queues.MEETING_PREP, processMeetingPrepJob);

  // Register reminder worker
  queueService.registerWorker(Queues.REMINDERS, processReminderJob);

  // Register insights worker
  queueService.registerWorker(Queues.INSIGHTS, processInsightsJob);

  console.log('✅ All workers registered successfully');
}

/**
 * Schedule recurring jobs (called on server start)
 */
export async function scheduleRecurringJobs() {
  console.log('📅 Scheduling recurring jobs...');

  // This will be populated with actual user IDs from database
  // For now, this is a template - you'll need to query active users
  // and schedule jobs for each one

  console.log('✅ Recurring jobs scheduled');
}
