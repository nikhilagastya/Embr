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
      console.log(`🔄 Starting sync for integration ${integrationId}, data type: ${dataType}`);

      // Get integration details to determine provider
      const integration = await this.getIntegrationById(integrationId);
      if (!integration) {
        console.error('Integration not found');
        return false;
      }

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

      let syncResult = false;
      let recordsProcessed = 0;
      let errorMessage = '';

      try {
        // Check provider type and call appropriate sync service
        if (integration.integration_providers?.name === 'google') {
          console.log('🔵 Syncing Google Workspace data...');

          // Import GoogleWorkspaceService
          const { GoogleWorkspaceService } = require('./googleWorkspaceService');

          if (dataType === 'all') {
            // Sync all Google data types
            const result = await GoogleWorkspaceService.syncAllData(integrationId);
            syncResult = result.success;

            if (result.success) {
              // Count total records processed
              const { emails, driveFiles, calendarEvents } = result.results;
              recordsProcessed =
                (emails?.data?.messages?.length || 0) +
                (driveFiles?.data?.files?.length || 0) +
                (calendarEvents?.data?.items?.length || 0);

              console.log(`✅ Google sync completed. Processed ${recordsProcessed} records`);
            } else {
              errorMessage = result.error || 'Google sync failed';
              console.error('❌ Google sync failed:', errorMessage);
            }
          } else {
            // Sync specific data type
            let result;
            switch (dataType) {
              case 'emails':
                result = await GoogleWorkspaceService.getEmails(integrationId, { maxResults: 20 });
                recordsProcessed = result.data?.messages?.length || 0;
                break;
              case 'drive':
                result = await GoogleWorkspaceService.getDriveFiles(integrationId, { maxResults: 20 });
                recordsProcessed = result.data?.files?.length || 0;
                break;
              case 'calendar':
                result = await GoogleWorkspaceService.getCalendarEvents(integrationId, { maxResults: 20 });
                recordsProcessed = result.data?.items?.length || 0;
                break;
              default:
                result = { success: false, error: `Unsupported data type: ${dataType}` };
            }

            syncResult = result.success;
            if (!result.success) {
              errorMessage = result.error || `Failed to sync ${dataType}`;
            }
          }
        } else {
          // For other providers, use placeholder logic
          console.log(`📝 Provider ${integration.integration_providers?.name} sync not yet implemented`);
          syncResult = true; // Simulate success for now
          recordsProcessed = 0;
        }

        // Update integration's last sync time if successful
        if (syncResult) {
          await this.updateUserIntegration(integrationId, {
            last_sync_at: new Date().toISOString()
          });
        }

      } catch (syncError) {
        console.error('Sync execution error:', syncError);
        syncResult = false;
        errorMessage = syncError instanceof Error ? syncError.message : 'Unknown sync error';
      }

      // Update sync log with results
      await this.updateSyncLog(syncLog.id, {
        status: syncResult ? 'success' : 'error',
        completed_at: new Date().toISOString(),
        records_processed: recordsProcessed,
        error_message: errorMessage || undefined,
        metadata: {
          data_type: dataType,
          provider: integration.integration_providers?.name
        }
      });

      return syncResult;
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