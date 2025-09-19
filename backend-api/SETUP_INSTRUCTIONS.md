# Setup Instructions for Google OAuth Backend

## Files Created
- `google-oauth-routes.js` - Complete Google OAuth API routes

## Steps to Add to Your MCP Backend

### 1. Copy the Routes File
Copy `google-oauth-routes.js` to your MCP backend project folder.

### 2. Install Dependencies
Make sure your MCP backend has these dependencies:
```bash
npm install googleapis @supabase/supabase-js cors
```

### 3. Mount the Routes
In your main Express app file (usually `app.js`, `server.js`, or `index.js`), add:

```javascript
const googleRoutes = require('./google-oauth-routes');
app.use('/api/google', googleRoutes);
```

### 4. Environment Variables
Make sure your MCP backend has these environment variables:
```env
GOOGLE_CLIENT_ID=277683829604-lr21bqtsatm0eicaephloms8udij401v.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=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
SUPABASE_URL=your-supabase-url
SUPABASE_ANON_KEY=your-supabase-anon-key
FRONTEND_URL=http://localhost:8081
BACKEND_URL=http://localhost:3001
```

### 5. Google Cloud Console
Add this callback URL to your Google OAuth client:
```
http://localhost:3001/api/google/callback
```

## API Endpoints Created

- `POST /api/google/auth/start` - Starts OAuth flow
- `GET /api/google/callback` - Handles OAuth callback
- `POST /api/google/data` - Fetches Google data

## Test After Setup
Once mounted, test with:
```bash
curl -X POST http://localhost:3001/api/google/auth/start \
  -H "Content-Type: application/json" \
  -d '{"userId":"test-user","supabaseToken":"test-token"}'
```

You should get a 400 error with "Invalid Supabase token" (which is expected - it means the route is working).