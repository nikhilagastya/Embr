import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-frontend-origin',
}

// Helper function to get frontend URL dynamically from request
function getFrontendUrl(req: Request): string {
  // 1. Check for custom header (recommended for programmatic calls)
  const headerOrigin = req.headers.get('x-frontend-origin')
  if (headerOrigin) {
    console.log('🔗 Frontend URL from header:', headerOrigin)
    return headerOrigin
  }

  // 2. Check referer header (from browser redirects)
  const referer = req.headers.get('referer')
  if (referer) {
    try {
      const refererUrl = new URL(referer)
      const frontendUrl = `${refererUrl.protocol}//${refererUrl.host}`
      console.log('🔗 Frontend URL from referer:', frontendUrl)
      return frontendUrl
    } catch (e) {
      console.log('❌ Invalid referer URL:', referer)
    }
  }

  // 3. Check origin header (from CORS requests)
  const origin = req.headers.get('origin')
  if (origin) {
    console.log('🔗 Frontend URL from origin:', origin)
    return origin
  }

  // 4. Environment variable fallback
  const envUrl = Deno.env.get('FRONTEND_URL')
  if (envUrl) {
    console.log('🔗 Frontend URL from env:', envUrl)
    return envUrl
  }

  // 5. Default fallback for development
  const defaultUrl = 'http://localhost:8081'
  console.log('🔗 Frontend URL default:', defaultUrl)
  return defaultUrl
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const url = new URL(req.url)
    const action = url.pathname.split('/').pop()

    console.log(`🔄 Processing ${req.method} ${action}`)
    console.log('📋 Request headers:', Object.fromEntries(req.headers.entries()))

    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    )

    // Get user from auth header
    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    if (!token) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token)
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid authorization token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Google OAuth configuration
    const GOOGLE_CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID')!
    const GOOGLE_CLIENT_SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET')!
    const REDIRECT_URI = `${Deno.env.get('SUPABASE_URL')}/functions/v1/google-oauth/callback`

    const SCOPES = [
      'https://www.googleapis.com/auth/userinfo.email',
      'https://www.googleapis.com/auth/userinfo.profile',
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.metadata',
      'https://www.googleapis.com/auth/calendar.readonly',
      'https://www.googleapis.com/auth/drive.readonly',
      'https://www.googleapis.com/auth/drive.metadata.readonly'
    ]

    switch (action) {
      case 'start':
        return handleOAuthStart(req, user.id, GOOGLE_CLIENT_ID, REDIRECT_URI, SCOPES)

      case 'callback':
        return handleOAuthCallback(req, supabaseClient, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, REDIRECT_URI)

      case 'data':
        return handleDataFetch(req, supabaseClient, user.id, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET)

      default:
        return new Response(
          JSON.stringify({ error: 'Invalid action' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
    }

  } catch (error) {
    console.error('Function error:', error)
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})

async function handleOAuthStart(req: Request, userId: string, clientId: string, redirectUri: string, scopes: string[]) {
  try {
    // Store the frontend URL for callback redirect
    const frontendUrl = getFrontendUrl(req)

    // Generate state parameter for security
    const state = `${userId}_${Date.now()}_${crypto.randomUUID()}`

    // Store state with frontend URL for callback
    const stateData = {
      userId,
      frontendUrl, // Store the detected frontend URL
      timestamp: Date.now(),
      expires: Date.now() + (10 * 60 * 1000) // 10 minutes
    }

    // In production, store this in a database or Redis
    // For now, we'll include it in the state parameter itself
    const encodedState = btoa(JSON.stringify(stateData))

    // Create OAuth URL
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: scopes.join(' '),
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      state: encodedState
    })

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`

    console.log('✅ Generated OAuth URL for user:', userId)
    console.log('🔗 Frontend URL stored:', frontendUrl)

    return new Response(
      JSON.stringify({
        success: true,
        authUrl,
        state: encodedState,
        redirectTo: authUrl
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  } catch (error) {
    console.error('❌ Error in handleOAuthStart:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to start OAuth flow', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
}

async function handleOAuthCallback(req: Request, supabaseClient: any, clientId: string, clientSecret: string, redirectUri: string) {
  try {
    console.log('🔄 Processing Google OAuth callback...')
    const url = new URL(req.url)
    const code = url.searchParams.get('code')
    const state = url.searchParams.get('state')
    const error = url.searchParams.get('error')

    // Default frontend URL fallback
    let frontendUrl = getFrontendUrl(req)

    if (error) {
      console.error('❌ OAuth error:', error)
      return Response.redirect(`${frontendUrl}?error=oauth_error&details=${encodeURIComponent(error)}`)
    }

    if (!code || !state) {
      console.error('❌ Missing code or state parameter')
      return Response.redirect(`${frontendUrl}?error=missing_parameters`)
    }

    try {
      // Decode state to get stored data including frontend URL
      const stateData = JSON.parse(atob(state))
      const { userId, frontendUrl: storedFrontendUrl, timestamp } = stateData

      // Use stored frontend URL if available
      if (storedFrontendUrl) {
        frontendUrl = storedFrontendUrl
        console.log('🔗 Using stored frontend URL:', frontendUrl)
      }

      // Check if state is expired (10 minutes)
      if (Date.now() - timestamp > 10 * 60 * 1000) {
        console.error('❌ State parameter expired')
        return Response.redirect(`${frontendUrl}?error=state_expired`)
      }

      // Exchange code for tokens
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code: code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        }),
      })

      const tokens = await tokenResponse.json()

      if (!tokenResponse.ok) {
        throw new Error(`Token exchange failed: ${tokens.error_description || tokens.error}`)
      }

      // Get user info from Google
      const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
          'Authorization': `Bearer ${tokens.access_token}`,
        },
      })

      const googleUser = await userInfoResponse.json()

      if (!userInfoResponse.ok) {
        throw new Error('Failed to get user info from Google')
      }

      // Get Google provider ID
      const { data: googleProvider, error: providerError } = await supabaseClient
        .from('integration_providers')
        .select('id')
        .eq('name', 'google')
        .single()

      if (providerError || !googleProvider) {
        console.error('Google provider not found:', providerError)
        return Response.redirect(`${frontendUrl}?error=provider_not_found`)
      }

      // Check if integration already exists
      const { data: existingIntegration } = await supabaseClient
        .from('user_integrations')
        .select('id')
        .eq('user_id', userId)
        .eq('account_identifier', googleUser.id)
        .eq('is_active', true)
        .single()

      if (existingIntegration) {
        // Update existing integration
        const { error: updateError } = await supabaseClient
          .from('user_integrations')
          .update({
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token || null,
            token_expires_at: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null,
            last_sync_at: new Date().toISOString(),
            account_email: googleUser.email,
            account_name: googleUser.name,
            scopes: [
              'https://www.googleapis.com/auth/userinfo.email',
              'https://www.googleapis.com/auth/userinfo.profile',
              'https://www.googleapis.com/auth/gmail.readonly',
              'https://www.googleapis.com/auth/gmail.metadata',
              'https://www.googleapis.com/auth/calendar.readonly',
              'https://www.googleapis.com/auth/drive.readonly',
              'https://www.googleapis.com/auth/drive.metadata.readonly'
            ]
          })
          .eq('id', existingIntegration.id)

        if (updateError) {
          console.error('Error updating integration:', updateError)
          return Response.redirect(`${frontendUrl}?error=update_failed`)
        }
      } else {
        // Create new integration
        const { error: insertError } = await supabaseClient
          .from('user_integrations')
          .insert({
            user_id: userId,
            provider_id: googleProvider.id,
            account_identifier: googleUser.id,
            account_email: googleUser.email,
            account_name: googleUser.name,
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token || null,
            token_expires_at: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000).toISOString() : null,
            scopes: [
              'https://www.googleapis.com/auth/userinfo.email',
              'https://www.googleapis.com/auth/userinfo.profile',
              'https://www.googleapis.com/auth/gmail.readonly',
              'https://www.googleapis.com/auth/gmail.metadata',
              'https://www.googleapis.com/auth/calendar.readonly',
              'https://www.googleapis.com/auth/drive.readonly',
              'https://www.googleapis.com/auth/drive.metadata.readonly'
            ],
            is_active: true,
            created_at: new Date().toISOString(),
            last_sync_at: new Date().toISOString()
          })

        if (insertError) {
          console.error('Error creating integration:', insertError)
          return Response.redirect(`${frontendUrl}?error=creation_failed`)
        }
      }

      console.log('✅ Google integration completed successfully')
      return Response.redirect(`${frontendUrl}?success=google_connected&email=${encodeURIComponent(googleUser.email)}`)

    } catch (stateError) {
      console.error('❌ Invalid state parameter:', stateError)
      return Response.redirect(`${frontendUrl}?error=invalid_state`)
    }

  } catch (error) {
    console.error('❌ Error in OAuth callback:', error)
    const frontendUrl = getFrontendUrl(req)
    return Response.redirect(`${frontendUrl}?error=callback_failed&details=${encodeURIComponent(error.message)}`)
  }
}

async function handleDataFetch(req: Request, supabaseClient: any, userId: string, clientId: string, clientSecret: string) {
  try {
    console.log('📊 Fetching Google data...')
    const { dataTypes = ['emails', 'calendar', 'drive'] } = await req.json()

    // Get user's Google integrations
    const { data: integrations, error: integrationsError } = await supabaseClient
      .from('user_integrations')
      .select(`
        *,
        integration_providers!inner(name, display_name)
      `)
      .eq('user_id', userId)
      .eq('integration_providers.name', 'google')
      .eq('is_active', true)

    if (integrationsError) {
      throw new Error(integrationsError.message)
    }

    if (!integrations || integrations.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'No active Google integrations found'
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const allData = {
      emails: [],
      calendar: [],
      drive: []
    }

    // Process each integration
    for (const integration of integrations) {
      try {
        console.log(`Processing integration: ${integration.account_email}`)

        let accessToken = integration.access_token

        // Check if token needs refresh
        if (integration.token_expires_at && new Date(integration.token_expires_at) <= new Date()) {
          console.log('Refreshing expired token...')

          if (!integration.refresh_token) {
            console.error('No refresh token available for expired access token')
            continue
          }

          const refreshResponse = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              client_id: clientId,
              client_secret: clientSecret,
              refresh_token: integration.refresh_token,
              grant_type: 'refresh_token',
            }),
          })

          const refreshTokens = await refreshResponse.json()

          if (refreshResponse.ok) {
            accessToken = refreshTokens.access_token

            // Update tokens in database
            await supabaseClient
              .from('user_integrations')
              .update({
                access_token: refreshTokens.access_token,
                refresh_token: refreshTokens.refresh_token || integration.refresh_token,
                token_expires_at: refreshTokens.expires_in ? new Date(Date.now() + refreshTokens.expires_in * 1000).toISOString() : null
              })
              .eq('id', integration.id)
          } else {
            console.error('Failed to refresh token:', refreshTokens)
            continue
          }
        }

        const sourceInfo = {
          sourceAccount: integration.account_email,
          sourceType: integrations[0].id === integration.id ? 'main' : 'additional'
        }

        // Fetch emails
        if (dataTypes.includes('emails')) {
          try {
            const gmailResponse = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10&q=in:inbox', {
              headers: {
                'Authorization': `Bearer ${accessToken}`,
              },
            })

            if (gmailResponse.ok) {
              const gmailData = await gmailResponse.json()

              if (gmailData.messages) {
                for (const message of gmailData.messages.slice(0, 5)) {
                  const messageResponse = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${message.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`, {
                    headers: {
                      'Authorization': `Bearer ${accessToken}`,
                    },
                  })

                  if (messageResponse.ok) {
                    const messageData = await messageResponse.json()
                    const headers = messageData.payload?.headers || []
                    const getHeader = (name: string) => headers.find((h: any) => h.name === name)?.value || ''

                    allData.emails.push({
                      id: message.id,
                      from: getHeader('From'),
                      subject: getHeader('Subject'),
                      date: getHeader('Date'),
                      snippet: messageData.snippet,
                      ...sourceInfo
                    })
                  }
                }
              }
            }
          } catch (emailError) {
            console.error(`Error fetching emails for ${integration.account_email}:`, emailError)
          }
        }

        // Fetch calendar events
        if (dataTypes.includes('calendar')) {
          try {
            const calendarResponse = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=10&singleEvents=true&orderBy=startTime&timeMin=${new Date().toISOString()}`, {
              headers: {
                'Authorization': `Bearer ${accessToken}`,
              },
            })

            if (calendarResponse.ok) {
              const calendarData = await calendarResponse.json()

              if (calendarData.items) {
                calendarData.items.forEach((event: any) => {
                  allData.calendar.push({
                    id: event.id,
                    summary: event.summary,
                    description: event.description,
                    start: event.start,
                    end: event.end,
                    location: event.location,
                    ...sourceInfo
                  })
                })
              }
            }
          } catch (calendarError) {
            console.error(`Error fetching calendar for ${integration.account_email}:`, calendarError)
          }
        }

        // Fetch drive files
        if (dataTypes.includes('drive')) {
          try {
            const driveResponse = await fetch('https://www.googleapis.com/drive/v3/files?pageSize=10&fields=nextPageToken,files(id,name,mimeType,modifiedTime,size,webViewLink)&orderBy=modifiedTime desc', {
              headers: {
                'Authorization': `Bearer ${accessToken}`,
              },
            })

            if (driveResponse.ok) {
              const driveData = await driveResponse.json()

              if (driveData.files) {
                driveData.files.forEach((file: any) => {
                  allData.drive.push({
                    id: file.id,
                    name: file.name,
                    mimeType: file.mimeType,
                    modifiedTime: file.modifiedTime,
                    size: file.size,
                    webViewLink: file.webViewLink,
                    ...sourceInfo
                  })
                })
              }
            }
          } catch (driveError) {
            console.error(`Error fetching drive files for ${integration.account_email}:`, driveError)
          }
        }

      } catch (integrationError) {
        console.error(`Error processing integration ${integration.account_email}:`, integrationError)
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        data: allData,
        accountCount: integrations.length,
        integrationsProcessed: integrations.map((i: any) => i.account_email)
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error fetching Google data:', error)
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
}