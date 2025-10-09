import { GoogleGenerativeAI } from '@google/generative-ai';
import { supabaseAdmin } from '../supabase';
import { getLastTenMailsToolDefinition } from '../tools/getLastTenMails';
import { getEmailByIdToolDefinition } from '../tools/getEmailById';
import { memoryExtractionService } from '../memory/memoryExtractionService';
import { entityRecognitionService } from '../memory/entityRecognitionService';

/**
 * Email Triage Service
 * Intelligent email categorization and response suggestions
 * - Categorizes emails by urgency and importance
 * - Generates context-aware reply suggestions
 * - Extracts action items from emails
 * - Learns user's communication style
 */

export interface EmailCategory {
  category: 'urgent' | 'important' | 'fyi' | 'spam' | 'promotional';
  priority: 'high' | 'medium' | 'low';
  reasoning: string;
  suggestedAction: 'respond-today' | 'respond-this-week' | 'read-later' | 'archive' | 'delete';
  estimatedReadTime: number; // in minutes
  requiresAction: boolean;
}

export interface EmailReplySuggestion {
  style: 'formal' | 'casual' | 'brief' | 'detailed';
  subject: string;
  body: string;
  reasoning: string;
  confidence: number; // 0-1
}

export interface ActionItem {
  task: string;
  deadline?: string;
  priority: 'high' | 'medium' | 'low';
  category: string;
  context: string;
}

export class EmailTriageService {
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
   * Categorize email by urgency and importance
   */
  async categorizeEmail(userId: string, emailId: string): Promise<EmailCategory> {
    try {
      console.log(`📧 Categorizing email ${emailId} for user ${userId}`);

      // Fetch email details
      const emailResult = await getEmailByIdToolDefinition.execute(userId, { emailId });

      if (!emailResult.success) {
        throw new Error('Failed to fetch email');
      }

      const email = emailResult.data;

      // Get user context for better categorization
      const [facts, entities] = await Promise.all([
        memoryExtractionService.getUserFacts(userId),
        entityRecognitionService.getUserEntities(userId, 20),
      ]);

      // Check if sender is a known entity
      const senderEmail = this.extractEmail(email.from);
      const knownSender = entities.find(
        (e: any) => e.entity_type === 'person' && e.metadata?.email === senderEmail
      );

      // Use AI to categorize
      const category = await this.aiCategorize(email, facts, knownSender);

      console.log(`✅ Email categorized as: ${category.category} (${category.priority})`);
      return category;
    } catch (error) {
      console.error('❌ Error categorizing email:', error);
      // Fallback categorization
      return {
        category: 'fyi',
        priority: 'low',
        reasoning: 'Unable to categorize',
        suggestedAction: 'read-later',
        estimatedReadTime: 2,
        requiresAction: false,
      };
    }
  }

  /**
   * Generate smart reply suggestions
   */
  async suggestReplies(
    userId: string,
    emailId: string,
    styles: Array<'formal' | 'casual' | 'brief' | 'detailed'> = ['formal', 'casual', 'brief']
  ): Promise<EmailReplySuggestion[]> {
    try {
      console.log(`💬 Generating reply suggestions for email ${emailId}`);

      // Fetch email
      const emailResult = await getEmailByIdToolDefinition.execute(userId, { emailId });

      if (!emailResult.success) {
        throw new Error('Failed to fetch email');
      }

      const email = emailResult.data;

      // Get user's communication style from past messages
      const userStyle = await this.learnUserCommunicationStyle(userId);

      // Get relevant context
      const context = await this.getEmailContext(userId, email);

      // Generate suggestions for each style
      const suggestions = await Promise.all(
        styles.map(style => this.generateReply(email, style, userStyle, context))
      );

      console.log(`✅ Generated ${suggestions.length} reply suggestions`);
      return suggestions;
    } catch (error) {
      console.error('❌ Error generating reply suggestions:', error);
      return [];
    }
  }

  /**
   * Extract action items from email
   */
  async extractActionItems(userId: string, emailId: string): Promise<ActionItem[]> {
    try {
      console.log(`📋 Extracting action items from email ${emailId}`);

      const emailResult = await getEmailByIdToolDefinition.execute(userId, { emailId });

      if (!emailResult.success) {
        throw new Error('Failed to fetch email');
      }

      const email = emailResult.data;

      // Use AI to extract tasks
      const actionItems = await this.aiExtractTasks(email);

      console.log(`✅ Extracted ${actionItems.length} action items`);
      return actionItems;
    } catch (error) {
      console.error('❌ Error extracting action items:', error);
      return [];
    }
  }

