import { IntegrationHubService } from './integrationHubService';
import { supabase } from '../lib/supabase';

export interface UnifiedSearchResult {
  id: string;
  source_type: 'email' | 'calendar_event' | 'drive_file' | 'contact' | 'document' | 'message';
  source_data: any;
  provider_name: string;
  account_email: string;
  relevance_score: number;
  created_at: string;
  searchable_text: string;
}

export interface UnifiedEmail {
  id: string;
  subject: string;
  sender: string;
  sender_email: string;
  recipients: string[];
  body_preview: string;
  received_date: string;
  has_attachments: boolean;
  is_read: boolean;
  provider: string;
  account: string;
  thread_id?: string;
}

export interface UnifiedCalendarEvent {
  id: string;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  location?: string;
  attendees: string[];
  organizer: string;
  status: string;
  provider: string;
  account: string;
  calendar_name?: string;
}

export interface UnifiedFile {
  id: string;
  name: string;
  type: string;
  size: number;
  modified_date: string;
  path: string;
  download_url?: string;
  preview_url?: string;
  shared: boolean;
  provider: string;
  account: string;
  parent_folder?: string;
}

export interface UnifiedContact {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  job_title?: string;
  photo_url?: string;
  provider: string;
  account: string;
  groups?: string[];
}

export class UnifiedDataService {
  /**
   * Search across all connected accounts and services
   */
  static async searchAcrossAllSources(
    query: string,
    options: {
      sourceTypes?: string[];
      providers?: string[];
      accounts?: string[];
      limit?: number;
      dateRange?: { start: string; end: string };
    } = {}
  ): Promise<UnifiedSearchResult[]> {
    try {
      const results = await IntegrationHubService.searchUnifiedData(
        query,
        options.sourceTypes,
        options.limit || 50
      );

      // Apply additional filters
      let filteredResults = results;

      if (options.providers && options.providers.length > 0) {
        filteredResults = filteredResults.filter(result =>
          options.providers!.includes(result.provider_name)
        );
      }

      if (options.accounts && options.accounts.length > 0) {
        filteredResults = filteredResults.filter(result =>
          options.accounts!.includes(result.account_email)
        );
      }

      return filteredResults.map(result => ({
        ...result,
        relevance_score: result.relevance || 0,
        created_at: result.source_data?.created_at || new Date().toISOString(),
        searchable_text: result.source_data?.searchable_text || '',
      }));
    } catch (error) {
      console.error('Error searching across all sources:', error);
      throw error;
    }
  }

  /**
   * Get unified emails from all connected email accounts
   */
  static async getUnifiedEmails(options: {
    limit?: number;
    offset?: number;
    unreadOnly?: boolean;
    dateRange?: { start: string; end: string };
  } = {}): Promise<UnifiedEmail[]> {
    try {
      const emailData = await IntegrationHubService.searchUnifiedData(
        '',
        ['email'],
        options.limit || 100
      );

      return emailData.map(item => ({
        id: item.source_id,
        subject: item.source_data.subject || 'No Subject',
        sender: item.source_data.sender?.name || item.source_data.from?.name || 'Unknown',
        sender_email: item.source_data.sender?.email || item.source_data.from?.email || '',
        recipients: item.source_data.recipients || item.source_data.to || [],
        body_preview: item.source_data.body_preview || item.source_data.snippet || '',
        received_date: item.source_data.received_date || item.source_data.date || '',
        has_attachments: item.source_data.has_attachments || false,
        is_read: item.source_data.is_read || false,
        provider: item.provider_name,
        account: item.account_email,
        thread_id: item.source_data.thread_id,
      }));
    } catch (error) {
      console.error('Error getting unified emails:', error);
      throw error;
    }
  }

  /**
   * Get unified calendar events from all connected calendar accounts
   */
  static async getUnifiedCalendarEvents(options: {
    limit?: number;
    dateRange?: { start: string; end: string };
    calendarIds?: string[];
  } = {}): Promise<UnifiedCalendarEvent[]> {
    try {
      const calendarData = await IntegrationHubService.searchUnifiedData(
        '',
        ['calendar_event'],
        options.limit || 100
      );

      return calendarData.map(item => ({
        id: item.source_id,
        title: item.source_data.title || item.source_data.summary || 'Untitled Event',
        description: item.source_data.description || '',
        start_time: item.source_data.start_time || item.source_data.start?.dateTime || '',
        end_time: item.source_data.end_time || item.source_data.end?.dateTime || '',
        location: item.source_data.location || '',
        attendees: item.source_data.attendees || [],
        organizer: item.source_data.organizer?.email || '',
        status: item.source_data.status || 'confirmed',
        provider: item.provider_name,
        account: item.account_email,
        calendar_name: item.source_data.calendar_name,
      }));
    } catch (error) {
      console.error('Error getting unified calendar events:', error);
      throw error;
    }
  }

