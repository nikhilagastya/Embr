import { supabase } from '../lib/supabase';

export class SupabaseGoogleAuth {
  private static readonly FUNCTION_URL = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/google-oauth`;

  /**
   * Start Google integration using Supabase Edge Function
   */
  static async startIntegration(): Promise<void> {
    try {
      console.log('🚀 Starting Supabase Google integration...');

      // Get current user and session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('User must be signed in');
      }

      console.log('👤 User authenticated:', session.user.id);

      // Get current frontend URL
      const frontendUrl = typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.host}` : 'http://localhost:8081';

      // Call Supabase Edge Function to start OAuth flow
      const { data, error } = await supabase.functions.invoke('google-oauth/start', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'X-Frontend-Origin': frontendUrl, // Pass the frontend URL
        },
      });

      if (error) {
        throw new Error(error.message || 'Failed to start OAuth flow');
      }

      if (!data.success || !data.authUrl) {
        throw new Error(data.error || 'Failed to get auth URL');
      }

      console.log('✅ Got auth URL from Supabase function, redirecting...');
      console.log('🔗 Auth URL:', data.authUrl);

      // Redirect to Google OAuth (handled by Supabase Edge Function)
      window.location.href = data.authUrl;

    } catch (error) {
      console.error('❌ Failed to start Supabase integration:', error);
      throw error;
    }
  }

  /**
   * Fetch Google data using Supabase Edge Function
   */
  static async fetchGoogleData(dataTypes: string[] = ['emails', 'calendar', 'drive']): Promise<{
    success: boolean;
    data?: any;
    error?: string;
  }> {
    try {
      console.log('🔄 Fetching Google data from Supabase function...');

      // Get current user and session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('User must be signed in');
      }

      // Get current frontend URL
      const frontendUrl = typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.host}` : 'http://localhost:8081';

      // Call Supabase Edge Function to fetch data
      const { data, error } = await supabase.functions.invoke('google-oauth/data', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'X-Frontend-Origin': frontendUrl, // Pass the frontend URL
        },
        body: {
          dataTypes
        }
      });

      if (error) {
        throw new Error(error.message || 'Failed to fetch data');
      }

      if (!data.success) {
        throw new Error(data.error || 'Failed to fetch data');
      }

      console.log('✅ Got Google data from Supabase function:', {
        accountCount: data.accountCount,
        emails: data.data.emails?.length || 0,
        calendar: data.data.calendar?.length || 0,
        drive: data.data.drive?.length || 0
      });

      return {
        success: true,
        data: data.data
      };

    } catch (error) {
      console.error('❌ Failed to fetch Google data:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get user integrations
   */
  static async getUserIntegrations(): Promise<{
    success: boolean;
    integrations?: any[];
    error?: string;
  }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('User must be signed in');
      }

      // Get integrations from Supabase
      const { data: integrations, error } = await supabase
        .from('user_integrations')
        .select(`
          *,
          integration_providers!inner(name, display_name)
        `)
        .eq('user_id', session.user.id)
        .eq('integration_providers.name', 'google')
        .eq('is_active', true);

      if (error) {
        throw new Error(error.message);
      }

      return {
        success: true,
        integrations: integrations || []
      };

    } catch (error) {
      console.error('❌ Failed to get integrations:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Disconnect integration
   */
  static async disconnectIntegration(integrationId: string): Promise<{
    success: boolean;
    error?: string;
  }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('User must be signed in');
      }

      // Deactivate integration
      const { error } = await supabase
        .from('user_integrations')
        .update({
          is_active: false,
          last_sync_at: new Date().toISOString()
        })
        .eq('id', integrationId)
        .eq('user_id', session.user.id);

      if (error) {
        throw new Error(error.message);
      }

      console.log('✅ Integration disconnected successfully');
      return { success: true };

    } catch (error) {
      console.error('❌ Failed to disconnect integration:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}