import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { IntegrationService } from '../../services/integrationService';
import { OAuthService } from '../../services/oauthService';
import { HybridGoogleAuth } from '../../services/hybridGoogleAuth';
import { IntegrationProvider, UserIntegration } from '../../types/database';
import { MaterialIcons } from '@expo/vector-icons';
import { ProviderCard } from '../../components/integrations/ProviderCard';
import { ConnectedIntegrationCard } from '../../components/integrations/ConnectedIntegrationCard';
import BackendDataViewer from '../../components/integrations/BackendDataViewer';

export default function IntegrationsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();

  const [availableProviders, setAvailableProviders] = useState<IntegrationProvider[]>([]);
  const [userIntegrations, setUserIntegrations] = useState<UserIntegration[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'available' | 'connected'>('connected');
  const [showUnifiedViewer, setShowUnifiedViewer] = useState(false);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    try {
      setLoading(true);
      console.log('📊 Loading integration data...');

      const [providers, integrations] = await Promise.all([
        IntegrationService.getAvailableProviders(),
        IntegrationService.getUserIntegrations(user?.id || '')
      ]);

      console.log('📋 Available providers:', providers.length);
      console.log('🔗 User integrations:', integrations.length);
      console.log('📝 Providers:', providers.map(p => p.name));

      setAvailableProviders(providers);
      setUserIntegrations(integrations);
    } catch (error) {
      console.error('Error loading integration data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleConnectProvider = async (provider: IntegrationProvider) => {
    try {
      if (!user?.id) {
        console.error('❌ User not authenticated');
        return;
      }

      console.log('🔗 Connecting to provider:', provider.display_name);

      // Use HybridGoogleAuth for Google, OAuthService for others
      if (provider.name === 'google') {
        console.log('🔄 Using HybridGoogleAuth for Google integration...');
        await HybridGoogleAuth.startIntegration();
        // The redirect will happen automatically
      } else {
        // Pass a success callback to refresh the data
        const success = await OAuthService.initiateOAuth(provider, user.id, async () => {
          console.log('✅ OAuth success callback - reloading data');
          await loadData();
        });

        if (success) {
          console.log('✅ Provider connection successful');
          await loadData(); // Reload data to show new connection
        }
      }
    } catch (error) {
      console.error('❌ Error connecting provider:', error);
      // For web compatibility, just log the error - you could show a toast notification instead
      console.error(`Failed to connect to ${provider.display_name}: ${error.message}`);
    }
  };

  const handleDisconnectIntegration = async (integration: UserIntegration) => {
    // For web compatibility, use window.confirm instead of Alert.alert
    const shouldDisconnect = confirm(`Are you sure you want to disconnect from ${integration.account_email || 'this account'}?`);

    if (shouldDisconnect) {
      try {
        const success = await IntegrationService.deleteUserIntegration(integration.id);
        if (success) {
          console.log('✅ Integration disconnected successfully');
          await loadData();
        } else {
          console.error('❌ Failed to disconnect integration');
        }
      } catch (error) {
        console.error('❌ Error disconnecting integration:', error);
      }
    }
  };

  const handleSyncIntegration = async (integration: UserIntegration) => {
    try {
      console.log('🔄 Starting data sync for integration:', integration.account_email);
      const success = await IntegrationService.syncIntegrationData(integration.id, 'all');
      if (success) {
        console.log('✅ Data sync completed successfully');
        await loadData();
      } else {
        console.error('❌ Failed to sync data');
      }
    } catch (error) {
      console.error('❌ Error syncing integration:', error);
    }
  };

  const connectedProviderIds = new Set(userIntegrations.map(integration => integration.provider_id));
  const unconnectedProviders = availableProviders.filter(provider => !connectedProviderIds.has(provider.id));

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Loading integrations...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          🔗 Integration Hub
        </Text>
        <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
          Connect your accounts and sync data
        </Text>
      </View>

      {/* Tab Bar */}
      <View style={[styles.tabBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'connected' && { borderBottomColor: colors.primary }
          ]}
          onPress={() => setActiveTab('connected')}
        >
          <MaterialIcons
            name="link"
            size={20}
            color={activeTab === 'connected' ? colors.primary : colors.textSecondary}
          />
          <Text style={[
            styles.tabText,
            { color: activeTab === 'connected' ? colors.primary : colors.textSecondary }
          ]}>
            Connected ({userIntegrations.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'available' && { borderBottomColor: colors.primary }
          ]}
          onPress={() => setActiveTab('available')}
        >
          <MaterialIcons
            name="add-circle-outline"
            size={20}
            color={activeTab === 'available' ? colors.primary : colors.textSecondary}
          />
          <Text style={[
            styles.tabText,
            { color: activeTab === 'available' ? colors.primary : colors.textSecondary }
          ]}>
            Available ({unconnectedProviders.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
        }
      >
        {activeTab === 'connected' ? (
          <View style={styles.section}>
            {userIntegrations.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialIcons name="link-off" size={64} color={colors.textSecondary} />
                <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
                  No Integrations Connected
                </Text>
                <Text style={[styles.emptyStateSubtitle, { color: colors.textSecondary }]}>
                  Connect your accounts to start syncing data
                </Text>
                <TouchableOpacity
                  style={[styles.connectButton, { backgroundColor: colors.primary }]}
                  onPress={() => setActiveTab('available')}
                >
                  <Text style={styles.connectButtonText}>Browse Available Integrations</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    Connected Accounts
                  </Text>
                  {userIntegrations.some(integration => integration.integration_providers?.name === 'google') && (
                    <TouchableOpacity
                      style={[styles.unifiedViewButton, { backgroundColor: colors.primary }]}
                      onPress={() => setShowUnifiedViewer(true)}
                    >
                      <MaterialIcons name="dashboard" size={20} color="white" />
                      <Text style={styles.unifiedViewButtonText}>🌐 Unified View</Text>
                    </TouchableOpacity>
                  )}
                </View>

                {userIntegrations.map((integration) => (
                  <ConnectedIntegrationCard
                    key={integration.id}
                    integration={integration}
                    onDisconnect={() => handleDisconnectIntegration(integration)}
                    onSync={() => handleSyncIntegration(integration)}
                  />
                ))}
              </>
            )}
          </View>
        ) : (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Available Integrations
            </Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
              Connect to your favorite services and start syncing data
            </Text>
            {unconnectedProviders.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialIcons name="cloud-off" size={64} color={colors.textSecondary} />
                <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
                  No Available Providers
                </Text>
                <Text style={[styles.emptyStateSubtitle, { color: colors.textSecondary }]}>
                  Run the database migration to add integration providers
                </Text>
              </View>
            ) : (
              unconnectedProviders.map((provider) => (
                <ProviderCard
                  key={provider.id}
                  provider={provider}
                  onConnect={() => {
                    console.log('🎯 ProviderCard onConnect triggered for:', provider.name);
                    handleConnectProvider(provider);
                  }}
                />
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Backend Data Viewer Modal */}
      <BackendDataViewer
        userId={user?.id || ''}
        visible={showUnifiedViewer}
        onClose={() => setShowUnifiedViewer(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  section: {
    padding: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
  },
  unifiedViewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    marginLeft: 12,
  },
  unifiedViewButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  sectionSubtitle: {
    fontSize: 16,
    marginBottom: 20,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateSubtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
  },
  connectButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  connectButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});