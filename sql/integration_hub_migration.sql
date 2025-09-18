-- Integration Hub Migration
-- This creates tables for managing multiple account integrations

-- Integration providers table to store available providers
CREATE TABLE public.integration_providers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name character varying NOT NULL UNIQUE,
  display_name character varying NOT NULL,
  description text,
  icon_url character varying,
  auth_type character varying NOT NULL CHECK (auth_type::text = ANY (ARRAY['oauth2'::character varying, 'api_key'::character varying, 'bearer_token'::character varying]::text[])),
  auth_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  scopes text[] DEFAULT '{}',
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT integration_providers_pkey PRIMARY KEY (id)
);

-- User integrations table to store user's connected accounts
CREATE TABLE public.user_integrations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  provider_id uuid NOT NULL,
  external_account_id character varying,
  account_email character varying,
  account_name character varying,
  access_token text,
  refresh_token text,
  token_expires_at timestamp with time zone,
  scopes text[] DEFAULT '{}',
  metadata jsonb DEFAULT '{}'::jsonb,
  is_active boolean DEFAULT true,
  last_sync_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT user_integrations_pkey PRIMARY KEY (id),
  CONSTRAINT user_integrations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE,
  CONSTRAINT user_integrations_provider_id_fkey FOREIGN KEY (provider_id) REFERENCES public.integration_providers(id) ON DELETE CASCADE,
  CONSTRAINT user_integrations_unique_user_provider_account UNIQUE (user_id, provider_id, external_account_id)
);

-- Integration sync logs to track data synchronization
CREATE TABLE public.integration_sync_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_integration_id uuid NOT NULL,
  sync_type character varying NOT NULL,
  status character varying NOT NULL CHECK (status::text = ANY (ARRAY['success'::character varying, 'error'::character varying, 'partial'::character varying]::text[])),
  records_processed integer DEFAULT 0,
  error_message text,
  sync_duration_ms integer,
  metadata jsonb DEFAULT '{}'::jsonb,
  started_at timestamp with time zone DEFAULT now(),
  completed_at timestamp with time zone,
  CONSTRAINT integration_sync_logs_pkey PRIMARY KEY (id),
  CONSTRAINT integration_sync_logs_user_integration_id_fkey FOREIGN KEY (user_integration_id) REFERENCES public.user_integrations(id) ON DELETE CASCADE
);

-- Integrated data table to store synced data from various providers
CREATE TABLE public.integrated_data (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_integration_id uuid NOT NULL,
  data_type character varying NOT NULL,
  external_id character varying,
  title character varying,
  content text,
  metadata jsonb DEFAULT '{}'::jsonb,
  source_url character varying,
  date_created timestamp with time zone,
  date_modified timestamp with time zone,
  synced_at timestamp with time zone DEFAULT now(),
  CONSTRAINT integrated_data_pkey PRIMARY KEY (id),
  CONSTRAINT integrated_data_user_integration_id_fkey FOREIGN KEY (user_integration_id) REFERENCES public.user_integrations(id) ON DELETE CASCADE,
  CONSTRAINT integrated_data_unique_external UNIQUE (user_integration_id, data_type, external_id)
);

-- Insert default integration providers
INSERT INTO public.integration_providers (name, display_name, description, auth_type, auth_config, scopes) VALUES
('google', 'Google Workspace', 'Access Gmail, Google Drive, Calendar, and other Google services', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://accounts.google.com/o/oauth2/v2/auth", "token_url": "https://oauth2.googleapis.com/token"}',
 ARRAY['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/drive', 'https://www.googleapis.com/auth/calendar', 'https://www.googleapis.com/auth/userinfo.email', 'https://www.googleapis.com/auth/userinfo.profile']),

('microsoft', 'Microsoft 365', 'Access Outlook, OneDrive, and Microsoft Office services', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://login.microsoftonline.com/common/oauth2/v2.0/authorize", "token_url": "https://login.microsoftonline.com/common/oauth2/v2.0/token"}',
 ARRAY['https://graph.microsoft.com/mail.read', 'https://graph.microsoft.com/files.read', 'https://graph.microsoft.com/calendars.read']),

('slack', 'Slack', 'Connect to Slack workspaces and channels', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://slack.com/oauth/v2/authorize", "token_url": "https://slack.com/api/oauth.v2.access"}',
 ARRAY['channels:read', 'chat:write', 'files:read', 'users:read']),

