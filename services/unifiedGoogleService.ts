import { supabase } from '../lib/supabase';

interface UnifiedGoogleData {
  success: boolean;
  data: {
    emails?: any[];
    calendarEvents?: any[];
    driveFiles?: any[];
    profile?: any;
  };
  accountSources: {
    mainAccount?: string;
    integratedAccounts: string[];
  };
  error?: string;
}

interface AccountSource {
  type: 'main' | 'integrated';
  email: string;
  name: string;
  integrationId?: string;
  hasProviderToken?: boolean;
}

export class UnifiedGoogleService {

  /**
   * Get ALL Gmail data from main account + all integrated accounts
   */
  static async getAllEmails(userId: string, options: {
    maxResults?: number;
    query?: string;
  } = {}): Promise<UnifiedGoogleData> {
    try {
      console.log('📧 Fetching emails from ALL Google accounts...');

      const accountSources = await this.getAllGoogleAccountSources(userId);
      const allEmails: any[] = [];
      const fetchPromises: Promise<any>[] = [];

      // Fetch from main account (now stored in user_integrations)
      if (accountSources.mainAccount) {
        console.log('📧 Fetching from main account:', accountSources.mainAccount.email);
        fetchPromises.push(
          this.fetchIntegratedAccountEmails(accountSources.mainAccount.integrationId!, options).then(result => ({
            source: accountSources.mainAccount,
            data: result
          }))
        );
      }

      // Fetch from all integrated accounts using their stored tokens
      accountSources.integratedAccounts.forEach(account => {
        console.log('📧 Fetching from integrated account:', account.email);
        fetchPromises.push(
          this.fetchIntegratedAccountEmails(account.integrationId!, options).then(result => ({
            source: account,
            data: result
          }))
        );
      });

      // Execute all requests in parallel
      const results = await Promise.all(fetchPromises);

      // Process and combine results
      results.forEach(({ source, data }) => {
        if (data.success && data.data?.messages) {
          data.data.messages.forEach((email: any) => {
            allEmails.push({
              ...email,
              sourceAccount: source.email,
              sourceAccountName: source.name,
              sourceType: source.type,
              integrationId: source.integrationId
            });
          });
        }
      });

      // Sort by date (most recent first)
      allEmails.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      console.log(`✅ Retrieved ${allEmails.length} emails from ${accountSources.integratedAccounts.length + (accountSources.mainAccount ? 1 : 0)} accounts`);

      return {
        success: true,
        data: { emails: allEmails },
        accountSources: {
          mainAccount: accountSources.mainAccount?.email,
          integratedAccounts: accountSources.integratedAccounts.map(acc => acc.email)
        }
      };

    } catch (error) {
      console.error('❌ Error fetching unified emails:', error);
      return {
        success: false,
        data: {},
        accountSources: { integratedAccounts: [] },
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get ALL Calendar events from main account + all integrated accounts
   */
  static async getAllCalendarEvents(userId: string, options: {
    timeMin?: string;
    timeMax?: string;
    maxResults?: number;
  } = {}): Promise<UnifiedGoogleData> {
    try {
      console.log('📅 Fetching calendar events from ALL Google accounts...');

      const accountSources = await this.getAllGoogleAccountSources(userId);
      const allEvents: any[] = [];
      const fetchPromises: Promise<any>[] = [];

      // Default to next 7 days if no time range specified
      const timeMin = options.timeMin || new Date().toISOString();
      const timeMax = options.timeMax || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      // Fetch from main account (now stored in user_integrations)
      if (accountSources.mainAccount) {
        console.log('📅 Fetching from main account:', accountSources.mainAccount.email);
        fetchPromises.push(
          this.fetchIntegratedAccountCalendar(accountSources.mainAccount.integrationId!, { ...options, timeMin, timeMax }).then(result => ({
            source: accountSources.mainAccount,
            data: result
          }))
        );
      }

      // Fetch from all integrated accounts using their stored tokens
      accountSources.integratedAccounts.forEach(account => {
        console.log('📅 Fetching from integrated account:', account.email);
        fetchPromises.push(
          this.fetchIntegratedAccountCalendar(account.integrationId!, { ...options, timeMin, timeMax }).then(result => ({
            source: account,
            data: result
          }))
        );
      });

      // Execute all requests in parallel
      const results = await Promise.all(fetchPromises);

      // Process and combine results
      results.forEach(({ source, data }) => {
        if (data.success && data.data?.items) {
          data.data.items.forEach((event: any) => {
            allEvents.push({
              ...event,
              sourceAccount: source.email,
              sourceAccountName: source.name,
              sourceType: source.type,
              integrationId: source.integrationId
            });
          });
        }
      });

      // Sort by start time
      allEvents.sort((a, b) => {
        const aStart = new Date(a.start?.dateTime || a.start?.date).getTime();
        const bStart = new Date(b.start?.dateTime || b.start?.date).getTime();
        return aStart - bStart;
      });

      console.log(`✅ Retrieved ${allEvents.length} events from ${accountSources.integratedAccounts.length + (accountSources.mainAccount ? 1 : 0)} accounts`);

      return {
        success: true,
        data: { calendarEvents: allEvents },
        accountSources: {
          mainAccount: accountSources.mainAccount?.email,
          integratedAccounts: accountSources.integratedAccounts.map(acc => acc.email)
        }
      };

    } catch (error) {
      console.error('❌ Error fetching unified calendar events:', error);
      return {
        success: false,
        data: {},
        accountSources: { integratedAccounts: [] },
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get ALL Drive files from main account + all integrated accounts
   */
  static async getAllDriveFiles(userId: string, options: {
    maxResults?: number;
    query?: string;
  } = {}): Promise<UnifiedGoogleData> {
    try {
      console.log('📁 Fetching drive files from ALL Google accounts...');

      const accountSources = await this.getAllGoogleAccountSources(userId);
      const allFiles: any[] = [];
      const fetchPromises: Promise<any>[] = [];

      // Fetch from main account (now stored in user_integrations)
      if (accountSources.mainAccount) {
        console.log('📁 Fetching from main account:', accountSources.mainAccount.email);
        fetchPromises.push(
          this.fetchIntegratedAccountDrive(accountSources.mainAccount.integrationId!, options).then(result => ({
            source: accountSources.mainAccount,
            data: result
          }))
        );
      }

      // Fetch from all integrated accounts using their stored tokens
      accountSources.integratedAccounts.forEach(account => {
        console.log('📁 Fetching from integrated account:', account.email);
        fetchPromises.push(
          this.fetchIntegratedAccountDrive(account.integrationId!, options).then(result => ({
            source: account,
            data: result
          }))
        );
      });

      // Execute all requests in parallel
      const results = await Promise.all(fetchPromises);

      // Process and combine results
      results.forEach(({ source, data }) => {
        if (data.success && data.data?.files) {
          data.data.files.forEach((file: any) => {
            allFiles.push({
              ...file,
              sourceAccount: source.email,
              sourceAccountName: source.name,
              sourceType: source.type,
              integrationId: source.integrationId
            });
          });
        }
      });

      // Sort by modification time (most recent first)
      allFiles.sort((a, b) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime());

      console.log(`✅ Retrieved ${allFiles.length} files from ${accountSources.integratedAccounts.length + (accountSources.mainAccount ? 1 : 0)} accounts`);

      return {
        success: true,
        data: { driveFiles: allFiles },
        accountSources: {
          mainAccount: accountSources.mainAccount?.email,
          integratedAccounts: accountSources.integratedAccounts.map(acc => acc.email)
        }
      };

    } catch (error) {
      console.error('❌ Error fetching unified drive files:', error);
      return {
        success: false,
        data: {},
        accountSources: { integratedAccounts: [] },
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get comprehensive data from ALL accounts
   */
  static async getAllGoogleData(userId: string): Promise<UnifiedGoogleData> {
    try {
      console.log('🌐 Fetching ALL Google data from all accounts...');

      // Fetch all data types in parallel
      const [emailsResult, calendarResult, driveResult] = await Promise.all([
        this.getAllEmails(userId, { maxResults: 50 }),
        this.getAllCalendarEvents(userId, { maxResults: 50 }),
        this.getAllDriveFiles(userId, { maxResults: 50 })
      ]);

      const combinedData = {
        emails: emailsResult.data.emails || [],
        calendarEvents: calendarResult.data.calendarEvents || [],
        driveFiles: driveResult.data.driveFiles || []
      };

      const allAccountEmails = new Set([
        ...(emailsResult.accountSources.integratedAccounts || []),
        ...(calendarResult.accountSources.integratedAccounts || []),
        ...(driveResult.accountSources.integratedAccounts || [])
      ]);

      console.log(`✅ Retrieved unified data: ${combinedData.emails.length} emails, ${combinedData.calendarEvents.length} events, ${combinedData.driveFiles.length} files`);

      return {
        success: true,
        data: combinedData,
        accountSources: {
          mainAccount: emailsResult.accountSources.mainAccount,
          integratedAccounts: Array.from(allAccountEmails)
        }
      };

    } catch (error) {
      console.error('❌ Error fetching unified Google data:', error);
      return {
        success: false,
        data: {},
        accountSources: { integratedAccounts: [] },
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get all Google account sources for a user (ALL from user_integrations table)
   */
  private static async getAllGoogleAccountSources(userId: string): Promise<{
    mainAccount?: AccountSource;
    integratedAccounts: AccountSource[];
  }> {
    try {
      console.log('🔍 Getting all Google accounts from user_integrations for user:', userId);

      // Get ALL Google integrations for this user (including main account)
      const { data: integrations, error } = await supabase
        .from('user_integrations')
        .select(`
          *,
          integration_providers!inner(name)
        `)
        .eq('user_id', userId)
        .eq('integration_providers.name', 'google')
        .eq('is_active', true) as any;

      if (error) {
        console.error('Error fetching integrations:', error);
        return { integratedAccounts: [] };
      }

      console.log(`📊 Found ${integrations?.length || 0} Google integrations in user_integrations`);

      if (!integrations || integrations.length === 0) {
        return { integratedAccounts: [] };
      }

      let mainAccount: AccountSource | undefined;
      const integratedAccounts: AccountSource[] = [];

      integrations.forEach(integration => {
        const accountSource: AccountSource = {
          type: integration.metadata?.account_type === 'main' ? 'main' : 'integrated',
          email: integration.account_email,
          name: integration.account_name,
          integrationId: integration.id
        };

        if (integration.metadata?.account_type === 'main') {
          mainAccount = accountSource;
          console.log('🔐 Found main account in user_integrations:', integration.account_email);
        } else {
          integratedAccounts.push(accountSource);
          console.log('🔗 Found integrated account:', integration.account_email);
        }
      });

      return {
        mainAccount,
        integratedAccounts
      };

    } catch (error) {
      console.error('Error getting account sources:', error);
      return { integratedAccounts: [] };
    }
  }


  /**
   * Fetch emails from integrated account using stored tokens
   */
  private static async fetchIntegratedAccountEmails(integrationId: string, options: any): Promise<any> {
    try {
      // Get the integration record with tokens
      const { data: integration, error } = await supabase
        .from('user_integrations')
        .select('*')
        .eq('id', integrationId)
        .eq('is_active', true)
        .single() as any;

      if (error || !integration) {
        console.error('Failed to get integration:', error);
        return { success: false, error: 'Integration not found' };
      }

      if (!integration.access_token) {
        return { success: false, error: 'No access token for integration' };
      }

      console.log('📧 Using stored token for integration:', integration.account_email);

      const { maxResults = 10, query = 'in:inbox' } = options;

      // Use Gmail API with stored access token
      let url = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=${encodeURIComponent(query)}`;

      const listResponse = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${integration.access_token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!listResponse.ok) {
        console.error(`Gmail API error for ${integration.account_email}:`, listResponse.status);

        // If token expired, try to refresh
        if (listResponse.status === 401) {
          const refreshed = await this.refreshIntegrationToken(integrationId);
          if (refreshed) {
            // Retry with new token
            const { data: refreshedIntegration } = await supabase
              .from('user_integrations')
              .select('access_token')
              .eq('id', integrationId)
              .single() as any;

            if (refreshedIntegration?.access_token) {
              const retryResponse = await fetch(url, {
                headers: {
                  'Authorization': `Bearer ${refreshedIntegration.access_token}`,
                  'Content-Type': 'application/json'
                }
              });

              if (retryResponse.ok) {
                const retryData = await retryResponse.json();
                return { success: true, data: retryData };
              }
            }
          }
        }

        return { success: false, error: `Gmail API error: ${listResponse.status}` };
      }

      const listData = await listResponse.json();
      const messages = listData.messages || [];

      if (messages.length === 0) {
        return { success: true, data: { messages: [] } };
      }

      // Get detailed message data for first few messages
      const detailedMessages: any[] = [];
      const messagePromises = messages.slice(0, Math.min(5, messages.length)).map(async (message: any) => {
        try {
          const messageResponse = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${message.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
            {
              headers: {
                'Authorization': `Bearer ${integration.access_token}`,
                'Content-Type': 'application/json'
              }
            }
          );

          if (messageResponse.ok) {
            const messageData = await messageResponse.json();
            const headers = messageData.payload?.headers || [];

            return {
              id: messageData.id,
              threadId: messageData.threadId,
              subject: headers.find((h: any) => h.name === 'Subject')?.value || 'No Subject',
              from: headers.find((h: any) => h.name === 'From')?.value || 'Unknown Sender',
              date: headers.find((h: any) => h.name === 'Date')?.value || new Date().toISOString(),
              snippet: messageData.snippet || '',
              unread: messageData.labelIds?.includes('UNREAD') || false,
              labels: messageData.labelIds || []
            };
          }
          return null;
        } catch (e) {
          console.error('Error fetching message details:', e);
          return null;
        }
      });

      const messageResults = await Promise.all(messagePromises);
      messageResults.forEach(msg => {
        if (msg) detailedMessages.push(msg);
      });

      return { success: true, data: { messages: detailedMessages } };

    } catch (error) {
      console.error('Error fetching integrated account emails:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  /**
   * Fetch calendar from integrated account using stored tokens
   */
  private static async fetchIntegratedAccountCalendar(integrationId: string, options: any): Promise<any> {
    try {
      // Get the integration record with tokens
      const { data: integration, error } = await supabase
        .from('user_integrations')
        .select('*')
        .eq('id', integrationId)
        .eq('is_active', true)
        .single() as any;

      if (error || !integration) {
        return { success: false, error: 'Integration not found' };
      }

      if (!integration.access_token) {
        return { success: false, error: 'No access token for integration' };
      }

      console.log('📅 Using stored token for integration:', integration.account_email);

      const { maxResults = 10, timeMin, timeMax } = options;

      let url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=${maxResults}&singleEvents=true&orderBy=startTime`;

      if (timeMin) url += `&timeMin=${encodeURIComponent(timeMin)}`;
      if (timeMax) url += `&timeMax=${encodeURIComponent(timeMax)}`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${integration.access_token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        console.error(`Calendar API error for ${integration.account_email}:`, response.status);

        // If token expired, try to refresh
        if (response.status === 401) {
          const refreshed = await this.refreshIntegrationToken(integrationId);
          if (refreshed) {
            // Retry with new token
            const { data: refreshedIntegration } = await supabase
              .from('user_integrations')
              .select('access_token')
              .eq('id', integrationId)
              .single() as any;

            if (refreshedIntegration?.access_token) {
              const retryResponse = await fetch(url, {
                headers: {
                  'Authorization': `Bearer ${refreshedIntegration.access_token}`,
                  'Content-Type': 'application/json'
                }
              });

              if (retryResponse.ok) {
                const retryData = await retryResponse.json();
                return { success: true, data: retryData };
              }
            }
          }
        }

        return { success: false, error: `Calendar API error: ${response.status}` };
      }

      const data = await response.json();
      return { success: true, data };

    } catch (error) {
      console.error('Error fetching integrated account calendar:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  /**
   * Fetch drive from integrated account using stored tokens
   */
  private static async fetchIntegratedAccountDrive(integrationId: string, options: any): Promise<any> {
    try {
      // Get the integration record with tokens
      const { data: integration, error } = await supabase
        .from('user_integrations')
        .select('*')
        .eq('id', integrationId)
        .eq('is_active', true)
        .single() as any;

      if (error || !integration) {
        return { success: false, error: 'Integration not found' };
      }

      if (!integration.access_token) {
        return { success: false, error: 'No access token for integration' };
      }

      console.log('📁 Using stored token for integration:', integration.account_email);

      const { maxResults = 10, query = '' } = options;

      let url = `https://www.googleapis.com/drive/v3/files?pageSize=${maxResults}&fields=files(id,name,mimeType,createdTime,modifiedTime,size,webViewLink)`;

      if (query) url += `&q=${encodeURIComponent(query)}`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${integration.access_token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        console.error(`Drive API error for ${integration.account_email}:`, response.status);

        // If token expired, try to refresh
        if (response.status === 401) {
          const refreshed = await this.refreshIntegrationToken(integrationId);
          if (refreshed) {
            // Retry with new token
            const { data: refreshedIntegration } = await supabase
              .from('user_integrations')
              .select('access_token')
              .eq('id', integrationId)
              .single() as any;

            if (refreshedIntegration?.access_token) {
              const retryResponse = await fetch(url, {
                headers: {
                  'Authorization': `Bearer ${refreshedIntegration.access_token}`,
                  'Content-Type': 'application/json'
                }
              });

              if (retryResponse.ok) {
                const retryData = await retryResponse.json();
                return { success: true, data: retryData };
              }
            }
          }
        }

        return { success: false, error: `Drive API error: ${response.status}` };
      }

      const data = await response.json();
      return { success: true, data };

    } catch (error) {
      console.error('Error fetching integrated account drive:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  /**
   * Refresh integration token when expired
   */
  private static async refreshIntegrationToken(integrationId: string): Promise<boolean> {
    try {
      console.log('🔄 Refreshing token for integration:', integrationId);

      const { data: integration, error } = await supabase
        .from('user_integrations')
        .select('*')
        .eq('id', integrationId)
        .single() as any;

      if (error || !integration?.refresh_token) {
        console.error('No refresh token available for integration');
        return false;
      }

      // Use Google's token refresh endpoint
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: '277683829604-lr21bqtsatm0eicaephloms8udij401v.apps.googleusercontent.com',
          client_secret: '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',
          refresh_token: integration.refresh_token,
          grant_type: 'refresh_token',
        }),
      });

      if (!response.ok) {
        console.error('Token refresh failed:', response.status);
        return false;
      }

      const tokenData = await response.json();

      // Update the integration with new token
      const expiresAt = tokenData.expires_in
        ? new Date(Date.now() + (tokenData.expires_in * 1000)).toISOString()
        : integration.token_expires_at;

      const { error: updateError } = await supabase
        .from('user_integrations')
        .update({
          access_token: tokenData.access_token,
          token_expires_at: expiresAt,
          last_sync_at: new Date().toISOString()
        })
        .eq('id', integrationId);

      if (updateError) {
        console.error('Failed to update integration token:', updateError);
        return false;
      }

      console.log('✅ Token refreshed successfully for integration');
      return true;

    } catch (error) {
      console.error('Error refreshing integration token:', error);
      return false;
    }
  }
}