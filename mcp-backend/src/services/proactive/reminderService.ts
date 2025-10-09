import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '../supabase';
import { memoryExtractionService } from '../memory/memoryExtractionService';
import { entityRecognitionService } from '../memory/entityRecognitionService';

/**
 * Reminder Service
 * Generates context-aware smart reminders based on user facts, entities, and patterns
 */

export interface Reminder {
  id?: string;
  type: 'goal' | 'task' | 'follow-up' | 'habit' | 'event';
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  scheduledFor?: string;
  context: any;
  createdAt?: string;
}

export class ReminderService {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor() {
    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    this.genAI = new GoogleGenerativeAI(geminiKey);
    this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
  }

  /**
   * Send a reminder (store notification)
   */
  async sendReminder(
    userId: string,
    type: 'goal' | 'task' | 'follow-up' | 'habit',
    context: any
  ): Promise<boolean> {
    try {
      console.log(`🔔 Sending ${type} reminder to user ${userId}`);

      const reminder = await this.generateReminder(userId, type, context);

      // Store as notification
      const { error } = await supabaseAdmin
        .from('notifications')
        .insert({
          user_id: userId,
          type: `reminder_${type}`,
          title: reminder.title,
          body: reminder.description,
          data: {
            reminder,
            context,
          },
          read: false,
          created_at: new Date().toISOString(),
        });

      if (error) {
        console.error('❌ Error storing reminder:', error);
        return false;
      }

      console.log(`✅ Reminder sent: ${reminder.title}`);
      return true;
    } catch (error) {
      console.error('❌ Error sending reminder:', error);
      return false;
    }
  }

  /**
   * Generate smart reminders for user
   */
  async generateSmartReminders(userId: string): Promise<Reminder[]> {
    try {
      console.log(`🧠 Generating smart reminders for user ${userId}`);

      const [facts, entities] = await Promise.all([
        memoryExtractionService.getUserFacts(userId),
        entityRecognitionService.getUserEntities(userId, 50),
      ]);

      const reminders: Reminder[] = [];

      // Goal-based reminders
      const goalReminders = await this.generateGoalReminders(userId, facts);
      reminders.push(...goalReminders);

      // Follow-up reminders (people to contact)
      const followUpReminders = await this.generateFollowUpReminders(userId, entities);
      reminders.push(...followUpReminders);

      // Habit reminders
      const habitReminders = await this.generateHabitReminders(userId, facts);
      reminders.push(...habitReminders);

      console.log(`✅ Generated ${reminders.length} smart reminders`);
      return reminders;
    } catch (error) {
      console.error('❌ Error generating smart reminders:', error);
      return [];
    }
  }

  /**
   * Generate goal-based reminders
   */
  private async generateGoalReminders(userId: string, facts: any[]): Promise<Reminder[]> {
    const goals = facts.filter(f => f.category === 'goal');
    const reminders: Reminder[] = [];

    for (const goal of goals.slice(0, 3)) {
      // Check when the goal was last mentioned
      const daysSinceUpdate = this.getDaysSince(goal.last_updated_at);

      if (daysSinceUpdate > 7) {
        // Haven't worked on this goal in a week
        reminders.push({
          type: 'goal',
          title: `Goal check-in: ${goal.key}`,
          description: `You mentioned wanting to ${goal.value}. How's it going?`,
          priority: 'medium',
          context: {
            goalId: goal.id,
            daysSinceUpdate,
            originalGoal: goal.value,
          },
        });
      }
    }

    return reminders;
  }

