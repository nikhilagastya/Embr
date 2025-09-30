import { google } from 'googleapis';
import { MCPTool, MCPToolResponse, EmailMessage } from '../../types';
import { GoogleAuthService } from '../googleAuth';
import { SupabaseService } from '../supabase';

// Helper function to analyze if email needs a reply
function analyzeIfNeedsReply(subject: string, content: string, from: string, isUnread: boolean): { needs: boolean; reason?: string } {
  const lowerSubject = subject.toLowerCase();
  const lowerContent = content.toLowerCase();

  // Don't suggest replies for automated/no-reply emails
  if (from.toLowerCase().includes('no-reply') || from.toLowerCase().includes('noreply')) {
    return { needs: false };
  }

  // Check for question marks indicating questions
  const hasQuestions = (lowerContent.match(/\?/g) || []).length > 0;

  // Check for action-required keywords
  const actionKeywords = [
    'please review', 'need your', 'waiting for', 'follow up', 'respond', 'reply',
    'let me know', 'get back', 'your input', 'your feedback', 'your thoughts',
    'can you', 'could you', 'would you', 'urgent', 'asap', 'action required'
  ];
  const hasActionKeyword = actionKeywords.some(keyword =>
    lowerSubject.includes(keyword) || lowerContent.includes(keyword)
  );

  // Newsletters, notifications usually don't need replies
  const isNotification = [
    'newsletter', 'notification', 'alert', 'digest', 'update',
    'confirmation', 'receipt', 'invoice', 'automated'
  ].some(keyword => lowerSubject.includes(keyword));

  if (isNotification) {
    return { needs: false };
  }

  // Determine if needs reply
  if (hasQuestions && isUnread) {
    return { needs: true, reason: 'Contains unanswered questions' };
  }

  if (hasActionKeyword && isUnread) {
    return { needs: true, reason: 'Requires action or response' };
  }

  if (isUnread && !isNotification && (hasQuestions || hasActionKeyword)) {
    return { needs: true, reason: 'Unread and may need attention' };
  }

  return { needs: false };
}

interface GetEmailsParams {
  maxResults?: number; // Default: 20, Max: 100
  query?: string; // Gmail search query (supports full Gmail search syntax)
  includeSpamTrash?: boolean; // Include spam and trash (default: false)
  labelIds?: string[]; // Specific labels to search in
  format?: 'full' | 'metadata' | 'minimal'; // Level of detail (default: 'full')
  includeBody?: boolean; // Whether to include email body content (default: true)
  dateRange?: {
    after?: string; // Date in YYYY/MM/DD format
    before?: string; // Date in YYYY/MM/DD format
  };
  integrationId?: string; // Specific Google account integration ID to fetch from
  allAccounts?: boolean; // Fetch from all connected accounts (default: false)
}

