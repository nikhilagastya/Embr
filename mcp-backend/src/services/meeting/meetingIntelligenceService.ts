import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '../supabase';
import { getTodaysEventsToolDefinition } from '../tools/getTodaysEvents';
import { getLastTenMailsToolDefinition } from '../tools/getLastTenMails';
import { memoryExtractionService } from '../memory/memoryExtractionService';
import { entityRecognitionService } from '../memory/entityRecognitionService';

/**
 * Meeting Intelligence Service
 * Provides smart pre-meeting briefs and post-meeting action item extraction
 * - Context-aware meeting preparation
 * - Attendee history and relationship tracking
 * - Action item extraction from meeting notes
 * - Meeting summary generation
 */

export interface MeetingBrief {
  meeting: {
    id: string;
    title: string;
    start: string;
    end: string;
    attendees: string[];
    description?: string;
  };
  context: {
    lastMeetings: any[];
    relatedEmails: any[];
    attendeeInfo: any[];
    sharedFacts: any[];
  };
  suggestions: string[];
  talkingPoints: string[];
  potentialIssues: string[];
  generatedAt: string;
}

export interface MeetingActionItem {
  id?: string;
  task: string;
  assignedTo?: string;
  deadline?: string;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'in-progress' | 'completed';
  context: string;
  meetingId: string;
  createdAt?: string;
}

export interface MeetingSummary {
  meetingId: string;
  title: string;
  date: string;
  attendees: string[];
  keyPoints: string[];
  decisions: string[];
  actionItems: MeetingActionItem[];
  nextSteps: string[];
  sentiment: 'positive' | 'neutral' | 'concerning';
}

export class MeetingIntelligenceService {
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
   * Generate pre-meeting brief
   */
  async generateMeetingBrief(userId: string, meetingId: string): Promise<MeetingBrief> {
    try {
      console.log(`📅 Generating meeting brief for meeting ${meetingId}`);

      // Get meeting details
      const meeting = await this.getMeetingById(userId, meetingId);

      if (!meeting) {
        throw new Error('Meeting not found');
      }

      // Get context in parallel
      const [lastMeetings, relatedEmails, attendeeInfo, facts, entities] = await Promise.all([
        this.getLastMeetingsWithAttendees(userId, meeting.attendees),
        this.getRelatedEmails(userId, meeting.attendees, meeting.summary),
        this.getAttendeeInfo(userId, meeting.attendees),
        memoryExtractionService.getUserFacts(userId),
        entityRecognitionService.getUserEntities(userId, 30),
      ]);

      // Find shared facts/context with attendees
      const sharedFacts = this.findSharedContext(facts, entities, meeting.attendees);

      // Generate AI-powered suggestions and talking points
      const aiInsights = await this.generateAIInsights({
        meeting,
        lastMeetings,
        relatedEmails,
        attendeeInfo,
        sharedFacts,
      });

      const brief: MeetingBrief = {
        meeting: {
          id: meeting.id,
          title: meeting.summary,
          start: meeting.start?.dateTime,
          end: meeting.end?.dateTime,
          attendees: meeting.attendees?.map((a: any) => a.email) || [],
          description: meeting.description,
        },
        context: {
          lastMeetings,
          relatedEmails,
          attendeeInfo,
          sharedFacts,
        },
        suggestions: aiInsights.suggestions,
        talkingPoints: aiInsights.talkingPoints,
        potentialIssues: aiInsights.potentialIssues,
        generatedAt: new Date().toISOString(),
      };

      console.log(`✅ Meeting brief generated for "${meeting.summary}"`);
      return brief;
    } catch (error) {
      console.error('❌ Error generating meeting brief:', error);
      throw error;
    }
  }

  /**
   * Extract action items from meeting notes or transcript
   */
  async extractActionItems(
    userId: string,
    meetingId: string,
    meetingNotes: string
  ): Promise<MeetingActionItem[]> {
    try {
      console.log(`📋 Extracting action items from meeting ${meetingId}`);

      const meeting = await this.getMeetingById(userId, meetingId);

      if (!meeting) {
        throw new Error('Meeting not found');
      }

      // Use AI to extract action items
      const actionItems = await this.aiExtractActionItems(meetingNotes, meeting);

      // Store action items in database
      await this.storeActionItems(userId, meetingId, actionItems);

      console.log(`✅ Extracted ${actionItems.length} action items`);
      return actionItems;
    } catch (error) {
      console.error('❌ Error extracting action items:', error);
      return [];
    }
  }

