import React, { useEffect } from 'react';
import { View, Text } from 'react-native';

export default function GoogleIntegrationCallback() {
  useEffect(() => {
    // This component handles the OAuth callback and communicates with the parent window
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get('code');
      const error = urlParams.get('error');

      if (window.opener) {
        if (code) {
          console.log('✅ OAuth callback successful, sending code to parent');
          window.opener.postMessage({
            type: 'GOOGLE_INTEGRATION_SUCCESS',
            code
          }, window.location.origin);
        } else if (error) {
          console.error('❌ OAuth callback error:', error);
          window.opener.postMessage({
            type: 'GOOGLE_INTEGRATION_ERROR',
            error
          }, window.location.origin);
        } else {
          console.error('❌ OAuth callback: No code or error found');
          window.opener.postMessage({
            type: 'GOOGLE_INTEGRATION_ERROR',
            error: 'No authorization code received'
          }, window.location.origin);
        }

        // Close the popup
        setTimeout(() => {
          window.close();
        }, 1000);
      } else {
        console.warn('No parent window found - callback may not be in popup');
      }
    }
  }, []);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <Text style={{ fontSize: 18, marginBottom: 10 }}>Processing Google Integration...</Text>
      <Text style={{ color: '#666', textAlign: 'center' }}>
        Please wait while we complete your Google Workspace integration.
        This window will close automatically.
      </Text>
    </View>
  );
}