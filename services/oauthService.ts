import * as AuthSession from 'expo-auth-session';
import { IntegrationService } from './integrationService';
import { IntegrationProvider } from '../types/database';
import { DirectGoogleAuth } from './directGoogleAuth';
import { Platform } from 'react-native';

export class OAuthService {

  static async initiateOAuth(provider: IntegrationProvider, userId: string, onSuccess?: () => void): Promise<boolean> {
    try {
      console.log('🚀 Initiating OAuth for provider:', provider.name);

      if (provider.name === 'google') {
        return await this.googleOAuth(provider, userId, onSuccess);
      }

      // For other providers, simulate success for now
      console.log('📝 Simulating OAuth for provider:', provider.display_name);
      await this.simulateSuccessfulAuth(provider, userId);
      if (onSuccess) onSuccess();
      return true;

    } catch (error) {
      console.error('OAuth error:', error);
      throw new Error(`Failed to initiate OAuth flow: ${error.message}`);
    }
  }

  private static async googleOAuth(provider: IntegrationProvider, userId: string, onSuccess?: () => void): Promise<boolean> {
    try {
      console.log('🚀 Starting Google Workspace Integration via Direct OAuth...');

      // Use direct Google OAuth (separate from Supabase)
      const authResult = await DirectGoogleAuth.authenticateForIntegration();

      if (!authResult.success || !authResult.tokens || !authResult.profile) {
        throw new Error(authResult.error || 'Direct Google OAuth failed');
      }

      console.log('✅ Direct Google OAuth successful, creating integration...');

      // Create integration record in database
      const integrationCreated = await DirectGoogleAuth.createIntegrationRecord(authResult, userId);

      if (integrationCreated) {
        console.log('✅ Successfully connected Google Workspace!', {
          account: authResult.profile.email,
          name: authResult.profile.name,
          verified: authResult.profile.verified_email
        });

        if (onSuccess) onSuccess();
        return true;
      } else {
        console.error('❌ Failed to save Google integration');
        throw new Error('Failed to save Google integration');
      }

    } catch (error) {
      console.error('❌ Direct Google OAuth error:', error);
      throw new Error(`Failed to connect Google Workspace: ${error.message}`);
    }
  }

  private static async simulateSuccessfulAuth(
    provider: IntegrationProvider,
    userId: string,
    additionalData?: {
      account_email?: string;
      account_name?: string;
      scopes?: string[];
    }
  ): Promise<void> {
    try {
      // Create a mock integration
      const integration = await IntegrationService.createUserIntegration({
        user_id: userId,
        provider_id: provider.id,
        external_account_id: `demo_${Date.now()}`,
        account_email: additionalData?.account_email || `demo@${provider.name}.com`,
        account_name: additionalData?.account_name || 'Demo Account',
        access_token: 'demo_access_token',
        refresh_token: 'demo_refresh_token',
        token_expires_at: new Date(Date.now() + 3600000).toISOString(), // 1 hour
        scopes: additionalData?.scopes || provider.scopes,
        metadata: {
          demo: true,
          connected_at: new Date().toISOString()
        },
        is_active: true,
        last_sync_at: new Date().toISOString()
      });

      if (integration) {
        console.log(`✅ Successfully connected to ${provider.display_name}!`);
      } else {
        console.error('❌ Failed to save integration');
        throw new Error('Failed to save integration');
      }
    } catch (error) {
      console.error('Error simulating auth:', error);
      throw new Error('Failed to create integration');
    }
  }

  static async refreshToken(integrationId: string): Promise<boolean> {
    try {
      // In a real implementation, you would use the refresh token
      // to get a new access token from the provider

      const integration = await IntegrationService.refreshIntegrationToken(integrationId);
      return integration !== null;
    } catch (error) {
      console.error('Token refresh error:', error);
      return false;
    }
  }

  static getOAuthConfig(provider: IntegrationProvider) {
    // This would return the OAuth configuration for expo-auth-session
    return {
      clientId: provider.auth_config.client_id || '',
      scopes: provider.scopes,
      authorizationEndpoint: provider.auth_config.auth_url || '',
      tokenEndpoint: provider.auth_config.token_url || '',
      redirectUri: AuthSession.makeRedirectUri({
        scheme: 'your-app-scheme',
        path: 'oauth-callback'
      })
    };
  }
}