  /**
   * Generate follow-up reminders
   */
  private async generateFollowUpReminders(userId: string, entities: any[]): Promise<Reminder[]> {
    const people = entities.filter((e: any) => e.entity_type === 'person');
    const reminders: Reminder[] = [];

    for (const person of people.slice(0, 5)) {
      const daysSinceLastMention = this.getDaysSince(person.last_mentioned_at);

      // If mentioned recently (1-3 days ago) and has context, suggest follow-up
      if (daysSinceLastMention >= 1 && daysSinceLastMention <= 3) {
        if (person.metadata?.last_context) {
          reminders.push({
            type: 'follow-up',
            title: `Follow up with ${person.entity_name}`,
            description: `Context: ${person.metadata.last_context}`,
            priority: 'medium',
            context: {
              entityId: person.id,
              entityName: person.entity_name,
              lastMention: person.last_mentioned_at,
              context: person.metadata.last_context,
            },
          });
        }
      }

      // If important person not mentioned in a while
      if (person.mention_count > 5 && daysSinceLastMention > 14) {
        reminders.push({
          type: 'follow-up',
          title: `Haven't talked about ${person.entity_name} recently`,
          description: `It's been ${daysSinceLastMention} days. Want to reach out?`,
          priority: 'low',
          context: {
            entityId: person.id,
            entityName: person.entity_name,
            daysSinceLastMention,
          },
        });
      }
    }

    return reminders;
  }

  /**
   * Generate habit reminders
   */
  private async generateHabitReminders(userId: string, facts: any[]): Promise<Reminder[]> {
    const hobbies = facts.filter(f => f.category === 'hobby' || f.category === 'interest');
    const preferences = facts.filter(f => f.category === 'preference');
    const reminders: Reminder[] = [];

    // Check for hobbies mentioned but not recently accessed
    for (const hobby of hobbies) {
      const daysSinceUpdate = this.getDaysSince(hobby.last_updated_at);

      if (daysSinceUpdate > 10) {
        reminders.push({
          type: 'habit',
          title: `Time for ${hobby.key}?`,
          description: `You mentioned enjoying ${hobby.value}. Want to make time for it?`,
          priority: 'low',
          context: {
            hobbyId: hobby.id,
            hobby: hobby.value,
            daysSinceUpdate,
          },
        });
      }
    }

    return reminders;
  }

  /**
   * Generate a single reminder using AI
   */
  private async generateReminder(
    userId: string,
    type: string,
    context: any
  ): Promise<Reminder> {
    try {
      const prompt = `Generate a friendly, personalized reminder for the user.

Type: ${type}
Context: ${JSON.stringify(context)}

Create a concise, actionable reminder that feels helpful, not nagging.
Respond with JSON: {"title": "...", "description": "...", "priority": "low|medium|high"}`;

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.8,
          maxOutputTokens: 200,
        },
      });

      let responseText = (await result.response).text().trim();

      // Clean markdown
      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      }

      const parsed = JSON.parse(responseText);

      return {
        type: type as any,
        title: parsed.title,
        description: parsed.description,
        priority: parsed.priority || 'medium',
        context,
      };
    } catch (error) {
      console.error('❌ Error generating AI reminder:', error);
      // Fallback
      return {
        type: type as any,
        title: `Reminder: ${type}`,
        description: `You have a ${type} reminder`,
        priority: 'medium',
        context,
      };
    }
  }

  /**
   * Get all notifications for user
   */
  async getNotifications(userId: string, unreadOnly: boolean = false): Promise<any[]> {
    try {
      let query = supabaseAdmin
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (unreadOnly) {
        query = query.eq('read', false);
      }

      const { data, error } = await query;

      if (error) {
        console.error('❌ Error fetching notifications:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('❌ Error in getNotifications:', error);
      return [];
    }
  }

  /**
   * Mark notification as read
   */
  async markAsRead(userId: string, notificationId: string): Promise<boolean> {
    try {
      const { error } = await supabaseAdmin
        .from('notifications')
        .update({ read: true })
        .eq('user_id', userId)
        .eq('id', notificationId);

      if (error) {
        console.error('❌ Error marking notification as read:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('❌ Error in markAsRead:', error);
      return false;
    }
  }

  /**
   * Get days since a date
   */
  private getDaysSince(dateString: string): number {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }
}

// Export singleton instance
export const reminderService = new ReminderService();
