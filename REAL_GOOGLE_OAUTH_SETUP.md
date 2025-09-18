# Real Google OAuth Integration Setup

This guide will help you set up **actual Google OAuth** for multi-account integration in your app.

## 🎯 **What This Does**

- **Real Google OAuth**: Not mocking - actual OAuth 2.0 flow
- **Multi-Account Support**: Users can connect multiple Google accounts
- **Proper Token Management**: Access tokens, refresh tokens, and expiry handling
- **Database Storage**: All tokens and account data stored securely in Supabase
- **API Access**: Real access to Gmail, Drive, and Calendar APIs

## 🚀 **Step 1: Google Cloud Console Setup**

### **1.1 Create/Configure OAuth Application**

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project or create a new one
3. Go to **APIs & Services > Credentials**
4. Click **"+ CREATE CREDENTIALS"** → **"OAuth 2.0 Client IDs"**

### **1.2 Configure OAuth Client**

**Application Type**: Web application

**Authorized JavaScript origins** (for web):
```
http://localhost:3000
http://localhost:19006
https://your-domain.com
```

**Authorized redirect URIs**:
```
http://localhost:3000/auth/integration-callback
http://localhost:19006/auth/integration-callback
https://your-domain.com/auth/integration-callback
```

### **1.3 Enable Required APIs**

In **APIs & Services > Library**, enable:
- ✅ Gmail API
- ✅ Google Drive API
- ✅ Google Calendar API
- ✅ Google+ API (for profile info)

### **1.4 Configure OAuth Consent Screen**

1. Go to **APIs & Services > OAuth consent screen**
2. Add these **scopes**:
   - `../auth/userinfo.email`
   - `../auth/userinfo.profile`
   - `../auth/gmail.readonly`
   - `../auth/drive.readonly`
   - `../auth/calendar.readonly`

## 🔧 **Step 2: Environment Configuration**

### **2.1 Update .env File**

Add your Google OAuth credentials to `.env`:

```env
# Replace with your actual credentials from Google Cloud Console
EXPO_PUBLIC_GOOGLE_CLIENT_ID=123456789-abcdef.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_CLIENT_SECRET=GOCSPX-your_client_secret_here
```

⚠️ **Security Note**: In production, move the client secret to your backend server.

### **2.2 Verify Environment Variables**

The app will check for these environment variables:
- `EXPO_PUBLIC_GOOGLE_CLIENT_ID`
- `EXPO_PUBLIC_GOOGLE_CLIENT_SECRET`

## 🗄️ **Step 3: Database Setup**

### **3.1 Run Integration Tables Migration**

Execute in your Supabase SQL Editor:

```sql
-- Run the file: sql/integration_hub_migration.sql
```

### **3.2 Add Google Provider**

```sql
INSERT INTO public.integration_providers (name, display_name, description, auth_type, auth_config, scopes, is_active) VALUES
('google', 'Google Workspace', 'Access Gmail, Google Drive, Calendar, and other Google services', 'oauth2',
 '{"client_id": "", "client_secret": "", "auth_url": "https://accounts.google.com/o/oauth2/v2/auth", "token_url": "https://oauth2.googleapis.com/token"}',
 ARRAY['https://www.googleapis.com/auth/userinfo.email', 'https://www.googleapis.com/auth/userinfo.profile', 'https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/drive.readonly', 'https://www.googleapis.com/auth/calendar.readonly'],
 true);
```

## 🎮 **Step 4: How It Works**

### **4.1 Integration Flow**

1. **User clicks "Connect"** on Google Workspace provider
2. **Real OAuth popup** opens with Google consent screen
3. **User authorizes** access to Gmail/Drive/Calendar
4. **Authorization code** returned to app
5. **Code exchanged** for access + refresh tokens
6. **User profile** fetched from Google
7. **Integration saved** to database with real tokens

### **4.2 Token Management**

```typescript
// Real tokens stored in database:
{
  access_token: "ya29.a0Ae4lvC...",     // For API calls
  refresh_token: "1//04...",             // For token refresh
  token_expires_at: "2024-01-01T12:00", // Expiry tracking
  external_account_id: "123456789",     // Google user ID
  account_email: "user@gmail.com",      // Real email
  scopes: ["gmail.readonly", "drive.readonly", ...]
}
```

### **4.3 API Calls**

```typescript
// Real API calls with stored tokens:
const emails = await GoogleWorkspaceService.getEmails(integrationId);
const files = await GoogleWorkspaceService.getDriveFiles(integrationId);
const events = await GoogleWorkspaceService.getCalendarEvents(integrationId);
```

## 📱 **Step 5: Testing the Integration**

### **5.1 Test Checklist**

- [ ] Environment variables configured
- [ ] Google Cloud Console APIs enabled
- [ ] Database migration completed
- [ ] Google provider added to database
- [ ] OAuth consent screen configured

### **5.2 Testing Flow**

1. **Start your app**: `npm start`
2. **Go to Integrations tab**
3. **Click "Connect"** on Google Workspace
4. **Authorize in Google popup**
5. **Check console logs** for success messages
6. **Verify in database**: Check `user_integrations` table
7. **Test sync**: Click "Sync Now" button
8. **View data**: Click "View Data" to see synced content

### **5.3 Console Logs to Watch For**

```
🚀 Starting Google Workspace Integration OAuth...
📍 Redirect URI: http://localhost:3000/auth/integration-callback
🔗 Opening Google OAuth...
🔄 OAuth result: { type: "success" }
✅ Got authorization code, exchanging for tokens...
🔑 Got tokens, fetching user profile...
👤 Got user profile: { email: "user@gmail.com", name: "John Doe" }
✅ Successfully connected Google Workspace!
```

## 🔒 **Security Features**

### **6.1 Token Security**
- ✅ Tokens stored encrypted in Supabase
- ✅ Row Level Security (RLS) policies
- ✅ Automatic token refresh
- ✅ Token expiry validation

### **6.2 Scope Management**
- ✅ Request minimal required scopes
- ✅ Store granted scopes in database
- ✅ Validate scope access before API calls

## 🚨 **Troubleshooting**

### **Common Issues**

**"No authorization code received"**
- Check redirect URI configuration in Google Cloud Console
- Ensure redirect URI matches exactly

**"Token exchange failed"**
- Verify client ID and secret are correct
- Check if APIs are enabled in Google Cloud Console

**"Failed to get user profile"**
- Ensure userinfo scopes are included
- Check if Google+ API is enabled

**"No providers found"**
- Run the database migration
- Add Google provider to `integration_providers` table

### **Debug Steps**

1. **Check browser console** for detailed error logs
2. **Verify environment variables** are loaded
3. **Test OAuth popup** opens correctly
4. **Check Supabase logs** for database errors
5. **Validate Google Cloud Console** configuration

## 🎉 **Success Indicators**

When working correctly, you should see:

✅ **Google OAuth popup** opens and shows real Google consent screen
✅ **Real tokens** stored in `user_integrations` table
✅ **Actual user profile** data (real email, name, photo)
✅ **API calls work** - can fetch real emails, files, events
✅ **Multiple accounts** - users can connect different Google accounts
✅ **Token refresh** - expired tokens automatically refreshed

---

## 🎊 **You're Done!**

Your integration hub now has **real Google OAuth** with proper multi-account support! Users can connect their actual Google accounts and you'll have access to their Gmail, Drive, and Calendar data through real API calls.

The integration stores real tokens, handles refresh automatically, and provides a secure foundation for building advanced Google Workspace features.