import { supabase } from '../lib/supabase';

export class BackendGoogleAuth {
  private static readonly BACKEND_URL = process.env.EXPO_PUBLIC_MCP_BASE_URL || 'http://localhost:3001';

  // Debug method to check URL construction
  private static getFullUrl(endpoint: string): string {
    const baseUrl = this.BACKEND_URL.endsWith('/') ? this.BACKEND_URL.slice(0, -1) : this.BACKEND_URL;
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const fullUrl = `${baseUrl}${cleanEndpoint}`;
    console.log('🔗 Backend URL Debug:', {
      BACKEND_URL: this.BACKEND_URL,
      endpoint,
      fullUrl
    });
    return fullUrl;
  }

  /**
   * Start Google integration using backend OAuth
   */
  static async startIntegration(): Promise<void> {
    try {
      console.log('🚀 Starting backend Google integration...');

      // Get current user and session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('User must be signed in');
      }

      console.log('👤 User authenticated:', session.user.id);

      // Call backend to start OAuth flow
      const url = this.getFullUrl('/google/auth/start');
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: session.user.id,
          supabaseToken: session.access_token
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || `HTTP ${response.status}`);
      }

      const data = await response.json();

      if (!data.success || !data.authUrl) {
        throw new Error(data.error || 'Failed to get auth URL');
      }

      console.log('✅ Got auth URL from backend, redirecting...');
      console.log('🔗 Auth URL:', data.authUrl);

      // Redirect to Google OAuth (handled by backend)
      window.location.href = data.authUrl;

    } catch (error) {
      console.error('❌ Failed to start backend integration:', error);
      throw error;
    }
  }

  /**
   * Fetch Google data using backend API
   */
  static async fetchGoogleData(dataTypes: string[] = ['emails', 'calendar', 'drive']): Promise<{
    success: boolean;
    data?: any;
    error?: string;
  }> {
    try {
      console.log('🔄 Fetching Google data from backend...');

      // Get current user and session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('User must be signed in');
      }

      // Call backend to fetch data
      const url = this.getFullUrl('/google/data');
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: session.user.id,
          supabaseToken: session.access_token,
          dataTypes
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.error || `HTTP ${response.status}`);
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to fetch data');
      }

      console.log('✅ Got Google data from backend:', {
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