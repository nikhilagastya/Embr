-- Integration Hub Database Schema
-- Run this in your Supabase SQL editor

-- 1. Integration Providers Table
CREATE TABLE integration_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    icon_url VARCHAR(500),
    oauth_config JSONB NOT NULL,
    capabilities TEXT[] NOT NULL, -- ['email', 'calendar', 'drive', 'contacts', 'documents']
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. User Integrations Table (Multiple accounts per user per provider)
CREATE TABLE user_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    provider_id UUID NOT NULL REFERENCES integration_providers(id) ON DELETE CASCADE,

    -- Account Info
    account_id VARCHAR(255) NOT NULL, -- External account ID
    account_email VARCHAR(255),
    account_name VARCHAR(255),
    account_avatar VARCHAR(500),

    -- OAuth Tokens
    access_token TEXT,
    refresh_token TEXT,
    token_expires_at TIMESTAMP WITH TIME ZONE,
    scope TEXT,

    -- Settings
    is_primary BOOLEAN DEFAULT false, -- Primary account for this provider
    is_active BOOLEAN DEFAULT true,
    sync_enabled BOOLEAN DEFAULT true,
    sync_frequency INTEGER DEFAULT 300, -- seconds

    -- Metadata
    last_sync_at TIMESTAMP WITH TIME ZONE,
    sync_status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'syncing', 'success', 'error'
    error_message TEXT,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(user_id, provider_id, account_id)
);

-- 3. Integration Capabilities Table
CREATE TABLE integration_capabilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id UUID NOT NULL REFERENCES user_integrations(id) ON DELETE CASCADE,
    capability VARCHAR(50) NOT NULL, -- 'email', 'calendar', 'drive', 'contacts'
    is_enabled BOOLEAN DEFAULT true,
    settings JSONB DEFAULT '{}',
    last_accessed TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Unified Data Sources Table (For cross-account search)
CREATE TABLE unified_data_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    integration_id UUID NOT NULL REFERENCES user_integrations(id) ON DELETE CASCADE,

    source_type VARCHAR(50) NOT NULL, -- 'email', 'calendar_event', 'drive_file', 'contact'
    source_id VARCHAR(255) NOT NULL, -- External ID
    source_data JSONB NOT NULL,

    -- Search optimization
    searchable_text TEXT,
    tags TEXT[],

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(integration_id, source_type, source_id)
);

-- 5. Integration Sync Logs
CREATE TABLE integration_sync_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    integration_id UUID NOT NULL REFERENCES user_integrations(id) ON DELETE CASCADE,
    sync_type VARCHAR(50) NOT NULL, -- 'full', 'incremental', 'manual'
    status VARCHAR(50) NOT NULL, -- 'started', 'success', 'error', 'cancelled'
    items_processed INTEGER DEFAULT 0,
    items_added INTEGER DEFAULT 0,
    items_updated INTEGER DEFAULT 0,
    items_deleted INTEGER DEFAULT 0,
    error_details JSONB,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    duration_ms INTEGER
);

-- 6. User Integration Preferences
CREATE TABLE user_integration_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Global settings
    auto_sync_enabled BOOLEAN DEFAULT true,
    sync_frequency INTEGER DEFAULT 300,
    data_retention_days INTEGER DEFAULT 90,

    -- Privacy settings
    cross_account_search BOOLEAN DEFAULT true,
    unified_notifications BOOLEAN DEFAULT true,
    share_usage_analytics BOOLEAN DEFAULT false,

    -- Feature flags
    experimental_features TEXT[] DEFAULT '{}',

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(user_id)
);

-- Insert default integration providers
INSERT INTO integration_providers (name, display_name, description, icon_url, oauth_config, capabilities) VALUES
(
    'google',
    'Google Workspace',
    'Access Gmail, Google Calendar, Google Drive, and Google Contacts',
    'https://upload.wikimedia.org/wikipedia/commons/5/53/Google_%22G%22_Logo.svg',
    '{
        "client_id_env": "EXPO_PUBLIC_GOOGLE_CLIENT_ID",
        "client_secret_env": "GOOGLE_CLIENT_SECRET",
        "scope": "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/contacts.readonly https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email",
        "auth_url": "https://accounts.google.com/o/oauth2/v2/auth",
        "token_url": "https://oauth2.googleapis.com/token"
    }',
    ARRAY['email', 'calendar', 'drive', 'contacts', 'profile']
),
(
    'microsoft',
    'Microsoft 365',
    'Access Outlook, Microsoft Calendar, OneDrive, and Microsoft Contacts',
    'https://upload.wikimedia.org/wikipedia/commons/4/44/Microsoft_logo.svg',
    '{
        "client_id_env": "EXPO_PUBLIC_MICROSOFT_CLIENT_ID",
        "client_secret_env": "MICROSOFT_CLIENT_SECRET",
        "scope": "https://graph.microsoft.com/mail.read https://graph.microsoft.com/calendars.read https://graph.microsoft.com/files.read https://graph.microsoft.com/contacts.read https://graph.microsoft.com/user.read",
        "auth_url": "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
        "token_url": "https://login.microsoftonline.com/common/oauth2/v2.0/token"
    }',
    ARRAY['email', 'calendar', 'drive', 'contacts', 'profile']
),
(
    'linkedin',
    'LinkedIn',
    'Access LinkedIn profile, connections, and activity',
    'https://upload.wikimedia.org/wikipedia/commons/c/ca/LinkedIn_logo_initials.png',
    '{
        "client_id_env": "EXPO_PUBLIC_LINKEDIN_CLIENT_ID",
        "client_secret_env": "LINKEDIN_CLIENT_SECRET",
        "scope": "r_liteprofile r_emailaddress w_member_social",
        "auth_url": "https://www.linkedin.com/oauth/v2/authorization",
        "token_url": "https://www.linkedin.com/oauth/v2/accessToken"
    }',
    ARRAY['profile', 'contacts', 'social']
),
(
    'github',
    'GitHub',
    'Access GitHub repositories, issues, and profile',
    'https://upload.wikimedia.org/wikipedia/commons/9/91/Octicons-mark-github.svg',
    '{
        "client_id_env": "EXPO_PUBLIC_GITHUB_CLIENT_ID",
        "client_secret_env": "GITHUB_CLIENT_SECRET",
        "scope": "read:user user:email repo",
        "auth_url": "https://github.com/login/oauth/authorize",
        "token_url": "https://github.com/login/oauth/access_token"
    }',
    ARRAY['profile', 'repositories', 'issues']
),
(
    'dropbox',
    'Dropbox',
    'Access Dropbox files and folders',
    'https://upload.wikimedia.org/wikipedia/commons/7/78/Dropbox_Icon.svg',
    '{
        "client_id_env": "EXPO_PUBLIC_DROPBOX_CLIENT_ID",
        "client_secret_env": "DROPBOX_CLIENT_SECRET",
        "scope": "files.metadata.read files.content.read",
        "auth_url": "https://www.dropbox.com/oauth2/authorize",
        "token_url": "https://api.dropboxapi.com/oauth2/token"
    }',
    ARRAY['drive', 'files']
),
(
    'slack',
    'Slack',
    'Access Slack workspaces, channels, and messages',
    'https://upload.wikimedia.org/wikipedia/commons/d/d5/Slack_icon_2019.svg',
    '{
        "client_id_env": "EXPO_PUBLIC_SLACK_CLIENT_ID",
        "client_secret_env": "SLACK_CLIENT_SECRET",
        "scope": "channels:read groups:read im:read mpim:read users:read chat:write",
        "auth_url": "https://slack.com/oauth/v2/authorize",
        "token_url": "https://slack.com/api/oauth.v2.access"
    }',
    ARRAY['messaging', 'teams', 'files']
);

