import { supabase } from '../lib/supabase';
import { IntegrationService } from './integrationService';

interface GoogleApiResponse {
  success: boolean;
  data?: any;
  error?: string;
}

interface GoogleTokens {
  access_token?: string;
  refresh_token?: string;
  expires_at?: string;
}

export class GoogleWorkspaceService {

  static async getGoogleTokens(integrationId: string): Promise<GoogleTokens | null> {
    try {
      const integration = await IntegrationService.getIntegrationById(integrationId);
      if (!integration || !integration.access_token) {
        return null;
      }

      return {
        access_token: integration.access_token,
        refresh_token: integration.refresh_token || undefined,
        expires_at: integration.token_expires_at || undefined
      };
    } catch (error) {
      console.error('Error getting Google tokens:', error);
      return null;
    }
  }

  static async refreshGoogleTokens(integrationId: string): Promise<boolean> {
    try {
      const integration = await IntegrationService.getIntegrationById(integrationId);
      if (!integration?.refresh_token) {
        console.error('No refresh token available');
        return false;
      }

      console.log('🔄 Refreshing Google tokens via Supabase...');

      // If the integration was created via Supabase OAuth, use Supabase to refresh
      if (integration.metadata?.connected_via === 'supabase_oauth') {
        const { SupabaseIntegrationAuth } = require('./supabaseIntegrationAuth');
        const refreshResult = await SupabaseIntegrationAuth.refreshProviderTokens();

        if (!refreshResult.success || !refreshResult.tokens) {
          console.error('❌ Supabase token refresh failed:', refreshResult.error);
          return false;
        }

        // Update the integration with new provider tokens
        const updatedIntegration = await IntegrationService.updateUserIntegration(integrationId, {
          access_token: refreshResult.tokens.provider_token || integration.access_token,
          refresh_token: refreshResult.tokens.provider_refresh_token || integration.refresh_token,
          last_sync_at: new Date().toISOString()
        });

        console.log('✅ Supabase provider tokens refreshed successfully');
        return updatedIntegration !== null;
      } else {
        // Fallback to direct Google token refresh for legacy integrations
        console.log('🔄 Using direct Google token refresh...');
        const { GoogleIntegrationAuth } = require('./googleIntegrationAuth');
        const refreshResult = await GoogleIntegrationAuth.refreshAccessToken(integration.refresh_token);

        if (!refreshResult.success || !refreshResult.tokens) {
          console.error('❌ Direct token refresh failed:', refreshResult.error);
          return false;
        }

        // Update the integration with new tokens
        const expiresAt = refreshResult.tokens.expires_in
          ? new Date(Date.now() + (refreshResult.tokens.expires_in * 1000)).toISOString()
          : integration.token_expires_at;

        const updatedIntegration = await IntegrationService.updateUserIntegration(integrationId, {
          access_token: refreshResult.tokens.access_token,
          refresh_token: refreshResult.tokens.refresh_token || integration.refresh_token,
          token_expires_at: expiresAt,
          last_sync_at: new Date().toISOString()
        });

        console.log('✅ Direct Google tokens refreshed successfully');
        return updatedIntegration !== null;
      }
    } catch (error) {
      console.error('❌ Error refreshing Google tokens:', error);
      return false;
    }
  }

