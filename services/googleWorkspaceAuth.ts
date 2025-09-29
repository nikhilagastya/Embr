import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';

const MCP_BASE_URL = process.env.EXPO_PUBLIC_MCP_BASE_URL;

export class GoogleWorkspaceAuth {
  static async getAuthUrl(): Promise<string | null> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('No active session');
      }

      const response = await fetch(`${MCP_BASE_URL}/auth/google`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (data.success) {
        return data.data.authUrl;
      } else {
        throw new Error(data.error || 'Failed to get auth URL');
      }
    } catch (error) {
      console.error('Error getting Google auth URL:', error);
      return null;
    }
  }

  static async connectGoogleWorkspace(): Promise<{
    success: boolean;
    message: string;
    data?: any;
  }> {
    try {
      console.log('🔗 Starting Google Workspace connection...');

      const authUrl = await this.getAuthUrl();

      if (!authUrl) {
        return {
          success: false,
          message: 'Failed to generate Google authorization URL'
        };
      }

      console.log('📱 Opening Google authorization...');

      // Use different strategies for web vs mobile
      if (Platform.OS === 'web') {
        return await this.connectWithPopup(authUrl);
      } else {
        return await this.connectWithWebBrowser(authUrl);
      }
    } catch (error) {
      console.error('Google Workspace connection error:', error);
      return {
        success: false,
        message: `Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  private static async connectWithPopup(authUrl: string): Promise<{
    success: boolean;
    message: string;
    data?: any;
  }> {
    return new Promise((resolve) => {
      const popup = window.open(
        authUrl,
        'google-auth-popup',
        'width=500,height=600,scrollbars=yes,resizable=yes,left=' +
        (window.screen.width / 2 - 250) + ',top=' +
        (window.screen.height / 2 - 300)
      );

      if (!popup) {
        resolve({
          success: false,
          message: 'Failed to open popup window. Please allow popups for this site.'
        });
        return;
      }

      // Listen for messages from the popup
      const messageListener = (event: MessageEvent) => {
        // Allow messages from localhost:3001 (backend) or same origin
        const allowedOrigins = [
          'http://localhost:3001',
          'https://localhost:3001',
          window.location.origin
        ];

        if (!allowedOrigins.includes(event.origin)) {
          console.log('❌ Ignoring message from unauthorized origin:', event.origin);
          return;
        }

        if (event.data && typeof event.data === 'object') {
          window.removeEventListener('message', messageListener);
          popup.close();

          if (event.data.success) {
            resolve({
              success: true,
              message: event.data.data.message,
              data: event.data.data
            });
          } else {
            resolve({
              success: false,
              message: event.data.error || 'Authorization failed'
            });
          }
        }
      };

      window.addEventListener('message', messageListener);

      // Check if popup was closed manually
      const checkClosed = setInterval(() => {
        if (popup.closed) {
          clearInterval(checkClosed);
          window.removeEventListener('message', messageListener);
          resolve({
            success: false,
            message: 'Authorization cancelled by user'
          });
        }
      }, 1000);

      // Timeout after 5 minutes
      setTimeout(() => {
        clearInterval(checkClosed);
        window.removeEventListener('message', messageListener);
        if (!popup.closed) {
          popup.close();
        }
        resolve({
          success: false,
          message: 'Authorization timed out'
        });
      }, 5 * 60 * 1000);
    });
  }

  private static async connectWithWebBrowser(authUrl: string): Promise<{
    success: boolean;
    message: string;
    data?: any;
  }> {
    const result = await WebBrowser.openBrowserAsync(authUrl, {
      showTitle: true,
      toolbarColor: '#4285F4',
      controlsColor: '#ffffff',
    });

    if (result.type === 'cancel') {
      return {
        success: false,
        message: 'Authorization cancelled by user'
      };
    }

    // Wait a moment for the auth flow to complete
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Test if Google connection is now working
    const testResult = await this.testGoogleConnection();

    return testResult;
  }

  static async testGoogleConnection(): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        return { success: false, message: 'No active session' };
      }

      const response = await fetch(`${MCP_BASE_URL}/auth/status`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();
      
      if (data.success && data.data.googleWorkspace.connected) {
        return {
          success: true,
          message: 'Google Workspace is connected and ready!'
        };
      } else {
        return {
          success: false,
          message: 'Google Workspace is not connected'
        };
      }
    } catch (error) {
      return {
        success: false,
        message: `Connection test failed: ${error}`
      };
    }
  }
}