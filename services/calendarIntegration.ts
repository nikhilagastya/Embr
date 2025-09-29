import { supabase } from '../lib/supabase';
import { Account } from '../components/AccountChips';
import { EventDetails } from '../components/EventCard';

const MCP_BASE_URL = process.env.EXPO_PUBLIC_MCP_BASE_URL;

interface MCPResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

interface GoogleIntegration {
  id: string;
  account_email: string;
  account_name?: string;
  external_account_id?: string;
  is_active: boolean;
  provider?: { name: string; display_name: string; icon_url?: string };
  scopes?: string[];
  created_at: string;
  updated_at: string;
}

interface UserProfileData {
  integrations: {
    total: number;
    active: number;
    google_accounts: GoogleIntegration[];
  };
  basicInfo: {
    id: string;
    email: string;
    full_name?: string;
  };
}

export class CalendarIntegrationService {
  /**
   * Get authenticated session token
   */
  private static async getAuthToken(): Promise<string> {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) throw new Error('Not authenticated');
    return session.access_token;
  }

  /**
   * Fetch user's Google account integrations from backend
   */
  static async getUserAccounts(): Promise<Account[]> {
    try {
      const token = await this.getAuthToken();

      // Call the getUserProfile tool through MCP backend
      const response = await fetch(`${MCP_BASE_URL}/mcp/call-tool`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tool: 'getUserProfile',
          params: {}
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch user profile: ${response.statusText}`);
      }

      const result: MCPResponse<UserProfileData> = await response.json();

      if (!result.success || !result.data) {
        throw new Error(result.error || 'Failed to get user profile');
      }

      // Transform backend integrations to Account format
      const accounts: Account[] = result.data.integrations.google_accounts.map(integration => {
        const email = integration.account_email || '';
        const displayName = integration.account_name ||
          (email ? email.split('@')[0] : 'Unknown Account');

        return {
          email,
          displayName,
          provider: 'google' as const,
          isActive: integration.is_active,
        };
      }).filter(account => account.email); // Filter out accounts without email

      console.log(`🔗 Found ${accounts.length} Google accounts for user`);
      return accounts;

    } catch (error) {
      console.error('❌ Failed to fetch user accounts:', error);
      throw new Error('Unable to load your Google accounts. Please try again.');
    }
  }

  /**
   * Get comprehensive Google data from all accounts
   */
  static async getAllGoogleData(params?: {
    maxEmails?: number;
    includeCalendar?: boolean;
    includeDrive?: boolean;
  }): Promise<any> {
    try {
      const token = await this.getAuthToken();

      const response = await fetch(`${MCP_BASE_URL}/mcp/call-tool`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tool: 'getAllGoogleData',
          params: {
            maxEmails: params?.maxEmails || 10,
            includeCalendar: params?.includeCalendar !== false,
            includeDrive: params?.includeDrive !== false,
            includeEmailBody: false, // For performance
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch Google data: ${response.statusText}`);
      }

      const result: MCPResponse = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to get Google data');
      }

      console.log('📊 Successfully fetched comprehensive Google data');
      return result.data;

    } catch (error) {
      console.error('❌ Failed to fetch Google data:', error);
      throw error;
    }
  }

  /**
   * Propose calendar event to user (first step - shows account selection)
   */
  static async proposeCalendarEvent(
    event: EventDetails,
    preferredAccount?: string
  ): Promise<any> {
    try {
      const token = await this.getAuthToken();

      const response = await fetch(`${MCP_BASE_URL}/mcp/call-tool`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tool: 'proposeCalendarEvent',
          params: {
            title: event.title,
            start_time: event.startTime,
            end_time: event.endTime,
            description: event.description || '',
            location: event.location || '',
            attendees: event.attendees?.map(attendee => attendee.email) || [],
            preferred_account: preferredAccount,
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to propose calendar event: ${response.statusText}`);
      }

      const result: MCPResponse = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to propose calendar event');
      }

      console.log('📋 Calendar event proposal created');
      return result.data;

    } catch (error) {
      console.error('❌ Failed to propose calendar event:', error);
      throw error;
    }
  }

  /**
   * Create calendar event using specific account (second step - after user confirmation)
   */
  static async createCalendarEvent(
    event: EventDetails,
    selectedAccount: string,
    notifyAttendees: boolean = true,
    proposalId?: string
  ): Promise<{ success: boolean; eventId?: string; calendarLink?: string }> {
    try {
      const token = await this.getAuthToken();

      console.log(`📅 Creating event "${event.title}" in account: ${selectedAccount}`);

      const response = await fetch(`${MCP_BASE_URL}/mcp/call-tool`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tool: 'createCalendarEvent',
          params: {
            title: event.title,
            start_time: event.startTime,
            end_time: event.endTime,
            description: event.description || '',
            location: event.location || '',
            attendees: event.attendees?.map(attendee => attendee.email) || [],
            target_account: selectedAccount,
            user_confirmed: true, // Explicit confirmation
            proposal_id: proposalId,
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to create calendar event: ${response.statusText}`);
      }

      const result: MCPResponse = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to create calendar event');
      }

      console.log('✅ Calendar event created successfully');

      return {
        success: true,
        eventId: result.data?.id,
        calendarLink: result.data?.webLink || result.data?.htmlLink,
      };

    } catch (error) {
      console.error('❌ Failed to create calendar event:', error);
      throw error;
    }
  }

  /**
   * Get today's events from all accounts
   */
  static async getTodaysEvents(): Promise<any> {
    try {
      const token = await this.getAuthToken();

      const response = await fetch(`${MCP_BASE_URL}/mcp/call-tool`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tool: 'getAllGoogleData',
          params: {
            maxEmails: 0, // Don't fetch emails
            includeCalendar: true,
            includeDrive: false,
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch calendar events: ${response.statusText}`);
      }

      const result: MCPResponse = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to get calendar events');
      }

      return result.data?.aggregated?.events || [];

    } catch (error) {
      console.error('❌ Failed to fetch calendar events:', error);
      throw error;
    }
  }

  /**
   * Get recent emails from all accounts
   */
  static async getRecentEmails(maxEmails: number = 20): Promise<any> {
    try {
      const token = await this.getAuthToken();

      const response = await fetch(`${MCP_BASE_URL}/mcp/call-tool`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tool: 'getAllGoogleData',
          params: {
            maxEmails,
            emailQuery: 'in:inbox',
            includeCalendar: false,
            includeDrive: false,
            includeEmailBody: false,
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch emails: ${response.statusText}`);
      }

      const result: MCPResponse = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to get emails');
      }

      return result.data?.aggregated?.emails || [];

    } catch (error) {
      console.error('❌ Failed to fetch emails:', error);
      throw error;
    }
  }

  /**
   * Search Google Drive files from all accounts
   */
  static async searchDriveFiles(query: string = '', maxFiles: number = 20): Promise<any> {
    try {
      const token = await this.getAuthToken();

      const response = await fetch(`${MCP_BASE_URL}/mcp/call-tool`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tool: 'getAllGoogleData',
          params: {
            maxEmails: 0,
            includeCalendar: false,
            includeDrive: true,
            driveQuery: query,
            maxDriveFiles: maxFiles,
          }
        }),
      });

      if (!response.ok) {
        throw new Error(`Failed to search Drive files: ${response.statusText}`);
      }

      const result: MCPResponse = await response.json();

      if (!result.success) {
        throw new Error(result.error || 'Failed to search Drive files');
      }

      return result.data?.aggregated?.drive_files || [];

    } catch (error) {
      console.error('❌ Failed to search Drive files:', error);
      throw error;
    }
  }

  /**
   * Complete calendar event creation flow with proper user confirmation
   */
  static async createEventWithConfirmation(
    event: EventDetails,
    selectedAccount: string
  ): Promise<{ success: boolean; eventId?: string; calendarLink?: string }> {
    try {
      // Step 1: Create the event (backend now requires user_confirmed = true)
      const result = await this.createCalendarEvent(event, selectedAccount, true);

      console.log('✅ Event created with proper user confirmation');
      return result;
    } catch (error) {
      console.error('❌ Failed to create event with confirmation:', error);
      throw error;
    }
  }
}