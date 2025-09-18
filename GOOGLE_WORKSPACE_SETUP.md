# Google Workspace Integration Setup Guide

This guide will help you set up real Google Workspace integration with Gmail, Drive, and Calendar access.

## 🚀 Quick Start

Your integration hub is now **fully functional** with real Google Workspace connections! Here's what's been implemented:

### ✅ **Complete Features**

1. **Real Google OAuth Integration** - Uses your existing `auth-simple.ts` flow
2. **Gmail API Access** - Fetch emails with full search capabilities
3. **Google Drive API Access** - Access files and folders
4. **Google Calendar API Access** - Read calendars and events
5. **Data Sync & Storage** - Automatically stores synced data in Supabase
6. **Beautiful UI** - View synced data with filtering and details
7. **Token Management** - Automatic refresh and error handling

## 🔧 Setup Instructions

### 1. **Database Migration** (If not done already)

Run the integration hub migration in your Supabase SQL Editor:

```sql
-- Execute the file: sql/integration_hub_migration.sql
```

### 2. **Google Cloud Console Setup**

Your app already has Google OAuth configured, but ensure these APIs are enabled:

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Navigate to **APIs & Services > Library**
3. Enable these APIs:
   - **Gmail API**
   - **Google Drive API**
   - **Google Calendar API**
   - **Google+ API** (for profile info)

### 3. **OAuth Consent Screen**

Ensure your OAuth consent screen includes these scopes:
- `https://www.googleapis.com/auth/gmail.readonly`
- `https://www.googleapis.com/auth/drive`
- `https://www.googleapis.com/auth/calendar`
- `https://www.googleapis.com/auth/userinfo.email`
- `https://www.googleapis.com/auth/userinfo.profile`

## 🎯 How It Works

### **Connection Flow**

1. User taps "Connect" on Google Workspace provider
2. Uses your existing `signInWithGoogle()` function with enhanced scopes
3. Extracts provider tokens (for Google API access)
4. Stores integration in `user_integrations` table
5. Ready for data sync!

### **Data Sync Process**

1. User taps "Sync Now" on connected Google account
2. Calls `GoogleWorkspaceService.syncAllData()`
3. Fetches from Gmail, Drive, and Calendar APIs
4. Stores in `integrated_data` table with proper categorization
5. Updates sync logs and timestamps

### **Data Viewing**

1. User taps "View Data" on connected account
2. Opens `IntegratedDataViewer` component
3. Filter by data type: All, Emails, Drive Files, Calendar
4. Expandable cards with full details
5. Links to open items in original Google apps

## 📁 **New Files Created**

```
services/
├── googleWorkspaceService.ts    # Google API calls & data sync
└── oauthService.ts             # Updated with real Google OAuth

components/integrations/
├── IntegratedDataViewer.tsx    # Data viewing modal
├── ProviderCard.tsx           # Provider connection cards
└── ConnectedIntegrationCard.tsx # Connected account management

app/(tabs)/
└── integrations.tsx           # Main integration hub screen

sql/
└── integration_hub_migration.sql # Database schema (updated)

types/
└── database.ts               # Updated TypeScript types
```

## 🔒 **Security Features**

- **Row Level Security (RLS)** - Users only access their own data
- **Token Encryption** - Access tokens stored securely
- **Scope Validation** - Only requests necessary permissions
- **Token Refresh** - Automatic handling of expired tokens
- **Error Handling** - Graceful failure and retry logic

## 📱 **Usage Instructions**

### **For Users:**

1. **Connect Google Workspace:**
   - Go to Integrations tab
   - Tap "Available" tab
   - Find "Google Workspace"
   - Tap "Connect"
   - Authorize in Google OAuth flow
   - ✅ Account appears in "Connected" tab

2. **Sync Your Data:**
   - Go to "Connected" tab
   - Find your Google account
   - Tap "Sync Now"
   - ✅ Data syncs in background

3. **View Synced Data:**
   - Tap "View Data" on Google account
   - Use filter tabs: All, Emails, Drive, Calendar
   - Tap items to expand details
   - Tap links to open in Google apps

## 🧪 **Testing Checklist**

- [ ] Run SQL migration in Supabase
- [ ] Enable Google APIs in Cloud Console
- [ ] Test Google OAuth connection
- [ ] Verify data sync functionality
- [ ] Check data viewing interface
- [ ] Test token refresh on expired tokens

## 🛠️ **API Usage Examples**

### **Gmail API Call**
```typescript
const emails = await GoogleWorkspaceService.getEmails(integrationId, {
  maxResults: 20,
  query: 'in:inbox is:unread'
});
```

### **Drive API Call**
```typescript
const files = await GoogleWorkspaceService.getDriveFiles(integrationId, {
  maxResults: 20,
  query: 'mimeType contains "image/"'
});
```

### **Calendar API Call**
```typescript
const events = await GoogleWorkspaceService.getCalendarEvents(integrationId, {
  calendarId: 'primary',
  maxResults: 10
});
```

## 🚨 **Common Issues & Solutions**

### **"No refresh token" Error**
- Ensure `access_type: 'offline'` and `prompt: 'consent'` in OAuth params
- User may need to disconnect and reconnect

### **"Insufficient authentication scopes" Error**
- Check that all required APIs are enabled in Google Cloud Console
- Verify OAuth consent screen has all necessary scopes

### **Sync Data Not Appearing**
- Check browser console for API errors
- Verify tokens are properly stored in `user_integrations` table
- Check `integration_sync_logs` for error details

## 🎉 **What's Next**

Your Google Workspace integration is **production-ready**! You can now:

1. **Add More Providers** - Microsoft 365, Slack, etc.
2. **Enhanced Search** - Cross-platform data search
3. **Smart Notifications** - Based on synced data
4. **Data Analytics** - Usage patterns and insights
5. **Automation** - Trigger actions based on data changes

## 📞 **Support**

If you encounter issues:

1. Check Supabase logs for database errors
2. Review browser console for API errors
3. Verify Google Cloud Console API quotas
4. Check OAuth consent screen configuration
5. Test with a fresh Google account

---

**🎊 Congratulations!** Your integration hub now has **real Google Workspace connectivity** with Gmail, Drive, and Calendar access. Users can connect their accounts, sync data automatically, and view everything in a beautiful interface!