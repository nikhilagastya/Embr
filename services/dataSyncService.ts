import { supabase } from '../lib/supabase';
import { IntegrationHubService } from './integrationHubService';

export interface SyncJob {
  integrationId: string;
  providerName: string;
  dataTypes: string[];
  lastSync?: string;
  accessToken: string;
  refreshToken?: string;
}

export class DataSyncService {
  private static syncInProgress = new Set<string>();

  /**
   * Sync all data for a user's integrations
   */
  static async syncAllIntegrations(): Promise<void> {
    try {
      const integrations = await IntegrationHubService.getUserIntegrations();

      const syncPromises = integrations
        .filter(integration => integration.is_active && integration.sync_status !== 'syncing')
        .map(integration => this.syncIntegration(integration.id));

      await Promise.allSettled(syncPromises);
    } catch (error) {
      console.error('Error syncing all integrations:', error);
    }
  }

  /**
   * Sync data for a specific integration
   */
  static async syncIntegration(integrationId: string): Promise<void> {
    if (this.syncInProgress.has(integrationId)) {
      console.log('Sync already in progress for integration:', integrationId);
      return;
    }

    this.syncInProgress.add(integrationId);

    try {
      // Update sync status to 'syncing'
      await supabase
        .from('user_integrations')
        .update({
          sync_status: 'syncing',
          updated_at: new Date().toISOString()
        })
        .eq('id', integrationId);

      // Get integration details
      const { data: integration, error } = await supabase
        .from('user_integrations')
        .select(`
          *,
          integration_providers (name, capabilities)
        `)
        .eq('id', integrationId)
        .single();

      if (error || !integration) {
        throw new Error('Integration not found');
      }

      const provider = integration.integration_providers;
      const syncJob: SyncJob = {
        integrationId,
        providerName: provider.name,
        dataTypes: provider.capabilities,
        lastSync: integration.last_sync_at,
        accessToken: integration.access_token,
        refreshToken: integration.refresh_token,
      };

      // Perform provider-specific sync
      switch (provider.name) {
        case 'google':
          await this.syncGoogleData(syncJob);
          break;
        case 'microsoft':
          await this.syncMicrosoftData(syncJob);
          break;
        case 'linkedin':
          await this.syncLinkedInData(syncJob);
          break;
        case 'github':
          await this.syncGitHubData(syncJob);
          break;
        case 'dropbox':
          await this.syncDropboxData(syncJob);
          break;
        case 'slack':
          await this.syncSlackData(syncJob);
          break;
        default:
          console.warn('Unknown provider:', provider.name);
      }

      // Update sync status to 'success'
      await supabase
        .from('user_integrations')
        .update({
          sync_status: 'success',
          last_sync_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', integrationId);

      console.log('Sync completed for integration:', integrationId);

    } catch (error) {
      console.error('Error syncing integration:', integrationId, error);

      // Update sync status to 'error'
      await supabase
        .from('user_integrations')
        .update({
          sync_status: 'error',
          updated_at: new Date().toISOString()
        })
        .eq('id', integrationId);

    } finally {
      this.syncInProgress.delete(integrationId);
    }
  }

  /**
   * Sync Google Workspace data (Gmail, Calendar, Drive, Contacts)
   */
  private static async syncGoogleData(syncJob: SyncJob): Promise<void> {
    const baseHeaders = {
      'Authorization': `Bearer ${syncJob.accessToken}`,
      'Accept': 'application/json',
    };

    // Sync Gmail
    if (syncJob.dataTypes.includes('email')) {
      try {
        const response = await fetch(
          'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=50',
          { headers: baseHeaders }
        );

        if (response.ok) {
          const data = await response.json();
          await this.processEmailData(syncJob.integrationId, data.messages || [], 'google');
        }
      } catch (error) {
        console.error('Error syncing Gmail data:', error);
      }
    }

    // Sync Google Calendar
    if (syncJob.dataTypes.includes('calendar_event')) {
      try {
        const now = new Date();
        const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const oneMonthLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

        const response = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${oneWeekAgo.toISOString()}&timeMax=${oneMonthLater.toISOString()}&maxResults=100`,
          { headers: baseHeaders }
        );

        if (response.ok) {
          const data = await response.json();
          await this.processCalendarData(syncJob.integrationId, data.items || [], 'google');
        }
      } catch (error) {
        console.error('Error syncing Google Calendar data:', error);
      }
    }

    // Sync Google Drive
    if (syncJob.dataTypes.includes('drive_file')) {
      try {
        const response = await fetch(
          'https://www.googleapis.com/drive/v3/files?pageSize=100&fields=files(id,name,mimeType,size,modifiedTime,parents,webViewLink)',
          { headers: baseHeaders }
        );

        if (response.ok) {
          const data = await response.json();
          await this.processFileData(syncJob.integrationId, data.files || [], 'google');
        }
      } catch (error) {
        console.error('Error syncing Google Drive data:', error);
      }
    }

    // Sync Google Contacts
    if (syncJob.dataTypes.includes('contact')) {
      try {
        const response = await fetch(
          'https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers,organizations,photos',
          { headers: baseHeaders }
        );

        if (response.ok) {
          const data = await response.json();
          await this.processContactData(syncJob.integrationId, data.connections || [], 'google');
        }
      } catch (error) {
        console.error('Error syncing Google Contacts data:', error);
      }
    }
  }

  /**
   * Sync Microsoft 365 data (Outlook, Calendar, OneDrive)
   */
  private static async syncMicrosoftData(syncJob: SyncJob): Promise<void> {
    const baseHeaders = {
      'Authorization': `Bearer ${syncJob.accessToken}`,
      'Accept': 'application/json',
    };

    // Sync Outlook emails
    if (syncJob.dataTypes.includes('email')) {
      try {
        const response = await fetch(
          'https://graph.microsoft.com/v1.0/me/messages?$top=50&$select=id,subject,from,toRecipients,receivedDateTime,hasAttachments,isRead,bodyPreview',
          { headers: baseHeaders }
        );

        if (response.ok) {
          const data = await response.json();
          await this.processEmailData(syncJob.integrationId, data.value || [], 'microsoft');
        }
      } catch (error) {
        console.error('Error syncing Outlook data:', error);
      }
    }

    // Sync Outlook Calendar
    if (syncJob.dataTypes.includes('calendar_event')) {
      try {
        const response = await fetch(
          'https://graph.microsoft.com/v1.0/me/events?$top=100',
          { headers: baseHeaders }
        );

        if (response.ok) {
          const data = await response.json();
          await this.processCalendarData(syncJob.integrationId, data.value || [], 'microsoft');
        }
      } catch (error) {
        console.error('Error syncing Outlook Calendar data:', error);
      }
    }

    // Sync OneDrive files
    if (syncJob.dataTypes.includes('drive_file')) {
      try {
        const response = await fetch(
          'https://graph.microsoft.com/v1.0/me/drive/items/root/children?$top=100',
          { headers: baseHeaders }
        );

        if (response.ok) {
          const data = await response.json();
          await this.processFileData(syncJob.integrationId, data.value || [], 'microsoft');
        }
      } catch (error) {
        console.error('Error syncing OneDrive data:', error);
      }
    }
  }

  /**
   * Sync LinkedIn data
   */
  private static async syncLinkedInData(syncJob: SyncJob): Promise<void> {
    // LinkedIn API implementation would go here
    console.log('LinkedIn sync not yet implemented');
  }

  /**
   * Sync GitHub data
   */
  private static async syncGitHubData(syncJob: SyncJob): Promise<void> {
    const baseHeaders = {
      'Authorization': `Bearer ${syncJob.accessToken}`,
      'Accept': 'application/vnd.github.v3+json',
    };

    // Sync repositories
    if (syncJob.dataTypes.includes('repository')) {
      try {
        const response = await fetch(
          'https://api.github.com/user/repos?per_page=100&sort=updated',
          { headers: baseHeaders }
        );

        if (response.ok) {
          const data = await response.json();
          await this.processRepositoryData(syncJob.integrationId, data, 'github');
        }
      } catch (error) {
        console.error('Error syncing GitHub repositories:', error);
      }
    }
  }

  /**
   * Sync Dropbox data
   */
  private static async syncDropboxData(syncJob: SyncJob): Promise<void> {
    // Dropbox API implementation would go here
    console.log('Dropbox sync not yet implemented');
  }

  /**
   * Sync Slack data
   */
  private static async syncSlackData(syncJob: SyncJob): Promise<void> {
    // Slack API implementation would go here
    console.log('Slack sync not yet implemented');
  }

  /**
   * Process and store email data
   */
  private static async processEmailData(integrationId: string, emails: any[], provider: string): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    for (const email of emails.slice(0, 20)) { // Limit to prevent overwhelming
      try {
        let normalizedEmail;

        if (provider === 'google') {
          // Fetch full email details for Gmail
          const response = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${email.id}`,
            {
              headers: { 'Authorization': `Bearer ${await this.getAccessToken(integrationId)}` }
            }
          );
          const fullEmail = await response.json();

          normalizedEmail = {
            source_id: email.id,
            subject: this.getGmailHeader(fullEmail.payload.headers, 'Subject') || 'No Subject',
            from: this.getGmailHeader(fullEmail.payload.headers, 'From'),
            to: this.getGmailHeader(fullEmail.payload.headers, 'To'),
            date: this.getGmailHeader(fullEmail.payload.headers, 'Date'),
            snippet: fullEmail.snippet,
          };
        } else if (provider === 'microsoft') {
          normalizedEmail = {
            source_id: email.id,
            subject: email.subject,
            from: email.from?.emailAddress?.address,
            to: email.toRecipients?.map((r: any) => r.emailAddress?.address).join(', '),
            date: email.receivedDateTime,
            snippet: email.bodyPreview,
          };
        }

        await supabase
          .from('unified_data_sources')
          .upsert({
            user_id: user.id,
            integration_id: integrationId,
            source_type: 'email',
            source_id: normalizedEmail.source_id,
            source_data: normalizedEmail,
            searchable_text: `${normalizedEmail.subject} ${normalizedEmail.from} ${normalizedEmail.snippet}`,
          }, {
            onConflict: 'user_id,integration_id,source_type,source_id'
          });
      } catch (error) {
        console.error('Error processing email:', error);
      }
    }
  }

