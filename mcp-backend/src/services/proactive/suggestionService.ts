import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '../supabase';
import { memoryExtractionService } from '../memory/memoryExtractionService';
import { entityRecognitionService } from '../memory/entityRecognitionService';
import { getTodaysEventsToolDefinition } from '../tools/getTodaysEvents';

/**
 * Suggestion Service
 * Generates context-aware proactive suggestions based on:
 * - User interests, goals, and preferences
 * - Calendar events and entities
 * - Behavioral patterns and timing
 */

export interface Suggestion {
  id?: string;
  type: 'opportunity' | 'learning' | 'social' | 'productivity' | 'wellness';
  title: string;
  description: string;
  reasoning: string;
  priority: 'low' | 'medium' | 'high';
  actionable: boolean;
  context: any;
  expiresAt?: string;
  createdAt?: string;
}

export class SuggestionService {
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
   * Generate all context-aware suggestions for user
   */
  async generateSuggestions(userId: string): Promise<Suggestion[]> {
    try {
      console.log(`💡 Generating context-aware suggestions for user ${userId}`);

      const [facts, entities, calendar] = await Promise.all([
        memoryExtractionService.getUserFacts(userId),
        entityRecognitionService.getUserEntities(userId, 30),
        this.getUpcomingEvents(userId),
      ]);

      const suggestions: Suggestion[] = [];

      // 1. Opportunity detection (events matching interests)
      const opportunitySuggestions = await this.detectOpportunities(userId, facts, calendar);
      suggestions.push(...opportunitySuggestions);

      // 2. Learning suggestions based on goals
      const learningSuggestions = await this.generateLearningSuggestions(userId, facts);
      suggestions.push(...learningSuggestions);

      // 3. Social suggestions (reconnect with people)
      const socialSuggestions = await this.generateSocialSuggestions(userId, entities);
      suggestions.push(...socialSuggestions);

      // 4. Productivity suggestions based on patterns
      const productivitySuggestions = await this.generateProductivitySuggestions(userId, calendar, facts);
      suggestions.push(...productivitySuggestions);

      // 5. Wellness suggestions
      const wellnessSuggestions = await this.generateWellnessSuggestions(userId, facts);
      suggestions.push(...wellnessSuggestions);

      // Sort by priority and limit to top suggestions
      const sortedSuggestions = this.prioritizeSuggestions(suggestions);

      console.log(`✅ Generated ${sortedSuggestions.length} context-aware suggestions`);
      return sortedSuggestions;
    } catch (error) {
      console.error('❌ Error generating suggestions:', error);
      return [];
    }
  }

  /**
   * Detect opportunities based on interests and upcoming events
   */
  private async detectOpportunities(
    userId: string,
    facts: any[],
    calendar: any
  ): Promise<Suggestion[]> {
    const suggestions: Suggestion[] = [];
    const interests = facts.filter(f => f.category === 'interest' || f.category === 'hobby');
    const events = calendar.events || [];

    // Match events with interests
    for (const interest of interests) {
      const interestKeywords = interest.key.toLowerCase().split(' ');

      for (const event of events) {
        const eventTitle = (event.summary || '').toLowerCase();
        const eventDescription = (event.description || '').toLowerCase();

        // Check if event matches interest
        const matches = interestKeywords.some(
          (keyword: string) =>
            eventTitle.includes(keyword) || eventDescription.includes(keyword)
        );

        if (matches) {
          suggestions.push({
            type: 'opportunity',
            title: `Event matches your interest: ${interest.key}`,
            description: `"${event.summary}" on ${new Date(event.start?.dateTime).toLocaleDateString()}`,
            reasoning: `This event aligns with your interest in ${interest.value}`,
            priority: 'high',
            actionable: true,
            context: {
              interestId: interest.id,
              eventId: event.id,
              eventStart: event.start?.dateTime,
            },
            expiresAt: event.start?.dateTime,
          });
        }
      }
    }

    // AI-powered opportunity detection
    if (interests.length > 0 && events.length > 0) {
      const aiOpportunities = await this.detectAIOpportunities(interests, events);
      suggestions.push(...aiOpportunities);
    }

    return suggestions;
  }