  /**
   * Generate meeting summary
   */
  async generateMeetingSummary(
    userId: string,
    meetingId: string,
    meetingNotes: string
  ): Promise<MeetingSummary> {
    try {
      console.log(`📝 Generating summary for meeting ${meetingId}`);

      const meeting = await this.getMeetingById(userId, meetingId);

      if (!meeting) {
        throw new Error('Meeting not found');
      }

      // Extract action items
      const actionItems = await this.extractActionItems(userId, meetingId, meetingNotes);

      // Use AI to generate summary
      const aiSummary = await this.aiGenerateSummary(meetingNotes, meeting);

      const summary: MeetingSummary = {
        meetingId: meeting.id,
        title: meeting.summary,
        date: meeting.start?.dateTime,
        attendees: meeting.attendees?.map((a: any) => a.email) || [],
        keyPoints: aiSummary.keyPoints,
        decisions: aiSummary.decisions,
        actionItems,
        nextSteps: aiSummary.nextSteps,
        sentiment: aiSummary.sentiment,
      };

      // Store summary
      await this.storeMeetingSummary(userId, summary);

      console.log(`✅ Meeting summary generated`);
      return summary;
    } catch (error) {
      console.error('❌ Error generating meeting summary:', error);
      throw error;
    }
  }

  /**
   * Get meeting history with specific attendees
   */
  async getMeetingHistory(userId: string, attendeeEmail: string): Promise<any[]> {
    try {
      console.log(`🔍 Fetching meeting history with ${attendeeEmail}`);

      // This would query calendar API for past meetings
      // For now, returning from recent calendar events
      const calendar = await getTodaysEventsToolDefinition.execute(userId);

      if (!calendar.success) {
        return [];
      }

      const events = calendar.data.events || [];

      const meetingsWithAttendee = events.filter((event: any) => {
        const attendees = event.attendees || [];
        return attendees.some((a: any) => a.email === attendeeEmail);
      });

      return meetingsWithAttendee;
    } catch (error) {
      console.error('❌ Error fetching meeting history:', error);
      return [];
    }
  }

  /**
   * Get meeting by ID from calendar
   */
  private async getMeetingById(userId: string, meetingId: string): Promise<any | null> {
    try {
      const calendar = await getTodaysEventsToolDefinition.execute(userId);

      if (!calendar.success) {
        return null;
      }

      const events = calendar.data.events || [];
      return events.find((e: any) => e.id === meetingId) || null;
    } catch (error) {
      console.error('❌ Error getting meeting:', error);
      return null;
    }
  }

  /**
   * Get last meetings with specific attendees
   */
  private async getLastMeetingsWithAttendees(userId: string, attendees: any[]): Promise<any[]> {
    try {
      if (!attendees || attendees.length === 0) {
        return [];
      }

      const calendar = await getTodaysEventsToolDefinition.execute(userId);

      if (!calendar.success) {
        return [];
      }

      const events = calendar.data.events || [];
      const now = new Date();

      // Find past meetings with these attendees
      const pastMeetings = events.filter((event: any) => {
        const eventStart = new Date(event.start?.dateTime);
        if (eventStart >= now) return false;

        const eventAttendees = event.attendees || [];
        return attendees.some((a: any) =>
          eventAttendees.some((ea: any) => ea.email === a.email)
        );
      });

      return pastMeetings.slice(0, 3);
    } catch (error) {
      console.error('❌ Error getting last meetings:', error);
      return [];
    }
  }

