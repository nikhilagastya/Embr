import { google } from 'googleapis';
import { MCPTool, MCPToolResponse } from '../../types';
import { GoogleAuthService } from '../googleAuth';

export const getEmailByIdToolDefinition: MCPTool = {
  name: 'getEmailById',
  description: 'Fetch a specific Gmail message by ID',

  async execute(userId: string, params?: { emailId?: string }): Promise<MCPToolResponse> {
    try {
      if (!params?.emailId) {
        return {
          success: false,
          error: 'Email ID is required',
          timestamp: new Date().toISOString()
        };
      }

      const auth = await GoogleAuthService.getAuthenticatedClient(userId);
      const gmail = google.gmail({ version: 'v1', auth });

      const messageResponse = await gmail.users.messages.get({
        userId: 'me',
        id: params.emailId,
        format: 'full',
      });

      const message = messageResponse.data;
      const headers = message.payload?.headers || [];

      const getHeader = (name: string) =>
        headers.find(h => h.name?.toLowerCase() === name.toLowerCase())?.value || '';

      const subject = getHeader('Subject');
      const from = getHeader('From');
      const to = getHeader('To');
      const date = getHeader('Date');

      // Extract body
      let body = '';
      let snippet = message.snippet || '';

      if (message.payload?.body?.data) {
        body = Buffer.from(message.payload.body.data, 'base64').toString('utf-8');
      } else if (message.payload?.parts) {
        for (const part of message.payload.parts) {
          if (part.mimeType === 'text/plain' && part.body?.data) {
            body = Buffer.from(part.body.data, 'base64').toString('utf-8');
            break;
          }
        }
      }

      return {
        success: true,
        data: {
          id: message.id,
          threadId: message.threadId,
          subject,
          from,
          to,
          date,
          snippet,
          body,
          labelIds: message.labelIds || [],
          unread: message.labelIds?.includes('UNREAD') || false,
        },
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error fetching email by ID:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch email',
        timestamp: new Date().toISOString()
      };
    }
  }
};