('notion', 'Notion', 'Access Notion pages and databases', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://api.notion.com/v1/oauth/authorize", "token_url": "https://api.notion.com/v1/oauth/token"}',
 ARRAY['read_content', 'read_user_data']),

('github', 'GitHub', 'Access GitHub repositories and issues', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://github.com/login/oauth/authorize", "token_url": "https://github.com/login/oauth/access_token"}',
 ARRAY['repo', 'user', 'notifications']),

('trello', 'Trello', 'Connect to Trello boards and cards', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://trello.com/1/authorize", "token_url": "https://trello.com/1/OAuthGetAccessToken"}',
 ARRAY['read', 'write']),

('dropbox', 'Dropbox', 'Access Dropbox files and folders', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://www.dropbox.com/oauth2/authorize", "token_url": "https://api.dropboxapi.com/oauth2/token"}',
 ARRAY['files.metadata.read', 'files.content.read']),

('linkedin', 'LinkedIn', 'Access LinkedIn profile and connections', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://www.linkedin.com/oauth/v2/authorization", "token_url": "https://www.linkedin.com/oauth/v2/accessToken"}',
 ARRAY['r_liteprofile', 'r_emailaddress']),

('twitter', 'Twitter/X', 'Access Twitter/X posts and profile', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://twitter.com/i/oauth2/authorize", "token_url": "https://api.twitter.com/2/oauth2/token"}',
 ARRAY['tweet.read', 'users.read']),

('zoom', 'Zoom', 'Access Zoom meetings and recordings', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://zoom.us/oauth/authorize", "token_url": "https://zoom.us/oauth/token"}',
 ARRAY['meeting:read', 'recording:read']);

-- Create indexes for better performance
CREATE INDEX idx_user_integrations_user_id ON public.user_integrations(user_id);
CREATE INDEX idx_user_integrations_provider_id ON public.user_integrations(provider_id);
CREATE INDEX idx_user_integrations_active ON public.user_integrations(is_active) WHERE is_active = true;
CREATE INDEX idx_integration_sync_logs_user_integration_id ON public.integration_sync_logs(user_integration_id);
CREATE INDEX idx_integration_sync_logs_status ON public.integration_sync_logs(status);
CREATE INDEX idx_integrated_data_user_integration_id ON public.integrated_data(user_integration_id);
CREATE INDEX idx_integrated_data_type ON public.integrated_data(data_type);
CREATE INDEX idx_integrated_data_synced_at ON public.integrated_data(synced_at);

-- Enable Row Level Security (RLS)
ALTER TABLE public.integration_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrated_data ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
-- Integration providers are publicly readable
CREATE POLICY "Integration providers are viewable by everyone" ON public.integration_providers
  FOR SELECT USING (is_active = true);

-- User integrations are only accessible by the owner
CREATE POLICY "Users can view own integrations" ON public.user_integrations
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own integrations" ON public.user_integrations
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own integrations" ON public.user_integrations
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own integrations" ON public.user_integrations
  FOR DELETE USING (auth.uid() = user_id);

-- Sync logs are accessible by integration owner
CREATE POLICY "Users can view own integration sync logs" ON public.integration_sync_logs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.user_integrations ui
      WHERE ui.id = user_integration_id AND ui.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own integration sync logs" ON public.integration_sync_logs
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_integrations ui
      WHERE ui.id = user_integration_id AND ui.user_id = auth.uid()
    )
  );

-- Integrated data is accessible by integration owner
CREATE POLICY "Users can view own integrated data" ON public.integrated_data
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.user_integrations ui
      WHERE ui.id = user_integration_id AND ui.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own integrated data" ON public.integrated_data
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_integrations ui
      WHERE ui.id = user_integration_id AND ui.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own integrated data" ON public.integrated_data
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.user_integrations ui
      WHERE ui.id = user_integration_id AND ui.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own integrated data" ON public.integrated_data
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.user_integrations ui
      WHERE ui.id = user_integration_id AND ui.user_id = auth.uid()
    )
  );

-- Update existing database types to include new tables
COMMENT ON TABLE public.integration_providers IS 'Available integration providers (Google, Microsoft, Slack, etc.)';
COMMENT ON TABLE public.user_integrations IS 'User connected accounts for each provider';
COMMENT ON TABLE public.integration_sync_logs IS 'Logs of data synchronization activities';
COMMENT ON TABLE public.integrated_data IS 'Unified storage for data from all integrated services';