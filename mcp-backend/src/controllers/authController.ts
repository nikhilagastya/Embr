import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../types';
import { GoogleAuthService } from '../services/googleAuth';
import { SupabaseService } from '../services/supabase';
import jwt from 'jsonwebtoken';

const STATE_SECRET = process.env.STATE_JWT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'dev-secret-change-me';

export class AuthController {
  static async getGoogleAuthUrl(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Authentication required' });
        return;
      }
      // Create a short-lived signed state containing the user id
      const state = jwt.sign({ uid: req.user.id }, STATE_SECRET, { expiresIn: '10m' });
      const baseUrl = GoogleAuthService.getAuthUrl();
      const authUrl = `${baseUrl}&state=${encodeURIComponent(state)}`;
      
      res.json({
        success: true,
        data: {
          authUrl,
          message: 'Visit this URL to authorize Google Workspace access',
          redirectUri: process.env.GOOGLE_REDIRECT_URI,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error generating Google auth URL:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate authorization URL',
        timestamp: new Date().toISOString(),
      });
    }
  }

  static async handleGoogleCallback(req: Request, res: Response): Promise<void> {
    try {
      const { code, state } = req.query;

      if (!code || typeof code !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Authorization code is required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Verify state and extract user id
      if (!state || typeof state !== 'string') {
        res.status(400).json({ success: false, error: 'Missing state' });
        return;
      }
      let userId: string;
      try {
        const payload = jwt.verify(state, STATE_SECRET) as any;
        userId = payload.uid;
      } catch (e) {
        res.status(400).json({ success: false, error: 'Invalid state' });
        return;
      }

      // Exchange code for tokens
      const tokens = await GoogleAuthService.exchangeCodeForTokens(code);

      // Best effort: fetch account identity details (email/name)
      let accountEmail: string | null = null;
      let accountName: string | null = null;
      let externalAccountId: string | null = null;
      if (tokens.access_token) {
        const info = await GoogleAuthService.getUserInfo(tokens.access_token);
        if (info) {
          accountEmail = info.email || null;
          accountName = info.name || null;
          externalAccountId = info.id || null;
        }
      }

      // Store tokens for this user as a new user_integration row
      const integrationId = await SupabaseService.upsertUserIntegration({
        userId,
        providerName: 'google_workspace',
        tokens: {
          access_token: tokens.access_token || undefined,
          refresh_token: tokens.refresh_token || undefined,
          scope: tokens.scope || undefined,
          expiry_date: tokens.expiry_date || undefined,
        },
        accountEmail,
        accountName,
        externalAccountId,
      });

      // Send HTML response that closes the popup window
      const successData = {
        success: true,
        data: {
          message: 'Google Workspace successfully connected',
          scopes: tokens.scope?.split(' ') || [],
          integrationId,
          account: { email: accountEmail, name: accountName },
        },
        timestamp: new Date().toISOString(),
      };

      const htmlResponse = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Authorization Successful</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              height: 100vh;
              margin: 0;
              background: #f5f5f5;
            }
            .container {
              text-align: center;
              background: white;
              padding: 40px;
              border-radius: 12px;
              box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            }
            .success { color: #4285F4; font-size: 48px; margin-bottom: 16px; }
            .message { color: #333; font-size: 18px; margin-bottom: 8px; }
            .sub-message { color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="success">✓</div>
            <div class="message">Google Workspace Connected!</div>
            <div class="sub-message">This window will close automatically...</div>
          </div>
          <script>
            // Send success message to parent window if opened as popup
            if (window.opener) {
              window.opener.postMessage(${JSON.stringify(successData)}, '*');
            }
            // Close window after a brief delay
            setTimeout(() => {
              window.close();
            }, 2000);
          </script>
        </body>
        </html>
      `;

      res.setHeader('Content-Type', 'text/html');
      res.send(htmlResponse);
    } catch (error) {
      console.error('Error handling Google callback:', error);

      const errorData = {
        success: false,
        error: 'Failed to process Google authorization',
        timestamp: new Date().toISOString(),
      };

      const errorHtmlResponse = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Authorization Failed</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              display: flex;
              justify-content: center;
              align-items: center;
              height: 100vh;
              margin: 0;
              background: #f5f5f5;
            }
            .container {
              text-align: center;
              background: white;
              padding: 40px;
              border-radius: 12px;
              box-shadow: 0 4px 12px rgba(0,0,0,0.1);
            }
            .error { color: #EA4335; font-size: 48px; margin-bottom: 16px; }
            .message { color: #333; font-size: 18px; margin-bottom: 8px; }
            .sub-message { color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="error">✗</div>
            <div class="message">Authorization Failed</div>
            <div class="sub-message">This window will close automatically...</div>
          </div>
          <script>
            // Send error message to parent window if opened as popup
            if (window.opener) {
              window.opener.postMessage(${JSON.stringify(errorData)}, '*');
            }
            // Close window after a brief delay
            setTimeout(() => {
              window.close();
            }, 2000);
          </script>
        </body>
        </html>
      `;

      res.status(500);
      res.setHeader('Content-Type', 'text/html');
      res.send(errorHtmlResponse);
    }
  }

  static async getAuthStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'User authentication required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      let googleConnected = false;
      let googleScopes: string[] = [];
      let integrations: any[] = [];

      try {
      
        integrations = await SupabaseService.listUserIntegrations(req.user.id);
        console.log(integrations,'these are the integrations')
        const googleOnes = (integrations || []).filter((i: any) => i.integration_providers?.name === 'google_workspace' && i.is_active);
        if (googleOnes.length > 0) {
          googleConnected = true;
          // Scopes are per integration; union for status
          const scopesSets = googleOnes.map((i: any) => Array.isArray(i.scopes) ? i.scopes : []);
          const unique = new Set<string>();
          scopesSets.forEach((arr: string[]) => arr.forEach((s: string) => unique.add(s)));
          googleScopes = Array.from(unique);
        }
      } catch (error) {
        // ignore; default flags remain
      }

      res.json({
        success: true,
        data: {
          user: req.user 
            ? { id: req.user.id, email: req.user.email }
            : undefined,
          googleWorkspace: {
            connected: googleConnected,
            scopes: googleScopes,
            integrations,
          },
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error getting auth status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get authentication status',
        timestamp: new Date().toISOString(),
      });
    }
  }

  static async revokeGoogleAccess(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'User authentication required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // In a production app, you'd also revoke the token with Google
      // For now, just remove from our database
      await SupabaseService.storeGoogleTokens(req.user.id, {
        access_token: '',
        refresh_token: '',
        scope: '',
        token_type: '',
        expiry_date: 0,
      });

      res.json({
        success: true,
        data: {
          message: 'Google Workspace access revoked',
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Error revoking Google access:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to revoke Google access',
        timestamp: new Date().toISOString(),
      });
    }
  }

  static async syncGoogleTokens(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'User authentication required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const { googleTokens } = req.body;

      if (!googleTokens) {
        res.status(400).json({
          success: false,
          error: 'Google tokens are required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      console.log('📥 Syncing Google tokens for user:', req.user.email);
      console.log('🔑 Token data received:', {
        hasAccessToken: !!googleTokens.access_token,
        hasRefreshToken: !!googleTokens.refresh_token,
        hasProviderToken: !!googleTokens.provider_token,
        expires: googleTokens.expires_at ? new Date(googleTokens.expires_at * 1000).toISOString() : 'unknown'
      });

      // Convert frontend tokens to backend format
      const backendTokens = {
        access_token: googleTokens.provider_token || googleTokens.access_token,
        refresh_token: googleTokens.provider_refresh_token || googleTokens.refresh_token,
        scope: 'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/gmail.readonly',
        token_type: 'Bearer',
        expiry_date: googleTokens.expires_at ? googleTokens.expires_at * 1000 : Date.now() + 3600000,
      };

      // Store tokens for the authenticated user
      await SupabaseService.storeGoogleTokens(req.user.id, backendTokens);

      console.log('✅ Google tokens synced successfully for user:', req.user.email);

      res.json({
        success: true,
        data: {
          message: 'Google tokens synced successfully',
          scopes: backendTokens.scope.split(' '),
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('❌ Error syncing Google tokens:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to sync Google tokens',
        timestamp: new Date().toISOString(),
      });
    }
  }

  static async storeAuthUserAsIntegration(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'User authentication required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const { providerToken, providerRefreshToken, userMetadata } = req.body;

      console.log('💾 Storing authenticated user as integration:', {
        userId: req.user.id,
        email: req.user.email,
        hasProviderToken: !!providerToken,
        hasProviderRefreshToken: !!providerRefreshToken,
      });

      if (!providerRefreshToken) {
        res.status(400).json({
          success: false,
          error: 'Provider refresh token is required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Prepare tokens for storage
      const tokens = {
        access_token: providerToken || '',
        refresh_token: providerRefreshToken,
        scope: 'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/drive.file',
        token_type: 'Bearer',
        expiry_date: Date.now() + 3600000, // 1 hour from now
      };

      // Store as integration using the existing service method
      const integrationId = await SupabaseService.storeGoogleIntegrationFromAuth({
        userId: req.user.id,
        tokens,
        accountEmail: req.user.email || userMetadata?.email,
        accountName: userMetadata?.full_name || userMetadata?.name,
        externalAccountId: userMetadata?.sub || req.user.id,
      });

      console.log('✅ Auth user stored as integration:', integrationId);

      res.json({
        success: true,
        data: {
          message: 'Auth user successfully stored as integration',
          integrationId,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('❌ Error storing auth user as integration:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to store integration',
        timestamp: new Date().toISOString(),
      });
    }
  }

  static async disconnectIntegration(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const { integrationId } = req.params;

      if (!integrationId) {
        res.status(400).json({
          success: false,
          error: 'Integration ID is required',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Disconnect the integration
      await SupabaseService.disconnectIntegration(req.user.id, integrationId);

      console.log(`✅ Integration ${integrationId} disconnected for user ${req.user.id}`);

      res.json({
        success: true,
        data: {
          message: 'Integration disconnected successfully',
          integrationId,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('❌ Error disconnecting integration:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to disconnect integration',
        timestamp: new Date().toISOString(),
      });
    }
  }
}
