import { supabase } from '../lib/supabase';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { Platform } from 'react-native';

// WebBrowser.maybeCompleteAuthSession();

interface SupabaseIntegrationResult {
  success: boolean;
  tokens?: {
    access_token: string;
    refresh_token?: string;
    provider_token?: string;
    provider_refresh_token?: string;
    expires_at?: number;
  };
  profile?: {
    id: string;
    email: string;
    name: string;
    picture?: string;
  };
  error?: string;
}

export class SupabaseIntegrationAuth {

  /**
   * Use Supabase's Google OAuth for integration purposes WITHOUT changing the current user session
   * This preserves the current user's session and only extracts provider tokens
   */
  static async authenticateGoogleIntegration(): Promise<SupabaseIntegrationResult> {
    try {
      console.log('🚀 Starting Supabase Google OAuth for integration (preserving current session)...');

      // Store the current session before OAuth
      const { data: currentSessionData } = await supabase.auth.getSession();
      const currentSession = currentSessionData.session;

      if (!currentSession) {
        throw new Error('No current user session found. User must be logged in to add integrations.');
      }

      console.log('💾 Current user session preserved:', currentSession.user.email);

      // Store original session tokens in localStorage for recovery
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        localStorage.setItem('original_session_backup', JSON.stringify({
          access_token: currentSession.access_token,
          refresh_token: currentSession.refresh_token,
          user_email: currentSession.user.email,
          expires_at: currentSession.expires_at
        }));
      }

      // Generate redirect URI
      const redirectUri = Platform.OS === 'web'
        ? `${window.location.origin}/auth/integration-callback`
        : AuthSession.makeRedirectUri({
            useProxy: true,
            preferLocalhost: true,
          });

      console.log('📍 Redirect URI:', redirectUri);

      // Define the scopes we need for Google Workspace integration
      const integrationScopes = [
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/drive.readonly',
        'https://www.googleapis.com/auth/calendar.readonly',
      ].join(' ');

      // Use Supabase's signInWithOAuth method
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUri,
          scopes: integrationScopes,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent', // Force consent to ensure we get refresh token
            // Add a state parameter to indicate this is for integration
            state: `integration_${currentSession.user.id}`,
          },
        },
      });

      if (error) {
        console.error('❌ Supabase OAuth error:', error);
        throw new Error(`Supabase OAuth failed: ${error.message}`);
      }

      if (!data?.url) {
        throw new Error('No OAuth URL returned from Supabase');
      }

      console.log('🔗 Opening OAuth URL...');

      // Open the OAuth URL
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUri);

      console.log('🔄 OAuth result:', { type: result.type });

      if (result.type !== 'success') {
        return {
          success: false,
          error: result.type === 'cancel' ? 'User cancelled OAuth' : 'OAuth failed'
        };
      }

      console.log('✅ OAuth successful, extracting provider tokens...');

      // Wait a moment for Supabase to process the OAuth
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Get the NEW session data (which will have the provider tokens)
      const { data: newSessionData, error: sessionError } = await supabase.auth.getSession();

      if (sessionError) {
        console.error('❌ Session error:', sessionError);
        throw new Error(`Session error: ${sessionError.message}`);
      }

      if (!newSessionData.session) {
        throw new Error('No session found after OAuth');
      }

      const newSession = newSessionData.session;

      console.log('🔑 New session tokens:', {
        provider_token: !!newSession.provider_token,
        provider_refresh_token: !!newSession.provider_refresh_token,
        user_changed: newSession.user.email !== currentSession.user.email
      });

      // Extract the provider tokens for the Google account
      const providerTokens = {
        access_token: newSession.access_token,
        refresh_token: newSession.refresh_token,
        provider_token: newSession.provider_token,
        provider_refresh_token: newSession.provider_refresh_token,
        expires_at: newSession.expires_at,
      };

      // Get the Google profile using the provider token
      let googleProfile = null;
      if (newSession.provider_token) {
        const profileResult = await this.getGoogleProfile(newSession.provider_token);
        if (profileResult.success && profileResult.profile) {
          googleProfile = profileResult.profile;
        }
      }

      // CRITICAL: Restore the original user session immediately
      console.log('🔄 Restoring original user session...');
      console.log('Attempting to restore session for:', currentSession.user.email);

      const { error: restoreError } = await supabase.auth.setSession({
        access_token: currentSession.access_token,
        refresh_token: currentSession.refresh_token || '',
      });

      if (restoreError) {
        console.error('❌ Failed to restore original session:', restoreError);

        // Try to recover from localStorage backup
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          const backup = localStorage.getItem('original_session_backup');
          if (backup) {
            try {
              const backupData = JSON.parse(backup);
              console.log('🔄 Trying session restore from backup...');
              const { error: backupRestoreError } = await supabase.auth.setSession({
                access_token: backupData.access_token,
                refresh_token: backupData.refresh_token || '',
              });

              if (backupRestoreError) {
                console.error('❌ Backup restore also failed:', backupRestoreError);
              } else {
                console.log('✅ Session restored from backup');
              }
            } catch (e) {
              console.error('❌ Failed to parse session backup:', e);
            }
          }
        }
      } else {
        console.log('✅ Original user session restored successfully');
      }

      // Clean up backup
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        localStorage.removeItem('original_session_backup');
      }

      // Verify we're back to the original user
      const { data: verifySession } = await supabase.auth.getSession();
      console.log('✅ Session verification - current user:', verifySession.session?.user.email);

      if (verifySession.session?.user.email !== currentSession.user.email) {
        console.warn('⚠️ Warning: User session may not have been properly restored');
      }

      // Use the Google profile if available, otherwise use the new session user's info
      const profile = googleProfile ? {
        id: googleProfile.id,
        email: googleProfile.email,
        name: googleProfile.name,
        picture: googleProfile.picture,
      } : {
        id: newSession.user.id,
        email: newSession.user.email || '',
        name: newSession.user.user_metadata?.full_name || newSession.user.user_metadata?.name || newSession.user.email || '',
        picture: newSession.user.user_metadata?.avatar_url || newSession.user.user_metadata?.picture,
      };

      console.log('👤 Google account profile:', {
        email: profile.email,
        name: profile.name,
        has_picture: !!profile.picture
      });

      return {
        success: true,
        tokens: providerTokens,
        profile,
      };

    } catch (error) {
      console.error('❌ Supabase integration auth error:', error);

      // Try to restore the original session if something went wrong
      try {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          const backup = localStorage.getItem('original_session_backup');
          if (backup) {
            const backupData = JSON.parse(backup);
            console.log('🔄 Emergency session restore attempt...');
            await supabase.auth.setSession({
              access_token: backupData.access_token,
              refresh_token: backupData.refresh_token || '',
            });
            localStorage.removeItem('original_session_backup');
          }
        }
      } catch (restoreError) {
        console.error('❌ Failed to restore session after error:', restoreError);
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Refresh provider tokens using Supabase
   */
  static async refreshProviderTokens(): Promise<{
    success: boolean;
    tokens?: {
      provider_token?: string;
      provider_refresh_token?: string;
    };
    error?: string;
  }> {
    try {
      console.log('🔄 Refreshing provider tokens...');

      // Refresh the session
      const { data, error } = await supabase.auth.refreshSession();

      if (error) {
        console.error('❌ Token refresh error:', error);
        return {
          success: false,
          error: error.message
        };
      }

      if (!data.session) {
        return {
          success: false,
          error: 'No session after refresh'
        };
      }

      console.log('✅ Tokens refreshed successfully');

      return {
        success: true,
        tokens: {
          provider_token: data.session.provider_token,
          provider_refresh_token: data.session.provider_refresh_token,
        }
      };

    } catch (error) {
      console.error('❌ Token refresh error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Token refresh failed'
      };
    }
  }

  /**
   * Get current user's Google profile using provider token
   */
  static async getGoogleProfile(providerToken: string): Promise<{
    success: boolean;
    profile?: {
      id: string;
      email: string;
      name: string;
      picture?: string;
      verified_email?: boolean;
    };
    error?: string;
  }> {
    try {
      console.log('👤 Fetching Google profile...');

      const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
          'Authorization': `Bearer ${providerToken}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Profile fetch failed: ${response.status}`);
      }

      const profile = await response.json();

      return {
        success: true,
        profile
      };

    } catch (error) {
      console.error('❌ Profile fetch error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Profile fetch failed'
      };
    }
  }

  /**
   * Check if current user has Google provider connected
   */
  static async hasGoogleProvider(): Promise<boolean> {
    try {
      const { data: sessionData } = await supabase.auth.getSession();

      if (!sessionData.session) {
        return false;
      }

      // Check if user has Google provider token
      return !!(sessionData.session.provider_token);

    } catch (error) {
      console.error('❌ Error checking Google provider:', error);
      return false;
    }
  }
}