  /**
   * Triage all unread emails
   */
  async triageInbox(userId: string): Promise<{
    urgent: any[];
    important: any[];
    fyi: any[];
    spam: any[];
  }> {
    try {
      console.log(`📬 Triaging inbox for user ${userId}`);

      const emailsResult = await getLastTenMailsToolDefinition.execute(userId);

      if (!emailsResult.success) {
        throw new Error('Failed to fetch emails');
      }

      const emails = emailsResult.data.messages || [];

      // Categorize all emails
      const categorized = await Promise.all(
        emails.map(async (email: any) => {
          const category = await this.categorizeEmail(userId, email.id);
          return { ...email, category };
        })
      );

      // Group by category
      const triaged = {
        urgent: categorized.filter(e => e.category.category === 'urgent'),
        important: categorized.filter(e => e.category.category === 'important'),
        fyi: categorized.filter(e => e.category.category === 'fyi'),
        spam: categorized.filter(
          e => e.category.category === 'spam' || e.category.category === 'promotional'
        ),
      };

      console.log(
        `✅ Inbox triaged: ${triaged.urgent.length} urgent, ${triaged.important.length} important`
      );
      return triaged;
    } catch (error) {
      console.error('❌ Error triaging inbox:', error);
      return { urgent: [], important: [], fyi: [], spam: [] };
    }
  }

