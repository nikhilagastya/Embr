import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '../supabase';
import { memoryExtractionService } from '../memory/memoryExtractionService';
import { entityRecognitionService } from '../memory/entityRecognitionService';
import { getTodaysEventsToolDefinition } from '../tools/getTodaysEvents';
import { getLastTenMailsToolDefinition } from '../tools/getLastTenMails';

/**
 * Briefing Service
 * Generates personalized morning, evening, and weekly briefings
 * Combines calendar, email, user facts, and context for intelligent summaries
 */

export interface BriefingData {
  greeting: string;
  summary: string;
  calendar: {
    total: number;
    upcoming: any[];
    conflicts?: string[];
  };
  emails: {
    unread: number;
    important: any[];
    needsAction: any[];
  };
  reminders: string[];
  insights: string[];
  suggestions: string[];
  continueConversation?: {
    summary: string;
    lastTopics: string[];
  };
  generatedAt: string;
}

export class BriefingService {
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
   * Generate morning briefing
   */
  async generateMorningBriefing(userId: string): Promise<BriefingData> {
    console.log(`🌅 Generating morning briefing for user ${userId}`);

    try {
      // Gather all data in parallel
      const [calendar, emails, facts, entities, lastSession] = await Promise.all([
        this.getTodaysCalendar(userId),
        this.getUnreadEmails(userId),
        memoryExtractionService.getUserFacts(userId),
        entityRecognitionService.getUserEntities(userId, 20),
        this.getLastConversation(userId),
      ]);

      // Extract relevant facts for reminders
      const goals = facts.filter(f => f.category === 'goal');
      const preferences = facts.filter(f => f.category === 'preference');
      const hobbies = facts.filter(f => f.category === 'hobby' || f.category === 'interest');

      // Check for important emails
      const importantEmails = this.categorizeImportantEmails(emails);

      // Generate AI summary
      const aiSummary = await this.generateAISummary({
        calendar,
        emails: importantEmails,
        goals,
        preferences,
        entities,
        lastSession,
        type: 'morning',
      });

      // Build briefing
      const briefing: BriefingData = {
        greeting: this.getTimeBasedGreeting(),
        summary: aiSummary.summary,
        calendar: {
          total: calendar.events?.length || 0,
          upcoming: calendar.events?.slice(0, 5) || [],
          conflicts: this.detectConflicts(calendar.events || []),
        },
        emails: {
          unread: emails.messages?.length || 0,
          important: importantEmails.slice(0, 5),
          needsAction: importantEmails.filter((e: any) =>
            e.subject?.toLowerCase().includes('action required') ||
            e.subject?.toLowerCase().includes('urgent')
          ),
        },
        reminders: this.generateReminders(goals, entities),
        insights: aiSummary.insights,
        suggestions: aiSummary.suggestions,
        continueConversation: lastSession ? {
          summary: lastSession.summary,
          lastTopics: lastSession.topics,
        } : undefined,
        generatedAt: new Date().toISOString(),
      };

      // Store briefing in database for history
      await this.storeBriefing(userId, 'morning', briefing);

      console.log(`✅ Morning briefing generated for user ${userId}`);
      return briefing;
    } catch (error) {
      console.error('❌ Error generating morning briefing:', error);
      throw error;
    }
  }

  /**
   * Generate evening briefing
   */
  async generateEveningBriefing(userId: string): Promise<BriefingData> {
    console.log(`🌆 Generating evening briefing for user ${userId}`);

    try {
      const [todayMessages, facts, calendar] = await Promise.all([
        this.getTodayMessages(userId),
        memoryExtractionService.getUserFacts(userId),
        this.getTodaysCalendar(userId),
      ]);

      const aiSummary = await this.generateAISummary({
        todayMessages,
        facts,
        calendar,
        type: 'evening',
      });

      const briefing: BriefingData = {
        greeting: 'Good evening!',
        summary: aiSummary.summary,
        calendar: {
          total: calendar.events?.length || 0,
          upcoming: calendar.events?.filter((e: any) =>
            new Date(e.start?.dateTime) > new Date()
          ) || [],
        },
        emails: {
          unread: 0,
          important: [],
          needsAction: [],
        },
        reminders: [],
        insights: aiSummary.insights,
        suggestions: this.generateEveningSuggestions(facts),
        generatedAt: new Date().toISOString(),
      };

      await this.storeBriefing(userId, 'evening', briefing);

      return briefing;
    } catch (error) {
      console.error('❌ Error generating evening briefing:', error);
      throw error;
    }
  }

