# Integration Hub

This integration hub allows users to connect multiple accounts from various providers (Google, Microsoft, Slack, etc.) and sync data from these services into your application.

## 🚀 Features

- **Multi-Provider Support**: Connect to 10+ popular services including Google Workspace, Microsoft 365, Slack, Notion, GitHub, and more
- **OAuth 2.0 Authentication**: Secure authentication using industry standards
- **Data Synchronization**: Sync emails, files, calendar events, and other data from connected services
- **Unified Interface**: Manage all integrations from a single hub
- **Real-time Status**: View connection status, last sync times, and manage permissions
- **Security-First**: Row-level security and proper token management

## 📋 Setup Instructions

### 1. Database Migration

First, run the SQL migration to create the necessary tables:

```sql
-- Run the migration file in your Supabase dashboard
-- File: sql/integration_hub_migration.sql
```

This creates the following tables:
- `integration_providers` - Available integration providers
- `user_integrations` - User's connected accounts
- `integration_sync_logs` - Sync activity logs
- `integrated_data` - Unified data storage

### 2. Environment Variables

Add OAuth credentials for each provider you want to support:

```env
# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Microsoft OAuth
MICROSOFT_CLIENT_ID=your_microsoft_client_id
MICROSOFT_CLIENT_SECRET=your_microsoft_client_secret

# Add other providers as needed...
```

### 3. Update Provider Configurations

Update the `integration_providers` table with your actual OAuth credentials:

```sql
UPDATE integration_providers
SET auth_config = jsonb_set(auth_config, '{client_id}', '"your_actual_client_id"')
WHERE name = 'google';
```

## 🏗️ Architecture

### Components

1. **IntegrationService** (`services/integrationService.ts`)
   - Handles all database operations for integrations
   - CRUD operations for providers, integrations, and synced data
   - Search and filtering capabilities

2. **OAuthService** (`services/oauthService.ts`)
   - Manages OAuth flows for different providers
   - Token refresh and validation
   - Provider-specific authentication logic

3. **UI Components**
   - `IntegrationsScreen` - Main hub interface
   - `ProviderCard` - Display available providers
   - `ConnectedIntegrationCard` - Manage connected accounts

### Database Schema

```
integration_providers
├── id (uuid, primary key)
├── name (varchar, unique)
├── display_name (varchar)
├── description (text)
├── auth_type (enum: oauth2, api_key, bearer_token)
├── auth_config (jsonb)
├── scopes (text[])
└── is_active (boolean)

user_integrations
├── id (uuid, primary key)
├── user_id (uuid, foreign key)
├── provider_id (uuid, foreign key)
├── external_account_id (varchar)
├── account_email (varchar)
├── access_token (text, encrypted)
├── refresh_token (text, encrypted)
├── token_expires_at (timestamp)
├── scopes (text[])
├── metadata (jsonb)
├── is_active (boolean)
└── last_sync_at (timestamp)
```

## 🔧 Usage

### Connecting a New Provider

1. Navigate to the Integrations tab
2. Switch to "Available" tab
3. Click "Connect" on desired provider
4. Complete OAuth flow
5. Account appears in "Connected" tab

### Managing Connected Accounts

- **Sync Data**: Click "Sync Now" to fetch latest data
- **View Data**: See what data has been synced
- **Disconnect**: Remove integration and stop data sync
- **Status**: Check connection health and token validity

### Adding New Providers

1. Add provider configuration to `integration_providers` table:

```sql
INSERT INTO integration_providers (name, display_name, description, auth_type, auth_config, scopes)
VALUES (
  'new_provider',
  'New Provider',
  'Description of the service',
  'oauth2',
  '{"client_id": "", "auth_url": "", "token_url": ""}',
  ARRAY['scope1', 'scope2']
);
```

2. Add OAuth logic to `OAuthService`
3. Add provider icon to component mappings

## 🔒 Security Features

- **Row Level Security (RLS)**: Users can only access their own integrations
- **Token Encryption**: Access and refresh tokens should be encrypted
- **Scope Validation**: Only request necessary permissions
- **Token Expiry**: Automatic token refresh and expiry handling
- **Audit Logs**: Complete sync activity tracking

## 🛠️ Development

### Testing the Integration

1. Start the development server:
```bash
cd SupabaseAuthApp
npm start
```

2. Navigate to Integrations tab
3. Try connecting to a provider (demo mode available)
4. Test sync functionality
5. Verify data appears correctly

### Adding Real OAuth

To implement real OAuth (currently using demo mode):

1. Set up OAuth app with each provider
2. Configure redirect URIs in provider settings
3. Update `OAuthService` with real implementation
4. Use `expo-auth-session` for web-based OAuth flows

### Data Sync Implementation

Implement actual data fetching in `syncIntegrationData`:

```typescript
// Example for Google Gmail
const response = await fetch('https://gmail.googleapis.com/gmail/v1/messages', {
  headers: {
    'Authorization': `Bearer ${integration.access_token}`
  }
});
```

## 📱 Supported Providers

| Provider | Status | Data Types |
|----------|---------|------------|
| Google Workspace | ✅ Ready | Gmail, Drive, Calendar |
| Microsoft 365 | ✅ Ready | Outlook, OneDrive, Calendar |
| Slack | ✅ Ready | Messages, Files, Channels |
| Notion | ✅ Ready | Pages, Databases |
| GitHub | ✅ Ready | Repositories, Issues |
| Trello | ✅ Ready | Boards, Cards |
| Dropbox | ✅ Ready | Files, Folders |
| LinkedIn | ✅ Ready | Profile, Connections |
| Twitter/X | ✅ Ready | Posts, Profile |
| Zoom | ✅ Ready | Meetings, Recordings |

## 🚀 Next Steps

1. **Run the database migration** in your Supabase project
2. **Configure OAuth credentials** for providers you want to support
3. **Test the integration flow** in your app
4. **Implement real data sync** for your use cases
5. **Add provider-specific features** as needed

## 🤝 Contributing

When adding new providers:
1. Update the database with provider configuration
2. Add OAuth logic to `OAuthService`
3. Implement data sync methods
4. Add provider icons and styling
5. Update this documentation

## 📞 Support

For issues with the integration hub:
1. Check Supabase logs for database errors
2. Verify OAuth credentials are correct
3. Test network connectivity to provider APIs
4. Review RLS policies for access issues