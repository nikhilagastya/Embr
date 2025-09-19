import { supabase } from '../lib/supabase';

export class MainAccountIntegrationService {

  /**
   * Add or update the main account as an integration when user signs in with Google
   */
  static async addMainAccountIntegration(userId: string): Promise<boolean> {
    try {
      console.log('🔐 Adding main account to user_integrations for user:', userId);

      // Get the current session to extract provider tokens
      const { data: sessionData } = await supabase.auth.getSession();

      if (!sessionData.session) {
        console.log('❌ No active session found');
        return false;
      }

      const session = sessionData.session;

      // Check if this is a Google OAuth session
      if (!session.provider_token || !session.user?.app_metadata?.provider || session.user.app_metadata.provider !== 'google') {
        console.log('❌ Not a Google OAuth session or no provider token');
        return false;
      }

      // Get user profile from Google to get proper account details
      let googleProfile = null;
      try {
        const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: {
            'Authorization': `Bearer ${session.provider_token}`,
          },
        });

        if (profileResponse.ok) {
          googleProfile = await profileResponse.json();
          console.log('👤 Retrieved Google profile for main account:', googleProfile.email);
        }
      } catch (error) {
        console.error('❌ Failed to fetch Google profile:', error);
      }

      // Get the Google provider from integration_providers
      const { data: googleProvider, error: providerError } = await supabase
        .from('integration_providers')
        .select('*')
        .eq('name', 'google')
        .single();

      if (providerError || !googleProvider) {
        console.error('❌ Google provider not found:', providerError);
        return false;
      }

      // Prepare main account integration data
      const email = googleProfile?.email || session.user.email || 'main-account@unknown.com';
      const name = googleProfile?.name || session.user.user_metadata?.full_name || session.user.user_metadata?.name || 'Main Account';

      const mainAccountData = {
        user_id: userId,
        provider_id: googleProvider.id,
        external_account_id: googleProfile?.id || session.user.id,
        account_email: email,
        account_name: name,
        access_token: session.provider_token,
        refresh_token: session.provider_refresh_token || null,
        token_expires_at: session.expires_at ? new Date(session.expires_at * 1000).toISOString() : null,
        scopes: googleProvider.scopes || [],
        metadata: {
          account_type: 'main',
          connected_via: 'supabase_oauth_main',
          connected_at: new Date().toISOString(),
          google_user_id: googleProfile?.id,
          picture: googleProfile?.picture || session.user.user_metadata?.avatar_url,
          verified_email: googleProfile?.verified_email || true,
          is_main_account: true,
          supabase_user_id: session.user.id
        },
        is_active: true,
        last_sync_at: new Date().toISOString()
      };

      // Check if main account integration already exists
      const { data: existingIntegration, error: checkError } = await supabase
        .from('user_integrations')
        .select('*')
        .eq('user_id', userId)
        .eq('provider_id', googleProvider.id)
        .eq('external_account_id', mainAccountData.external_account_id)
        .single();

      if (checkError && checkError.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('❌ Error checking existing integration:', checkError);
        return false;
      }

      let result;
      if (existingIntegration) {
        // Update existing main account integration
        console.log('🔄 Updating existing main account integration');
        const { data, error } = await supabase
          .from('user_integrations')
          .update({
            access_token: mainAccountData.access_token,
            refresh_token: mainAccountData.refresh_token,
            token_expires_at: mainAccountData.token_expires_at,
            account_name: mainAccountData.account_name,
            metadata: mainAccountData.metadata,
            last_sync_at: mainAccountData.last_sync_at,
            is_active: true
          })
          .eq('id', existingIntegration.id)
          .select()
          .single();

        result = { data, error };
      } else {
        // Create new main account integration
        console.log('➕ Creating new main account integration');
        const { data, error } = await supabase
          .from('user_integrations')
          .insert(mainAccountData)
          .select()
          .single();

        result = { data, error };
      }

      if (result.error) {
        console.error('❌ Failed to save main account integration:', result.error);
        return false;
      }

      console.log('✅ Main account integration saved successfully:', {
        id: result.data.id,
        email: result.data.account_email,
        name: result.data.account_name,
        type: 'main'
      });

      // Also update the user profile to mark that they have Google integration
      await this.updateUserProfile(userId, {
        has_google_integration: true,
        main_account_email: email,
        main_account_name: name
      });

      return true;

    } catch (error) {
      console.error('❌ Error adding main account integration:', error);
      return false;
    }
  }

  /**
   * Update user profile with integration info
   */
  private static async updateUserProfile(userId: string, updates: any): Promise<void> {
    try {
      const { error } = await supabase
        .from('profiles')
        .upsert({
          id: userId,
          ...updates,
          updated_at: new Date().toISOString()
        });

      if (error) {
        console.error('❌ Failed to update user profile:', error);
      } else {
        console.log('✅ User profile updated with integration info');
      }
    } catch (error) {
      console.error('❌ Error updating user profile:', error);
    }
  }

  /**
   * Check if user has main account integration
   */
  static async hasMainAccountIntegration(userId: string): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('user_integrations')
        .select('id')
        .eq('user_id', userId)
        .eq('metadata->account_type', 'main')
        .eq('is_active', true)
        .single();

      return !error && !!data;
    } catch (error) {
      return false;
    }
  }

  /**
   * Refresh main account tokens from current session
   */
  static async refreshMainAccountTokens(userId: string): Promise<boolean> {
    try {
      console.log('🔄 Refreshing main account tokens for user:', userId);

      const { data: sessionData } = await supabase.auth.getSession();

      if (!sessionData.session?.provider_token) {
        console.log('❌ No provider token in current session');
        return false;
      }

      // Find the main account integration
      const { data: mainIntegration, error } = await supabase
        .from('user_integrations')
        .select('*')
        .eq('user_id', userId)
        .eq('metadata->account_type', 'main')
        .eq('is_active', true)
        .single();

      if (error || !mainIntegration) {
        console.log('❌ Main account integration not found, creating it...');
        return await this.addMainAccountIntegration(userId);
      }

      // Update tokens
      const { error: updateError } = await supabase
        .from('user_integrations')
        .update({
          access_token: sessionData.session.provider_token,
          refresh_token: sessionData.session.provider_refresh_token || mainIntegration.refresh_token,
          token_expires_at: sessionData.session.expires_at
            ? new Date(sessionData.session.expires_at * 1000).toISOString()
            : mainIntegration.token_expires_at,
          last_sync_at: new Date().toISOString()
        })
        .eq('id', mainIntegration.id);

      if (updateError) {
        console.error('❌ Failed to update main account tokens:', updateError);
        return false;
      }

      console.log('✅ Main account tokens refreshed successfully');
      return true;

    } catch (error) {
      console.error('❌ Error refreshing main account tokens:', error);
      return false;
    }
  }

  /**
   * Auto-add main account integration when user signs in with Google OAuth
   */
  static async handleUserSignIn(userId: string): Promise<void> {
    try {
      console.log('🔐 Handling user sign-in for Google integration');

      // Check if user already has main account integration
      const hasMainAccount = await this.hasMainAccountIntegration(userId);

      if (!hasMainAccount) {
        console.log('➕ User does not have main account integration, adding it...');
        await this.addMainAccountIntegration(userId);
      } else {
        console.log('🔄 User has main account integration, refreshing tokens...');
        await this.refreshMainAccountTokens(userId);
      }

    } catch (error) {
      console.error('❌ Error handling user sign-in:', error);
    }
  }
}