  /**
   * Process and store calendar data
   */
  private static async processCalendarData(integrationId: string, events: any[], provider: string): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    for (const event of events) {
      try {
        let normalizedEvent;

        if (provider === 'google') {
          normalizedEvent = {
            source_id: event.id,
            title: event.summary,
            description: event.description,
            start: event.start?.dateTime || event.start?.date,
            end: event.end?.dateTime || event.end?.date,
            location: event.location,
            attendees: event.attendees?.map((a: any) => a.email) || [],
          };
        } else if (provider === 'microsoft') {
          normalizedEvent = {
            source_id: event.id,
            title: event.subject,
            description: event.body?.content,
            start: event.start?.dateTime,
            end: event.end?.dateTime,
            location: event.location?.displayName,
            attendees: event.attendees?.map((a: any) => a.emailAddress?.address) || [],
          };
        }

        await supabase
          .from('unified_data_sources')
          .upsert({
            user_id: user.id,
            integration_id: integrationId,
            source_type: 'calendar_event',
            source_id: normalizedEvent.source_id,
            source_data: normalizedEvent,
            searchable_text: `${normalizedEvent.title} ${normalizedEvent.description} ${normalizedEvent.location}`,
          }, {
            onConflict: 'user_id,integration_id,source_type,source_id'
          });
      } catch (error) {
        console.error('Error processing calendar event:', error);
      }
    }
  }

  /**
   * Process and store file data
   */
  private static async processFileData(integrationId: string, files: any[], provider: string): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    for (const file of files) {
      try {
        let normalizedFile;

        if (provider === 'google') {
          normalizedFile = {
            source_id: file.id,
            name: file.name,
            mimeType: file.mimeType,
            size: file.size,
            modifiedTime: file.modifiedTime,
            webViewLink: file.webViewLink,
          };
        } else if (provider === 'microsoft') {
          normalizedFile = {
            source_id: file.id,
            name: file.name,
            mimeType: file.file?.mimeType,
            size: file.size,
            modifiedTime: file.lastModifiedDateTime,
            webViewLink: file.webUrl,
          };
        }

        await supabase
          .from('unified_data_sources')
          .upsert({
            user_id: user.id,
            integration_id: integrationId,
            source_type: 'drive_file',
            source_id: normalizedFile.source_id,
            source_data: normalizedFile,
            searchable_text: normalizedFile.name,
          }, {
            onConflict: 'user_id,integration_id,source_type,source_id'
          });
      } catch (error) {
        console.error('Error processing file:', error);
      }
    }
  }

  /**
   * Process and store contact data
   */
  private static async processContactData(integrationId: string, contacts: any[], provider: string): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    for (const contact of contacts) {
      try {
        const normalizedContact = {
          source_id: contact.resourceName,
          name: contact.names?.[0]?.displayName,
          email: contact.emailAddresses?.[0]?.value,
          phone: contact.phoneNumbers?.[0]?.value,
          organization: contact.organizations?.[0]?.name,
        };

        await supabase
          .from('unified_data_sources')
          .upsert({
            user_id: user.id,
            integration_id: integrationId,
            source_type: 'contact',
            source_id: normalizedContact.source_id,
            source_data: normalizedContact,
            searchable_text: `${normalizedContact.name} ${normalizedContact.email} ${normalizedContact.organization}`,
          }, {
            onConflict: 'user_id,integration_id,source_type,source_id'
          });
      } catch (error) {
        console.error('Error processing contact:', error);
      }
    }
  }

  /**
   * Process and store repository data
   */
  private static async processRepositoryData(integrationId: string, repos: any[], provider: string): Promise<void> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    for (const repo of repos) {
      try {
        const normalizedRepo = {
          source_id: repo.id.toString(),
          name: repo.name,
          fullName: repo.full_name,
          description: repo.description,
          language: repo.language,
          stars: repo.stargazers_count,
          url: repo.html_url,
          private: repo.private,
          updatedAt: repo.updated_at,
        };

        await supabase
          .from('unified_data_sources')
          .upsert({
            user_id: user.id,
            integration_id: integrationId,
            source_type: 'repository',
            source_id: normalizedRepo.source_id,
            source_data: normalizedRepo,
            searchable_text: `${normalizedRepo.name} ${normalizedRepo.description} ${normalizedRepo.language}`,
          }, {
            onConflict: 'user_id,integration_id,source_type,source_id'
          });
      } catch (error) {
        console.error('Error processing repository:', error);
      }
    }
  }

  /**
   * Helper method to get Gmail header
   */
  private static getGmailHeader(headers: any[], name: string): string | undefined {
    const header = headers.find(h => h.name.toLowerCase() === name.toLowerCase());
    return header?.value;
  }

  /**
   * Helper method to get access token for integration
   */
  private static async getAccessToken(integrationId: string): Promise<string> {
    const { data, error } = await supabase
      .from('user_integrations')
      .select('access_token')
      .eq('id', integrationId)
      .single();

    if (error || !data) {
      throw new Error('Failed to get access token');
    }

    return data.access_token;
  }
}