import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';

interface GoogleAuthResult {
  success: boolean;
  tokens?: {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    scope: string;
  };
  profile?: {
    id: string;
    email: string;
    name: string;
    picture?: string;
    verified_email?: boolean;
  };
  error?: string;
}

export class DirectGoogleAuth {

  private static readonly CLIENT_ID = "277683829604-lr21bqtsatm0eicaephloms8udij401v.apps.googleusercontent.com"; // Replace with new client ID if needed
  private static readonly CLIENT_SECRET = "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";

  private static readonly SCOPES = [
    'openid',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/calendar.readonly',
  ];

  /**
   * Direct Google OAuth for integration purposes - completely separate from Supabase auth
   */
  static async authenticateForIntegration(): Promise<GoogleAuthResult> {
    try {
      if (Platform.OS !== 'web') {
        throw new Error('This method only works on web platform');
      }

      console.log('🚀 Starting direct Google OAuth for integration...');

      // Create OAuth URL
      const authUrl = this.createAuthUrl();
      console.log('🔗 Auth URL created');

      // Open popup
      const popup = window.open(
        authUrl,
        'google-integration-oauth',
        'width=500,height=600,scrollbars=yes,resizable=yes'
      );

      if (!popup) {
        throw new Error('Failed to open OAuth popup. Please allow popups for this site.');
      }

      // Wait for authorization code
      const authCode = await this.waitForAuthCode(popup);
      console.log('✅ Got authorization code');

      // Exchange code for tokens
      const tokens = await this.exchangeCodeForTokens(authCode);
      console.log('🔑 Got tokens:', {
        has_access_token: !!tokens.access_token,
        has_refresh_token: !!tokens.refresh_token
      });

      // Get user profile
      const profile = await this.getUserProfile(tokens.access_token);
      console.log('👤 Got user profile:', {
        email: profile.email,
        name: profile.name
      });

      return {
        success: true,
        tokens,
        profile
      };

    } catch (error) {
      console.error('❌ Direct Google OAuth error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private static createAuthUrl(): string {
    const redirectUri = `${window.location.origin}/auth/google-integration-callback`;
    console.log('🔗 Using redirect URI:', redirectUri);
    console.log('🔗 Window location origin:', window.location.origin);
    console.log('🔗 Client ID:', this.CLIENT_ID);

    const params = new URLSearchParams({
      client_id: this.CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: this.SCOPES.join(' '),
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'false',
    });

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    console.log('🔗 Full auth URL:', authUrl);
    console.log('🔗 Scopes being requested:', this.SCOPES.join(' '));
    return authUrl;
  }

  private static async waitForAuthCode(popup: Window): Promise<string> {
    return new Promise((resolve, reject) => {
      const checkClosed = setInterval(() => {
        if (popup.closed) {
          clearInterval(checkClosed);
          reject(new Error('OAuth popup was closed'));
        }
      }, 1000);

      const messageHandler = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) {
          return;
        }

        if (event.data.type === 'GOOGLE_INTEGRATION_SUCCESS') {
          clearInterval(checkClosed);
          window.removeEventListener('message', messageHandler);
          popup.close();
          resolve(event.data.code);
        } else if (event.data.type === 'GOOGLE_INTEGRATION_ERROR') {
          clearInterval(checkClosed);
          window.removeEventListener('message', messageHandler);
          popup.close();
          reject(new Error(event.data.error));
        }
      };

      window.addEventListener('message', messageHandler);

      // Also check URL changes (fallback)
      const urlCheckInterval = setInterval(() => {
        try {
          const url = popup.location.href;
          if (url && url.includes('code=')) {
            const urlParams = new URLSearchParams(new URL(url).search);
            const code = urlParams.get('code');
            if (code) {
              clearInterval(checkClosed);
              clearInterval(urlCheckInterval);
              window.removeEventListener('message', messageHandler);
              popup.close();
              resolve(code);
            }
          }
        } catch (e) {
          // Cross-origin error, ignore
        }
      }, 1000);
    });
  }

  private static async exchangeCodeForTokens(code: string): Promise<{
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    scope: string;
  }> {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: this.CLIENT_ID,
        client_secret: this.CLIENT_SECRET,
        redirect_uri: `${window.location.origin}/auth/google-integration-callback`,
        grant_type: 'authorization_code',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Token exchange error:', errorText);
      throw new Error(`Token exchange failed: ${response.status} ${errorText}`);
    }

    const tokens = await response.json();
    return tokens;
  }

  private static async getUserProfile(accessToken: string): Promise<{
    id: string;
    email: string;
    name: string;
    picture?: string;
    verified_email?: boolean;
  }> {
    const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch user profile');
    }

    const profile = await response.json();
    return profile;
  }

  /**
   * Create integration record in database
   */
  static async createIntegrationRecord(authResult: GoogleAuthResult, userId: string): Promise<boolean> {
    try {
      if (!authResult.success || !authResult.tokens || !authResult.profile) {
        throw new Error('Invalid auth result');
      }

      console.log('💾 Creating integration record...');

      // First, get the Google provider
      const { data: provider, error: providerError } = await supabase
        .from('integration_providers')
        .select('*')
        .eq('name', 'google')
        .single();

      if (providerError || !provider) {
        console.error('❌ Failed to get Google provider:', providerError);
        throw new Error('Google provider not found in database');
      }

      // Calculate token expiry
      const expiresAt = authResult.tokens.expires_in
        ? new Date(Date.now() + (authResult.tokens.expires_in * 1000)).toISOString()
        : new Date(Date.now() + 3600000).toISOString(); // Default 1 hour

      // Create integration record
      const integrationData = {
        user_id: userId,
        provider_id: provider.id,
        external_account_id: authResult.profile.id,
        account_email: authResult.profile.email,
        account_name: authResult.profile.name,
        access_token: authResult.tokens.access_token,
        refresh_token: authResult.tokens.refresh_token || null,
        token_expires_at: expiresAt,
        scopes: this.SCOPES,
        metadata: {
          connected_via: 'direct_oauth',
          connected_at: new Date().toISOString(),
          google_user_id: authResult.profile.id,
          picture: authResult.profile.picture,
          verified_email: authResult.profile.verified_email,
          scope: authResult.tokens.scope
        },
        is_active: true,
        last_sync_at: new Date().toISOString()
      };

      const { data: integration, error: integrationError } = await supabase
        .from('user_integrations')
        .upsert(integrationData, {
          onConflict: 'user_id,provider_id,external_account_id',
          ignoreDuplicates: false
        })
        .select()
        .single();

      if (integrationError) {
        console.error('❌ Failed to create integration:', integrationError);
        throw new Error(`Database error: ${integrationError.message}`);
      }

      console.log('✅ Integration created successfully:', {
        id: integration.id,
        email: integration.account_email,
        name: integration.account_name
      });

      return true;

    } catch (error) {
      console.error('❌ Failed to create integration record:', error);
      return false;
    }
  }
}

// Create callback handler for the redirect
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    // Only handle if this is the integration callback page
    if (window.location.pathname === '/auth/google-integration-callback') {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get('code');
      const error = urlParams.get('error');

      if (window.opener) {
        if (code) {
          window.opener.postMessage({
            type: 'GOOGLE_INTEGRATION_SUCCESS',
            code
          }, window.location.origin);
        } else if (error) {
          window.opener.postMessage({
            type: 'GOOGLE_INTEGRATION_ERROR',
            error
          }, window.location.origin);
        }
        window.close();
      }
    }
  });
}