-- Create indexes for performance
CREATE INDEX idx_user_integrations_user_id ON user_integrations(user_id);
CREATE INDEX idx_user_integrations_provider_id ON user_integrations(provider_id);
CREATE INDEX idx_user_integrations_account_id ON user_integrations(account_id);
CREATE INDEX idx_user_integrations_is_active ON user_integrations(is_active);

CREATE INDEX idx_unified_data_sources_user_id ON unified_data_sources(user_id);
CREATE INDEX idx_unified_data_sources_source_type ON unified_data_sources(source_type);
CREATE INDEX idx_unified_data_sources_searchable_text ON unified_data_sources USING gin(to_tsvector('english', searchable_text));
CREATE INDEX idx_unified_data_sources_tags ON unified_data_sources USING gin(tags);

CREATE INDEX idx_integration_sync_logs_integration_id ON integration_sync_logs(integration_id);
CREATE INDEX idx_integration_sync_logs_status ON integration_sync_logs(status);

-- Enable Row Level Security
ALTER TABLE integration_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_capabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE unified_data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_integration_preferences ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Public can read integration providers" ON integration_providers FOR SELECT USING (is_active = true);

CREATE POLICY "Users can manage their own integrations" ON user_integrations
    USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own integration capabilities" ON integration_capabilities
    USING (EXISTS (
        SELECT 1 FROM user_integrations ui
        WHERE ui.id = integration_capabilities.integration_id
        AND ui.user_id = auth.uid()
    ));

CREATE POLICY "Users can access their own unified data" ON unified_data_sources
    USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own sync logs" ON integration_sync_logs
    USING (EXISTS (
        SELECT 1 FROM user_integrations ui
        WHERE ui.id = integration_sync_logs.integration_id
        AND ui.user_id = auth.uid()
    ));

CREATE POLICY "Users can manage their own preferences" ON user_integration_preferences
    USING (auth.uid() = user_id);

-- Functions for common operations
CREATE OR REPLACE FUNCTION get_user_integrations(p_user_id UUID)
RETURNS TABLE (
    integration_id UUID,
    provider_name VARCHAR,
    provider_display_name VARCHAR,
    account_email VARCHAR,
    account_name VARCHAR,
    is_primary BOOLEAN,
    is_active BOOLEAN,
    sync_status VARCHAR,
    capabilities TEXT[]
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        ui.id,
        ip.name,
        ip.display_name,
        ui.account_email,
        ui.account_name,
        ui.is_primary,
        ui.is_active,
        ui.sync_status,
        ip.capabilities
    FROM user_integrations ui
    JOIN integration_providers ip ON ui.provider_id = ip.id
    WHERE ui.user_id = p_user_id
    ORDER BY ip.display_name, ui.is_primary DESC, ui.account_email;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION search_unified_data(
    p_user_id UUID,
    p_query TEXT,
    p_source_types TEXT[] DEFAULT NULL,
    p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
    source_id VARCHAR,
    source_type VARCHAR,
    source_data JSONB,
    provider_name VARCHAR,
    account_email VARCHAR,
    relevance REAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        uds.source_id,
        uds.source_type,
        uds.source_data,
        ip.name as provider_name,
        ui.account_email,
        ts_rank(to_tsvector('english', uds.searchable_text), plainto_tsquery('english', p_query)) as relevance
    FROM unified_data_sources uds
    JOIN user_integrations ui ON uds.integration_id = ui.id
    JOIN integration_providers ip ON ui.provider_id = ip.id
    WHERE uds.user_id = p_user_id
    AND (p_source_types IS NULL OR uds.source_type = ANY(p_source_types))
    AND to_tsvector('english', uds.searchable_text) @@ plainto_tsquery('english', p_query)
    ORDER BY relevance DESC
    LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;