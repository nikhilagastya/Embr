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

      // Generate email content using AI
      const prompt = `You are an email assistant helping to compose clear, effective emails.

Task: Write a professional email based on the following requirements.

Email Details:
To: ${params.to}
${params.subject ? `Subject: ${params.subject}` : 'Subject: Generate an appropriate subject line'}

Context/Purpose:
${params.context}

Requirements:
- Tone: ${tone}
- Length: ${length} (short: 2-3 sentences, medium: 1-2 paragraphs, long: 3-4 paragraphs)
- Generate an appropriate subject line (if not provided)
- Create a clear, well-structured email body
- Use professional formatting with greeting and closing

Output format:
SUBJECT: [subject line]

BODY:
[email body text]

Generate the email:`;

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