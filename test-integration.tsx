import React from 'react';
import { View, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native';
import { IntegrationService } from './services/integrationService';
import { OAuthService } from './services/oauthService';

export function TestIntegrationScreen() {
  const testDatabaseConnection = async () => {
    try {
      console.log('🧪 Testing database connection...');
      const providers = await IntegrationService.getAvailableProviders();
      console.log('📋 Found providers:', providers);

      Alert.alert(
        'Database Test',
        `Found ${providers.length} providers:\n${providers.map(p => p.name).join(', ')}`
      );
    } catch (error) {
      console.error('❌ Database test failed:', error);
      Alert.alert('Database Error', error.message);
    }
  };

  const testGoogleAuth = async () => {
    try {
      console.log('🧪 Testing Google auth...');
      const { signInWithGoogle } = require('./services/auth-simple');

      Alert.alert(
        'Google Auth Test',
        'This will test the Google authentication flow',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Test',
            onPress: async () => {
              try {
                const result = await signInWithGoogle();
                console.log('✅ Google auth result:', result);
                Alert.alert('Success', 'Google auth test completed - check console');
              } catch (error) {
                console.error('❌ Google auth failed:', error);
                Alert.alert('Error', error.message);
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('❌ Google auth test setup failed:', error);
      Alert.alert('Error', error.message);
    }
  };

  const createTestProvider = async () => {
    try {
      console.log('🧪 Creating test provider...');

      // Directly insert a test provider
      const { supabase } = require('./lib/supabase');

      const testProvider = {
        name: 'google',
        display_name: 'Google Workspace Test',
        description: 'Test Google provider',
        auth_type: 'oauth2',
        auth_config: {
          client_id: 'test',
          auth_url: 'https://accounts.google.com/o/oauth2/v2/auth',
          token_url: 'https://oauth2.googleapis.com/token'
        },
        scopes: [
          'https://www.googleapis.com/auth/gmail.readonly',
          'https://www.googleapis.com/auth/drive',
          'https://www.googleapis.com/auth/calendar'
        ],
        is_active: true
      };

      const { data, error } = await supabase
        .from('integration_providers')
        .upsert(testProvider, { onConflict: 'name' })
        .select();

      if (error) {
        console.error('❌ Failed to create test provider:', error);
        Alert.alert('Error', `Failed to create provider: ${error.message}`);
      } else {
        console.log('✅ Test provider created:', data);
        Alert.alert('Success', 'Test provider created successfully!');
      }
    } catch (error) {
      console.error('❌ Test provider creation failed:', error);
      Alert.alert('Error', error.message);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Integration Testing</Text>

      <TouchableOpacity style={styles.button} onPress={testDatabaseConnection}>
        <Text style={styles.buttonText}>Test Database Connection</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.button} onPress={createTestProvider}>
        <Text style={styles.buttonText}>Create Test Provider</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.button} onPress={testGoogleAuth}>
        <Text style={styles.buttonText}>Test Google Auth</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 30,
  },
  button: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 15,
    minWidth: 200,
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
});