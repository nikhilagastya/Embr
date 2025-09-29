import { MCPTool, MCPToolResponse } from '../../types';
import { SupabaseService } from '../supabase';

interface ProposeCalendarEventParams {
  title: string;
  start_time: string; // ISO format
  end_time: string;   // ISO format
  attendees?: string[]; // Array of email addresses
  description?: string;
  location?: string;
  preferred_account?: string; // Optional preferred Google account
}

interface EventProposal {
  event: {
    title: string;
    start_time: string;
    end_time: string;
    attendees?: Array<{ email: string; displayName?: string }>;
    description?: string;
    location?: string;
  };
  available_accounts: Array<{
    email: string;
    displayName?: string;
    provider: string;
    isActive: boolean;
  }>;
  preferred_account?: string;
  proposal_id: string; // For tracking the proposal
}

export const proposeCalendarEventToolDefinition: MCPTool = {
  name: 'proposeCalendarEvent',
  description: 'Propose a calendar event to the user with account selection options (does not create the event yet)',

  async execute(userId: string, params: ProposeCalendarEventParams): Promise<MCPToolResponse> {
    try {
      console.log('📋 Proposing calendar event:', params);

      // Validate required parameters
      if (!params.title || !params.start_time || !params.end_time) {
        return {
          success: false,
          error: 'Missing required parameters: title, start_time, and end_time are required',
          timestamp: new Date().toISOString(),
        };
      }

      // Validate date formats
      const startDate = new Date(params.start_time);
      const endDate = new Date(params.end_time);

      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return {
          success: false,
          error: 'Invalid date format. Please use ISO format (e.g., 2024-01-15T15:00:00.000Z)',
          timestamp: new Date().toISOString(),
        };
      }

      if (startDate >= endDate) {
        return {
          success: false,
          error: 'Start time must be before end time',
          timestamp: new Date().toISOString(),
        };
      }

      // Get user integrations to show available accounts
      const userIntegrations = await SupabaseService.listUserIntegrations(userId);
      const googleIntegrations = userIntegrations.filter(i =>
        i.is_active && i.refresh_token && i.provider_id
      );

      console.log(`🔗 Found ${googleIntegrations.length} Google integrations for user`);

      if (googleIntegrations.length === 0) {
        return {
          success: false,
          error: 'No active Google accounts found. Please connect a Google account to create calendar events.',
          timestamp: new Date().toISOString(),
        };
      }

      // Transform integrations to account format
      const availableAccounts = googleIntegrations.map(integration => {
        const email = integration.account_email || '';
        const displayName = integration.account_name ||
          (email ? email.split('@')[0] : 'Unknown Account');

        return {
          email,
          displayName,
          provider: 'google',
          isActive: integration.is_active,
        };
      }).filter(account => account.email); // Filter out accounts without email

      console.log(`📧 Processed ${availableAccounts.length} valid accounts from ${googleIntegrations.length} integrations`);

      if (availableAccounts.length === 0) {
        return {
          success: false,
          error: 'No valid Google accounts found with email addresses. Please check your Google account connections.',
          timestamp: new Date().toISOString(),
        };
      }

      // Process attendees
      const processedAttendees = params.attendees?.map(email => {
        if (!email || typeof email !== 'string') {
          return null; // Skip invalid emails
        }

        const trimmedEmail = email.trim();
        if (!trimmedEmail) {
          return null; // Skip empty emails
        }

        return {
          email: trimmedEmail,
          displayName: trimmedEmail.includes('@') ? trimmedEmail.split('@')[0] : trimmedEmail,
        };
      }).filter((attendee): attendee is { email: string; displayName: string } => attendee !== null) || []; // Remove null entries

      // Generate a proposal ID for tracking
      const proposalId = `proposal_${userId}_${Date.now()}`;

      // Create event proposal
      const eventProposal: EventProposal = {
        event: {
          title: params.title,
          start_time: params.start_time,
          end_time: params.end_time,
          attendees: processedAttendees,
          description: params.description || '',
          location: params.location || '',
        },
        available_accounts: availableAccounts,
        preferred_account: params.preferred_account || availableAccounts[0]?.email,
        proposal_id: proposalId,
      };

      console.log('✅ Calendar event proposal prepared:', proposalId);

      return {
        success: true,
        data: {
          ...eventProposal,
          instructions: {
            next_steps: [
              'User should review the event details',
              'User should select which Google account to use',
              'User should confirm to create the event',
              'Use createCalendarEvent tool with selected account to actually create the event'
            ],
            frontend_action: 'show_event_confirmation_ui',
            ui_components: {
              show_event_card: true,
              show_account_chips: true,
              show_create_button: true,
              require_user_confirmation: true,
            }
          },
          metadata: {
            total_accounts: availableAccounts.length,
            has_attendees: processedAttendees.length > 0,
            has_location: !!params.location,
            has_description: !!params.description,
          }
        },
        timestamp: new Date().toISOString(),
      };

    } catch (error) {
      console.error('❌ Error proposing calendar event:', error);

      let errorMessage = 'Failed to propose calendar event';
      if (error instanceof Error) {
        errorMessage = error.message;
      }

      return {
        success: false,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      };
    }
  },
};