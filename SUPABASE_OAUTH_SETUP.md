# Supabase Google OAuth Setup for Integrations

This guide will help you configure Supabase's Google OAuth provider to work with the integration hub.

## 🎯 **Why Use Supabase OAuth?**

✅ **Security**: OAuth handled server-side by Supabase
✅ **Simplified Setup**: No need for custom OAuth implementation
✅ **Token Management**: Supabase handles token refresh automatically
✅ **Multiple Accounts**: Users can still connect multiple Google accounts
✅ **Consistent Auth**: Uses the same OAuth provider as your user authentication

## 🔧 **Step 1: Configure Supabase Google OAuth**

### **1.1 Supabase Dashboard Setup**

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard)
2. Navigate to **Authentication** → **Providers**
3. Find **Google** provider and click to configure

### **1.2 Google OAuth Configuration**

You already have Google OAuth configured, but we need to ensure the right scopes:

**In Supabase Google Provider settings:**

**Client ID**: `277683829604-lr21bqtsatm0eicaephloms8udij401v.apps.googleusercontent.com`

**Client Secret**: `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`

**Additional Scopes** (Add these to get workspace access):
```
https://www.googleapis.com/auth/gmail.readonly
https://www.googleapis.com/auth/drive.readonly
https://www.googleapis.com/auth/calendar.readonly
```

### **1.3 Update Google Cloud Console**

Ensure your Google Cloud Console has the correct redirect URI for Supabase:

**Authorized redirect URIs:**
```
https://duztkixncybltsiwajif.supabase.co/auth/v1/callback
```

**Authorized JavaScript origins:**
```
https://duztkixncybltsiwajif.supabase.co
http://localhost:3000
http://localhost:19006
```

## 🗄️ **Step 2: Database Setup**

### **2.1 Run Integration Migration**

Make sure you've run the integration tables migration:

```sql
-- Execute in Supabase SQL Editor: sql/integration_hub_migration.sql
```

### **2.2 Add Google Provider**

```sql
INSERT INTO public.integration_providers (name, display_name, description, auth_type, auth_config, scopes, is_active) VALUES
('google', 'Google Workspace', 'Access Gmail, Google Drive, Calendar via Supabase OAuth', 'oauth2',
 '{"uses_supabase_oauth": true}',
 ARRAY[
   'https://www.googleapis.com/auth/userinfo.email',
   'https://www.googleapis.com/auth/userinfo.profile',
   'https://www.googleapis.com/auth/gmail.readonly',
   'https://www.googleapis.com/auth/drive.readonly',
   'https://www.googleapis.com/auth/calendar.readonly'
 ],
 true)
ON CONFLICT (name) DO UPDATE SET
  scopes = EXCLUDED.scopes,
  auth_config = EXCLUDED.auth_config,
  is_active = EXCLUDED.is_active;
```

## 🔄 **Step 3: How It Works**

### **3.1 Integration Flow**

1. **User clicks "Connect"** → Triggers Supabase OAuth
2. **Supabase redirects** → Google OAuth with enhanced scopes
3. **User authorizes** → Gmail, Drive, Calendar access
4. **Supabase handles tokens** → Provider tokens stored in session
5. **Integration created** → Real tokens saved to `user_integrations`
6. **API access ready** → Can call Google APIs with provider tokens

### **3.2 Token Structure**

Supabase provides multiple token types:

```typescript
session: {
  access_token: "...",           // Supabase session token
  refresh_token: "...",          // Supabase refresh token
  provider_token: "...",         // Google access token (for API calls)
  provider_refresh_token: "...", // Google refresh token
  expires_at: 1234567890
}
```

**Key Point**: We use `provider_token` for Google API calls, not `access_token`.

### **3.3 Multi-Account Support**

Users can connect multiple Google accounts by:
1. **Logging out** from their current session
2. **Reconnecting** with a different Google account
3. **Integration saved** with the new account's tokens

## 🎮 **Step 4: Testing**

### **4.1 Test Checklist**

- [ ] Supabase Google OAuth provider configured
- [ ] Additional scopes added for workspace access
- [ ] Google Cloud Console redirect URI updated
- [ ] Database migration completed
- [ ] Google provider added to integration_providers

### **4.2 Testing Flow**

1. **Start your app**: `npm start`
2. **Go to Integrations tab**
3. **Click "Connect"** on Google Workspace
4. **Should redirect** to Google OAuth (via Supabase)
5. **Authorize workspace access** in Google consent screen
6. **Check console logs** for provider tokens
7. **Verify database** - check `user_integrations` table

### **4.3 Console Logs to Watch**

```
🚀 Starting Google Workspace Integration via Supabase OAuth...
📍 Redirect URI: http://localhost:3000/auth/callback
🔗 Opening OAuth URL...
🔄 OAuth result: { type: "success" }
✅ OAuth successful, processing tokens...
🔑 Session tokens: { provider_token: true, provider_refresh_token: true }
👤 User profile: { email: "user@gmail.com", name: "John Doe" }
✅ Successfully connected Google Workspace via Supabase!
```

## 🔒 **Step 5: Security Benefits**

### **5.1 Supabase Handles Security**
- ✅ **OAuth flow** managed server-side
- ✅ **Token refresh** automatic
- ✅ **PKCE security** built-in
- ✅ **CSRF protection** included

### **5.2 Integration Security**
- ✅ **Row Level Security** on integration tables
- ✅ **Provider tokens** for API access
- ✅ **User isolation** - users only see their integrations

## 🚨 **Troubleshooting**

### **Common Issues**

**"No provider_token in session"**
- Add Google workspace scopes to Supabase provider configuration
- Ensure user grants all requested permissions

**"OAuth redirect mismatch"**
- Update Google Cloud Console with Supabase redirect URI
- Ensure exact match: `https://duztkixncybltsiwajif.supabase.co/auth/v1/callback`

**"Integration not saving"**
- Check console for database errors
- Verify user is authenticated
- Ensure integration tables exist

### **Debug Steps**

1. **Check Supabase logs** in dashboard
2. **Verify OAuth provider config** in Supabase
3. **Test Google Cloud Console** redirect URIs
4. **Check browser console** for detailed errors

## 🎉 **Advantages Over Custom OAuth**

| Custom OAuth | Supabase OAuth |
|--------------|----------------|
| Complex implementation | Simple configuration |
| Manual token refresh | Automatic refresh |
| Client-side secrets | Server-side security |
| Custom error handling | Built-in error handling |
| Multiple redirect URIs | Single Supabase URI |

---

## ✅ **You're Done!**

Your integration now uses Supabase's robust OAuth infrastructure! This provides:

- **Better Security**: Server-side OAuth handling
- **Easier Maintenance**: No custom OAuth code to maintain
- **Automatic Refresh**: Supabase handles token management
- **Consistent Experience**: Same OAuth flow as user authentication

The integration will now leverage your existing Supabase Google OAuth configuration while providing access to Google Workspace APIs for multi-account integration! 🎊