  /**
   * Generate weekly briefing
   */
  async generateWeeklyBriefing(userId: string): Promise<BriefingData> {
    console.log(`📊 Generating weekly briefing for user ${userId}`);

    try {
      const [weekMessages, facts, achievements] = await Promise.all([
        this.getWeekMessages(userId),
        memoryExtractionService.getUserFacts(userId),
        this.getWeekAchievements(userId),
      ]);

      const aiSummary = await this.generateAISummary({
        weekMessages,
        facts,
        achievements,
        type: 'weekly',
      });

      const briefing: BriefingData = {
        greeting: 'Weekly Summary',
        summary: aiSummary.summary,
        calendar: {
          total: 0,
          upcoming: [],
        },
        emails: {
          unread: 0,
          important: [],
          needsAction: [],
        },
        reminders: [],
        insights: aiSummary.insights,
        suggestions: aiSummary.suggestions,
        generatedAt: new Date().toISOString(),
      };

      await this.storeBriefing(userId, 'weekly', briefing);

      return briefing;
    } catch (error) {
      console.error('❌ Error generating weekly briefing:', error);
      throw error;
    }
  }

  /**
   * Get today's calendar events
   */
  private async getTodaysCalendar(userId: string) {
    try {
      const result = await getTodaysEventsToolDefinition.execute(userId);
      return result.success ? result.data : { events: [] };
    } catch (error) {
      console.error('❌ Error fetching calendar:', error);
      return { events: [] };
    }
  }

  /**
   * Get unread emails
   */
  private async getUnreadEmails(userId: string) {
    try {
      const result = await getLastTenMailsToolDefinition.execute(userId);
      return result.success ? result.data : { messages: [] };
    } catch (error) {
      console.error('❌ Error fetching emails:', error);
      return { messages: [] };
    }
  }

  /**
   * Get last conversation
   */
  private async getLastConversation(userId: string) {
    try {
      const { data, error } = await supabaseAdmin
        .from('sessions')
        .select('id, title, updated_at')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .single();

      if (error || !data) {
        return null;
      }

      // Get last few messages from the session
      const { data: messages } = await supabaseAdmin
        .from('messages')
        .select('content, role')
        .eq('session_id', data.id)
        .order('created_at', { ascending: false })
        .limit(5);

      const topics = messages
        ?.filter((m: any) => m.role === 'user')
        .map((m: any) => m.content.substring(0, 50))
        .slice(0, 3) || [];

      return {
        summary: `Last conversation: ${data.title}`,
        topics,
      };
    } catch (error) {
      console.error('❌ Error fetching last conversation:', error);
      return null;
    }
  }

  /**
   * Categorize important emails
   */
  private categorizeImportantEmails(emailData: any): any[] {
    const messages = emailData.messages || [];

    return messages.filter((email: any) => {
      const subject = email.subject?.toLowerCase() || '';
      const from = email.from?.toLowerCase() || '';

      // Check for importance indicators
      const isImportant =
        subject.includes('urgent') ||
        subject.includes('important') ||
        subject.includes('action required') ||
        subject.includes('deadline') ||
        subject.includes('reminder') ||
        from.includes('boss') || // Can be enhanced with entity matching
        email.unread;

      return isImportant;
    });
  }

  /**
   * Detect calendar conflicts
   */
  private detectConflicts(events: any[]): string[] {
    const conflicts: string[] = [];

    for (let i = 0; i < events.length - 1; i++) {
      const current = events[i];
      const next = events[i + 1];

      if (!current.end?.dateTime || !next.start?.dateTime) continue;

      const currentEnd = new Date(current.end.dateTime);
      const nextStart = new Date(next.start.dateTime);

      if (currentEnd > nextStart) {
        conflicts.push(
          `"${current.summary}" overlaps with "${next.summary}"`
        );
      }
    }

    return conflicts;
  }

  /**
   * Generate reminders from goals and entities
   */
  private generateReminders(goals: any[], entities: any[]): string[] {
    const reminders: string[] = [];

    // Goal-based reminders
    goals.slice(0, 3).forEach(goal => {
      reminders.push(`📌 Goal reminder: ${goal.value}`);
    });

    // Entity-based reminders (people to follow up with)
    const recentPeople = entities.filter((e: any) => e.entity_type === 'person').slice(0, 2);
    recentPeople.forEach((person: any) => {
      if (person.metadata?.last_context) {
        reminders.push(`👤 Follow up with ${person.entity_name}: ${person.metadata.last_context}`);
      }
    });

    return reminders;
  }

