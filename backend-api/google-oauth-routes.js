const express = require('express');
const cors = require('cors');
const { google } = require('googleapis');
const { createClient } = require('@supabase/supabase-js');

const router = express.Router();

// Environment variables
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '277683829604-lr21bqtsatm0eicaephloms8udij401v.apps.googleusercontent.com';
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || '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';
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:8081';
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

// Initialize Supabase client
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Comprehensive Google scopes
const SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/tasks.readonly',
  'https://www.googleapis.com/auth/photoslibrary.readonly'
];

// Google OAuth2 client
const oauth2Client = new google.auth.OAuth2(
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  `${BACKEND_URL}/api/google/callback`
);

// Store for temporary auth state (use Redis/database in production)
const authStateStore = new Map();

// CORS configuration
const corsOptions = {
  origin: [FRONTEND_URL, 'http://localhost:8081', 'http://localhost:19006'],
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

/**
 * POST /api/google/auth/start
 * Starts the Google OAuth flow
 */
router.post('/auth/start', cors(corsOptions), async (req, res) => {
  try {
    console.log('🚀 Starting Google OAuth flow...');
    const { userId, supabaseToken } = req.body;

    if (!userId || !supabaseToken) {
      return res.status(400).json({
        success: false,
        error: 'Missing userId or supabaseToken'
      });
    }

    // Verify Supabase token
    const { data: { user }, error: authError } = await supabase.auth.getUser(supabaseToken);
    if (authError || !user || user.id !== userId) {
      return res.status(401).json({
        success: false,
        error: 'Invalid Supabase token'
      });
    }

    // Generate state parameter for security
    const state = `${userId}_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    // Store auth state temporarily (expires in 10 minutes)
    authStateStore.set(state, {
      userId,
      supabaseToken,
      timestamp: Date.now()
    });

    // Generate OAuth URL
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      prompt: 'consent',
      state: state
    });

    console.log('✅ Generated OAuth URL for user:', userId);

    res.json({
      success: true,
      authUrl,
      state
    });

  } catch (error) {
    console.error('❌ Error starting OAuth flow:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * GET /api/google/callback
 * Handles Google OAuth callback
 */
router.get('/callback', async (req, res) => {
  try {
    console.log('🔄 Processing Google OAuth callback...');
    const { code, state, error: oauthError } = req.query;

    if (oauthError) {
      console.error('❌ OAuth error:', oauthError);
      return res.redirect(`${FRONTEND_URL}?error=oauth_error&details=${encodeURIComponent(oauthError)}`);
    }

    if (!code || !state) {
      console.error('❌ Missing code or state parameter');
      return res.redirect(`${FRONTEND_URL}?error=missing_parameters`);
    }

    // Retrieve and validate state
    const authState = authStateStore.get(state);
    if (!authState) {
      console.error('❌ Invalid or expired state parameter');
      return res.redirect(`${FRONTEND_URL}?error=invalid_state`);
    }

    // Clean up state
    authStateStore.delete(state);

    // Check if state is expired (10 minutes)
    if (Date.now() - authState.timestamp > 10 * 60 * 1000) {
      console.error('❌ State parameter expired');
      return res.redirect(`${FRONTEND_URL}?error=state_expired`);
    }

    // Exchange code for tokens
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Get user info from Google
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: googleUser } = await oauth2.userinfo.get();

    console.log('✅ Got Google user info:', googleUser.email);

    // Check if integration already exists
    const { data: existingIntegration } = await supabase
      .from('user_integrations')
      .select('id')
      .eq('user_id', authState.userId)
      .eq('account_identifier', googleUser.id)
      .eq('is_active', true)
      .single();

    if (existingIntegration) {
      console.log('ℹ️ Integration already exists, updating tokens...');

      // Update existing integration
      const { error: updateError } = await supabase
        .from('user_integrations')
        .update({
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token || null,
          token_expires_at: tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : null,
          last_sync_at: new Date().toISOString(),
          account_email: googleUser.email,
          account_name: googleUser.name
        })
        .eq('id', existingIntegration.id);

      if (updateError) {
        console.error('❌ Error updating integration:', updateError);
        return res.redirect(`${FRONTEND_URL}?error=update_failed`);
      }

    } else {
      console.log('➕ Creating new integration...');

      // Get Google provider ID
      const { data: googleProvider } = await supabase
        .from('integration_providers')
        .select('id')
        .eq('name', 'google')
        .single();

      if (!googleProvider) {
        console.error('❌ Google provider not found in database');
        return res.redirect(`${FRONTEND_URL}?error=provider_not_found`);
      }

      // Create new integration
      const { error: insertError } = await supabase
        .from('user_integrations')
        .insert({
          user_id: authState.userId,
          provider_id: googleProvider.id,
          account_identifier: googleUser.id,
          account_email: googleUser.email,
          account_name: googleUser.name,
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token || null,
          token_expires_at: tokens.expiry_date ? new Date(tokens.expiry_date).toISOString() : null,
          scopes: SCOPES,
          is_active: true,
          created_at: new Date().toISOString(),
          last_sync_at: new Date().toISOString()
        });

      if (insertError) {
        console.error('❌ Error creating integration:', insertError);
        return res.redirect(`${FRONTEND_URL}?error=creation_failed`);
      }
    }

    console.log('✅ Google integration completed successfully');
    res.redirect(`${FRONTEND_URL}?success=google_connected&email=${encodeURIComponent(googleUser.email)}`);

  } catch (error) {
    console.error('❌ Error in OAuth callback:', error);
    res.redirect(`${FRONTEND_URL}?error=callback_failed&details=${encodeURIComponent(error.message)}`);
  }
});

/**
 * POST /api/google/data
 * Fetches Google data for authenticated user
 */
router.post('/data', cors(corsOptions), async (req, res) => {
  try {
    console.log('📊 Fetching Google data...');
    const { userId, supabaseToken, dataTypes = ['emails', 'calendar', 'drive'] } = req.body;

    if (!userId || !supabaseToken) {
      return res.status(400).json({
        success: false,
        error: 'Missing userId or supabaseToken'
      });
    }

    // Verify Supabase token
    const { data: { user }, error: authError } = await supabase.auth.getUser(supabaseToken);
    if (authError || !user || user.id !== userId) {
      return res.status(401).json({
        success: false,
        error: 'Invalid Supabase token'
      });
    }

    // Get user's Google integrations
    const { data: integrations, error: integrationsError } = await supabase
      .from('user_integrations')
      .select(`
        *,
        integration_providers!inner(name, display_name)
      `)
      .eq('user_id', userId)
      .eq('integration_providers.name', 'google')
      .eq('is_active', true);

    if (integrationsError) {
      throw new Error(integrationsError.message);
    }

    if (!integrations || integrations.length === 0) {
      return res.json({
        success: false,
        error: 'No active Google integrations found'
      });
    }

    console.log(`📋 Found ${integrations.length} Google integration(s)`);

    const allData = {
      emails: [],
      calendar: [],
      drive: []
    };

    // Process each integration
    for (const integration of integrations) {
      try {
        console.log(`🔄 Processing integration: ${integration.account_email}`);

        // Set up OAuth client with stored tokens
        const integrationOAuth = new google.auth.OAuth2(
          GOOGLE_CLIENT_ID,
          GOOGLE_CLIENT_SECRET,
          `${BACKEND_URL}/api/google/callback`
        );

        integrationOAuth.setCredentials({
          access_token: integration.access_token,
          refresh_token: integration.refresh_token,
          expiry_date: integration.token_expires_at ? new Date(integration.token_expires_at).getTime() : null
        });

        // Check if token needs refresh
        if (integration.token_expires_at && new Date(integration.token_expires_at) <= new Date()) {
          console.log('🔄 Refreshing expired token...');
          const { credentials } = await integrationOAuth.refreshAccessToken();
          integrationOAuth.setCredentials(credentials);

          // Update tokens in database
          await supabase
            .from('user_integrations')
            .update({
              access_token: credentials.access_token,
              refresh_token: credentials.refresh_token || integration.refresh_token,
              token_expires_at: credentials.expiry_date ? new Date(credentials.expiry_date).toISOString() : null
            })
            .eq('id', integration.id);
        }

        const sourceInfo = {
          sourceAccount: integration.account_email,
          sourceType: integrations[0].id === integration.id ? 'main' : 'additional'
        };

        // Fetch emails
        if (dataTypes.includes('emails')) {
          try {
            const gmail = google.gmail({ version: 'v1', auth: integrationOAuth });
            const emailsResponse = await gmail.users.messages.list({
              userId: 'me',
              maxResults: 20,
              q: 'in:inbox'
            });

            if (emailsResponse.data.messages) {
              for (const message of emailsResponse.data.messages.slice(0, 10)) {
                const emailDetail = await gmail.users.messages.get({
                  userId: 'me',
                  id: message.id,
                  format: 'metadata',
                  metadataHeaders: ['From', 'Subject', 'Date']
                });

                const headers = emailDetail.data.payload?.headers || [];
                const getHeader = (name) => headers.find(h => h.name === name)?.value || '';

                allData.emails.push({
                  id: message.id,
                  from: getHeader('From'),
                  subject: getHeader('Subject'),
                  date: getHeader('Date'),
                  snippet: emailDetail.data.snippet,
                  ...sourceInfo
                });
              }
            }
          } catch (emailError) {
            console.error(`❌ Error fetching emails for ${integration.account_email}:`, emailError.message);
          }
        }

        // Fetch calendar events
        if (dataTypes.includes('calendar')) {
          try {
            const calendar = google.calendar({ version: 'v3', auth: integrationOAuth });
            const calendarResponse = await calendar.events.list({
              calendarId: 'primary',
              timeMin: new Date().toISOString(),
              maxResults: 20,
              singleEvents: true,
              orderBy: 'startTime'
            });

            if (calendarResponse.data.items) {
              calendarResponse.data.items.forEach(event => {
                allData.calendar.push({
                  id: event.id,
                  summary: event.summary,
                  description: event.description,
                  start: event.start,
                  end: event.end,
                  location: event.location,
                  ...sourceInfo
                });
              });
            }
          } catch (calendarError) {
            console.error(`❌ Error fetching calendar for ${integration.account_email}:`, calendarError.message);
          }
        }

        // Fetch drive files
        if (dataTypes.includes('drive')) {
          try {
            const drive = google.drive({ version: 'v3', auth: integrationOAuth });
            const driveResponse = await drive.files.list({
              pageSize: 20,
              fields: 'nextPageToken, files(id, name, mimeType, modifiedTime, size, webViewLink)',
              orderBy: 'modifiedTime desc'
            });

            if (driveResponse.data.files) {
              driveResponse.data.files.forEach(file => {
                allData.drive.push({
                  id: file.id,
                  name: file.name,
                  mimeType: file.mimeType,
                  modifiedTime: file.modifiedTime,
                  size: file.size,
                  webViewLink: file.webViewLink,
                  ...sourceInfo
                });
              });
            }
          } catch (driveError) {
            console.error(`❌ Error fetching drive files for ${integration.account_email}:`, driveError.message);
          }
        }

      } catch (integrationError) {
        console.error(`❌ Error processing integration ${integration.account_email}:`, integrationError.message);
      }
    }

    console.log('✅ Successfully fetched Google data:', {
      accountCount: integrations.length,
      emails: allData.emails.length,
      calendar: allData.calendar.length,
      drive: allData.drive.length
    });

    res.json({
      success: true,
      data: allData,
      accountCount: integrations.length,
      integrationsProcessed: integrations.map(i => i.account_email)
    });

  } catch (error) {
    console.error('❌ Error fetching Google data:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Cleanup expired auth states (run every 5 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [state, data] of authStateStore.entries()) {
    if (now - data.timestamp > 10 * 60 * 1000) { // 10 minutes
      authStateStore.delete(state);
    }
  }
}, 5 * 60 * 1000);

module.exports = router;