  /**
   * AI-powered email categorization
   */
  private async aiCategorize(
    email: any,
    facts: any[],
    knownSender: any
  ): Promise<EmailCategory> {
    try {
      const prompt = `Categorize this email based on urgency and importance.

From: ${email.from}
Subject: ${email.subject}
Body: ${email.snippet || email.body?.substring(0, 500)}

${knownSender ? `Known sender: ${knownSender.entity_name} (mentioned ${knownSender.mention_count} times)` : 'Unknown sender'}

User's priorities and goals:
${facts.filter(f => f.category === 'goal').map(f => `- ${f.value}`).join('\n')}

Analyze for:
- Urgency indicators (deadline, time-sensitive, urgent, ASAP)
- Importance (relates to goals, from important contact, decision required)
- Action required (tasks, questions, requests)

Respond with JSON:
{
  "category": "urgent|important|fyi|spam|promotional",
  "priority": "high|medium|low",
  "reasoning": "Brief explanation",
  "suggestedAction": "respond-today|respond-this-week|read-later|archive|delete",
  "estimatedReadTime": <number in minutes>,
  "requiresAction": true|false
}`;

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 250,
        },
      });

      let responseText = (await result.response).text().trim();

      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      }

      return JSON.parse(responseText);
    } catch (error) {
      console.error('❌ Error in AI categorization:', error);
      // Fallback: rule-based categorization
      return this.ruleBasedCategorize(email);
    }
  }

  /**
   * Fallback rule-based categorization
   */
  private ruleBasedCategorize(email: any): EmailCategory {
    const subject = (email.subject || '').toLowerCase();
    const body = (email.snippet || email.body || '').toLowerCase();
    const combined = `${subject} ${body}`;

    // Check for urgent indicators
    const urgentKeywords = ['urgent', 'asap', 'deadline', 'time-sensitive', 'immediate'];
    const isUrgent = urgentKeywords.some(keyword => combined.includes(keyword));

    // Check for spam/promotional
    const spamKeywords = ['unsubscribe', 'promotional', 'discount', 'sale', 'offer'];
    const isSpam = spamKeywords.some(keyword => combined.includes(keyword));

    // Check for action required
    const actionKeywords = ['please', 'action required', 'need', 'request', '?'];
    const requiresAction = actionKeywords.some(keyword => combined.includes(keyword));

    if (isSpam) {
      return {
        category: 'promotional',
        priority: 'low',
        reasoning: 'Detected promotional keywords',
        suggestedAction: 'archive',
        estimatedReadTime: 1,
        requiresAction: false,
      };
    }

    if (isUrgent) {
      return {
        category: 'urgent',
        priority: 'high',
        reasoning: 'Contains urgency indicators',
        suggestedAction: 'respond-today',
        estimatedReadTime: 3,
        requiresAction: true,
      };
    }

    if (requiresAction) {
      return {
        category: 'important',
        priority: 'medium',
        reasoning: 'Requires response or action',
        suggestedAction: 'respond-this-week',
        estimatedReadTime: 2,
        requiresAction: true,
      };
    }

    return {
      category: 'fyi',
      priority: 'low',
      reasoning: 'Informational email',
      suggestedAction: 'read-later',
      estimatedReadTime: 2,
      requiresAction: false,
    };
  }

  /**
   * Generate reply for specific style
   */
  private async generateReply(
    email: any,
    style: 'formal' | 'casual' | 'brief' | 'detailed',
    userStyle: any,
    context: any
  ): Promise<EmailReplySuggestion> {
    try {
      const styleGuide = {
        formal: 'Professional, polite, structured. Use proper greetings and closings.',
        casual: 'Friendly, conversational tone. More relaxed language.',
        brief: 'Concise, to-the-point. 2-3 sentences maximum.',
        detailed: 'Comprehensive, thorough response addressing all points.',
      };

      const prompt = `Generate a ${style} email reply.

Original Email:
From: ${email.from}
Subject: ${email.subject}
Body: ${email.snippet || email.body?.substring(0, 500)}

Context:
${context.relevantFacts.length > 0 ? `Relevant information:\n${context.relevantFacts.map((f: any) => `- ${f.value}`).join('\n')}` : 'No specific context'}

User's typical communication style:
${userStyle.description}

Style: ${styleGuide[style]}

Generate:
1. Reply subject (if needed, or "Re: " + original subject)
2. Email body matching the ${style} style
3. Brief reasoning for the approach

Respond with JSON:
{
  "subject": "...",
  "body": "...",
  "reasoning": "..."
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

      const parsed = JSON.parse(responseText);

      return {
        style,
        subject: parsed.subject,
        body: parsed.body,
        reasoning: parsed.reasoning,
        confidence: 0.8,
      };
    } catch (error) {
      console.error(`❌ Error generating ${style} reply:`, error);
      return {
        style,
        subject: `Re: ${email.subject}`,
        body: 'Thank you for your email. I will review and get back to you.',
        reasoning: 'Fallback response',
        confidence: 0.3,
      };
    }
  }

  /**
   * Learn user's communication style from past conversations
   */
  private async learnUserCommunicationStyle(userId: string): Promise<{
    description: string;
    avgLength: number;
    formality: 'formal' | 'casual';
  }> {
    try {
      // Get recent user messages from sessions
      const { data: messages } = await supabaseAdmin
        .from('messages')
        .select('content')
        .eq('user_id', userId)
        .eq('role', 'user')
        .order('created_at', { ascending: false })
        .limit(20);

      if (!messages || messages.length === 0) {
        return {
          description: 'Professional and clear',
          avgLength: 50,
          formality: 'formal',
        };
      }

      // Calculate average length
      const avgLength =
        messages.reduce((sum, m) => sum + m.content.length, 0) / messages.length;

      // Detect formality (simple heuristic)
      const casualIndicators = ['hey', 'yeah', 'gonna', 'wanna', 'lol', '!'];
      const formalIndicators = ['please', 'kindly', 'thank you', 'regards', 'sincerely'];

      const casualCount = messages.filter(m =>
        casualIndicators.some(word => m.content.toLowerCase().includes(word))
      ).length;

      const formalCount = messages.filter(m =>
        formalIndicators.some(word => m.content.toLowerCase().includes(word))
      ).length;

      const formality = formalCount > casualCount ? 'formal' : 'casual';

      return {
        description:
          formality === 'formal'
            ? 'Professional, structured communication'
            : 'Friendly, conversational tone',
        avgLength: Math.round(avgLength),
        formality,
      };
    } catch (error) {
      console.error('❌ Error learning communication style:', error);
      return {
        description: 'Professional and clear',
        avgLength: 50,
        formality: 'formal',
      };
    }
  }

  /**
   * Get relevant context for email reply
   */
  private async getEmailContext(userId: string, email: any): Promise<{
    relevantFacts: any[];
    relatedEntities: any[];
  }> {
    try {
      const [facts, entities] = await Promise.all([
        memoryExtractionService.getUserFacts(userId),
        entityRecognitionService.getUserEntities(userId, 20),
      ]);

      // Simple keyword matching for relevant facts
      const emailText = `${email.subject} ${email.snippet || email.body}`.toLowerCase();

      const relevantFacts = facts.filter((f: any) => {
        const factText = `${f.key} ${f.value}`.toLowerCase();
        return emailText.includes(factText) || factText.split(' ').some(word => emailText.includes(word));
      });

      const senderEmail = this.extractEmail(email.from);
      const relatedEntities = entities.filter(
        (e: any) => e.metadata?.email === senderEmail || emailText.includes(e.entity_name.toLowerCase())
      );

      return {
        relevantFacts: relevantFacts.slice(0, 3),
        relatedEntities: relatedEntities.slice(0, 2),
      };
    } catch (error) {
      console.error('❌ Error getting email context:', error);
      return { relevantFacts: [], relatedEntities: [] };
    }
  }

  /**
   * AI-powered action item extraction
   */
  private async aiExtractTasks(email: any): Promise<ActionItem[]> {
    try {
      const prompt = `Extract action items and tasks from this email.

From: ${email.from}
Subject: ${email.subject}
Body: ${email.snippet || email.body?.substring(0, 1000)}

Identify:
- Specific tasks or action items
- Deadlines (if mentioned)
- Priority indicators
- Category (e.g., review, respond, schedule, complete)

Respond with JSON array:
[
  {
    "task": "Clear description of the task",
    "deadline": "YYYY-MM-DD or null",
    "priority": "high|medium|low",
    "category": "review|respond|schedule|complete|other",
    "context": "Brief context or reason"
  }
]

Return empty array [] if no action items found.`;

      const result = await this.model.generateContent(prompt, {
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 400,
        },
      });

      let responseText = (await result.response).text().trim();

      if (responseText.startsWith('```json')) {
        responseText = responseText.replace(/^```json\s*/, '').replace(/```\s*$/, '');
      }

      const parsed = JSON.parse(responseText);

      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      console.error('❌ Error extracting tasks:', error);
      return [];
    }
  }

  /**
   * Extract email address from "Name <email>" format
   */
  private extractEmail(fromField: string): string {
    const match = fromField.match(/<(.+?)>/);
    return match ? match[1] : fromField;
  }
}

// Export singleton instance
export const emailTriageService = new EmailTriageService();
