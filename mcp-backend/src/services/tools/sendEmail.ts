import { google } from 'googleapis';
import { MCPTool, MCPToolResponse } from '../../types';
import { GoogleAuthService } from '../googleAuth';

interface SendEmailParams {
  to: string; // Recipient email address(es), comma-separated
  subject: string; // Email subject
  body: string; // Email body (plain text or HTML)
  cc?: string; // CC recipients, comma-separated
  bcc?: string; // BCC recipients, comma-separated
  inReplyTo?: string; // Message-ID of email being replied to (for threading)
  threadId?: string; // Thread ID for reply threading
  isHtml?: boolean; // Whether body is HTML (default: false)
  integrationId?: string; // Specific integration ID to use for sending (optional)
}

export const sendEmailToolDefinition: MCPTool = {
  name: 'sendEmail',
  description: 'Send an email directly via Gmail. No AI generation - sends the exact content provided. Used after user reviews and approves generated content.',

  async execute(userId: string, params: SendEmailParams): Promise<MCPToolResponse> {
    try {
      console.log('📤 Sending email to:', params.to);

      // Validate required params
      if (!params.to || !params.subject || !params.body) {
        return {
          success: false,
          error: 'Recipient (to), subject, and body are required',
          timestamp: new Date().toISOString(),
        };
      }

      // Validate email format for main recipient
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const toEmails = params.to.split(',').map(e => e.trim());
      for (const email of toEmails) {
        if (!emailRegex.test(email)) {
          return {
            success: false,
            error: `Invalid email address: ${email}`,
            timestamp: new Date().toISOString(),
          };
        }
      }

      // Get authenticated Gmail client
      // If integrationId is provided, use that specific account
      const auth = await GoogleAuthService.getAuthenticatedClient(userId, params.integrationId);
      const gmail = google.gmail({ version: 'v1', auth });

      // Build email headers
      const headers = [
        `To: ${params.to}`,
        `Subject: ${params.subject}`,
      ];

      if (params.cc) {
        headers.push(`Cc: ${params.cc}`);
      }

      if (params.bcc) {
        headers.push(`Bcc: ${params.bcc}`);
      }

      if (params.inReplyTo) {
        headers.push(`In-Reply-To: ${params.inReplyTo}`);
        headers.push(`References: ${params.inReplyTo}`);
      }

      const contentType = params.isHtml
        ? 'Content-Type: text/html; charset=utf-8'
        : 'Content-Type: text/plain; charset=utf-8';

      headers.push(contentType);

      // Construct email message
      const email = [
        ...headers,
        '',
        params.body,
      ].join('\r\n');

      // Encode email in base64url format
      const encodedEmail = Buffer.from(email)
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');

      // Send the email
      const sendParams: any = {
        userId: 'me',
        requestBody: {
          raw: encodedEmail,
        },
      };

      // Add threadId if this is a reply
      if (params.threadId) {
        sendParams.requestBody.threadId = params.threadId;
      }

      const response = await gmail.users.messages.send(sendParams);

      console.log('✅ Email sent successfully:', response.data.id);

      return {
        success: true,
        data: {
          messageId: response.data.id,
          threadId: response.data.threadId,
          to: params.to,
          subject: params.subject,
          sentAt: new Date().toISOString(),
        },
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error('❌ Error sending email:', error);

      let errorMessage = 'Failed to send email';
      if (error instanceof Error) {
        if (error.message.includes('insufficient authentication scopes')) {
          errorMessage = 'Gmail send permission denied. Please reconnect your Google account with send permissions.';
        } else if (error.message.includes('Daily sending quota exceeded')) {
          errorMessage = 'Gmail daily sending limit reached. Please try again tomorrow.';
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