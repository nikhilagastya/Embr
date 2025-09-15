import { supabase } from '../lib/supabase';
import { UnifiedDataService } from './unifiedDataService';

export interface UnifiedSearchOptions {
  query: string;
  sourceTypes?: string[];
  providers?: string[];
  accounts?: string[];
  limit?: number;
  dateRange?: { start: string; end: string };
}

export interface SearchAnalytics {
  totalResults: number;
  resultsByType: Record<string, number>;
  resultsByProvider: Record<string, number>;
  searchTime: number;
}

export class UnifiedSearchService {
  /**
   * Enhanced search with analytics and AI-powered intent detection
   */
  static async enhancedSearch(options: UnifiedSearchOptions): Promise<{
    results: any[];
    analytics: SearchAnalytics;
    suggestions: string[];
  }> {
    const startTime = Date.now();

    try {
      // Detect search intent and optimize query
      const optimizedOptions = await this.optimizeSearchQuery(options);

      // Perform the search
      const results = await UnifiedDataService.searchAcrossAllSources(
        optimizedOptions.query,
        optimizedOptions
      );

      // Generate analytics
      const analytics = this.generateAnalytics(results, startTime);

      // Generate search suggestions
      const suggestions = await this.generateSearchSuggestions(options.query, results);

      return {
        results,
        analytics,
        suggestions
      };
    } catch (error) {
      console.error('Error in enhanced search:', error);
      throw error;
    }
  }

  /**
   * Search emails across all connected email accounts
   */
  static async searchEmails(query: string, options: {
    unreadOnly?: boolean;
    dateRange?: { start: string; end: string };
    senders?: string[];
    limit?: number;
  } = {}): Promise<any[]> {
    try {
      const searchOptions = {
        query,
        sourceTypes: ['email'],
        limit: options.limit || 50,
        dateRange: options.dateRange,
      };

      const results = await UnifiedDataService.searchAcrossAllSources(
        query,
        searchOptions
      );

      // Apply additional email-specific filters
      let filteredResults = results;

      if (options.unreadOnly) {
        filteredResults = filteredResults.filter(result =>
          !result.source_data?.is_read
        );
      }

      if (options.senders && options.senders.length > 0) {
        filteredResults = filteredResults.filter(result =>
          options.senders!.some(sender =>
            result.source_data?.from?.includes(sender) ||
            result.source_data?.sender?.includes(sender)
          )
        );
      }

      return filteredResults;
    } catch (error) {
      console.error('Error searching emails:', error);
      throw error;
    }
  }

  /**
   * Search calendar events across all connected calendar accounts
   */
  static async searchCalendarEvents(query: string, options: {
    dateRange?: { start: string; end: string };
    upcoming?: boolean;
    attendees?: string[];
    limit?: number;
  } = {}): Promise<any[]> {
    try {
      const searchOptions = {
        query,
        sourceTypes: ['calendar_event'],
        limit: options.limit || 50,
        dateRange: options.dateRange,
      };

      const results = await UnifiedDataService.searchAcrossAllSources(
        query,
        searchOptions
      );

      // Apply calendar-specific filters
      let filteredResults = results;

      if (options.upcoming) {
        const now = new Date().toISOString();
        filteredResults = filteredResults.filter(result => {
          const startTime = result.source_data?.start || result.source_data?.start_time;
          return startTime && startTime > now;
        });
      }

      if (options.attendees && options.attendees.length > 0) {
        filteredResults = filteredResults.filter(result =>
          options.attendees!.some(attendee =>
            result.source_data?.attendees?.includes(attendee)
          )
        );
      }

      return filteredResults;
    } catch (error) {
      console.error('Error searching calendar events:', error);
      throw error;
    }
  }

