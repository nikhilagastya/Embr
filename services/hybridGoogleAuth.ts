import { supabase } from '../lib/supabase';

export class HybridGoogleAuth {
  // Get environment variables at runtime instead of class definition time
  private static getSupabaseUrl(): string {
    return process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://duztkixncybltsiwajif.supabase.co';
  }

  private static getGoogleClientId(): string {
    const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '277683829604-lr21bqtsatm0eicaephloms8udij401v.apps.googleusercontent.com';
    console.log('🔑 Getting Google Client ID:', clientId?.substring(0, 20) + '...');
    return clientId;
  }

  // Debug method to check environment variables
  private static checkEnvironment() {
    const supabaseUrl = this.getSupabaseUrl();
    const googleClientId = this.getGoogleClientId();

    console.log('🔍 Environment Variables Debug:', {
      SUPABASE_URL: supabaseUrl,
      GOOGLE_CLIENT_ID: googleClientId?.substring(0, 20) + '...',
      GOOGLE_CLIENT_ID_EXISTS: !!googleClientId,
      GOOGLE_CLIENT_ID_LENGTH: googleClientId?.length || 0,
      ALL_ENV_VARS: Object.keys(process.env).filter(key => key.startsWith('EXPO_PUBLIC'))
    });

    if (!googleClientId || googleClientId === 'undefined') {
      console.error('❌ EXPO_PUBLIC_GOOGLE_CLIENT_ID is undefined!');
      return false;
    }
    return true;
  }

  /**
   * Start Google integration - tries Supabase function first, falls back to direct OAuth
   */
  static async startIntegration(): Promise<void> {
    try {
      console.log('🚀 Starting hybrid Google integration...');

      // Debug environment variables first
      if (!this.checkEnvironment()) {
        throw new Error('Environment variables are not properly configured');
      }

      // Get current user and session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('User must be signed in');
      }

      console.log('👤 User authenticated:', session.user.id);

      // Try Supabase Edge Function first
      try {
        // Get current frontend URL
        const frontendUrl = typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.host}` : 'http://localhost:8081';

        const { data, error } = await supabase.functions.invoke('google-oauth/start', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'X-Frontend-Origin': frontendUrl, // Pass the frontend URL
          },
        });

        if (!error && data?.success && data?.authUrl) {
          console.log('✅ Using Supabase Edge Function for OAuth');
          window.location.href = data.authUrl;
          return;
        }
      } catch (functionError) {
        console.log('📝 Supabase function not available, using direct OAuth...');
      }

      // Fallback to direct OAuth (simplified version)
      const redirectUri = `${this.getSupabaseUrl()}/auth/v1/callback`;
      const scopes = [
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/calendar.readonly',
        'https://www.googleapis.com/auth/drive.readonly'
      ];

      // Store user info for callback handling
      const state = `${session.user.id}_${Date.now()}`;
      localStorage.setItem('oauth_state', JSON.stringify({
        userId: session.user.id,
        timestamp: Date.now()
      }));

      // Get Google Client ID at runtime
      const googleClientId = this.getGoogleClientId();

      const params = new URLSearchParams({
        client_id: googleClientId,
        redirect_uri: redirectUri,
        scope: scopes.join(' '),
        response_type: 'code',
        access_type: 'offline',
        prompt: 'consent',
        state: state
      });

      const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

      console.log('✅ Using direct OAuth flow');
      console.log('🔗 Auth URL:', authUrl);

      window.location.href = authUrl;

    } catch (error) {
      console.error('❌ Failed to start hybrid integration:', error);
      throw error;
    }
  }

  /**
   * Fetch Google data - tries Supabase function first, shows message if not available
   */
  static async fetchGoogleData(dataTypes: string[] = ['emails', 'calendar', 'drive']): Promise<{
    success: boolean;
    data?: any;
    error?: string;
  }> {
    try {
      console.log('🔄 Fetching Google data...');

      // Get current user and session
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        throw new Error('User must be signed in');
      }

      // Try Supabase Edge Function
      try {
        // Get current frontend URL
        const frontendUrl = typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.host}` : 'http://localhost:8081';

        const { data, error } = await supabase.functions.invoke('google-oauth/data', {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'X-Frontend-Origin': frontendUrl, // Pass the frontend URL
          },
          body: { dataTypes }
        });

        if (!error && data?.success) {
          console.log('✅ Got data from Supabase Edge Function');
          return { success: true, data: data.data };
        }
      } catch (functionError) {
        console.log('📝 Supabase function not available for data fetching');
      }

      // For now, return sample data to test the UI
      console.log('📝 Returning sample data for testing...');
      return {
        success: true,
        data: {
          emails: [
            {
              id: 'sample-1',
              from: 'example@gmail.com',
              subject: 'Sample Email (Deploy Edge Function for Real Data)',
              date: new Date().toISOString(),
              snippet: 'This is sample data. Deploy the Supabase Edge Function to get real Gmail data.',
              sourceAccount: 'sample@gmail.com',
              sourceType: 'main'
            }
          ],
          calendar: [
            {
              id: 'sample-cal-1',
              summary: 'Sample Event (Deploy Edge Function for Real Data)',
              start: { dateTime: new Date().toISOString() },
              end: { dateTime: new Date(Date.now() + 3600000).toISOString() },
              sourceAccount: 'sample@gmail.com',
              sourceType: 'main'
            }
          ],
          drive: [
            {
              id: 'sample-drive-1',
              name: 'Sample Document (Deploy Edge Function for Real Data)',
              mimeType: 'application/pdf',
              modifiedTime: new Date().toISOString(),
              sourceAccount: 'sample@gmail.com',
              sourceType: 'main'
            }
          ]
        }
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
   * Get user integrations from database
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