  /**
   * Generate learning suggestions based on goals
   */
  private async generateLearningSuggestions(userId: string, facts: any[]): Promise<Suggestion[]> {
    const suggestions: Suggestion[] = [];
    const goals = facts.filter(f => f.category === 'goal');
    const skills = facts.filter(f => f.category === 'skill');

    for (const goal of goals.slice(0, 3)) {
      const daysSinceUpdate = this.getDaysSince(goal.last_updated_at);

      // Suggest learning resources for goals not worked on recently
      if (daysSinceUpdate > 5) {
        const learningSuggestion = await this.generateAILearningSuggestion(goal);

        if (learningSuggestion) {
          suggestions.push({
            type: 'learning',
            title: `Learning resource: ${goal.key}`,
            description: learningSuggestion.description,
            reasoning: `You mentioned wanting to ${goal.value}, but haven't discussed it in ${daysSinceUpdate} days`,
            priority: daysSinceUpdate > 14 ? 'high' : 'medium',
            actionable: true,
            context: {
              goalId: goal.id,
              goalValue: goal.value,
              resource: learningSuggestion.resource,
            },
          });
        }
      }
    }

    // Suggest complementary skills
    for (const skill of skills.slice(0, 2)) {
      const complementarySuggestion = await this.suggestComplementarySkill(skill);

      if (complementarySuggestion) {
        suggestions.push(complementarySuggestion);
      }
    }

    return suggestions;
  }

  /**
   * Generate social suggestions (reconnect with people)
   */
  private async generateSocialSuggestions(userId: string, entities: any[]): Promise<Suggestion[]> {
    const suggestions: Suggestion[] = [];
    const people = entities.filter((e: any) => e.entity_type === 'person');

    for (const person of people) {
      const daysSinceLastMention = this.getDaysSince(person.last_mentioned_at);

      // Suggest reconnecting with important contacts
      if (person.mention_count >= 3 && daysSinceLastMention >= 21) {
        suggestions.push({
          type: 'social',
          title: `Reconnect with ${person.entity_name}`,
          description: `It's been ${daysSinceLastMention} days since you last talked about ${person.entity_name}`,
          reasoning: `${person.entity_name} was mentioned ${person.mention_count} times in past conversations`,
          priority: person.mention_count > 10 ? 'high' : 'medium',
          actionable: true,
          context: {
            entityId: person.id,
            entityName: person.entity_name,
            lastContext: person.metadata?.last_context,
            daysSinceLastMention,
          },
        });
      }

      // Suggest preparing for upcoming meetings with this person
      const upcomingMeetings = await this.getUpcomingMeetingsWithPerson(userId, person.entity_name);

      if (upcomingMeetings.length > 0) {
        const meeting = upcomingMeetings[0];

        suggestions.push({
          type: 'social',
          title: `Prepare for meeting with ${person.entity_name}`,
          description: `Meeting "${meeting.summary}" on ${new Date(meeting.start?.dateTime).toLocaleDateString()}`,
          reasoning: `Last context: ${person.metadata?.last_context || 'No recent context'}`,
          priority: 'high',
          actionable: true,
          context: {
            entityId: person.id,
            meetingId: meeting.id,
            meetingTime: meeting.start?.dateTime,
          },
          expiresAt: meeting.start?.dateTime,
        });
      }
    }

    return suggestions;
  }

