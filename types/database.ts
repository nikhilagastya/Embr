export interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  google_refresh_token?: string;
  google_access_token?: string;
  google_token_expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface IntegrationProvider {
  id: string;
  name: string;
  display_name: string;
  description?: string;
  icon_url?: string;
  auth_type: 'oauth2' | 'api_key' | 'bearer_token';
  auth_config: Record<string, any>;
  scopes: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserIntegration {
  id: string;
  user_id: string;
  provider_id: string;
  external_account_id?: string;
  account_email?: string;
  account_name?: string;
  access_token?: string;
  refresh_token?: string;
  token_expires_at?: string;
  scopes: string[];
  metadata: Record<string, any>;
  is_active: boolean;
  last_sync_at?: string;
  created_at: string;
  updated_at: string;
}

export interface IntegrationSyncLog {
  id: string;
  user_integration_id: string;
  sync_type: string;
  status: 'success' | 'error' | 'partial';
  records_processed: number;
  error_message?: string;
  sync_duration_ms?: number;
  metadata: Record<string, any>;
  started_at: string;
  completed_at?: string;
}

export interface IntegratedData {
  id: string;
  user_integration_id: string;
  data_type: string;
  external_id?: string;
  title?: string;
  content?: string;
  metadata: Record<string, any>;
  source_url?: string;
  date_created?: string;
  date_modified?: string;
  synced_at: string;
}

export interface Database {
  public: {
    Tables: {
      user_profiles: {
        Row: UserProfile;
        Insert: Omit<UserProfile, 'created_at' | 'updated_at'>;
        Update: Partial<Omit<UserProfile, 'id' | 'created_at' | 'updated_at'>>;
      };
      integration_providers: {
        Row: IntegrationProvider;
        Insert: Omit<IntegrationProvider, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<IntegrationProvider, 'id' | 'created_at' | 'updated_at'>>;
      };
      user_integrations: {
        Row: UserIntegration;
        Insert: Omit<UserIntegration, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<UserIntegration, 'id' | 'created_at' | 'updated_at'>>;
      };
      integration_sync_logs: {
        Row: IntegrationSyncLog;
        Insert: Omit<IntegrationSyncLog, 'id' | 'started_at'>;
        Update: Partial<Omit<IntegrationSyncLog, 'id' | 'started_at'>>;
      };
      integrated_data: {
        Row: IntegratedData;
        Insert: Omit<IntegratedData, 'id' | 'synced_at'>;
        Update: Partial<Omit<IntegratedData, 'id' | 'synced_at'>>;
      };
    };
  };
}