  /**
   * Get related emails with attendees
   */
  private async getRelatedEmails(
    userId: string,
    attendees: any[],
    meetingTitle: string
  ): Promise<any[]> {
    try {
      if (!attendees || attendees.length === 0) {
        return [];
      }

      const emailResult = await getLastTenMailsToolDefinition.execute(userId);

      if (!emailResult.success) {
        return [];
      }

      const emails = emailResult.data.messages || [];

      // Filter emails from/to attendees or mentioning meeting
      const related = emails.filter((email: any) => {
        const from = (email.from || '').toLowerCase();
        const subject = (email.subject || '').toLowerCase();

        const isFromAttendee = attendees.some((a: any) =>
          from.includes(a.email.toLowerCase())
        );

        const mentionsMeeting = subject.includes(meetingTitle.toLowerCase());

        return isFromAttendee || mentionsMeeting;
      });

      return related.slice(0, 5);
    } catch (error) {
      console.error('❌ Error getting related emails:', error);
      return [];
    }
  }

  /**
   * Get attendee information from entities
   */
  private async getAttendeeInfo(userId: string, attendees: any[]): Promise<any[]> {
    try {
      if (!attendees || attendees.length === 0) {
        return [];
      }

      const entities = await entityRecognitionService.getUserEntities(userId, 50);

      const attendeeInfo = attendees.map((attendee: any) => {
        const entity = entities.find(
          (e: any) =>
            e.entity_type === 'person' &&
            (e.metadata?.email === attendee.email ||
              e.entity_name.toLowerCase().includes(attendee.displayName?.toLowerCase()))
        );

        return {
          email: attendee.email,
          name: attendee.displayName || attendee.email,
          mentionCount: entity?.mention_count || 0,
          lastMentioned: entity?.last_mentioned_at,
          context: entity?.metadata?.last_context,
        };
      });

      return attendeeInfo;
    } catch (error) {
      console.error('❌ Error getting attendee info:', error);
      return [];
    }
  }

  /**
   * Find shared context/facts with attendees
   */
  private findSharedContext(facts: any[], entities: any[], attendees: any[]): any[] {
    const sharedFacts: any[] = [];

    if (!attendees || attendees.length === 0) {
      return sharedFacts;
    }

    // Find facts mentioning attendees
    attendees.forEach((attendee: any) => {
      const attendeeName = (attendee.displayName || attendee.email).toLowerCase();

      const relatedFacts = facts.filter((f: any) => {
        const factText = `${f.key} ${f.value}`.toLowerCase();
        return factText.includes(attendeeName);
      });

      sharedFacts.push(...relatedFacts);
    });

    return sharedFacts.slice(0, 5);
  }

