import { MCPTool, MCPToolResponse } from '../../types';
import { AIService } from '../aiService';
import { supabase } from '../supabase';

interface ComposeEmailParams {
  to: string; // Recipient email address
  subject?: string; // Email subject
  context: string; // What the email should be about
  tone?: 'professional' | 'casual' | 'formal' | 'friendly'; // Email tone
  length?: 'short' | 'medium' | 'long'; // Desired length
}

export const composeEmailToolDefinition: MCPTool = {
  name: 'composeEmail',
  description: 'Generate a new email draft using AI based on provided context. Returns the generated content for user review before sending.',

  async execute(userId: string, params: ComposeEmailParams): Promise<MCPToolResponse> {
    try {
      console.log('✉️ Composing new email to:', params.to);

      if (!params.to || !params.context) {
        return {
          success: false,
          error: 'Recipient (to) and context are required',
          timestamp: new Date().toISOString(),
        };
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(params.to)) {
        return {
          success: false,
          error: 'Invalid email address format',
          timestamp: new Date().toISOString(),
        };
      }

      const tone = params.tone || 'professional';
      const length = params.length || 'medium';

      // Get user's preferred AI model
      const { data: preferencesData } = await supabase
        .from('user_preferences')
        .select('preferences')
        .eq('user_id', userId)
        .single();

      const preferredModel = preferencesData?.preferences?.assistantBehavior?.preferred_model || 'gemini';
      const aiService = new AIService(preferredModel);

      // Get user's profile for personalization
      const { data: profileData } = await supabase
        .from('user_preferences')
        .select('preferences')
        .eq('user_id', userId)
        .single();

      const userName = profileData?.preferences?.personalInfo?.name || 'User';
      const userEmail = profileData?.preferences?.personalInfo?.email || '';

      // Get current date for email context
      const currentDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      // Generate email content using AI
      const prompt = `You are an expert email writer. Generate a COMPLETE, FINAL, READY-TO-SEND email.

Email Details:
To: ${params.to}
From: ${userName}${userEmail ? ` <${userEmail}>` : ''}
Date: ${currentDate}
${params.subject ? `Subject: ${params.subject}` : 'Subject: Generate an appropriate subject line'}

Context/Purpose:
${params.context}

CRITICAL REQUIREMENTS:
1. This is the FINAL email - include ALL necessary details
2. Add proper greeting (Dear [Name], Hello, Hi, etc.)
3. Write the complete message body with:
   - Clear introduction
   - All relevant details (dates, names, specifics from context)
   - Action items or requests if applicable
   - Proper transitions between points
4. Include professional closing:
   - Closing phrase (Best regards, Sincerely, Thanks, etc.)
   - Sender name: ${userName}
5. Tone: ${tone}
6. Length: ${length} (short: 3-4 sentences + greeting/closing, medium: 2-3 paragraphs, long: 4-5 paragraphs)
7. If dates/times/names are mentioned in context, include them in the email
8. Make it sound natural and human, not robotic

Output format (MUST follow exactly):
SUBJECT: [complete subject line]

BODY:
[Complete email with greeting, body, and closing signature]

Generate the complete, final email now:`;

      const generatedContent = await aiService['generateContent'](prompt);

      // Parse the generated content
      const subjectMatch = generatedContent.match(/SUBJECT:\s*(.+?)(?:\n|$)/i);
      const bodyMatch = generatedContent.match(/BODY:\s*([\s\S]+)/i);

      const generatedSubject = subjectMatch ? subjectMatch[1].trim() : (params.subject || 'No Subject');
      const generatedBody = bodyMatch ? bodyMatch[1].trim() : generatedContent;

      console.log('✅ Email composed successfully');

      // Return the generated email for frontend display
      return {
        success: true,
        data: {
          to: params.to,
          subject: generatedSubject,
          body: generatedBody,
          tone,
          length,
          generatedAt: new Date().toISOString(),
        },
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error('❌ Error composing email:', error);

      let errorMessage = 'Failed to compose email';
      if (error instanceof Error) {
        errorMessage = error.message;
      }

      return {
        success: false,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },
};