  /**
   * Generate AI summary using Gemini
   */
  private async generateAISummary(context: any): Promise<{
    summary: string;
    insights: string[];
    suggestions: string[];
  }> {
    try {
      const prompt = this.buildSummaryPrompt(context);

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 500,
        },
      });

      const responseText = (await result.response).text();

      // Parse JSON response
      let parsed;
      try {
        parsed = JSON.parse(responseText);
      } catch {
        // Fallback if not valid JSON
        return {
          summary: responseText,
          insights: [],
          suggestions: [],
        };
      }

      return {
        summary: parsed.summary || responseText,
        insights: parsed.insights || [],
        suggestions: parsed.suggestions || [],
      };
    } catch (error) {
      console.error('❌ Error generating AI summary:', error);
      return {
        summary: 'Your personalized briefing is ready.',
        insights: [],
        suggestions: [],
      };
    }
  }

  /**
   * Build prompt for AI summary
   */
  private buildSummaryPrompt(context: any): string {
    const { type, calendar, emails, goals, entities, lastSession } = context;

    let prompt = `Generate a personalized ${type} briefing in JSON format.\n\n`;

    prompt += `Context:\n`;
    if (calendar) {
      prompt += `- Calendar: ${calendar.events?.length || 0} events today\n`;
    }
    if (emails) {
      prompt += `- Emails: ${emails.length} important emails\n`;
    }
    if (goals) {
      prompt += `- Goals: ${goals.map((g: any) => g.value).join(', ')}\n`;
    }
    if (entities) {
      prompt += `- Recent people: ${entities.filter((e: any) => e.entity_type === 'person').map((e: any) => e.entity_name).join(', ')}\n`;
    }
    if (lastSession) {
      prompt += `- Last conversation: ${lastSession.summary}\n`;
    }

    prompt += `\nGenerate a warm, personalized briefing with:\n`;
    prompt += `- summary: 2-3 sentence overview\n`;
    prompt += `- insights: Array of 2-3 helpful observations\n`;
    prompt += `- suggestions: Array of 2-3 actionable recommendations\n\n`;
    prompt += `Respond ONLY with valid JSON in this format:\n`;
    prompt += `{"summary": "...", "insights": ["..."], "suggestions": ["..."]}`;

    return prompt;
  }

  /**
   * Get time-based greeting
   */
  private getTimeBasedGreeting(): string {
    const hour = new Date().getHours();

    if (hour < 12) return 'Good morning!';
    if (hour < 18) return 'Good afternoon!';
    return 'Good evening!';
  }

  /**
   * Generate evening suggestions
   */
  private generateEveningSuggestions(facts: any[]): string[] {
    const suggestions: string[] = [];

    const hobbies = facts.filter(f => f.category === 'hobby' || f.category === 'interest');
    if (hobbies.length > 0) {
      const hobby = hobbies[Math.floor(Math.random() * hobbies.length)];
      suggestions.push(`💡 Unwind with ${hobby.value}`);
    }

    suggestions.push('📝 Prepare for tomorrow\'s meetings');
    suggestions.push('🧘 Take some time to relax');

    return suggestions;
  }

  /**
   * Get today's messages
   */
  private async getTodayMessages(userId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data } = await supabaseAdmin
      .from('messages')
      .select('content, role, created_at')
      .eq('user_id', userId)
      .gte('created_at', today.toISOString())
      .order('created_at', { ascending: true });

    return data || [];
  }

  /**
   * Get week's messages
   */
  private async getWeekMessages(userId: string) {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const { data } = await supabaseAdmin
      .from('messages')
      .select('content, role, created_at')
      .eq('user_id', userId)
      .gte('created_at', weekAgo.toISOString())
      .order('created_at', { ascending: true });

    return data || [];
  }

  /**
   * Get week achievements (placeholder)
   */
  private async getWeekAchievements(userId: string) {
    // This can be enhanced to track completed tasks, goals, etc.
    return [];
  }

  /**
   * Store briefing in database for history
   */
  private async storeBriefing(userId: string, type: string, briefing: BriefingData) {
    try {
      await supabaseAdmin
        .from('briefings')
        .insert({
          user_id: userId,
          type,
          content: briefing,
          created_at: new Date().toISOString(),
        });
    } catch (error) {
      // Non-critical error
      console.error('⚠️ Failed to store briefing (non-critical):', error);
    }
  }
}

// Export singleton instance
export const briefingService = new BriefingService();
