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

      // Get user's preferred AI model and profile
      const { data: preferencesData } = await supabase
        .from('user_preferences')
        .select('preferences')
        .eq('user_id', userId)
        .single();

      const preferredModel = preferencesData?.preferences?.assistantBehavior?.preferred_model || 'gemini';
      const aiService = new AIService(preferredModel);

      const userName = preferencesData?.preferences?.personalInfo?.name || 'User';
      const userEmail = preferencesData?.preferences?.personalInfo?.email || '';

      // Get current date for email context
      const currentDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      // Generate reply using AI
      const tone = params.tone || 'professional';
      const prompt = `You are an expert email writer. Generate a COMPLETE, FINAL, READY-TO-SEND email reply.

Email Details:
From: ${userName}${userEmail ? ` <${userEmail}>` : ''}
Date: ${currentDate}
Subject: ${subject.startsWith('Re: ') ? subject : `Re: ${subject}`}

Original Email:
From: ${from}
Subject: ${subject}
Date: ${date}

Message:
${cleanBody.substring(0, 2000)}

CRITICAL REQUIREMENTS:
1. This is the FINAL reply - include ALL necessary details
2. Add proper greeting (Dear [Name], Hi [Name], Hello, etc.)
3. Write the complete message body with:
   - Direct response to points in the original email
   - All relevant details (dates, names, specifics)
   - Clear action items or next steps if applicable
   - Proper transitions between points
4. Include professional closing:
   - Closing phrase (Best regards, Sincerely, Thanks, etc.)
   - Sender name: ${userName}
5. Tone: ${tone}
${params.context ? `6. Additional context to include: ${params.context}` : ''}
7. Make it sound natural and human, not robotic

Output format (MUST follow exactly):
SUBJECT: ${subject.startsWith('Re: ') ? subject : `Re: ${subject}`}

BODY:
[Complete reply with greeting, body, and closing signature]

Generate the complete, final reply now:`;

      const generatedContent = await aiService['generateContent'](prompt);

      // Parse the generated content
      const subjectMatch = generatedContent.match(/SUBJECT:\s*(.+?)(?:\n|$)/i);
      const bodyMatch = generatedContent.match(/BODY:\s*([\s\S]+)/i);

      const generatedSubject = subjectMatch ? subjectMatch[1].trim() : (subject.startsWith('Re: ') ? subject : `Re: ${subject}`);
      const generatedBody = bodyMatch ? bodyMatch[1].trim() : generatedContent;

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
          replySubject: generatedSubject,
          replyTo: from,
          replyBody: generatedBody,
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
