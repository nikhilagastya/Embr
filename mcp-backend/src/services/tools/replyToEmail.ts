import { google } from 'googleapis';
import { MCPTool, MCPToolResponse } from '../../types';
import { GoogleAuthService } from '../googleAuth';
import { AIService } from '../aiService';
import { supabase } from '../supabase';

interface ReplyToEmailParams {
  emailId: string; // Gmail message ID to reply to
  context?: string; // Optional additional context from user
  tone?: 'professional' | 'casual' | 'formal' | 'friendly'; // Reply tone
}

export const replyToEmailToolDefinition: MCPTool = {
  name: 'replyToEmail',
  description: 'Generate a draft reply to an existing email using AI. Returns the generated content for user review before sending.',

  async execute(userId: string, params: ReplyToEmailParams): Promise<MCPToolResponse> {
    try {
      console.log('✉️ Generating reply for email:', params.emailId);

      if (!params.emailId) {
        return {
          success: false,
          error: 'Email ID is required',
          timestamp: new Date().toISOString(),
        };
      }

      // Get authenticated Gmail client
      const auth = await GoogleAuthService.getAuthenticatedClient(userId);
      const gmail = google.gmail({ version: 'v1', auth });

      // Fetch the original email
      const messageResponse = await gmail.users.messages.get({
        userId: 'me',
        id: params.emailId,
        format: 'full',
      });

      const msg = messageResponse.data;
      const headers = msg.payload?.headers || [];

      // Extract email details
      const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
      const from = headers.find(h => h.name === 'From')?.value || 'Unknown Sender';
      const to = headers.find(h => h.name === 'To')?.value || '';
      const date = headers.find(h => h.name === 'Date')?.value || '';
      const messageId = headers.find(h => h.name === 'Message-ID')?.value || '';

      // Extract body
      let originalBody = '';
      if (msg.payload?.body?.data) {
        originalBody = Buffer.from(msg.payload.body.data, 'base64').toString('utf-8');
      } else if (msg.payload?.parts) {
        const textPart = msg.payload.parts.find(part =>
          part.mimeType === 'text/plain' || part.mimeType === 'text/html'
        );
        if (textPart?.body?.data) {
          originalBody = Buffer.from(textPart.body.data, 'base64').toString('utf-8');
        }
      }

      // Clean body (remove HTML tags)
      const cleanBody = originalBody.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

      console.log('📧 Original email from:', from);
      console.log('📧 Subject:', subject);

      // Get user's preferred AI model
      const { data: preferencesData } = await supabase
        .from('user_preferences')
        .select('preferences')
        .eq('user_id', userId)
        .single();

      const preferredModel = preferencesData?.preferences?.assistantBehavior?.preferred_model || 'gemini';
      const aiService = new AIService(preferredModel);

      // Generate reply using AI
      const tone = params.tone || 'professional';
      const prompt = `You are an email assistant helping to compose professional email replies.

Task: Write a reply to the following email.

Original Email:
From: ${from}
Subject: ${subject}
Date: ${date}

Message:
${cleanBody.substring(0, 2000)}

Reply Requirements:
- Tone: ${tone}
${params.context ? `- Additional context: ${params.context}` : ''}
- Generate only the email body text (no subject line)
- Be concise and directly address the points in the original email
- Use a professional greeting and closing

Reply:`;

      const replyContent = await aiService['generateContent'](prompt);

      console.log('✅ Reply generated successfully');

      // Return the generated reply for frontend display
      return {
        success: true,
        data: {
          emailId: params.emailId,
          threadId: msg.threadId,
          originalSubject: subject,
          originalFrom: from,
          originalDate: date,
          replySubject: subject.startsWith('Re: ') ? subject : `Re: ${subject}`,
          replyTo: from,
          replyBody: replyContent,
          messageId, // For threading
          generatedAt: new Date().toISOString(),
        },
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error('❌ Error generating email reply:', error);

      let errorMessage = 'Failed to generate email reply';
      if (error instanceof Error) {
        if (error.message.includes('insufficient authentication scopes')) {
          errorMessage = 'Gmail access permission denied. Please reconnect your Google account.';
        } else {
          errorMessage = error.message;
        }
      }

      return {
        success: false,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },
};