  /**
   * Search files across all connected drive accounts
   */
  static async searchFiles(query: string, options: {
    fileTypes?: string[];
    modifiedAfter?: string;
    sharedOnly?: boolean;
    limit?: number;
  } = {}): Promise<any[]> {
    try {
      const searchOptions = {
        query,
        sourceTypes: ['drive_file'],
        limit: options.limit || 50,
      };

      const results = await UnifiedDataService.searchAcrossAllSources(
        query,
        searchOptions
      );

      // Apply file-specific filters
      let filteredResults = results;

      if (options.fileTypes && options.fileTypes.length > 0) {
        filteredResults = filteredResults.filter(result =>
          options.fileTypes!.some(type =>
            result.source_data?.mimeType?.includes(type) ||
            result.source_data?.type?.includes(type)
          )
        );
      }

      if (options.modifiedAfter) {
        filteredResults = filteredResults.filter(result => {
          const modifiedTime = result.source_data?.modifiedTime ||
                             result.source_data?.modified_date;
          return modifiedTime && modifiedTime > options.modifiedAfter!;
        });
      }

      if (options.sharedOnly) {
        filteredResults = filteredResults.filter(result =>
          result.source_data?.shared === true
        );
      }

      return filteredResults;
    } catch (error) {
      console.error('Error searching files:', error);
      throw error;
    }
  }

  /**
   * Search contacts across all connected accounts
   */
  static async searchContacts(query: string, options: {
    groups?: string[];
    companies?: string[];
    limit?: number;
  } = {}): Promise<any[]> {
    try {
      const searchOptions = {
        query,
        sourceTypes: ['contact'],
        limit: options.limit || 50,
      };

      const results = await UnifiedDataService.searchAcrossAllSources(
        query,
        searchOptions
      );

      // Apply contact-specific filters
      let filteredResults = results;

      if (options.groups && options.groups.length > 0) {
        filteredResults = filteredResults.filter(result =>
          options.groups!.some(group =>
            result.source_data?.groups?.includes(group)
          )
        );
      }

      if (options.companies && options.companies.length > 0) {
        filteredResults = filteredResults.filter(result =>
          options.companies!.some(company =>
            result.source_data?.company?.includes(company) ||
            result.source_data?.organization?.includes(company)
          )
        );
      }

      return filteredResults;
    } catch (error) {
      console.error('Error searching contacts:', error);
      throw error;
    }
  }