  /**
   * Generate productivity suggestions
   */
  private async generateProductivitySuggestions(
    userId: string,
    calendar: any,
    facts: any[]
  ): Promise<Suggestion[]> {
    const suggestions: Suggestion[] = [];
    const events = calendar.events || [];

    // Detect back-to-back meetings
    const backToBackMeetings = this.detectBackToBackMeetings(events);

    if (backToBackMeetings.length > 0) {
      suggestions.push({
        type: 'productivity',
        title: 'Schedule breaks between meetings',
        description: `You have ${backToBackMeetings.length} back-to-back meeting blocks today`,
        reasoning: 'Taking breaks improves focus and prevents burnout',
        priority: 'medium',
        actionable: true,
        context: {
          backToBackBlocks: backToBackMeetings,
        },
      });
    }

    // Suggest focus time blocks
    const freeBlocks = this.findFreeTimeBlocks(events);

    if (freeBlocks.length > 0) {
      const longestBlock = freeBlocks[0];

      suggestions.push({
        type: 'productivity',
        title: 'Schedule deep work time',
        description: `You have ${longestBlock.duration} hours free ${longestBlock.timeDescription}`,
        reasoning: 'Block time for focused work on important tasks',
        priority: 'medium',
        actionable: true,
        context: {
          freeBlock: longestBlock,
        },
      });
    }

    // Suggest task prioritization based on goals
    const goals = facts.filter(f => f.category === 'goal');

    if (goals.length > 0 && freeBlocks.length > 0) {
      const topGoal = goals[0];

      suggestions.push({
        type: 'productivity',
        title: `Work on goal: ${topGoal.key}`,
        description: `You have free time to make progress on: ${topGoal.value}`,
        reasoning: 'Align your calendar with your goals',
        priority: 'high',
        actionable: true,
        context: {
          goalId: topGoal.id,
          suggestedTime: freeBlocks[0],
        },
      });
    }

    return suggestions;
  }

  /**
   * Generate wellness suggestions
   */
  private async generateWellnessSuggestions(userId: string, facts: any[]): Promise<Suggestion[]> {
    const suggestions: Suggestion[] = [];
    const hobbies = facts.filter(f => f.category === 'hobby' || f.category === 'interest');
    const preferences = facts.filter(f => f.category === 'preference');

    // Suggest hobby time
    for (const hobby of hobbies.slice(0, 2)) {
      const daysSinceUpdate = this.getDaysSince(hobby.last_updated_at);

      if (daysSinceUpdate > 7) {
        suggestions.push({
          type: 'wellness',
          title: `Make time for ${hobby.key}`,
          description: `You mentioned enjoying ${hobby.value}, but haven't discussed it recently`,
          reasoning: 'Regular time for hobbies improves wellbeing',
          priority: 'low',
          actionable: true,
          context: {
            hobbyId: hobby.id,
            hobby: hobby.value,
            daysSinceUpdate,
          },
        });
      }
    }

    // Generic wellness suggestions
    const currentHour = new Date().getHours();

    if (currentHour >= 12 && currentHour <= 14) {
      suggestions.push({
        type: 'wellness',
        title: 'Take a lunch break',
        description: 'Step away from your desk and recharge',
        reasoning: 'Regular breaks improve productivity and health',
        priority: 'low',
        actionable: true,
        context: {
          timeOfDay: 'afternoon',
        },
      });
    }

    return suggestions;
  }

