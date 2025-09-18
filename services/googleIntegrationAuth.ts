import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';

// WebBrowser.maybeCompleteAuthSession();

interface GoogleIntegrationTokens {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  scope: string;
  token_type: string;
}

interface GoogleUserProfile {
  id: string;
  email: string;
  name: string;
  picture?: string;
  verified_email: boolean;
}

export class GoogleIntegrationAuth {

  // These are the scopes we need for Google Workspace integration
  private static readonly INTEGRATION_SCOPES = [
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/calendar.readonly',
  ];

  /**
   * Initiates Google OAuth specifically for integration purposes
   * This is separate from user authentication and allows multiple accounts
   */
  static async authenticateForIntegration(): Promise<{
    success: boolean;
    tokens?: GoogleIntegrationTokens;
    profile?: GoogleUserProfile;
    error?: string;
  }> {
    try {
      console.log('🚀 Starting Google Integration OAuth...');

      // Get Google OAuth client ID from environment
      const googleClientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
      if (!googleClientId) {
        throw new Error('Google Client ID not configured. Please set EXPO_PUBLIC_GOOGLE_CLIENT_ID in your .env file.');
      }

      // Create redirect URI
      const redirectUri = Platform.OS === 'web'
        ? `${window.location.origin}`
        : AuthSession.makeRedirectUri({
            useProxy: true,
            preferLocalhost: true,
          });

      console.log('📍 Redirect URI:', redirectUri);

      // Create OAuth request
      const request = new AuthSession.AuthRequest({
        clientId: googleClientId,
        scopes: this.INTEGRATION_SCOPES,
        redirectUri,
        responseType: AuthSession.ResponseType.Code,
        extraParams: {
          access_type: 'offline', // Important: enables refresh token
          prompt: 'consent',      // Important: forces Google to show consent screen
          include_granted_scopes: 'false', // Don't include previously granted scopes
        },
      });

      // Discover auth endpoints
      const discovery = {
        authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenEndpoint: 'https://oauth2.googleapis.com/token',
      };

      console.log('🔗 Opening Google OAuth...');

      // Perform OAuth flow
      const result = await request.promptAsync(discovery);

      console.log('🔄 OAuth result:', { type: result.type });

      if (result.type !== 'success') {
        return {
          success: false,
          error: result.type === 'cancel' ? 'User cancelled OAuth' : 'OAuth failed'
        };
      }

      if (!result.params.code) {
        return {
          success: false,
          error: 'No authorization code received'
        };
      }

      console.log('✅ Got authorization code, exchanging for tokens...');

      // Exchange authorization code for tokens
      const tokenResponse = await this.exchangeCodeForTokens(
        result.params.code,
        redirectUri,
        googleClientId
      );

      if (!tokenResponse.success || !tokenResponse.tokens) {
        return {
          success: false,
          error: tokenResponse.error || 'Failed to exchange code for tokens'
        };
      }

      console.log('🔑 Got tokens, fetching user profile...');

      // Get user profile
      const profileResponse = await this.getUserProfile(tokenResponse.tokens.access_token);

      if (!profileResponse.success || !profileResponse.profile) {
        return {
          success: false,
          error: profileResponse.error || 'Failed to get user profile'
        };
      }

      console.log('👤 Got user profile:', {
        email: profileResponse.profile.email,
        name: profileResponse.profile.name
      });

      return {
        success: true,
        tokens: tokenResponse.tokens,
        profile: profileResponse.profile
      };

    } catch (error) {
      console.error('❌ Google Integration OAuth error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown OAuth error'
      };
    }
  }

  /**
   * Exchange authorization code for access and refresh tokens
   */
  private static async exchangeCodeForTokens(
    code: string,
    redirectUri: string,
    clientId: string
  ): Promise<{
    success: boolean;
    tokens?: GoogleIntegrationTokens;
    error?: string;
  }> {
    try {
      const clientSecret = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_SECRET;
      if (!clientSecret) {
        throw new Error('Google Client Secret not configured. Please set EXPO_PUBLIC_GOOGLE_CLIENT_SECRET in your .env file.');
      }

      const tokenEndpoint = 'https://oauth2.googleapis.com/token';

      const body = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      });

      const response = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Token exchange error:', errorText);
        throw new Error(`Token exchange failed: ${response.status} ${errorText}`);
      }

      const tokens = await response.json() as GoogleIntegrationTokens;

      // Validate required fields
      if (!tokens.access_token) {
        throw new Error('No access token in response');
      }

      console.log('✅ Token exchange successful:', {
        has_access_token: !!tokens.access_token,
        has_refresh_token: !!tokens.refresh_token,
        expires_in: tokens.expires_in,
        scope: tokens.scope
      });

      return {
        success: true,
        tokens
      };

    } catch (error) {
      console.error('❌ Token exchange error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Token exchange failed'
      };
    }
  }

  /**
   * Get user profile information using access token
   */
  private static async getUserProfile(accessToken: string): Promise<{
    success: boolean;
    profile?: GoogleUserProfile;
    error?: string;
  }> {
    try {
      const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Profile fetch failed: ${response.status}`);
      }

      const profile = await response.json() as GoogleUserProfile;

      // Validate required fields
      if (!profile.email || !profile.id) {
        throw new Error('Invalid profile data received');
      }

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
   * Refresh an expired access token using refresh token
   */
  static async refreshAccessToken(refreshToken: string): Promise<{
    success: boolean;
    tokens?: Partial<GoogleIntegrationTokens>;
    error?: string;
  }> {
    try {
      const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
      const clientSecret = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_SECRET;

      if (!clientId || !clientSecret) {
        throw new Error('Google OAuth credentials not configured');
      }

      const tokenEndpoint = 'https://oauth2.googleapis.com/token';

      const body = new URLSearchParams({
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'refresh_token',
      });

      const response = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Token refresh error:', errorText);
        throw new Error(`Token refresh failed: ${response.status}`);
      }

      const tokens = await response.json();

      return {
        success: true,
        tokens: {
          access_token: tokens.access_token,
          expires_in: tokens.expires_in,
          token_type: tokens.token_type,
          // Note: Google usually doesn't return a new refresh token unless forced
          refresh_token: tokens.refresh_token || refreshToken,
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
   * Validate if an access token is still valid
   */
  static async validateAccessToken(accessToken: string): Promise<boolean> {
    try {
      const response = await fetch(`https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=${accessToken}`);
      return response.ok;
    } catch {
      return false;
    }
  }
}