  /**
   * Get recent activity across all integrations with intelligent grouping
   */
  static async getRecentActivity(options: {
    limit?: number;
    groupByDate?: boolean;
    includeTypes?: string[];
  } = {}): Promise<any[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      let query = supabase
        .from('unified_data_sources')
        .select(`
          *,
          user_integrations!inner(
            account_email,
            integration_providers!inner(display_name, name)
          )
        `)
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(options.limit || 50);

      if (options.includeTypes && options.includeTypes.length > 0) {
        query = query.in('source_type', options.includeTypes);
      }

      const { data, error } = await query;

      if (error) throw error;

      const activities = data?.map(item => ({
        id: item.id,
        type: item.source_type,
        data: item.source_data,
        timestamp: item.updated_at || item.created_at,
        provider: item.user_integrations?.integration_providers?.display_name || 'Unknown',
        account: item.user_integrations?.account_email || '',
        searchableText: item.searchable_text,
      })) || [];

      // Group by date if requested
      if (options.groupByDate) {
        return this.groupActivitiesByDate(activities);
      }

      return activities;
    } catch (error) {
      console.error('Error getting recent activity:', error);
      throw error;
    }
  }

  /**
   * Get intelligent suggestions based on user's data patterns
   */
  static async getIntelligentSuggestions(): Promise<{
    quickActions: any[];
    upcomingEvents: any[];
    unreadEmails: any[];
    recentFiles: any[];
    frequentContacts: any[];
  }> {
    try {
      const [upcomingEvents, unreadEmails, recentFiles, recentContacts] = await Promise.all([
        this.getUpcomingEvents(),
        this.getUnreadEmails(),
        this.getRecentFiles(),
        this.getFrequentContacts(),
      ]);

      const quickActions = [
        {
          id: 'sync_all',
          title: 'Sync All Accounts',
          description: 'Update data from all connected services',
          icon: 'sync',
          action: 'sync_all',
        },
        {
          id: 'search_emails',
          title: 'Search Emails',
          description: 'Find emails across all accounts',
          icon: 'mail',
          action: 'search_emails',
        },
        {
          id: 'view_calendar',
          title: 'View Calendar',
          description: 'See events from all calendars',
          icon: 'calendar',
          action: 'view_calendar',
        },
      ];

      return {
        quickActions,
        upcomingEvents,
        unreadEmails,
        recentFiles,
        frequentContacts,
      };
    } catch (error) {
      console.error('Error getting intelligent suggestions:', error);
      return {
        quickActions: [],
        upcomingEvents: [],
        unreadEmails: [],
        recentFiles: [],
        frequentContacts: [],
      };
    }
  }

  /**
   * Optimize search query based on intent detection
   */
  private static async optimizeSearchQuery(options: UnifiedSearchOptions): Promise<UnifiedSearchOptions> {
    // Basic query optimization - could be enhanced with AI
    let optimizedQuery = options.query.toLowerCase().trim();

    // Auto-detect search intent and suggest source types
    if (!options.sourceTypes || options.sourceTypes.length === 0) {
      const suggestedTypes: string[] = [];

      if (optimizedQuery.includes('email') || optimizedQuery.includes('mail') ||
          optimizedQuery.includes('from:') || optimizedQuery.includes('subject:')) {
        suggestedTypes.push('email');
      }

      if (optimizedQuery.includes('meeting') || optimizedQuery.includes('event') ||
          optimizedQuery.includes('calendar') || optimizedQuery.includes('schedule')) {
        suggestedTypes.push('calendar_event');
      }

      if (optimizedQuery.includes('file') || optimizedQuery.includes('document') ||
          optimizedQuery.includes('pdf') || optimizedQuery.includes('doc')) {
        suggestedTypes.push('drive_file');
      }

      if (optimizedQuery.includes('contact') || optimizedQuery.includes('person') ||
          optimizedQuery.includes('phone') || optimizedQuery.includes('@')) {
        suggestedTypes.push('contact');
      }

      if (suggestedTypes.length > 0) {
        options.sourceTypes = suggestedTypes;
      }
    }

    return {
      ...options,
      query: optimizedQuery,
    };
  }

  /**
   * Generate search analytics
   */
  private static generateAnalytics(results: any[], startTime: number): SearchAnalytics {
    const searchTime = Date.now() - startTime;

    const resultsByType: Record<string, number> = {};
    const resultsByProvider: Record<string, number> = {};

    results.forEach(result => {
      // Count by type
      const type = result.source_type || 'unknown';
      resultsByType[type] = (resultsByType[type] || 0) + 1;

      // Count by provider
      const provider = result.provider_name || 'unknown';
      resultsByProvider[provider] = (resultsByProvider[provider] || 0) + 1;
    });

    return {
      totalResults: results.length,
      resultsByType,
      resultsByProvider,
      searchTime,
    };
  }

  /**
   * Generate search suggestions based on query and results
   */
  private static async generateSearchSuggestions(query: string, results: any[]): Promise<string[]> {
    const suggestions: string[] = [];

    // Extract common terms from results for suggestions
    const terms = new Set<string>();

    results.forEach(result => {
      if (result.searchable_text) {
        const words = result.searchable_text.toLowerCase().split(/\s+/);
        words.forEach(word => {
          if (word.length > 3 && !word.includes(query.toLowerCase())) {
            terms.add(word);
          }
        });
      }
    });

    // Add top terms as suggestions
    Array.from(terms).slice(0, 5).forEach(term => {
      suggestions.push(`${query} ${term}`);
    });

    return suggestions;
  }

  /**
   * Group activities by date
   */
  private static groupActivitiesByDate(activities: any[]): any[] {
    const grouped: Record<string, any[]> = {};

    activities.forEach(activity => {
      const date = new Date(activity.timestamp).toDateString();
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(activity);
    });

    return Object.entries(grouped).map(([date, items]) => ({
      date,
      items,
    }));
  }

  /**
   * Helper methods for intelligent suggestions
   */
  private static async getUpcomingEvents(): Promise<any[]> {
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    return await this.searchCalendarEvents('', {
      dateRange: { start: now.toISOString(), end: tomorrow.toISOString() },
      upcoming: true,
      limit: 5,
    });
  }

  private static async getUnreadEmails(): Promise<any[]> {
    return await this.searchEmails('', {
      unreadOnly: true,
      limit: 5,
    });
  }

  private static async getRecentFiles(): Promise<any[]> {
    const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    return await this.searchFiles('', {
      modifiedAfter: oneWeekAgo,
      limit: 5,
    });
  }

  private static async getFrequentContacts(): Promise<any[]> {
    return await this.searchContacts('', {
      limit: 5,
    });
  }
}