export const getEmailsToolDefinition: MCPTool = {
  name: 'getEmails',
  description: 'Comprehensive Gmail email retrieval with advanced search, filtering, and customizable parameters',
  
  async execute(userId: string, params: GetEmailsParams = {}): Promise<MCPToolResponse> {
    try {
      console.log('📧 Fetching Gmail messages with params:', params);
      
      // Extract and validate parameters
      const maxResults = Math.min(params.maxResults || 20, 100); // Default: 20, Max: 100
      const includeSpamTrash = params.includeSpamTrash || false;
      const format = params.format || 'full';
      const includeBody = params.includeBody !== false; // Default: true
      
      // Build search query
      let searchQuery = params.query || '';
      
      // Add date range to query if provided
      if (params.dateRange?.after) {
        searchQuery += ` after:${params.dateRange.after}`;
      }
      if (params.dateRange?.before) {
        searchQuery += ` before:${params.dateRange.before}`;
      }
      
      // Default to inbox if no specific query
      if (!searchQuery.trim() && !params.labelIds?.length) {
        searchQuery = 'in:inbox';
      }
      
      console.log(`🔍 Search query: "${searchQuery}", Max results: ${maxResults}, Format: ${format}`);

      // Get user integrations to determine which accounts to fetch from
      const userIntegrations = await SupabaseService.listUserIntegrations(userId);
      const activeIntegrations = userIntegrations.filter(i =>
        i.is_active && i.refresh_token && i.provider_id
      );

      if (activeIntegrations.length === 0) {
        return {
          success: false,
          error: 'No active Google integrations found. Please connect your Google account.',
          timestamp: new Date().toISOString(),
        };
      }

      // Determine which integrations to fetch from
      let integrationsToFetch = activeIntegrations;

      if (params.integrationId) {
        // Fetch from specific account
        integrationsToFetch = activeIntegrations.filter(i => i.id === params.integrationId);
        if (integrationsToFetch.length === 0) {
          return {
            success: false,
            error: 'Specified integration not found or inactive.',
            timestamp: new Date().toISOString(),
          };
        }
      } else if (!params.allAccounts) {
        // Default: fetch from first active account only
        integrationsToFetch = [activeIntegrations[0]];
      }

      console.log(`📧 Fetching from ${integrationsToFetch.length} account(s)`);

      // Fetch emails from all selected integrations
      const aggregatedMessages: EmailMessage[] = [];

      for (const integration of integrationsToFetch) {
        try {
          const sourceAccount = integration.account_email || 'Google Account';
          console.log(`📧 Fetching from: ${sourceAccount}`);

          const auth = await GoogleAuthService.getAuthenticatedClient(userId, integration.id);
          const gmail = google.gmail({ version: 'v1', auth });

          // Get list of messages with advanced search
          const listParams: any = {
            userId: 'me',
            maxResults: Math.ceil(maxResults / integrationsToFetch.length), // Split max results across accounts
            includeSpamTrash,
          };

          if (searchQuery.trim()) {
            listParams.q = searchQuery;
          }

          if (params.labelIds?.length) {
            listParams.labelIds = params.labelIds;
          }

          const messagesResponse = await gmail.users.messages.list(listParams);
          const messages = messagesResponse.data.messages || [];
      
      console.log(`📨 Found ${messages.length} messages matching criteria`);
      if (messages.length === 0) {
        // Nothing from this account; continue to the next one
        continue;
      }

      // Fetch details for each message based on format
      const detailedMessages: EmailMessage[] = [];
      // Optimize batch size based on format - smaller batches for full content
      const batchSize = format === 'full' && includeBody ? 5 : 15;
      
      for (let i = 0; i < messages.length; i += batchSize) {
        const batch = messages.slice(i, i + batchSize);
        
        await Promise.all(
          batch.map(async (message) => {
            try {
              const messageResponse = await gmail.users.messages.get({
                userId: 'me',
                id: message.id!,
                format: format === 'minimal' ? 'metadata' : format,
              });

              const msg = messageResponse.data;
              const headers = msg.payload?.headers || [];
              
              // Extract headers
              const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
              const from = headers.find(h => h.name === 'From')?.value || 'Unknown Sender';
              const to = headers.find(h => h.name === 'To')?.value?.split(',').map(t => t.trim()) || [];
              const date = headers.find(h => h.name === 'Date')?.value || '';
              const cc = headers.find(h => h.name === 'Cc')?.value?.split(',').map(t => t.trim()) || [];
              const bcc = headers.find(h => h.name === 'Bcc')?.value?.split(',').map(t => t.trim()) || [];

              // Extract body content based on format and includeBody setting
              let body = '';
              let snippet = msg.snippet || '';
              
              if (includeBody && (format === 'full')) {
                if (msg.payload?.body?.data) {
                  body = Buffer.from(msg.payload.body.data, 'base64').toString('utf-8');
                } else if (msg.payload?.parts) {
                  // Handle multipart messages
                  const textPart = msg.payload.parts.find(part => 
                    part.mimeType === 'text/plain' || part.mimeType === 'text/html'
                  );
                  if (textPart?.body?.data) {
                    body = Buffer.from(textPart.body.data, 'base64').toString('utf-8');
                  }
                }
                
                // Clean body content (remove HTML tags for plain text summary)
                const cleanBody = body.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
                
                // Create summary (first 200 characters for full format)
                body = cleanBody.length > 200 
                  ? cleanBody.substring(0, 200) + '...' 
                  : cleanBody;
              }

              // Determine if email is unread
              const isUnread = msg.labelIds?.includes('UNREAD') || false;
              const isImportant = msg.labelIds?.includes('IMPORTANT') || false;
              const isStarred = msg.labelIds?.includes('STARRED') || false;
              
              // Extract attachments info
              const attachments: Array<{name: string, mimeType: string, size?: number}> = [];
              if (msg.payload?.parts) {
                msg.payload.parts.forEach(part => {
                  if (part.filename && part.filename.length > 0) {
                    attachments.push({
                      name: part.filename,
                      mimeType: part.mimeType || 'unknown',
                      size: part.body?.size || undefined
                    });
                  }
                });
              }

              // Determine if email needs a reply (simple heuristics)
              const needsReply = analyzeIfNeedsReply(subject, body || snippet, from, isUnread);

              const emailMessage: EmailMessage & { source?: string; needsReply?: boolean; replyReason?: string } = {
                id: msg.id!,
                threadId: msg.threadId!,
                subject,
                from,
                to,
                cc: cc.length > 0 ? cc : undefined,
                bcc: bcc.length > 0 ? bcc : undefined,
                date,
                snippet: snippet || body.substring(0, 150),
                body: includeBody ? body : undefined,
                unread: isUnread,
                important: isImportant,
                starred: isStarred,
                labels: msg.labelIds || [],
                attachments: attachments.length > 0 ? attachments : undefined,
                sizeEstimate: msg.sizeEstimate || undefined,
                source: `Gmail: ${sourceAccount}`,
                needsReply: needsReply.needs,
                replyReason: needsReply.reason,
              };

              detailedMessages.push(emailMessage);
            } catch (error) {
              console.error(`❌ Error fetching message ${message.id}:`, error);
              // Continue with other messages
            }
          })
        );
      }
      // Accumulate
      aggregatedMessages.push(...detailedMessages);
        } catch (error) {
          console.error('❌ Error fetching from integration:', error);
          // continue to next integration
          continue;
        }
      } // end for each integration

      // After fetching across accounts, prepare summary and return
      // Sort by date (newest first)
      aggregatedMessages.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      const summary = {
        total: aggregatedMessages.length,
        unread: aggregatedMessages.filter(msg => msg.unread).length,
        important: aggregatedMessages.filter(msg => msg.important).length,
        starred: aggregatedMessages.filter(msg => msg.starred).length,
        needsReply: aggregatedMessages.filter((msg: any) => (msg as any).needsReply).length,
        withAttachments: aggregatedMessages.filter(msg => (msg.attachments && msg.attachments.length > 0)).length,
        senders: Array.from(new Set(aggregatedMessages.map(msg => {
          const match = msg.from.match(/<(.+)>/);
          return match ? match[1] : msg.from;
        }))).slice(0, 10),
        subjects: aggregatedMessages.slice(0, 5).map(msg => msg.subject),
        todayCount: aggregatedMessages.filter(msg => new Date(msg.date) >= todayStart).length,
        thisWeekCount: aggregatedMessages.filter(msg => new Date(msg.date) >= weekStart).length,
        labelCounts: aggregatedMessages.reduce((acc, msg) => {
          msg.labels?.forEach(label => {
            acc[label] = (acc[label] || 0) + 1;
          });
          return acc;
        }, {} as Record<string, number>),
      };

      return {
        success: true,
        data: {
          messages: aggregatedMessages,
          summary,
          searchQuery,
          maxResults,
          actualResults: aggregatedMessages.length,
          format,
          includeBody,
          fetchedAt: new Date().toISOString(),
        },
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error('❌ Error fetching Gmail messages:', error);
      
      let errorMessage = 'Failed to fetch Gmail messages';
      if (error instanceof Error) {
        if (error.message.includes('insufficient authentication scopes')) {
          errorMessage = 'Gmail access permission denied. Please reconnect your Google account with email permissions.';
        } else if (error.message.includes('quota exceeded')) {
          errorMessage = 'Gmail API quota exceeded. Please try again later.';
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
