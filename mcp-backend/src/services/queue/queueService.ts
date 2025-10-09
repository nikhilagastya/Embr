import { Queue, Worker, Job, QueueEvents } from 'bullmq';
import IORedis from 'ioredis';

/**
 * Queue Service for Background Jobs
 * Handles all async tasks: briefings, reminders, email processing, etc.
 */

// Redis connection for BullMQ
const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

// Queue definitions
export const Queues = {
  BRIEFING: 'briefing-queue',
  EMAIL_PROCESSING: 'email-processing-queue',
  MEETING_PREP: 'meeting-prep-queue',
  REMINDERS: 'reminders-queue',
  INSIGHTS: 'insights-queue',
} as const;

// Job data types
export interface BriefingJobData {
  userId: string;
  type: 'morning' | 'evening' | 'weekly';
  scheduledFor?: string;
}

export interface EmailProcessingJobData {
  userId: string;
  emailId: string;
  action: 'categorize' | 'suggest-reply' | 'extract-tasks';
}

export interface MeetingPrepJobData {
  userId: string;
  meetingId: string;
  meetingTime: string;
  prepTime: number; // minutes before meeting
}

export interface ReminderJobData {
  userId: string;
  type: 'goal' | 'task' | 'follow-up' | 'habit';
  context: any;
}

export interface InsightsJobData {
  userId: string;
  period: 'daily' | 'weekly' | 'monthly';
}

class QueueService {
  private queues: Map<string, Queue> = new Map();
  private workers: Map<string, Worker> = new Map();
  private queueEvents: Map<string, QueueEvents> = new Map();

  constructor() {
    this.initializeQueues();
  }

  /**
   * Initialize all queues
   */
  private initializeQueues() {
    Object.values(Queues).forEach(queueName => {
      const queue = new Queue(queueName, {
        connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 2000,
          },
          removeOnComplete: {
            age: 24 * 3600, // Keep completed jobs for 24 hours
            count: 1000,
          },
          removeOnFail: {
            age: 7 * 24 * 3600, // Keep failed jobs for 7 days
          },
        },
      });

      this.queues.set(queueName, queue);

      // Set up queue events for monitoring
      const events = new QueueEvents(queueName, { connection });
      this.queueEvents.set(queueName, events);

      events.on('completed', ({ jobId }) => {
        console.log(`✅ Job ${jobId} completed in queue ${queueName}`);
      });

      events.on('failed', ({ jobId, failedReason }) => {
        console.error(`❌ Job ${jobId} failed in queue ${queueName}:`, failedReason);
      });
    });

    console.log('✅ All queues initialized');
  }

  /**
   * Add a briefing job
   */
  async addBriefingJob(data: BriefingJobData, delay?: number): Promise<Job> {
    const queue = this.queues.get(Queues.BRIEFING)!;
    return queue.add('generate-briefing', data, {
      delay,
      jobId: `briefing-${data.userId}-${data.type}-${Date.now()}`,
    });
  }

  /**
   * Add an email processing job
   */
  async addEmailProcessingJob(data: EmailProcessingJobData): Promise<Job> {
    const queue = this.queues.get(Queues.EMAIL_PROCESSING)!;
    return queue.add('process-email', data, {
      jobId: `email-${data.userId}-${data.emailId}-${data.action}`,
    });
  }

  /**
   * Add a meeting prep job
   */
  async addMeetingPrepJob(data: MeetingPrepJobData): Promise<Job> {
    const queue = this.queues.get(Queues.MEETING_PREP)!;

    // Calculate delay: prep should run X minutes before meeting
    const meetingTime = new Date(data.meetingTime).getTime();
    const prepTime = meetingTime - (data.prepTime * 60 * 1000);
    const delay = Math.max(0, prepTime - Date.now());

    return queue.add('prepare-meeting', data, {
      delay,
      jobId: `meeting-prep-${data.userId}-${data.meetingId}`,
    });
  }

  /**
   * Add a reminder job
   */
  async addReminderJob(data: ReminderJobData, delay?: number): Promise<Job> {
    const queue = this.queues.get(Queues.REMINDERS)!;
    return queue.add('send-reminder', data, {
      delay,
      jobId: `reminder-${data.userId}-${data.type}-${Date.now()}`,
    });
  }

  /**
   * Add an insights generation job
   */
  async addInsightsJob(data: InsightsJobData): Promise<Job> {
    const queue = this.queues.get(Queues.INSIGHTS)!;
    return queue.add('generate-insights', data, {
      jobId: `insights-${data.userId}-${data.period}-${Date.now()}`,
    });
  }

  /**
   * Schedule recurring job (e.g., daily briefings)
   */
  async scheduleRecurringJob(
    queueName: string,
    jobName: string,
    data: any,
    cronExpression: string
  ): Promise<void> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    await queue.add(jobName, data, {
      repeat: {
        pattern: cronExpression,
      },
      jobId: `${queueName}-${jobName}-recurring`,
    });

    console.log(`✅ Scheduled recurring job: ${jobName} with cron: ${cronExpression}`);
  }

  /**
   * Register a worker for a queue
   */
  registerWorker<T = any>(
    queueName: string,
    processor: (job: Job<T>) => Promise<any>
  ): Worker {
    if (this.workers.has(queueName)) {
      console.warn(`⚠️ Worker for ${queueName} already exists`);
      return this.workers.get(queueName)!;
    }

    const worker = new Worker(queueName, processor, {
      connection,
      concurrency: 5, // Process 5 jobs in parallel
      limiter: {
        max: 100, // Max 100 jobs
        duration: 60000, // per minute
      },
    });

    worker.on('completed', (job) => {
      console.log(`✅ Worker completed job ${job.id} in ${queueName}`);
    });

    worker.on('failed', (job, err) => {
      console.error(`❌ Worker failed job ${job?.id} in ${queueName}:`, err);
    });

    this.workers.set(queueName, worker);
    console.log(`✅ Worker registered for queue: ${queueName}`);

    return worker;
  }

  /**
   * Get queue statistics
   */
  async getQueueStats(queueName: string) {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
    ]);

    return {
      queueName,
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + completed + failed + delayed,
    };
  }

  /**
   * Get all queue statistics
   */
  async getAllQueueStats() {
    const stats = await Promise.all(
      Array.from(this.queues.keys()).map(queueName => this.getQueueStats(queueName))
    );

    return stats;
  }

  /**
   * Pause a queue
   */
  async pauseQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    await queue.pause();
    console.log(`⏸️ Queue ${queueName} paused`);
  }

  /**
   * Resume a queue
   */
  async resumeQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    await queue.resume();
    console.log(`▶️ Queue ${queueName} resumed`);
  }

  /**
   * Clear a queue
   */
  async clearQueue(queueName: string): Promise<void> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    await queue.drain();
    console.log(`🗑️ Queue ${queueName} cleared`);
  }

  /**
   * Close all connections
   */
  async close(): Promise<void> {
    // Close all workers
    await Promise.all(
      Array.from(this.workers.values()).map(worker => worker.close())
    );

    // Close all queue events
    await Promise.all(
      Array.from(this.queueEvents.values()).map(events => events.close())
    );

    // Close all queues
    await Promise.all(
      Array.from(this.queues.values()).map(queue => queue.close())
    );

    // Close Redis connection
    await connection.quit();

    console.log('👋 All queues and connections closed');
  }
}

// Export singleton instance
export const queueService = new QueueService();
