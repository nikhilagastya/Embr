# Backend Google OAuth Integration

This folder contains the backend API endpoints for secure Google OAuth integration.

## Setup Instructions

### 1. Install Dependencies
```bash
npm install express cors googleapis @supabase/supabase-js
```

### 2. Environment Variables
Add these to your MCP backend environment:

```env
# Google OAuth
GOOGLE_CLIENT_ID=277683829604-lr21bqtsatm0eicaephloms8udij401v.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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

# Supabase
SUPABASE_URL=your-supabase-url
SUPABASE_ANON_KEY=your-supabase-anon-key

# URLs
FRONTEND_URL=http://localhost:8081
BACKEND_URL=http://localhost:3001
```

### 3. Add Routes to Your Express App
```javascript
const googleRoutes = require('./google-oauth-routes');
app.use('/api/google', googleRoutes);
```

### 4. Google Cloud Console Setup
Add this callback URL to your Google OAuth client:
```
http://localhost:3001/api/google/callback
```

## API Endpoints

### POST /api/google/auth/start
Starts the Google OAuth flow
- Body: `{ userId: string, supabaseToken: string }`
- Returns: `{ success: boolean, authUrl: string, state: string }`

### GET /api/google/callback
Handles Google OAuth callback (internal use)
- Processes authorization code
- Creates integration in Supabase
- Redirects back to frontend

### POST /api/google/data
Fetches Google data for authenticated user
- Body: `{ userId: string, supabaseToken: string, dataTypes: string[] }`
- Returns: `{ success: boolean, data: object, accountCount: number }`

## Frontend Integration

The frontend uses `BackendGoogleAuth` service to:
1. Start OAuth flow via backend
2. Fetch data securely through backend
3. Manage integrations

## Security Benefits

✅ **Client secrets secured** - Never exposed to frontend
✅ **Sensitive scopes supported** - Backend can request Gmail, Drive, Calendar
✅ **Token management** - Refresh tokens handled securely
✅ **Rate limiting** - Can implement rate limiting on backend
✅ **Audit logging** - All API calls logged on backend

## Data Types Supported

- `emails` - Gmail messages
- `calendar` - Calendar events
- `drive` - Drive files
- `contacts` - Contacts (extensible)
- `tasks` - Tasks (extensible)
- `photos` - Photos (extensible)