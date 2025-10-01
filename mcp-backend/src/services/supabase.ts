import { createClient } from '@supabase/supabase-js';
import { GoogleAuthService } from './googleAuth';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR1enRraXhuY3libHRzaXdhamlmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ2NDkzNzIsImV4cCI6MjA3MDIyNTM3Mn0.5DTdKQEk7B8I1C4HmAlq4OW2bCjivOenYleKdgdkyH8';

// For user token verification, we need the anon key, not service role
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
  },
});

// Create a separate admin client with service role key for admin operations
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
  },
});

export class SupabaseService {
  static async verifyToken(token: string) {
    try {
      const { data: { user }, error } = await supabase.auth.getUser(token);
      
      if (error || !user) {
        throw new Error('Invalid token');
      }

      return {
        id: user.id,
        email: user.email!,
        metadata: user.user_metadata,
      };
    } catch (error) {
      throw new Error('Token verification failed');
    }
  }

  static async storeGoogleTokens(userId: string, tokens: any, integrationId?: string) {
    console.log('💾 Storing Google tokens in user_integrations for user:', userId, integrationId ? `integration: ${integrationId}` : '');

    // Ensure provider exists
    const provider = await this.ensureProvider({
      name: 'google_workspace',
      display_name: 'Google Workspace',
      description: 'Google Workspace (Gmail, Calendar, Drive)',
      auth_type: 'oauth2',
      icon_url: 'https://www.gstatic.com/images/branding/product/1x/googleg_32dp.png',
      scopes: [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/drive',
        'https://www.googleapis.com/auth/drive.file',
      ],
    });

    const tokenExpiresAt = tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : null;

    // If integrationId is provided, update that specific integration
    if (integrationId) {
      const { data, error } = await supabaseAdmin
        .from('user_integrations')
        .update({
          access_token: tokens.access_token || null,
          refresh_token: tokens.refresh_token || null,
          token_expires_at: tokenExpiresAt,
          updated_at: new Date().toISOString(),
        })
        .eq('id', integrationId)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating Google tokens for integration:', error);
        throw error;
      }

      console.log('✅ Google tokens updated for integration:', data?.id);
      return;
    }

    // Otherwise, create a new integration entry (original behavior)
    const { data, error } = await supabaseAdmin
      .from('user_integrations')
      .insert({
        user_id: userId,
        provider_id: provider.id,
        access_token: tokens.access_token || null,
        refresh_token: tokens.refresh_token || null,
        token_expires_at: tokenExpiresAt,
        scopes: provider.scopes as any,
        is_active: true,
        metadata: {},
      })
      .select()
      .single();

    if (error) {
      console.error('❌ Error storing Google tokens to user_integrations:', error);
      throw error;
    }