  /**
   * Get unified files from all connected drive accounts
   */
  static async getUnifiedFiles(options: {
    limit?: number;
    fileTypes?: string[];
    folders?: string[];
    modifiedAfter?: string;
  } = {}): Promise<UnifiedFile[]> {
    try {
      const fileData = await IntegrationHubService.searchUnifiedData(
        '',
        ['drive_file'],
        options.limit || 100
      );

      return fileData.map(item => ({
        id: item.source_id,
        name: item.source_data.name || 'Untitled',
        type: item.source_data.type || item.source_data.mimeType || 'unknown',
        size: item.source_data.size || 0,
        modified_date: item.source_data.modified_date || item.source_data.modifiedTime || '',
        path: item.source_data.path || item.source_data.parents?.[0] || '/',
        download_url: item.source_data.download_url || item.source_data.webContentLink,
        preview_url: item.source_data.preview_url || item.source_data.webViewLink,
        shared: item.source_data.shared || false,
        provider: item.provider_name,
        account: item.account_email,
        parent_folder: item.source_data.parent_folder,
      }));
    } catch (error) {
      console.error('Error getting unified files:', error);
      throw error;
    }
  }

  /**
   * Get unified contacts from all connected accounts
   */
  static async getUnifiedContacts(options: {
    limit?: number;
    groups?: string[];
  } = {}): Promise<UnifiedContact[]> {
    try {
      const contactData = await IntegrationHubService.searchUnifiedData(
        '',
        ['contact'],
        options.limit || 100
      );

      return contactData.map(item => ({
        id: item.source_id,
        name: item.source_data.name || item.source_data.displayName || 'Unknown',
        email: item.source_data.email || item.source_data.emailAddresses?.[0]?.value || '',
        phone: item.source_data.phone || item.source_data.phoneNumbers?.[0]?.value,
        company: item.source_data.company || item.source_data.organizations?.[0]?.name,
        job_title: item.source_data.job_title || item.source_data.organizations?.[0]?.title,
        photo_url: item.source_data.photo_url || item.source_data.photos?.[0]?.url,
        provider: item.provider_name,
        account: item.account_email,
        groups: item.source_data.groups || [],
      }));
    } catch (error) {
      console.error('Error getting unified contacts:', error);
      throw error;
    }
  }

  /**
   * Get data summary across all integrations
   */
  static async getDataSummary(): Promise<{
    emails: { total: number; unread: number; providers: string[] };
    calendar: { total: number; upcoming: number; providers: string[] };
    files: { total: number; recent: number; providers: string[] };
    contacts: { total: number; providers: string[] };
  }> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      // Get summary data from unified_data_sources
      const { data: summaryData, error } = await supabase
        .from('unified_data_sources')
        .select('source_type, integration_id')
        .eq('user_id', user.id);

      if (error) throw error;

      // Get integration details
      const integrations = await IntegrationHubService.getUserIntegrations();
      const providerMap = new Map(integrations.map(i => [i.id, i.provider_display_name]));

      // Aggregate data
      const summary = {
        emails: { total: 0, unread: 0, providers: [] as string[] },
        calendar: { total: 0, upcoming: 0, providers: [] as string[] },
        files: { total: 0, recent: 0, providers: [] as string[] },
        contacts: { total: 0, providers: [] as string[] },
      };

      const providerSets = {
        emails: new Set<string>(),
        calendar: new Set<string>(),
        files: new Set<string>(),
        contacts: new Set<string>(),
      };

      summaryData?.forEach(item => {
        const provider = providerMap.get(item.integration_id) || 'Unknown';

        switch (item.source_type) {
          case 'email':
            summary.emails.total++;
            providerSets.emails.add(provider);
            break;
          case 'calendar_event':
            summary.calendar.total++;
            providerSets.calendar.add(provider);
            break;
          case 'drive_file':
            summary.files.total++;
            providerSets.files.add(provider);
            break;
          case 'contact':
            summary.contacts.total++;
            providerSets.contacts.add(provider);
            break;
        }
      });

