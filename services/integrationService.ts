import { supabase } from '../lib/supabase';
import { IntegrationProvider, UserIntegration, IntegratedData, IntegrationSyncLog } from '../types/database';

export class IntegrationService {

  static async getAvailableProviders(): Promise<IntegrationProvider[]> {
    try {
      const { data, error } = await supabase
        .from('integration_providers')
        .select('*')
        .eq('is_active', true)
        .order('display_name');

      if (error) {
        console.error('Error fetching providers:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Error in getAvailableProviders:', error);
      return [];
    }
  }

  static async getUserIntegrations(userId: string): Promise<UserIntegration[]> {
    try {
      const { data, error } = await supabase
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
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching user integrations:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Error in getUserIntegrations:', error);
      return [];
    }
  }

  static async getIntegrationById(integrationId: string): Promise<UserIntegration | null> {
    try {
      const { data, error } = await supabase
        .from('user_integrations')
        .select(`
          *,
          integration_providers (
            id,
            name,
            display_name,
            icon_url,
            auth_type,
            auth_config,
            scopes
          )
        `)
        .eq('id', integrationId)
        .single();

      if (error) {
        console.error('Error fetching integration:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in getIntegrationById:', error);
      return null;
    }
  }

  static async createUserIntegration(integration: Omit<UserIntegration, 'id' | 'created_at' | 'updated_at'>): Promise<UserIntegration | null> {
    try {
      const { data, error } = await supabase
        .from('user_integrations')
        .insert(integration)
        .select()
        .single();

      if (error) {
        console.error('Error creating user integration:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in createUserIntegration:', error);
      return null;
    }
  }

  static async updateUserIntegration(
    integrationId: string,
    updates: Partial<Omit<UserIntegration, 'id' | 'created_at' | 'updated_at'>>
  ): Promise<UserIntegration | null> {
    try {
      const { data, error } = await supabase
        .from('user_integrations')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', integrationId)
        .select()
        .single();

      if (error) {
        console.error('Error updating user integration:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in updateUserIntegration:', error);
      return null;
    }
  }

  static async deleteUserIntegration(integrationId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_integrations')
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq('id', integrationId);

      if (error) {
        console.error('Error deleting user integration:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error in deleteUserIntegration:', error);
      return false;
    }
  }

  static async refreshIntegrationToken(integrationId: string): Promise<UserIntegration | null> {
    try {
      const integration = await this.getIntegrationById(integrationId);
      if (!integration || !integration.refresh_token) {
        console.error('No refresh token available for integration');
        return null;
      }

      // In a real implementation, you would use the provider's refresh token endpoint
      // For now, we'll just update the last_sync_at timestamp
      return await this.updateUserIntegration(integrationId, {
        last_sync_at: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error in refreshIntegrationToken:', error);
      return null;
    }
  }

  static async getIntegratedData(
    integrationId: string,
    dataType?: string,
    limit: number = 50,
    offset: number = 0
  ): Promise<IntegratedData[]> {
    try {
      let query = supabase
        .from('integrated_data')
        .select('*')
        .eq('user_integration_id', integrationId)
        .order('synced_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (dataType) {
        query = query.eq('data_type', dataType);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching integrated data:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Error in getIntegratedData:', error);
      return [];
    }
  }

  static async syncIntegrationData(integrationId: string, dataType: string): Promise<boolean> {
    try {
      // Create sync log entry
      const syncLog = await this.createSyncLog({
        user_integration_id: integrationId,
        sync_type: dataType,
        status: 'success',
        records_processed: 0,
        metadata: {}
      });

      if (!syncLog) {
        console.error('Failed to create sync log');
        return false;
      }

      // In a real implementation, you would:
      // 1. Get the integration details
      // 2. Use the access token to fetch data from the provider's API
      // 3. Transform and store the data in integrated_data table
      // 4. Update the sync log with results

      // For now, we'll just update the integration's last_sync_at
      await this.updateUserIntegration(integrationId, {
        last_sync_at: new Date().toISOString()
      });

      // Update sync log as completed
      await this.updateSyncLog(syncLog.id, {
        status: 'success',
        completed_at: new Date().toISOString(),
        records_processed: 0
      });

      return true;
    } catch (error) {
      console.error('Error in syncIntegrationData:', error);
      return false;
    }
  }

  static async createSyncLog(log: Omit<IntegrationSyncLog, 'id' | 'started_at'>): Promise<IntegrationSyncLog | null> {
    try {
      const { data, error } = await supabase
        .from('integration_sync_logs')
        .insert(log)
        .select()
        .single();

      if (error) {
        console.error('Error creating sync log:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in createSyncLog:', error);
      return null;
    }
  }

  static async updateSyncLog(
    logId: string,
    updates: Partial<Omit<IntegrationSyncLog, 'id' | 'started_at'>>
  ): Promise<IntegrationSyncLog | null> {
    try {
      const { data, error } = await supabase
        .from('integration_sync_logs')
        .update(updates)
        .eq('id', logId)
        .select()
        .single();

      if (error) {
        console.error('Error updating sync log:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in updateSyncLog:', error);
      return null;
    }
  }

  static async getSyncLogs(integrationId: string, limit: number = 20): Promise<IntegrationSyncLog[]> {
    try {
      const { data, error } = await supabase
        .from('integration_sync_logs')
        .select('*')
        .eq('user_integration_id', integrationId)
        .order('started_at', { ascending: false })
        .limit(limit);

      if (error) {
        console.error('Error fetching sync logs:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Error in getSyncLogs:', error);
      return [];
    }
  }

  static async getProviderByName(providerName: string): Promise<IntegrationProvider | null> {
    try {
      const { data, error } = await supabase
        .from('integration_providers')
        .select('*')
        .eq('name', providerName)
        .eq('is_active', true)
        .single();

      if (error) {
        console.error('Error fetching provider by name:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in getProviderByName:', error);
      return null;
    }
  }

  static async searchIntegratedData(
    userId: string,
    searchTerm: string,
    dataTypes?: string[],
    limit: number = 50
  ): Promise<IntegratedData[]> {
    try {
      let query = supabase
        .from('integrated_data')
        .select(`
          *,
          user_integrations!inner (
            user_id,
            integration_providers (
              display_name,
              icon_url
            )
          )
        `)
        .eq('user_integrations.user_id', userId)
        .or(`title.ilike.%${searchTerm}%,content.ilike.%${searchTerm}%`)
        .order('synced_at', { ascending: false })
        .limit(limit);

      if (dataTypes && dataTypes.length > 0) {
        query = query.in('data_type', dataTypes);
      }

      const { data, error } = await query;

      if (error) {
        console.error('Error searching integrated data:', error);
        return [];
      }

      return data || [];
    } catch (error) {
      console.error('Error in searchIntegratedData:', error);
      return [];
    }
  }
}