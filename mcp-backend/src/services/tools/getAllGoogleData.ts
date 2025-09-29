import { google } from 'googleapis';
import { MCPTool, MCPToolResponse, EmailMessage, CalendarEvent } from '../../types';
import { SupabaseService } from '../supabase';

interface GetAllGoogleDataParams {
  maxEmails?: number; // Default: 10 per account
  emailQuery?: string; // Gmail search query
  includeCalendar?: boolean; // Default: true
  includeDrive?: boolean; // Default: true
  includeEmailBody?: boolean; // Default: false for performance
  driveQuery?: string; // Drive search query
  maxDriveFiles?: number; // Default: 10 per account
}

export const getAllGoogleDataToolDefinition: MCPTool = {
  name: 'getAllGoogleData',
  description: 'Fetch comprehensive Google data (Gmail, Calendar, Drive) from all connected Google accounts in parallel with source attribution',

  async execute(userId: string, params: GetAllGoogleDataParams = {}): Promise<MCPToolResponse> {
    try {
      console.log('🔄 Fetching all Google data for user:', userId);

      // Extract parameters with defaults
      const maxEmails = Math.min(params.maxEmails || 10, 50);
      const emailQuery = params.emailQuery || 'in:inbox';
      const includeCalendar = params.includeCalendar !== false;
      const includeDrive = params.includeDrive !== false;
      const includeEmailBody = params.includeEmailBody || false;
      const driveQuery = params.driveQuery || '';
      const maxDriveFiles = Math.min(params.maxDriveFiles || 10, 50);

      // Get all user integrations
      const userIntegrations = await SupabaseService.listUserIntegrations(userId);
      const googleIntegrations = userIntegrations.filter(i =>
        i.is_active && i.refresh_token && i.provider_id
      );

      console.log(`📊 Found ${googleIntegrations.length} active Google integrations`);

      if (googleIntegrations.length === 0) {
        return {
          success: true,
          data: {
            accounts: [],
            summary: {
              total_accounts: 0,
              total_emails: 0,
              total_events: 0,
              total_drive_files: 0,
              errors: []
            },
            aggregated: {
              emails: [],
              events: [],
              drive_files: []
            }
          },
          timestamp: new Date().toISOString(),
        };
      }

      // Create OAuth clients for each integration
      const accountClients = await Promise.all(
        googleIntegrations.map(async (integration) => {
          try {
            const oauth2Client = new google.auth.OAuth2(
              process.env.GOOGLE_CLIENT_ID,
              process.env.GOOGLE_CLIENT_SECRET,
              process.env.GOOGLE_REDIRECT_URI
            );

            // Set credentials with tokens from integration
            oauth2Client.setCredentials({
              access_token: integration.access_token || undefined,
              refresh_token: integration.refresh_token || undefined,
              scope: Array.isArray(integration.scopes) ?
                (integration.scopes as string[]).join(' ') : undefined,
              token_type: 'Bearer',
              expiry_date: integration.token_expires_at ?
                new Date(integration.token_expires_at).getTime() : undefined,
            });

            // Refresh the access token
            const { credentials } = await oauth2Client.refreshAccessToken();

            // Update credentials
            oauth2Client.setCredentials(credentials);

            return {
              integration,
              client: oauth2Client,
              account_email: integration.account_email || 'unknown',
              account_name: integration.account_name || 'Unknown Account'
            };
          } catch (error) {
            console.error(`❌ Failed to create client for integration ${integration.id}:`, error);
            return null;
          }
        })
      );

      // Filter out failed clients
      const validClients = accountClients.filter(client => client !== null);

      console.log(`✅ Successfully created ${validClients.length} authenticated clients`);

      // Fetch data from all accounts in parallel
      const accountDataPromises = validClients.map(async (accountClient) => {
        const accountData: any = {
          integration_id: accountClient.integration.id,
          account_email: accountClient.account_email,
          account_name: accountClient.account_name,
          source: `Google Account: ${accountClient.account_email}`,
          errors: [],
          data: {}
        };

        // Fetch Gmail data
        const emailPromise = fetchGmailData(
          accountClient.client,
          accountClient.account_email,
          maxEmails,
          emailQuery,
          includeEmailBody
        );

        // Fetch Calendar data
        const calendarPromise = includeCalendar ?
          fetchCalendarData(accountClient.client, accountClient.account_email) :
          Promise.resolve({ events: [], source: accountClient.account_email });

        // Fetch Drive data
        const drivePromise = includeDrive ?
          fetchDriveData(accountClient.client, accountClient.account_email, driveQuery, maxDriveFiles) :
          Promise.resolve({ files: [], source: accountClient.account_email });

        // Execute all fetches in parallel
        const [emailResult, calendarResult, driveResult] = await Promise.allSettled([
          emailPromise,
          calendarPromise,
          drivePromise
        ]);

        // Process Gmail results
        if (emailResult.status === 'fulfilled') {
          accountData.data.emails = emailResult.value;
        } else {
          accountData.errors.push(`Gmail: ${emailResult.reason?.message || 'Failed to fetch emails'}`);
          accountData.data.emails = { messages: [], source: accountClient.account_email };
        }

        // Process Calendar results
        if (calendarResult.status === 'fulfilled') {
          accountData.data.calendar = calendarResult.value;
        } else {
          accountData.errors.push(`Calendar: ${calendarResult.reason?.message || 'Failed to fetch events'}`);
          accountData.data.calendar = { events: [], source: accountClient.account_email };
        }

        // Process Drive results
        if (driveResult.status === 'fulfilled') {
          accountData.data.drive = driveResult.value;
        } else {
          accountData.errors.push(`Drive: ${driveResult.reason?.message || 'Failed to fetch files'}`);
          accountData.data.drive = { files: [], source: accountClient.account_email };
        }

        return accountData;
      });

      // Wait for all account data to be fetched
      const allAccountData = await Promise.all(accountDataPromises);

      // Aggregate data across all accounts
      const aggregatedEmails: (EmailMessage & { source: string })[] = [];
      const aggregatedEvents: (CalendarEvent & { source: string })[] = [];
      const aggregatedDriveFiles: (any & { source: string })[] = [];
      const allErrors: string[] = [];

      allAccountData.forEach(accountData => {
        // Add source information to emails
        if (accountData.data.emails?.messages) {
          accountData.data.emails.messages.forEach((email: EmailMessage) => {
            aggregatedEmails.push({
              ...email,
              source: accountData.source
            });
          });
        }

        // Add source information to events
        if (accountData.data.calendar?.events) {
          accountData.data.calendar.events.forEach((event: CalendarEvent) => {
            aggregatedEvents.push({
              ...event,
              source: accountData.source
            });
          });
        }

        // Add source information to drive files
        if (accountData.data.drive?.files) {
          accountData.data.drive.files.forEach((file: any) => {
            aggregatedDriveFiles.push({
              ...file,
              source: accountData.source
            });
          });
        }

        // Collect errors
        allErrors.push(...accountData.errors);
      });

      // Sort aggregated data by relevance/recency
      aggregatedEmails.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      aggregatedEvents.sort((a, b) => {
        const aTime = new Date(a.start.dateTime || a.start.date!).getTime();
        const bTime = new Date(b.start.dateTime || b.start.date!).getTime();
        return aTime - bTime; // Upcoming events first
      });
      aggregatedDriveFiles.sort((a, b) =>
        new Date(b.modifiedTime || 0).getTime() - new Date(a.modifiedTime || 0).getTime()
      );

      const summary = {
        total_accounts: allAccountData.length,
        total_emails: aggregatedEmails.length,
        total_events: aggregatedEvents.length,
        total_drive_files: aggregatedDriveFiles.length,
        errors: allErrors,
        accounts_with_data: allAccountData.map(account => ({
          email: account.account_email,
          emails_count: account.data.emails?.messages?.length || 0,
          events_count: account.data.calendar?.events?.length || 0,
          drive_files_count: account.data.drive?.files?.length || 0,
          errors_count: account.errors.length
        }))
      };

      return {
        success: true,
        data: {
          accounts: allAccountData,
          summary,
          aggregated: {
            emails: aggregatedEmails,
            events: aggregatedEvents,
            drive_files: aggregatedDriveFiles
          },
          parameters_used: {
            maxEmails,
            emailQuery,
            includeCalendar,
            includeDrive,
            includeEmailBody,
            driveQuery,
            maxDriveFiles
          }
        },
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error('❌ Error fetching all Google data:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch Google data',
        timestamp: new Date().toISOString(),
      };
    }
  },
};

// Helper function to fetch Gmail data
async function fetchGmailData(
  auth: any,
  accountEmail: string,
  maxResults: number,
  query: string,
  includeBody: boolean
): Promise<{ messages: EmailMessage[], source: string, summary: any }> {
  const gmail = google.gmail({ version: 'v1', auth });

  const messagesResponse = await gmail.users.messages.list({
    userId: 'me',
    maxResults,
    q: query,
  });

  const messages = messagesResponse.data.messages || [];
  const detailedMessages: EmailMessage[] = [];

  // Fetch details in batches for performance
  const batchSize = 5;
  for (let i = 0; i < messages.length; i += batchSize) {
    const batch = messages.slice(i, i + batchSize);

    await Promise.all(
      batch.map(async (message) => {
        try {
          const messageResponse = await gmail.users.messages.get({
            userId: 'me',
            id: message.id!,
            format: includeBody ? 'full' : 'metadata',
          });

          const msg = messageResponse.data;
          const headers = msg.payload?.headers || [];

          const subject = headers.find(h => h.name === 'Subject')?.value || 'No Subject';
          const from = headers.find(h => h.name === 'From')?.value || 'Unknown Sender';
          const to = headers.find(h => h.name === 'To')?.value?.split(',').map(t => t.trim()) || [];
          const date = headers.find(h => h.name === 'Date')?.value || '';

          let body = '';
          if (includeBody && msg.payload?.body?.data) {
            body = Buffer.from(msg.payload.body.data, 'base64').toString('utf-8');
            body = body.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
            body = body.length > 200 ? body.substring(0, 200) + '...' : body;
          }

          const emailMessage: EmailMessage = {
            id: msg.id!,
            threadId: msg.threadId!,
            subject,
            from,
            to,
            date,
            snippet: msg.snippet || body.substring(0, 150),
            body: includeBody ? body : undefined,
            unread: msg.labelIds?.includes('UNREAD') || false,
            important: msg.labelIds?.includes('IMPORTANT') || false,
            starred: msg.labelIds?.includes('STARRED') || false,
            labels: msg.labelIds || [],
          };

          detailedMessages.push(emailMessage);
        } catch (error) {
          console.error(`❌ Error fetching message ${message.id}:`, error);
        }
      })
    );
  }

  const summary = {
    total: detailedMessages.length,
    unread: detailedMessages.filter(msg => msg.unread).length,
    important: detailedMessages.filter(msg => msg.important).length,
    starred: detailedMessages.filter(msg => msg.starred).length,
  };

  return {
    messages: detailedMessages,
    source: accountEmail,
    summary
  };
}

// Helper function to fetch Calendar data
async function fetchCalendarData(
  auth: any,
  accountEmail: string
): Promise<{ events: CalendarEvent[], source: string, summary: any }> {
  const calendar = google.calendar({ version: 'v3', auth });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const oneWeekFromNow = new Date(today);
  oneWeekFromNow.setDate(oneWeekFromNow.getDate() + 7);

  const response = await calendar.events.list({
    calendarId: 'primary',
    timeMin: today.toISOString(),
    timeMax: oneWeekFromNow.toISOString(),
    maxResults: 20,
    singleEvents: true,
    orderBy: 'startTime',
  });

  const events = response.data.items || [];

  const formattedEvents: CalendarEvent[] = events.map(event => ({
    id: event.id!,
    summary: event.summary || 'No Title',
    description: event.description || undefined,
    start: {
      dateTime: event.start?.dateTime || undefined,
      date: event.start?.date || undefined,
      timeZone: event.start?.timeZone || undefined,
    },
    end: {
      dateTime: event.end?.dateTime || undefined,
      date: event.end?.date || undefined,
      timeZone: event.end?.timeZone || undefined,
    },
    location: event.location || undefined,
    attendees: event.attendees?.map(attendee => ({
      email: attendee.email!,
      displayName: attendee.displayName || undefined,
      responseStatus: attendee.responseStatus || undefined,
    })),
  }));

  const summary = {
    total: formattedEvents.length,
    today: formattedEvents.filter(event => {
      const eventDate = new Date(event.start.dateTime || event.start.date!);
      const todayEnd = new Date(today);
      todayEnd.setDate(todayEnd.getDate() + 1);
      return eventDate >= today && eventDate < todayEnd;
    }).length,
    this_week: formattedEvents.length,
  };

  return {
    events: formattedEvents,
    source: accountEmail,
    summary
  };
}

// Helper function to fetch Drive data
async function fetchDriveData(
  auth: any,
  accountEmail: string,
  query: string,
  maxResults: number
): Promise<{ files: any[], source: string, summary: any }> {
  const drive = google.drive({ version: 'v3', auth });

  let searchQuery = "trashed=false";
  if (query && query.trim() !== "") {
    searchQuery = `name contains '${query.trim()}' and ${searchQuery}`;
  }

  const response = await drive.files.list({
    q: searchQuery,
    pageSize: maxResults,
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,size,createdTime,modifiedTime,webViewLink,thumbnailLink,description)'
  });

  const files = response.data.files || [];

  const formattedFiles = files.map(file => ({
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    size: file.size ? parseInt(file.size) : 0,
    createdTime: file.createdTime,
    modifiedTime: file.modifiedTime,
    webViewLink: file.webViewLink,
    thumbnailLink: file.thumbnailLink,
    description: file.description
  }));

  const summary = {
    total: formattedFiles.length,
    total_size: formattedFiles.reduce((sum, file) => sum + (file.size || 0), 0),
    mime_types: [...new Set(formattedFiles.map(f => f.mimeType))],
  };

  return {
    files: formattedFiles,
    source: accountEmail,
    summary
  };
}