  /**
   * Generate AI insights for meeting prep
   */
  private async generateAIInsights(context: any): Promise<{
    suggestions: string[];
    talkingPoints: string[];
    potentialIssues: string[];
  }> {
    try {
      const prompt = `Generate meeting preparation insights.

Meeting: ${context.meeting.summary}
Time: ${new Date(context.meeting.start?.dateTime).toLocaleString()}
Attendees: ${context.attendeeInfo.map((a: any) => a.name).join(', ')}

Context:
Last meetings: ${context.lastMeetings.map((m: any) => `- ${m.summary} (${new Date(m.start?.dateTime).toLocaleDateString()})`).join('\n')}

Related emails: ${context.relatedEmails.map((e: any) => `- ${e.subject}`).join('\n')}

Shared context: ${context.sharedFacts.map((f: any) => `- ${f.value}`).join('\n')}

Attendee information:
${context.attendeeInfo.map((a: any) => `- ${a.name}: ${a.context || 'No recent context'} (mentioned ${a.mentionCount} times)`).join('\n')}

Provide:
1. Suggestions: 3 actionable preparation suggestions
2. Talking points: 3-4 key topics to discuss
3. Potential issues: 1-2 things to watch out for

Respond with JSON:
{
  "suggestions": ["...", "...", "..."],
  "talkingPoints": ["...", "...", "..."],
  "potentialIssues": ["...", "..."]
}`;

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 400,
        },
      });

      let responseText = (await result.response).text().trim();

      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      }

      return JSON.parse(responseText);
    } catch (error) {
      console.error('❌ Error generating AI insights:', error);
      return {
        suggestions: ['Review previous discussions', 'Prepare agenda', 'Check for updates'],
        talkingPoints: [],
        potentialIssues: [],
      };
    }
  }

  /**
   * AI-powered action item extraction
   */
  private async aiExtractActionItems(
    meetingNotes: string,
    meeting: any
  ): Promise<MeetingActionItem[]> {
    try {
      const prompt = `Extract action items from these meeting notes.

Meeting: ${meeting.summary}
Date: ${new Date(meeting.start?.dateTime).toLocaleDateString()}
Attendees: ${meeting.attendees?.map((a: any) => a.email).join(', ')}

Notes:
${meetingNotes}

Identify:
- Specific action items and tasks
- Who is assigned (if mentioned)
- Deadlines (if mentioned)
- Priority indicators

Respond with JSON array:
[
  {
    "task": "Clear task description",
    "assignedTo": "email or null",
    "deadline": "YYYY-MM-DD or null",
    "priority": "high|medium|low",
    "context": "Brief context"
  }
]

Return [] if no action items found.`;

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 500,
        },
      });

      let responseText = (await result.response).text().trim();

      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      }

      const parsed = JSON.parse(responseText);

      return parsed.map((item: any) => ({
        task: item.task,
        assignedTo: item.assignedTo,
        deadline: item.deadline,
        priority: item.priority || 'medium',
        status: 'pending',
        context: item.context,
        meetingId: meeting.id,
      }));
    } catch (error) {
      console.error('❌ Error extracting action items:', error);
      return [];
    }
  }

  /**
   * AI-powered meeting summary generation
   */
  private async aiGenerateSummary(meetingNotes: string, meeting: any): Promise<{
    keyPoints: string[];
    decisions: string[];
    nextSteps: string[];
    sentiment: 'positive' | 'neutral' | 'concerning';
  }> {
    try {
      const prompt = `Summarize this meeting.

Meeting: ${meeting.summary}
Notes:
${meetingNotes}

Extract:
1. Key points discussed (3-5 bullet points)
2. Decisions made (if any)
3. Next steps (if any)
4. Overall sentiment (positive, neutral, or concerning)

Respond with JSON:
{
  "keyPoints": ["...", "..."],
  "decisions": ["...", "..."],
  "nextSteps": ["...", "..."],
  "sentiment": "positive|neutral|concerning"
}`;

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 400,
        },
      });

      let responseText = (await result.response).text().trim();

      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      }

      return JSON.parse(responseText);
    } catch (error) {
      console.error('❌ Error generating summary:', error);
      return {
        keyPoints: [],
        decisions: [],
        nextSteps: [],
        sentiment: 'neutral',
      };
    }
  }

  /**
   * Store action items in database
   */
  private async storeActionItems(
    userId: string,
    meetingId: string,
    actionItems: MeetingActionItem[]
  ): Promise<void> {
    try {
      if (actionItems.length === 0) return;

      const items = actionItems.map(item => ({
        user_id: userId,
        meeting_id: meetingId,
        task: item.task,
        assigned_to: item.assignedTo,
        deadline: item.deadline,
        priority: item.priority,
        status: item.status,
        context: item.context,
        created_at: new Date().toISOString(),
      }));

      // Store in notifications table (can create dedicated meeting_action_items table later)
      await supabaseAdmin.from('notifications').insert(
        items.map(item => ({
          user_id: userId,
          type: 'meeting_action_item',
          title: `Action: ${item.task}`,
          body: `From meeting. ${item.context}`,
          data: item,
          read: false,
          created_at: item.created_at,
        }))
      );
    } catch (error) {
      console.error('⚠️ Error storing action items:', error);
    }
  }

  /**
   * Store meeting summary
   */
  private async storeMeetingSummary(userId: string, summary: MeetingSummary): Promise<void> {
    try {
      // Store in notifications for now (can create dedicated table later)
      await supabaseAdmin.from('notifications').insert({
        user_id: userId,
        type: 'meeting_summary',
        title: `Summary: ${summary.title}`,
        body: `${summary.keyPoints.join(' • ')}`,
        data: summary,
        read: false,
        created_at: new Date().toISOString(),
      });
    } catch (error) {
      console.error('⚠️ Error storing meeting summary:', error);
    }
  }
}

// Export singleton instance
export const meetingIntelligenceService = new MeetingIntelligenceService();