  /**
   * Use AI to detect non-obvious opportunities
   */
  private async detectAIOpportunities(interests: any[], events: any[]): Promise<Suggestion[]> {
    try {
      const prompt = `Given these user interests and upcoming events, detect non-obvious opportunities.

User Interests:
${interests.map(i => `- ${i.key}: ${i.value}`).join('\n')}

Upcoming Events:
${events.slice(0, 5).map((e: any) => `- ${e.summary} (${e.start?.dateTime})`).join('\n')}

Find creative connections and suggest 1-2 opportunities.
Respond with JSON array: [{"title": "...", "description": "...", "reasoning": "..."}]`;

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.8,
          maxOutputTokens: 300,
        },
      });

      let responseText = (await result.response).text().trim();

      // Clean markdown
      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      }

      const parsed = JSON.parse(responseText);

      return parsed.map((item: any) => ({
        type: 'opportunity' as const,
        title: item.title,
        description: item.description,
        reasoning: item.reasoning,
        priority: 'medium' as const,
        actionable: true,
        context: {
          aiGenerated: true,
        },
      }));
    } catch (error) {
      console.error('❌ Error detecting AI opportunities:', error);
      return [];
    }
  }

  /**
   * Generate AI-powered learning suggestion for a goal
   */
  private async generateAILearningSuggestion(goal: any): Promise<{
    description: string;
    resource: string;
  } | null> {
    try {
      const prompt = `Suggest a specific learning resource for this goal: "${goal.value}"

Provide a concrete, actionable recommendation (course, book, practice method, etc.)
Respond with JSON: {"description": "...", "resource": "..."}`;

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 150,
        },
      });

      let responseText = (await result.response).text().trim();

      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      }

      return JSON.parse(responseText);
    } catch (error) {
      console.error('❌ Error generating learning suggestion:', error);
      return null;
    }
  }

  /**
   * Suggest complementary skill for existing skill
   */
  private async suggestComplementarySkill(skill: any): Promise<Suggestion | null> {
    try {
      const prompt = `Given that the user has this skill: "${skill.value}", suggest ONE complementary skill they should learn.

Respond with JSON: {"skill": "...", "reasoning": "..."}`;

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 150,
        },
      });

      let responseText = (await result.response).text().trim();

      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      }

      const parsed = JSON.parse(responseText);

      return {
        type: 'learning',
        title: `Learn ${parsed.skill}`,
        description: `Complement your ${skill.value} skills`,
        reasoning: parsed.reasoning,
        priority: 'low',
        actionable: true,
        context: {
          baseSkillId: skill.id,
          suggestedSkill: parsed.skill,
        },
      };
    } catch (error) {
      console.error('❌ Error suggesting complementary skill:', error);
      return null;
    }
  }

  /**
   * Get upcoming calendar events
   */
  private async getUpcomingEvents(userId: string) {
    try {
      const result = await getTodaysEventsToolDefinition.execute(userId);
      return result.success ? result.data : { events: [] };
    } catch (error) {
      console.error('❌ Error fetching calendar:', error);
      return { events: [] };
    }
  }

  /**
   * Get upcoming meetings with a specific person
   */
  private async getUpcomingMeetingsWithPerson(userId: string, personName: string): Promise<any[]> {
    try {
      const calendar = await this.getUpcomingEvents(userId);
      const events = calendar.events || [];

      return events.filter((event: any) => {
        const attendees = event.attendees || [];
        const summary = (event.summary || '').toLowerCase();

        return (
          attendees.some((a: any) => a.displayName?.toLowerCase().includes(personName.toLowerCase())) ||
          summary.includes(personName.toLowerCase())
        );
      });
    } catch (error) {
      console.error('❌ Error getting meetings with person:', error);
      return [];
    }
  }

  /**
   * Detect back-to-back meetings
   */
  private detectBackToBackMeetings(events: any[]): any[] {
    const backToBack: any[] = [];

    for (let i = 0; i < events.length - 1; i++) {
      const current = events[i];
      const next = events[i + 1];

      if (!current.end?.dateTime || !next.start?.dateTime) continue;

      const currentEnd = new Date(current.end.dateTime);
      const nextStart = new Date(next.start.dateTime);

      const gapMinutes = (nextStart.getTime() - currentEnd.getTime()) / (1000 * 60);

      if (gapMinutes <= 5) {
        backToBack.push({
          first: current.summary,
          second: next.summary,
          gapMinutes,
        });
      }
    }

    return backToBack;
  }

  /**
   * Find free time blocks in calendar
   */
  private findFreeTimeBlocks(events: any[]): any[] {
    const freeBlocks: any[] = [];
    const now = new Date();
    const endOfDay = new Date();
    endOfDay.setHours(18, 0, 0, 0); // Assume work day ends at 6pm

    // Sort events by start time
    const sortedEvents = events
      .filter((e: any) => e.start?.dateTime && new Date(e.start.dateTime) > now)
      .sort((a: any, b: any) => new Date(a.start.dateTime).getTime() - new Date(b.start.dateTime).getTime());

    if (sortedEvents.length === 0) {
      // No events, entire day is free
      const duration = (endOfDay.getTime() - now.getTime()) / (1000 * 60 * 60);

      if (duration > 1) {
        freeBlocks.push({
          start: now.toISOString(),
          end: endOfDay.toISOString(),
          duration: Math.round(duration * 10) / 10,
          timeDescription: 'today',
        });
      }

      return freeBlocks;
    }

    // Check gap between now and first event
    const firstEventStart = new Date(sortedEvents[0].start.dateTime);
    const gapBeforeFirst = (firstEventStart.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (gapBeforeFirst >= 1) {
      freeBlocks.push({
        start: now.toISOString(),
        end: sortedEvents[0].start.dateTime,
        duration: Math.round(gapBeforeFirst * 10) / 10,
        timeDescription: 'before your first meeting',
      });
    }

    // Check gaps between events
    for (let i = 0; i < sortedEvents.length - 1; i++) {
      const currentEnd = new Date(sortedEvents[i].end?.dateTime);
      const nextStart = new Date(sortedEvents[i + 1].start?.dateTime);

      const gap = (nextStart.getTime() - currentEnd.getTime()) / (1000 * 60 * 60);

      if (gap >= 1) {
        freeBlocks.push({
          start: sortedEvents[i].end.dateTime,
          end: sortedEvents[i + 1].start.dateTime,
          duration: Math.round(gap * 10) / 10,
          timeDescription: `between meetings`,
        });
      }
    }

    // Check gap after last event
    const lastEventEnd = new Date(sortedEvents[sortedEvents.length - 1].end?.dateTime);
    const gapAfterLast = (endOfDay.getTime() - lastEventEnd.getTime()) / (1000 * 60 * 60);

    if (gapAfterLast >= 1) {
      freeBlocks.push({
        start: sortedEvents[sortedEvents.length - 1].end.dateTime,
        end: endOfDay.toISOString(),
        duration: Math.round(gapAfterLast * 10) / 10,
        timeDescription: 'after your last meeting',
      });
    }

    // Sort by duration (longest first)
    return freeBlocks.sort((a, b) => b.duration - a.duration);
  }

  /**
   * Prioritize suggestions by priority and relevance
   */
  private prioritizeSuggestions(suggestions: Suggestion[]): Suggestion[] {
    const priorityWeight = {
      high: 3,
      medium: 2,
      low: 1,
    };

    return suggestions
      .sort((a, b) => {
        const aPriority = priorityWeight[a.priority];
        const bPriority = priorityWeight[b.priority];

        if (aPriority !== bPriority) {
          return bPriority - aPriority;
        }

        // If same priority, prioritize actionable suggestions
        if (a.actionable !== b.actionable) {
          return a.actionable ? -1 : 1;
        }

        return 0;
      })
      .slice(0, 10); // Limit to top 10 suggestions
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

  /**
   * Store suggestion as notification
   */
  async storeSuggestion(userId: string, suggestion: Suggestion): Promise<boolean> {
    try {
      const { error } = await supabaseAdmin
        .from('notifications')
        .insert({
          user_id: userId,
          type: `suggestion_${suggestion.type}`,
          title: suggestion.title,
          body: suggestion.description,
          data: {
            suggestion,
          },
          read: false,
          created_at: new Date().toISOString(),
        });

      if (error) {
        console.error('❌ Error storing suggestion:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('❌ Error in storeSuggestion:', error);
      return false;
    }
  }
}

// Export singleton instance
export const suggestionService = new SuggestionService();