      // Convert sets to arrays
      summary.emails.providers = Array.from(providerSets.emails);
      summary.calendar.providers = Array.from(providerSets.calendar);
      summary.files.providers = Array.from(providerSets.files);
      summary.contacts.providers = Array.from(providerSets.contacts);

      return summary;
    } catch (error) {
      console.error('Error getting data summary:', error);
      throw error;
    }
  }

  /**
   * Get recent activity across all integrations
   */
  static async getRecentActivity(limit: number = 20): Promise<any[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const { data: activityData, error } = await supabase
        .from('unified_data_sources')
        .select(`
          source_type,
          source_data,
          created_at,
          updated_at,
          user_integrations!inner(
            account_email,
            integration_providers!inner(display_name, name)
          )
        `)
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return activityData?.map(item => ({
        type: item.source_type,
        data: item.source_data,
        timestamp: item.updated_at || item.created_at,
        provider: item.user_integrations?.integration_providers?.display_name || 'Unknown',
        account: item.user_integrations?.account_email || '',
      })) || [];
    } catch (error) {
      console.error('Error getting recent activity:', error);
      throw error;
    }
  }

  /**
   * Smart suggestions based on user data
   */
  static async getSmartSuggestions(): Promise<{
    type: 'email' | 'calendar' | 'file' | 'contact';
    title: string;
    description: string;
    action: string;
    data: any;
  }[]> {
    try {
      const suggestions = [];
      const now = new Date();

      // Get unread emails
      const emails = await this.getUnifiedEmails({ unreadOnly: true, limit: 5 });
      if (emails.length > 0) {
        suggestions.push({
          type: 'email' as const,
          title: `${emails.length} Unread Emails`,
          description: `You have unread emails from ${emails.map(e => e.sender).join(', ')}`,
          action: 'view_emails',
          data: emails,
        });
      }

      // Get upcoming calendar events (next 24 hours)
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const events = await this.getUnifiedCalendarEvents({
        dateRange: { start: now.toISOString(), end: tomorrow.toISOString() },
        limit: 3,
      });
      if (events.length > 0) {
        suggestions.push({
          type: 'calendar' as const,
          title: 'Upcoming Events',
          description: `You have ${events.length} events in the next 24 hours`,
          action: 'view_calendar',
          data: events,
        });
      }

      // Get recently modified files
      const recentFiles = await this.getUnifiedFiles({
        modifiedAfter: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        limit: 5,
      });
      if (recentFiles.length > 0) {
        suggestions.push({
          type: 'file' as const,
          title: 'Recently Modified Files',
          description: `${recentFiles.length} files were updated this week`,
          action: 'view_files',
          data: recentFiles,
        });
      }

      return suggestions;
    } catch (error) {
      console.error('Error getting smart suggestions:', error);
      return [];
    }
  }

  /**
   * Bulk operations across multiple accounts
   */
  static async performBulkOperation(
    operation: 'mark_read' | 'archive' | 'delete' | 'move',
    items: Array<{ id: string; provider: string; account: string; type: string }>,
    options: any = {}
  ): Promise<{ success: boolean; results: any[] }> {
    try {
      const results = [];

      for (const item of items) {
        try {
          // This would delegate to the appropriate provider-specific service
          const result = await this.performSingleOperation(item, operation, options);
          results.push({ id: item.id, success: true, result });
        } catch (error) {
          results.push({ id: item.id, success: false, error: error.message });
        }
      }

      const successCount = results.filter(r => r.success).length;
      return {
        success: successCount === results.length,
        results,
      };
    } catch (error) {
      console.error('Error performing bulk operation:', error);
      throw error;
    }
  }

  /**
   * Perform single operation on an item
   */
  private static async performSingleOperation(
    item: { id: string; provider: string; account: string; type: string },
    operation: string,
    options: any
  ): Promise<any> {
    // This would be implemented with provider-specific APIs
    // For now, just log the operation
    console.log(`Performing ${operation} on ${item.type} ${item.id} from ${item.provider}`);
    return { operation, item, options };
  }
}