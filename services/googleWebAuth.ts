import { Platform } from 'react-native';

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
  };
  error?: string;
}

export class GoogleWebAuth {

  private static readonly SCOPES = [
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/drive.readonly',
    'https://www.googleapis.com/auth/calendar.readonly',
  ];

  /**
   * Simpler web-based Google OAuth using popup
   */
  static async authenticateWithPopup(): Promise<GoogleAuthResult> {
    try {
      if (Platform.OS !== 'web') {
        throw new Error('This method only works on web platform');
      }

      const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
      if (!clientId) {
        throw new Error('Google Client ID not configured');
      }

      console.log('🚀 Starting Google OAuth with popup...');

      // Create OAuth URL
      const authUrl = this.createAuthUrl(clientId);
      console.log('🔗 Auth URL:', authUrl);

      // Open popup
      const popup = window.open(
        authUrl,
        'google-oauth',
        'width=500,height=600,scrollbars=yes,resizable=yes'
      );

      if (!popup) {
        throw new Error('Failed to open OAuth popup. Please allow popups for this site.');
      }

      // Wait for authorization code
      const authCode = await this.waitForAuthCode(popup);
      console.log('✅ Got authorization code');

      // Exchange code for tokens
      const tokens = await this.exchangeCodeForTokens(authCode, clientId);
      console.log('🔑 Got tokens');

      // Get user profile
      const profile = await this.getUserProfile(tokens.access_token);
      console.log('👤 Got user profile');

      return {
        success: true,
        tokens,
        profile
      };

    } catch (error) {
      console.error('❌ Google OAuth error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  private static createAuthUrl(clientId: string): string {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: window.location.origin,
      response_type: 'code',
      scope: this.SCOPES.join(' '),
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'false',
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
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

        if (event.data.type === 'GOOGLE_OAUTH_SUCCESS') {
          clearInterval(checkClosed);
          window.removeEventListener('message', messageHandler);
          popup.close();
          resolve(event.data.code);
        } else if (event.data.type === 'GOOGLE_OAUTH_ERROR') {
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

  private static async exchangeCodeForTokens(code: string, clientId: string): Promise<{
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    scope: string;
  }> {
    const clientSecret = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_SECRET;
    if (!clientSecret) {
      throw new Error('Google Client Secret not configured');
    }

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: window.location.origin,
        grant_type: 'authorization_code',
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Token exchange failed: ${error}`);
    }

    const tokens = await response.json();
    return tokens;
  }

  private static async getUserProfile(accessToken: string): Promise<{
    id: string;
    email: string;
    name: string;
    picture?: string;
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
}

// Create a simple callback handler for the redirect
if (typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    const error = urlParams.get('error');

    if (window.opener) {
      if (code) {
        window.opener.postMessage({ type: 'GOOGLE_OAUTH_SUCCESS', code }, window.location.origin);
      } else if (error) {
        window.opener.postMessage({ type: 'GOOGLE_OAUTH_ERROR', error }, window.location.origin);
      }
      window.close();
    }
  });
}