    console.log('✅ Google tokens stored in user_integrations:', data?.id);
  }

  static async getGoogleTokens(userId: string, integrationId?: string) {
    console.log('🔍 Retrieving Google tokens from user_integrations for user:', userId, integrationId ? `integration: ${integrationId}` : '');

    // Find provider id
    const { data: provider, error: providerError } = await supabaseAdmin
      .from('integration_providers')
      .select('id, name')
      .eq('name', 'google_workspace')
      .single();
    if (providerError || !provider) {
      throw new Error('Google provider not found');
    }

    // Build query
    let query = supabaseAdmin
      .from('user_integrations')
      .select('id, access_token, refresh_token, token_expires_at, scopes, metadata, account_email')
      .eq('user_id', userId)
      .eq('provider_id', provider.id)
      .eq('is_active', true);

    // If specific integration ID is provided, fetch that one
    if (integrationId) {
      query = query.eq('id', integrationId);
    } else {
      // Otherwise, fetch the latest active integration
      query = query.order('updated_at', { ascending: false }).limit(1);
    }

    const { data, error } = await query.single();

    if (error || !data) {
      console.error('❌ Error retrieving Google tokens:', error);
      throw new Error('No Google tokens found for user');
    }

    console.log('✅ Google tokens retrieved for integration:', data.id, 'email:', data.account_email);

    // Convert to the format expected by Google Auth tools
    return {
      refresh_token: data.refresh_token || undefined,
      access_token: data.access_token || undefined,
      scope: Array.isArray(data.scopes) ? (data.scopes as string[]).join(' ') : undefined,
      token_type: 'Bearer',
      expiry_date: data.token_expires_at ? new Date(data.token_expires_at).getTime() : undefined,
    } as any;
  }

  static async ensureProvider(opts: {
    name: string;
    display_name: string;
    description?: string;
    auth_type: 'oauth2' | 'api_key' | 'bearer_token';
    icon_url?: string;
    scopes?: string[];
  }): Promise<{ id: string; name: string; scopes: string[] } > {
    // Try to fetch existing
    const { data: existing } = await supabase
      .from('integration_providers')
      .select('id,name,scopes')
      .eq('name', opts.name)
      .maybeSingle();

    if (existing) return { id: (existing as any).id, name: existing.name as any, scopes: (existing as any).scopes || [] };

    const { data, error } = await supabaseAdmin
      .from('integration_providers')
      .insert({
        name: opts.name,
        display_name: opts.display_name,
        description: opts.description || null,
        icon_url: opts.icon_url || null,
        auth_type: opts.auth_type,
        auth_config: {},
        scopes: opts.scopes || [],
        is_active: true,
      })
      .select('id,name,scopes')
      .single();
    if (error) throw error;
    return { id: (data as any).id, name: (data as any).name, scopes: (data as any).scopes || [] };
  }

  static async upsertUserIntegration(params: {
    userId: string;
    providerName: string;
    tokens: { access_token?: string; refresh_token?: string; expiry_date?: number; scope?: string };
    accountEmail?: string | null;
    accountName?: string | null;
    externalAccountId?: string | null;
  }): Promise<string> {
    const provider = await this.ensureProvider({
      name: params.providerName,
      display_name: 'Google Workspace',
      description: 'Google Workspace (Gmail, Calendar, Drive)',
      auth_type: 'oauth2',
      icon_url: 'https://www.gstatic.com/images/branding/product/1x/googleg_32dp.png',
      scopes: params.tokens.scope ? params.tokens.scope.split(' ') : [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/drive',
        'https://www.googleapis.com/auth/drive.file',
      ],
    });

    const tokenExpiresAt = params.tokens.expiry_date ? new Date(params.tokens.expiry_date).toISOString() : null;
    const newScopes = params.tokens.scope ? params.tokens.scope.split(' ') : provider.scopes;

    // Check if integration already exists for this user and external account
    if (params.externalAccountId) {
      const { data: existing } = await supabaseAdmin
        .from('user_integrations')
        .select('id')
        .eq('user_id', params.userId)
        .eq('provider_id', provider.id)
        .eq('external_account_id', params.externalAccountId)
        .maybeSingle();

      if (existing) {
        // Update existing integration with new tokens and scopes
        console.log(`🔄 Updating existing integration ${existing.id} with new tokens and scopes`);
        const { error: updateError } = await supabaseAdmin
          .from('user_integrations')
          .update({
            access_token: params.tokens.access_token || null,
            refresh_token: params.tokens.refresh_token || null,
            token_expires_at: tokenExpiresAt,
            scopes: newScopes as any,
            account_email: params.accountEmail || null,
            account_name: params.accountName || null,
            is_active: true,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existing.id);

        if (updateError) throw updateError;
        return existing.id;
      }
    }

    // Insert new integration if no existing one found
    console.log('➕ Creating new integration');
    const { data, error } = await supabaseAdmin
      .from('user_integrations')
      .insert({
        user_id: params.userId,
        provider_id: provider.id,
        access_token: params.tokens.access_token || null,
        refresh_token: params.tokens.refresh_token || null,
        token_expires_at: tokenExpiresAt,
        scopes: newScopes as any,
        account_email: params.accountEmail || null,
        account_name: params.accountName || null,
        external_account_id: params.externalAccountId || null,
        is_active: true,
        metadata: {},
      })
      .select('id')
      .single();

    if (error) throw error;
    return (data as any).id as string;
  }

  static async listUserIntegrations(userId: string) {
    console.log(userId,'userid')
    const { data, error } = await supabaseAdmin
      .from('user_integrations')
      .select(`
        *,
        integration_providers (
          id,
          name,
          display_name,
          icon_url
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
   console.log(data,'dataaa')
    return data;
  }

  static async disconnectIntegration(userId: string, integrationId: string): Promise<void> {
    console.log(`🔌 Disconnecting integration ${integrationId} for user ${userId}`);

    // Verify the integration belongs to the user
    const { data: integration, error: fetchError } = await supabaseAdmin
      .from('user_integrations')
      .select('id, account_email, access_token')
      .eq('id', integrationId)
      .eq('user_id', userId)
      .single();

    if (fetchError || !integration) {
      throw new Error('Integration not found or does not belong to user');
    }

    // Optional: Revoke tokens with Google before deleting (best practice)
    if (integration.access_token) {
      try {
        await GoogleAuthService.revokeToken(integration.access_token);
        console.log(`✅ Revoked Google tokens for ${integration.account_email}`);
      } catch (error) {
        console.warn(`⚠️ Could not revoke tokens:`, error);
        // Continue with deletion even if revocation fails
      }
    }

    // Mark integration as inactive or delete it
    const { error: deleteError } = await supabaseAdmin
      .from('user_integrations')
      .update({
        is_active: false,
        access_token: null,
        refresh_token: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', integrationId);

    if (deleteError) throw deleteError;
    console.log(`✅ Integration ${integrationId} disconnected successfully`);
  }

  static async storeGoogleIntegrationFromAuth(params: {
    userId: string;
    tokens: any;
    accountEmail?: string;
    accountName?: string;
    externalAccountId?: string;
  }): Promise<string> {
    console.log('💾 Storing Google integration from auth:', params.accountEmail);

    // Ensure provider exists
    const provider = await this.ensureProvider({
      name: 'google_workspace',
      display_name: 'Google Workspace',
      auth_type: 'oauth2',
      icon_url: 'https://www.google.com/favicon.ico',
      scopes: [
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/calendar',
        'https://www.googleapis.com/auth/calendar.events',
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/drive',
        'https://www.googleapis.com/auth/drive.file',
      ],
    });

    const tokenExpiresAt = params.tokens.expiry_date ? new Date(params.tokens.expiry_date).toISOString() : null;

    // Check if integration already exists for this email
    const { data: existing } = await supabaseAdmin
      .from('user_integrations')
      .select('id')
      .eq('user_id', params.userId)
      .eq('provider_id', provider.id)
      .eq('account_email', params.accountEmail)
      .single();

    if (existing) {
      console.log('✅ Integration already exists for this auth user:', existing.id);
      return existing.id;
    }

    // Create new integration
    const { data, error } = await supabaseAdmin
      .from('user_integrations')
      .insert({
        user_id: params.userId,
        provider_id: provider.id,
        access_token: params.tokens.access_token || null,
        refresh_token: params.tokens.refresh_token || null,
        token_expires_at: tokenExpiresAt,
        scopes: provider.scopes as any,
        is_active: true,
        account_email: params.accountEmail || null,
        account_name: params.accountName || null,
        external_account_id: params.externalAccountId || null,
        metadata: {},
      })
      .select()
      .single();

    if (error) {
      console.error('❌ Error storing Google integration from auth:', error);
      throw error;
    }

    console.log('✅ Google integration stored from auth:', data?.id);
    return (data as any).id as string;
  }
}
