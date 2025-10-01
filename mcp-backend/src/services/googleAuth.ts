import { google } from 'googleapis';
import { SupabaseService } from './supabase';

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
];

export class GoogleAuthService {
  private static oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );

  static getAuthUrl(): string {
    console.log('🔁 Google OAuth redirect_uri in use:', process.env.GOOGLE_REDIRECT_URI);
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      prompt: 'select_account consent',
      include_granted_scopes: false,
    });
  }

  static async exchangeCodeForTokens(code: string) {
    const { tokens } = await this.oauth2Client.getToken(code);
    return tokens;
  }

  static async getUserInfo(accessToken: string): Promise<{ email?: string; name?: string; id?: string } | null> {
    try {
      const oauth2 = google.oauth2({ version: 'v2', auth: this.oauth2Client });
      this.oauth2Client.setCredentials({ access_token: accessToken });
      const { data } = await oauth2.userinfo.get();
      return {
        email: data.email || undefined,
        name: data.name || undefined,
        id: data.id || undefined,
      };
    } catch (error) {
      console.error('Failed to fetch Google userinfo:', error);
      return null;
    }
  }

  static async getAuthenticatedClient(userId: string, integrationId?: string) {
    try {
      // 1. Get stored tokens (access + refresh) from Supabase
      // If integrationId is provided, get tokens for that specific integration
      const tokens = await SupabaseService.getGoogleTokens(userId, integrationId);

      if (!tokens?.refresh_token) {
        throw new Error("No refresh token found. User needs to re-authenticate.");
      }

      // 2. Attach tokens to oauth2Client
      this.oauth2Client.setCredentials(tokens);

      // 3. Refresh the access token
      const { credentials } = await this.oauth2Client.refreshAccessToken();

      // 4. If Google sent a new refresh_token, prefer it over the old one
      const updatedTokens = {
        refresh_token: credentials.refresh_token || tokens.refresh_token,
      };

      // 5. Save back to Supabase for the specific integration
      await SupabaseService.storeGoogleTokens(userId, updatedTokens, integrationId);

      return this.oauth2Client;
    } catch (error) {
      console.error("getAuthenticatedClient error:", error);
      throw new Error("Failed to authenticate with Google");
    }
  }

  static async revokeToken(accessToken: string): Promise<void> {
    try {
      const response = await fetch(`https://oauth2.googleapis.com/revoke?token=${accessToken}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to revoke token: ${response.statusText}`);
      }

      console.log('✅ Google token revoked successfully');
    } catch (error) {
      console.error('❌ Error revoking Google token:', error);
      throw error;
    }
  }
}
