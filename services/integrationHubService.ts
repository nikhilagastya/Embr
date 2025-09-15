import { supabase } from '../lib/supabase';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

WebBrowser.maybeCompleteAuthSession();

export interface IntegrationProvider {
  id: string;
  name: string;
  display_name: string;
  description: string;
  icon_url: string;
  capabilities: string[];
  oauth_config: {
    client_id_env: string;
    client_secret_env: string;
    scope: string;
    auth_url: string;
    token_url: string;
  };
}

export interface UserIntegration {
  id: string;
  provider_name: string;
  provider_display_name: string;
  account_email: string;
  account_name: string;
  account_avatar: string;
  is_primary: boolean;
  is_active: boolean;
  sync_status: string;
  capabilities: string[];
  last_sync_at: string;
}

export interface UnifiedDataItem {
  id: string;
  source_type: string;
  source_data: any;
  provider_name: string;
  account_email: string;
  relevance?: number;
}

export class IntegrationHubService {
  /**
   * Get all available integration providers
   */
  static async getAvailableProviders(): Promise<IntegrationProvider[]> {
    try {
      const { data, error } = await supabase
        .from('integration_providers')
        .select('*')
        .eq('is_active', true)
        .order('display_name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching providers:', error);
      throw error;
    }
  }

  /**
   * Get user's connected integrations
   */
  static async getUserIntegrations(): Promise<UserIntegration[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const { data, error } = await supabase
        .rpc('get_user_integrations', { p_user_id: user.id });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching user integrations:', error);
      throw error;
    }
  }

  /**
   * Connect a new provider account
   */
  static async connectProvider(providerName: string, forceReauth: boolean = false): Promise<void> {
    try {
      // Get provider configuration
      const { data: provider, error: providerError } = await supabase
        .from('integration_providers')
        .select('*')
        .eq('name', providerName)
        .single();

      if (providerError || !provider) {
        throw new Error(`Provider ${providerName} not found`);
      }

      const clientId = this.getEnvironmentVariable(provider.oauth_config.client_id_env);
      if (!clientId) {
        throw new Error(`Client ID not configured for ${providerName}. Please check your environment variables.`);
      }

      // Create OAuth request with enhanced configuration
      const redirectUri = AuthSession.makeRedirectUri({ useProxy: true });
      const authRequestConfig = {
        clientId,
        scopes: provider.oauth_config.scope.split(' '),
        redirectUri,
        responseType: AuthSession.ResponseType.Code,
        additionalParameters: {},
      };

      // Handle provider-specific configurations
      if (providerName === 'google') {
        authRequestConfig.additionalParameters = {
          access_type: 'offline',
          prompt: forceReauth ? 'consent select_account' : 'consent',
          include_granted_scopes: 'true',
        };
      } else if (providerName === 'microsoft') {
        authRequestConfig.additionalParameters = {
          prompt: forceReauth ? 'consent select_account' : 'consent',
        };
      } else if (providerName === 'linkedin') {
        authRequestConfig.additionalParameters = {
          state: `linkedin_${Date.now()}`,
        };
      } else if (providerName === 'github') {
        authRequestConfig.additionalParameters = {
          allow_signup: 'true',
        };
      }

      const authRequest = new AuthSession.AuthRequest(authRequestConfig);

      const discovery = {
        authorizationEndpoint: provider.oauth_config.auth_url,
        tokenEndpoint: provider.oauth_config.token_url,
      };

      console.log('Starting OAuth flow for:', providerName);
      const result = await authRequest.promptAsync(discovery);

      if (result.type === 'success') {
        console.log('OAuth success, processing callback...');
        await this.handleOAuthCallback(provider, result.params.code!, redirectUri);
        console.log('Integration connected successfully');
      } else if (result.type === 'cancel') {
        throw new Error('Authentication was cancelled by user');
      } else {
        console.error('OAuth result:', result);
        throw new Error(`Authentication failed: ${result.type}`);
      }
    } catch (error) {
      console.error('Error connecting provider:', error);
      throw error;
    }
  }

  /**
   * Handle OAuth callback and store tokens
   */
  private static async handleOAuthCallback(
    provider: IntegrationProvider,
    authCode: string,
    redirectUri: string
  ): Promise<void> {
    try {
      const clientSecret = this.getEnvironmentVariable(provider.oauth_config.client_secret_env);
      if (!clientSecret) {
        throw new Error(`Client secret not configured for ${provider.name}`);
      }

      // Exchange auth code for tokens
      const tokenRequestBody = new URLSearchParams({
        client_id: this.getEnvironmentVariable(provider.oauth_config.client_id_env),
        client_secret: clientSecret,
        code: authCode,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
      });

      console.log('Exchanging auth code for tokens...');
      const tokenResponse = await fetch(provider.oauth_config.token_url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
        },
        body: tokenRequestBody,
      });

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        console.error('Token exchange failed:', errorText);
        throw new Error(`Failed to exchange auth code for tokens: ${tokenResponse.status} ${errorText}`);
      }

      const tokens = await tokenResponse.json();
      console.log('Tokens received, fetching user info...');

      // Get user info from provider
      const userInfo = await this.getUserInfoFromProvider(provider.name, tokens.access_token);
      console.log('User info retrieved:', { id: userInfo.id, email: userInfo.email, name: userInfo.name });

      // Check if this account is already connected
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const { data: existingIntegration } = await supabase
        .from('user_integrations')
        .select('id')
        .eq('user_id', user.id)
        .eq('provider_id', provider.id)
        .eq('account_id', userInfo.id)
        .single();

      if (existingIntegration) {
        // Update existing integration with new tokens
        console.log('Updating existing integration...');
        await this.updateIntegrationTokens(existingIntegration.id, tokens);
      } else {
        // Store new integration in database
        console.log('Creating new integration...');
        await this.storeIntegration(provider, tokens, userInfo);
      }

      // Start initial sync
      await this.triggerInitialSync(provider.name, userInfo.id);
    } catch (error) {
      console.error('Error handling OAuth callback:', error);
      throw error;
    }
  }

  /**
   * Get user info from OAuth provider
   */
  private static async getUserInfoFromProvider(providerName: string, accessToken: string): Promise<any> {
    let userInfoUrl = '';
    let headers: Record<string, string> = {
      'Authorization': `Bearer ${accessToken}`,
    };

    switch (providerName) {
      case 'google':
        userInfoUrl = 'https://www.googleapis.com/oauth2/v2/userinfo';
        break;
      case 'microsoft':
        userInfoUrl = 'https://graph.microsoft.com/v1.0/me';
        break;
      case 'linkedin':
        userInfoUrl = 'https://api.linkedin.com/v2/people/~:(id,firstName,lastName,emailAddress,profilePicture)';
        headers['X-Restli-Protocol-Version'] = '2.0.0';
        break;
      case 'github':
        userInfoUrl = 'https://api.github.com/user';
        break;
      case 'dropbox':
        userInfoUrl = 'https://api.dropboxapi.com/2/users/get_current_account';
        headers['Content-Type'] = 'application/json';
        break;
      case 'slack':
        userInfoUrl = 'https://slack.com/api/users.identity';
        break;
      default:
        throw new Error(`Unsupported provider: ${providerName}`);
    }

    const response = await fetch(userInfoUrl, { headers });
    if (!response.ok) {
      throw new Error('Failed to get user info from provider');
    }

    return await response.json();
  }

  /**
   * Update integration tokens
   */
  private static async updateIntegrationTokens(integrationId: string, tokens: any): Promise<void> {
    try {
      const { error } = await supabase
        .from('user_integrations')
        .update({
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          token_expires_at: tokens.expires_in
            ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
            : null,
          is_active: true,
          sync_status: 'success',
          last_sync_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', integrationId);

      if (error) throw error;
    } catch (error) {
      console.error('Error updating integration tokens:', error);
      throw error;
    }
  }

  /**
   * Store integration in database
   */
  private static async storeIntegration(
    provider: IntegrationProvider,
    tokens: any,
    userInfo: any
  ): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      // Normalize user info based on provider
      const normalizedUserInfo = this.normalizeUserInfo(provider.name, userInfo);

      // Check if this is the first integration for this provider
      const { data: existingIntegrations } = await supabase
        .from('user_integrations')
        .select('id')
        .eq('user_id', user.id)
        .eq('provider_id', provider.id);

      const isPrimary = !existingIntegrations || existingIntegrations.length === 0;

      // Store integration
      const { error } = await supabase
        .from('user_integrations')
        .insert({
          user_id: user.id,
          provider_id: provider.id,
          account_id: normalizedUserInfo.id,
          account_email: normalizedUserInfo.email,
          account_name: normalizedUserInfo.name,
          account_avatar: normalizedUserInfo.avatar,
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          token_expires_at: tokens.expires_in
            ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
            : null,
          scope: provider.oauth_config.scope,
          is_primary: isPrimary,
          is_active: true,
          sync_enabled: true,
        });

      if (error) throw error;

      // Store capabilities
      for (const capability of provider.capabilities) {
        await supabase
          .from('integration_capabilities')
          .insert({
            integration_id: user.id, // This will be updated with the actual integration ID
            capability,
            is_enabled: true,
          });
      }
    } catch (error) {
      console.error('Error storing integration:', error);
      throw error;
    }
  }

  /**
   * Normalize user info from different providers
   */
  private static normalizeUserInfo(providerName: string, userInfo: any): any {
    switch (providerName) {
      case 'google':
        return {
          id: userInfo.id,
          email: userInfo.email,
          name: userInfo.name,
          avatar: userInfo.picture,
        };
      case 'microsoft':
        return {
          id: userInfo.id,
          email: userInfo.mail || userInfo.userPrincipalName,
          name: userInfo.displayName,
          avatar: null, // Microsoft Graph doesn't provide avatar in basic profile
        };
      case 'linkedin':
        return {
          id: userInfo.id,
          email: userInfo.emailAddress,
          name: `${userInfo.firstName?.localized?.en_US || ''} ${userInfo.lastName?.localized?.en_US || ''}`.trim(),
          avatar: userInfo.profilePicture?.['displayImage~']?.elements?.[0]?.identifiers?.[0]?.identifier,
        };
      case 'github':
        return {
          id: userInfo.id.toString(),
          email: userInfo.email,
          name: userInfo.name || userInfo.login,
          avatar: userInfo.avatar_url,
        };
      case 'dropbox':
        return {
          id: userInfo.account_id,
          email: userInfo.email,
          name: userInfo.name?.display_name,
          avatar: null,
        };
      case 'slack':
        return {
          id: userInfo.user?.id,
          email: userInfo.user?.email,
          name: userInfo.user?.name,
          avatar: userInfo.user?.image_72,
        };
      default:
        return userInfo;
    }
  }

  /**
   * Disconnect an integration
   */
  static async disconnectIntegration(integrationId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('user_integrations')
        .delete()
        .eq('id', integrationId);

      if (error) throw error;
    } catch (error) {
      console.error('Error disconnecting integration:', error);
      throw error;
    }
  }

  /**
   * Update sync settings for an integration
   */
  static async updateSyncSettings(
    integrationId: string,
    settings: { sync_enabled?: boolean; sync_frequency?: number }
  ): Promise<void> {
    try {
      const { error } = await supabase
        .from('user_integrations')
        .update({
          ...settings,
          updated_at: new Date().toISOString(),
        })
        .eq('id', integrationId);

      if (error) throw error;
    } catch (error) {
      console.error('Error updating sync settings:', error);
      throw error;
    }
  }

  /**
   * Search across all integrated data
   */
  static async searchUnifiedData(
    query: string,
    sourceTypes?: string[],
    limit: number = 50
  ): Promise<UnifiedDataItem[]> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const { data, error } = await supabase
        .rpc('search_unified_data', {
          p_user_id: user.id,
          p_query: query,
          p_source_types: sourceTypes,
          p_limit: limit,
        });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error searching unified data:', error);
      throw error;
    }
  }

  /**
   * Get data from a specific integration
   */
  static async getIntegrationData(
    integrationId: string,
    dataType: string,
    limit: number = 100
  ): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from('unified_data_sources')
        .select('*')
        .eq('integration_id', integrationId)
        .eq('source_type', dataType)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error getting integration data:', error);
      throw error;
    }
  }

  /**
   * Trigger manual sync for an integration
   */
  static async triggerSync(integrationId: string): Promise<void> {
    try {
      // This will be implemented with background sync service
      console.log('Triggering sync for integration:', integrationId);

      // Update sync status
      await supabase
        .from('user_integrations')
        .update({
          sync_status: 'syncing',
          updated_at: new Date().toISOString(),
        })
        .eq('id', integrationId);

      // Call backend sync service
      // await fetch(`${process.env.EXPO_PUBLIC_MCP_BASE_URL}/integrations/sync`, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({ integration_id: integrationId }),
      // });
    } catch (error) {
      console.error('Error triggering sync:', error);
      throw error;
    }
  }

  /**
   * Get environment variable (placeholder - implement based on your setup)
   */
  private static getEnvironmentVariable(envVarName: string): string {
    // This should be implemented to securely get environment variables
    // For now, return placeholder
    const envMap: Record<string, string> = {
      'EXPO_PUBLIC_GOOGLE_CLIENT_ID': process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '',
      'GOOGLE_CLIENT_SECRET': process.env.GOOGLE_CLIENT_SECRET || '',
      'EXPO_PUBLIC_MICROSOFT_CLIENT_ID': process.env.EXPO_PUBLIC_MICROSOFT_CLIENT_ID || '',
      'MICROSOFT_CLIENT_SECRET': process.env.MICROSOFT_CLIENT_SECRET || '',
      'EXPO_PUBLIC_LINKEDIN_CLIENT_ID': process.env.EXPO_PUBLIC_LINKEDIN_CLIENT_ID || '',
      'LINKEDIN_CLIENT_SECRET': process.env.LINKEDIN_CLIENT_SECRET || '',
      'EXPO_PUBLIC_GITHUB_CLIENT_ID': process.env.EXPO_PUBLIC_GITHUB_CLIENT_ID || '',
      'GITHUB_CLIENT_SECRET': process.env.GITHUB_CLIENT_SECRET || '',
      'EXPO_PUBLIC_DROPBOX_CLIENT_ID': process.env.EXPO_PUBLIC_DROPBOX_CLIENT_ID || '',
      'DROPBOX_CLIENT_SECRET': process.env.DROPBOX_CLIENT_SECRET || '',
      'EXPO_PUBLIC_SLACK_CLIENT_ID': process.env.EXPO_PUBLIC_SLACK_CLIENT_ID || '',
      'SLACK_CLIENT_SECRET': process.env.SLACK_CLIENT_SECRET || '',
    };

    return envMap[envVarName] || '';
  }

  /**
   * Trigger initial sync after connecting
   */
  private static async triggerInitialSync(providerName: string, accountId: string): Promise<void> {
    try {
      // This will trigger background sync
      console.log('Triggering initial sync for:', providerName, accountId);
    } catch (error) {
      console.error('Error triggering initial sync:', error);
    }
  }

  /**
   * Get sync statistics
   */
  static async getSyncStats(integrationId: string): Promise<any> {
    try {
      const { data, error } = await supabase
        .from('integration_sync_logs')
        .select('*')
        .eq('integration_id', integrationId)
        .order('started_at', { ascending: false })
        .limit(10);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error getting sync stats:', error);
      throw error;
    }
  }
}