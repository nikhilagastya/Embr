#!/bin/bash

# Deploy Supabase Edge Function for Google OAuth
echo "🚀 Deploying Google OAuth Supabase Edge Function..."

# Check if Supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo "❌ Supabase CLI not found. Please install it first:"
    echo "   curl -o- https://raw.githubusercontent.com/supabase/cli/main/install.sh | bash"
    echo "   Or visit: https://github.com/supabase/cli#install-the-cli"
    exit 1
fi

# Check if we're logged in
echo "📋 Checking Supabase login status..."
if ! supabase projects list &> /dev/null; then
    echo "❌ Not logged in to Supabase. Please run:"
    echo "   supabase login"
    exit 1
fi

# Deploy the function
echo "📦 Deploying google-oauth function..."
supabase functions deploy google-oauth

if [ $? -eq 0 ]; then
    echo "✅ Function deployed successfully!"
    echo ""
    echo "📝 Next steps:"
    echo "1. Add environment variables in Supabase Dashboard:"
    echo "   - GOOGLE_CLIENT_ID=277683829604-lr21bqtsatm0eicaephloms8udij401v.apps.googleusercontent.com"
    echo "   - GOOGLE_CLIENT_SECRET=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"
    echo "   - FRONTEND_URL=http://localhost:8081"
    echo ""
    echo "2. Update Google Cloud Console OAuth callback URL to:"
    echo "   https://YOUR_PROJECT_REF.supabase.co/functions/v1/google-oauth/callback"
    echo ""
    echo "3. Test the integration in your app!"
else
    echo "❌ Deployment failed. Please check the errors above."
    exit 1
fi