  static async makeGoogleApiCall(
    integrationId: string,
    endpoint: string,
    method: 'GET' | 'POST' = 'GET',
    body?: any
  ): Promise<GoogleApiResponse> {
    try {
      const tokens = await this.getGoogleTokens(integrationId);
      if (!tokens?.access_token) {
        return {
          success: false,
          error: 'No valid access token available. Please reconnect your Google account.'
        };
      }

      const headers: Record<string, string> = {
        'Authorization': `Bearer ${tokens.access_token}`,
        'Content-Type': 'application/json'
      };

      const fetchOptions: RequestInit = {
        method,
        headers
      };

      if (body && method === 'POST') {
        fetchOptions.body = JSON.stringify(body);
      }

      const response = await fetch(endpoint, fetchOptions);

      if (response.status === 401) {
        // Token might be expired, try to refresh
        const refreshed = await this.refreshGoogleTokens(integrationId);
        if (refreshed) {
          // Retry the request with new token
          const newTokens = await this.getGoogleTokens(integrationId);
          if (newTokens?.access_token) {
            const retryResponse = await fetch(endpoint, {
              ...fetchOptions,
              headers: {
                ...headers,
                'Authorization': `Bearer ${newTokens.access_token}`
              }
            });

            if (retryResponse.ok) {
              const data = await retryResponse.json();
              return { success: true, data };
            }
          }
        }

        return {
          success: false,
          error: 'Authentication failed. Please reconnect your Google account.'
        };
      }

      if (!response.ok) {
        const errorText = await response.text();
        return {
          success: false,
          error: `API request failed: ${response.status} ${errorText}`
        };
      }

      const data = await response.json();
      return { success: true, data };

    } catch (error) {
      console.error('Google API call error:', error);
      return {
        success: false,
        error: `Network error: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  // Gmail Methods
  static async getEmails(integrationId: string, options: {
    maxResults?: number;
    query?: string;
    pageToken?: string;
  } = {}): Promise<GoogleApiResponse> {
    const { maxResults = 10, query = 'in:inbox', pageToken } = options;

    let url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=${encodeURIComponent(query)}`;
    if (pageToken) {
      url += `&pageToken=${pageToken}`;
    }

    const listResponse = await this.makeGoogleApiCall(integrationId, url);
    if (!listResponse.success) {
      return listResponse;
    }

    const messages = listResponse.data?.messages || [];
    if (messages.length === 0) {
      return { success: true, data: { messages: [], nextPageToken: listResponse.data?.nextPageToken } };
    }

    // Get detailed message data
    const detailedMessages = [];
    for (const message of messages.slice(0, 5)) { // Limit to 5 detailed messages for performance
      const messageResponse = await this.makeGoogleApiCall(
        integrationId,
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${message.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`
      );

      if (messageResponse.success) {
        const msg = messageResponse.data;
        const headers = msg.payload?.headers || [];

        detailedMessages.push({
          id: msg.id,
          threadId: msg.threadId,
          subject: headers.find((h: any) => h.name === 'Subject')?.value || 'No Subject',
          from: headers.find((h: any) => h.name === 'From')?.value || 'Unknown Sender',
          date: headers.find((h: any) => h.name === 'Date')?.value || '',
          snippet: msg.snippet || '',
          unread: msg.labelIds?.includes('UNREAD') || false,
          labels: msg.labelIds || []
        });
      }
    }

    return {
      success: true,
      data: {
        messages: detailedMessages,
        totalCount: messages.length,
        nextPageToken: listResponse.data?.nextPageToken
      }
    };
  }

  // Google Drive Methods
  static async getDriveFiles(integrationId: string, options: {
    maxResults?: number;
    query?: string;
    pageToken?: string;
  } = {}): Promise<GoogleApiResponse> {
    const { maxResults = 10, query = '', pageToken } = options;

    let url = `https://www.googleapis.com/drive/v3/files?pageSize=${maxResults}&fields=nextPageToken,files(id,name,mimeType,createdTime,modifiedTime,size,webViewLink,thumbnailLink)`;

    if (query) {
      url += `&q=${encodeURIComponent(query)}`;
    }
    if (pageToken) {
      url += `&pageToken=${pageToken}`;
    }

    return await this.makeGoogleApiCall(integrationId, url);
  }

  // Google Calendar Methods
  static async getCalendarEvents(integrationId: string, options: {
    calendarId?: string;
    maxResults?: number;
    timeMin?: string;
    timeMax?: string;
  } = {}): Promise<GoogleApiResponse> {
    const {
      calendarId = 'primary',
      maxResults = 10,
      timeMin = new Date().toISOString(),
      timeMax
    } = options;

    let url = `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?maxResults=${maxResults}&singleEvents=true&orderBy=startTime`;

    if (timeMin) {
      url += `&timeMin=${encodeURIComponent(timeMin)}`;
    }
    if (timeMax) {
      url += `&timeMax=${encodeURIComponent(timeMax)}`;
    }

    return await this.makeGoogleApiCall(integrationId, url);
  }

  static async getCalendars(integrationId: string): Promise<GoogleApiResponse> {
    return await this.makeGoogleApiCall(
      integrationId,
      'https://www.googleapis.com/calendar/v3/users/me/calendarList'
    );
  }

  // Enhanced unified sync method with comprehensive data
  static async syncAllData(integrationId: string): Promise<{
    success: boolean;
    results: {
      profile?: GoogleApiResponse;
      emails?: GoogleApiResponse;
      driveFiles?: GoogleApiResponse;
      calendarEvents?: GoogleApiResponse;
      calendars?: GoogleApiResponse;
    };
    error?: string;
  }> {
    try {
      console.log('🔄 Starting comprehensive Google Workspace sync for integration:', integrationId);

      const results: any = {};

      // Get user profile
      console.log('👤 Syncing user profile...');
      results.profile = await this.getUserProfile(integrationId);

      // Sync emails
      console.log('📧 Syncing emails...');
      results.emails = await this.getEmails(integrationId, { maxResults: 20 });

      // Sync drive files
      console.log('📁 Syncing drive files...');
      results.driveFiles = await this.getDriveFiles(integrationId, { maxResults: 20 });

      // Sync calendars
      console.log('📅 Syncing calendars...');
      results.calendars = await this.getCalendars(integrationId);

      // Sync calendar events (next 7 days)
      console.log('🗓️ Syncing calendar events...');
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      results.calendarEvents = await this.getCalendarEvents(integrationId, {
        timeMax: nextWeek.toISOString(),
        maxResults: 50
      });

      // Store synced data in the integrated_data table
      await this.storeIntegratedData(integrationId, results);

      // Update last sync time
      await IntegrationService.updateUserIntegration(integrationId, {
        last_sync_at: new Date().toISOString()
      });

      console.log('✅ Comprehensive Google Workspace sync completed');

      return {
        success: true,
        results
      };

    } catch (error) {
      console.error('❌ Google Workspace sync error:', error);
      return {
        success: false,
        results: {},
        error: error instanceof Error ? error.message : 'Unknown sync error'
      };
    }
  }

  // Sync data from ALL connected Google accounts for a user
  static async syncAllUserGoogleAccounts(userId: string): Promise<{
    success: boolean;
    accountResults: Record<string, any>;
    error?: string;
  }> {
    try {
      console.log('🔄 Starting sync for ALL Google accounts for user:', userId);

      // Get all Google integrations for this user
      const { data: integrations, error } = await supabase
        .from('user_integrations')
        .select(`
          *,
          integration_providers!inner(name)
        `)
        .eq('user_id', userId)
        .eq('integration_providers.name', 'google')
        .eq('is_active', true);

      if (error) {
        throw new Error(`Failed to get user integrations: ${error.message}`);
      }

      if (!integrations || integrations.length === 0) {
        return {
          success: true,
          accountResults: {},
          error: 'No Google accounts connected'
        };
      }

      console.log(`📊 Found ${integrations.length} connected Google accounts`);

      const accountResults: Record<string, any> = {};

      // Sync each account in parallel
      const syncPromises = integrations.map(async (integration) => {
        try {
          console.log(`🔄 Syncing account: ${integration.account_email}`);
          const result = await this.syncAllData(integration.id);
          accountResults[integration.account_email] = {
            integration_id: integration.id,
            account_name: integration.account_name,
            sync_result: result
          };
        } catch (error) {
          console.error(`❌ Failed to sync ${integration.account_email}:`, error);
          accountResults[integration.account_email] = {
            integration_id: integration.id,
            account_name: integration.account_name,
            sync_result: {
              success: false,
              error: error instanceof Error ? error.message : 'Unknown error'
            }
          };
        }
      });

      await Promise.all(syncPromises);

      console.log('✅ Multi-account sync completed');

      return {
        success: true,
        accountResults
      };

    } catch (error) {
      console.error('❌ Multi-account sync error:', error);
      return {
        success: false,
        accountResults: {},
        error: error instanceof Error ? error.message : 'Unknown sync error'
      };
    }
  }

  private static async storeIntegratedData(integrationId: string, results: any): Promise<void> {
    try {
      const dataEntries = [];

      // Store emails
      if (results.emails?.success && results.emails.data?.messages) {
        for (const email of results.emails.data.messages) {
          dataEntries.push({
            user_integration_id: integrationId,
            data_type: 'email',
            external_id: email.id,
            title: email.subject,
            content: email.snippet,
            metadata: {
              from: email.from,
              date: email.date,
              unread: email.unread,
              labels: email.labels
            },
            date_created: email.date,
            date_modified: email.date
          });
        }
      }

      // Store drive files
      if (results.driveFiles?.success && results.driveFiles.data?.files) {
        for (const file of results.driveFiles.data.files) {
          dataEntries.push({
            user_integration_id: integrationId,
            data_type: 'drive_file',
            external_id: file.id,
            title: file.name,
            content: `File: ${file.name} (${file.mimeType})`,
            metadata: {
              mimeType: file.mimeType,
              size: file.size,
              webViewLink: file.webViewLink,
              thumbnailLink: file.thumbnailLink
            },
            source_url: file.webViewLink,
            date_created: file.createdTime,
            date_modified: file.modifiedTime
          });
        }
      }

      // Store calendar events
      if (results.calendarEvents?.success && results.calendarEvents.data?.items) {
        for (const event of results.calendarEvents.data.items) {
          dataEntries.push({
            user_integration_id: integrationId,
            data_type: 'calendar_event',
            external_id: event.id,
            title: event.summary || 'Untitled Event',
            content: event.description || event.summary || '',
            metadata: {
              start: event.start,
              end: event.end,
              location: event.location,
              attendees: event.attendees
            },
            source_url: event.htmlLink,
            date_created: event.created,
            date_modified: event.updated
          });
        }
      }

      // Batch insert all data
      if (dataEntries.length > 0) {
        const { error } = await supabase
          .from('integrated_data')
          .upsert(dataEntries, {
            onConflict: 'user_integration_id,data_type,external_id',
            ignoreDuplicates: false
          });

        if (error) {
          console.error('Error storing integrated data:', error);
        } else {
          console.log(`✅ Stored ${dataEntries.length} data entries`);
        }
      }

    } catch (error) {
      console.error('Error in storeIntegratedData:', error);
    }
  }

  // Get user profile info
  static async getUserProfile(integrationId: string): Promise<GoogleApiResponse> {
    return await this.makeGoogleApiCall(
      integrationId,
      'https://www.googleapis.com/oauth2/v2/userinfo'
    );
  }
}