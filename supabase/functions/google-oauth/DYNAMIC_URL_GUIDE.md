# Dynamic Frontend URL Detection Guide

## Overview

The Google OAuth Edge Function now automatically detects the frontend URL from the request, making it work seamlessly across different environments without hardcoding URLs.

## How It Works

### 1. **Frontend URL Detection Priority**

The function uses this priority order to determine the frontend URL:

1. **Custom Header** (`X-Frontend-Origin`):
   - Set by the frontend service calls
   - Most reliable for programmatic calls

2. **Referer Header**:
   - Automatically set by browsers during redirects
   - Used during OAuth callback

3. **Origin Header**:
   - Set during CORS requests
   - Fallback for API calls

4. **Environment Variable** (`FRONTEND_URL`):
   - Manual override if needed
   - Useful for production deployments

5. **Default Fallback**:
   - `http://localhost:8081` for development

### 2. **Frontend Services Updated**

All frontend services now automatically include the current URL:

```typescript
// Get current frontend URL dynamically
const frontendUrl = typeof window !== 'undefined'
  ? `${window.location.protocol}//${window.location.host}`
  : 'http://localhost:8081';

// Include in requests
const { data, error } = await supabase.functions.invoke('google-oauth/start', {
  headers: {
    Authorization: `Bearer ${session.access_token}`,
    'X-Frontend-Origin': frontendUrl, // Dynamic URL
  },
});
```

## Supported Environments

### ✅ **Development**
- `http://localhost:8081` (Expo web)
- `http://localhost:3000` (Custom dev server)
- `http://127.0.0.1:8081` (Alternative localhost)

### ✅ **Staging/Preview**
- `https://your-app-staging.vercel.app`
- `https://preview-123.netlify.app`
- Any preview deployment URL

### ✅ **Production**
- `https://yourdomain.com`
- `https://app.yourdomain.com`
- Custom production domains

### ✅ **Mobile Development**
- `http://192.168.1.100:8081` (LAN development)
- Expo development client URLs

## State Management

The OAuth state parameter now includes the frontend URL:

```typescript
const stateData = {
  userId,
  frontendUrl, // Stored for callback redirect
  timestamp: Date.now(),
  expires: Date.now() + (10 * 60 * 1000)
}

// Encoded in state parameter
const encodedState = btoa(JSON.stringify(stateData))
```

During the OAuth callback, the stored frontend URL is used for the final redirect.

## Testing Different Environments

### Local Development
```bash
# Starts on http://localhost:8081
npm run web
```

### Custom Port
```bash
# Starts on http://localhost:3000
EXPO_WEB_PORT=3000 npm run web
```

### LAN Access
```bash
# Access via LAN IP
npm run web
# Then access via http://YOUR_IP:8081
```

## Environment Variables (Optional)

You can still set a manual override in Supabase Dashboard:

```env
# Only needed if automatic detection fails
FRONTEND_URL=https://yourdomain.com
```

## Benefits

### 🎯 **No Configuration Needed**
- Works automatically in any environment
- No need to update URLs for different deployments

### 🔄 **Seamless Transitions**
- Development → Staging → Production
- No URL management required

### 🌐 **Multi-Environment Support**
- Preview deployments work automatically
- Branch previews get correct URLs

### 🛡️ **Security Maintained**
- State parameter validation
- CORS headers still enforced
- OAuth redirect validation

## Debugging

The function logs which URL source it's using:

```
🔗 Frontend URL from header: http://localhost:8081
🔗 Frontend URL from referer: https://app.yourdomain.com
🔗 Frontend URL from origin: https://preview-123.netlify.app
🔗 Frontend URL from env: https://yourdomain.com
🔗 Frontend URL default: http://localhost:8081
```

Check the Supabase function logs to see which URL detection method is being used.

## Migration Notes

### Before (Static)
```typescript
const FRONTEND_URL = 'http://localhost:8081' // Hardcoded
```

### After (Dynamic)
```typescript
const frontendUrl = getFrontendUrl(req) // Automatic detection
```

No changes needed in your existing deployments - the function will automatically detect the correct URLs!