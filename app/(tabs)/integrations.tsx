import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Switch,
  Alert,
  ActivityIndicator,
  Modal,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { IntegrationHubService } from '../../services/integrationHubService';
import { DataSyncService } from '../../services/dataSyncService';

interface Integration {
  id: string;
  provider_name: string;
  provider_display_name: string;
  account_email: string;
  account_name: string;
  is_primary: boolean;
  is_active: boolean;
  sync_status: string;
  capabilities: string[];
  provider_icon?: string;
}

interface Provider {
  id: string;
  name: string;
  display_name: string;
  description: string;
  icon_url: string;
  capabilities: string[];
  is_active: boolean;
}

export default function IntegrationsScreen() {
  const { colors } = useTheme();

  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isConnecting, setIsConnecting] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<string | null>(null);

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    gradient: {
      flex: 1,
    },
    header: {
      padding: 20,
      paddingTop: 10,
    },
    title: {
      fontSize: 28,
      fontWeight: 'bold',
      color: colors.text,
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 16,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    content: {
      flex: 1,
      padding: 20,
    },
    section: {
      marginBottom: 24,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 16,
    },
    integrationCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    integrationHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    providerIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      marginRight: 12,
      backgroundColor: colors.surfaceVariant,
    },
    integrationInfo: {
      flex: 1,
    },
    providerName: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
    },
    accountEmail: {
      fontSize: 14,
      color: colors.textSecondary,
      marginTop: 2,
    },
    statusContainer: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    statusIndicator: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 6,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '500',
    },
    primaryBadge: {
      backgroundColor: colors.primary,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
      marginLeft: 8,
    },
    primaryText: {
      color: 'white',
      fontSize: 10,
      fontWeight: '600',
    },
    integrationDetails: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 12,
    },
    capabilities: {
      flexDirection: 'row',
      flex: 1,
    },
    capabilityChip: {
      backgroundColor: colors.surfaceVariant,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
      marginRight: 6,
    },
    capabilityText: {
      fontSize: 11,
      color: colors.textSecondary,
    },
    addButton: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      padding: 16,
      alignItems: 'center',
      marginTop: 8,
    },
    addButtonText: {
      color: 'white',
      fontSize: 16,
      fontWeight: '600',
    },
    emptyState: {
      alignItems: 'center',
      padding: 40,
    },
    emptyIcon: {
      marginBottom: 16,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 8,
    },
    emptyDescription: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'flex-end',
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      maxHeight: '80%',
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: 'bold',
      color: colors.text,
      marginBottom: 20,
      textAlign: 'center',
    },
    providerCard: {
      backgroundColor: colors.background,
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    providerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 8,
    },
    providerInfo: {
      flex: 1,
      marginLeft: 12,
    },
    providerTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
    },
    providerDescription: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    connectButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
    },
    connectButtonText: {
      color: 'white',
      fontSize: 12,
      fontWeight: '600',
    },
    loadingIndicator: {
      marginLeft: 8,
    },
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const [integrationsData, providersData] = await Promise.all([
        IntegrationHubService.getUserIntegrations(),
        IntegrationHubService.getAvailableProviders(),
      ]);

      setIntegrations(integrationsData);
      setProviders(providersData);
    } catch (error) {
      console.error('Error loading integration data:', error);
      Alert.alert('Error', 'Failed to load integrations');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

  const handleConnect = async (provider: Provider) => {
    try {
      setIsConnecting(provider.id);
      await IntegrationHubService.connectProvider(provider.name);
      await loadData();
      setShowAddModal(false);
    } catch (error) {
      console.error('Error connecting provider:', error);
      Alert.alert('Connection Failed', 'Failed to connect to ' + provider.display_name);
    } finally {
      setIsConnecting(null);
    }
  };

  const handleDisconnect = async (integration: Integration) => {
    Alert.alert(
      'Disconnect Account',
      `Are you sure you want to disconnect ${integration.account_email}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            try {
              await IntegrationHubService.disconnectIntegration(integration.id);
              await loadData();
            } catch (error) {
              Alert.alert('Error', 'Failed to disconnect account');
            }
          },
        },
      ]
    );
  };

  const toggleSync = async (integration: Integration, enabled: boolean) => {
    try {
      await IntegrationHubService.updateSyncSettings(integration.id, { sync_enabled: enabled });
      await loadData();
    } catch (error) {
      Alert.alert('Error', 'Failed to update sync settings');
    }
  };

  const handleManualSync = async (integration: Integration) => {
    try {
      setIsSyncing(integration.id);
      await DataSyncService.syncIntegration(integration.id);
      await loadData();
      Alert.alert('Success', 'Data synchronized successfully');
    } catch (error) {
      console.error('Error syncing integration:', error);
      Alert.alert('Sync Failed', 'Failed to synchronize data. Please try again.');
    } finally {
      setIsSyncing(null);
    }
  };

  const handleSyncAll = async () => {
    try {
      setIsRefreshing(true);
      await DataSyncService.syncAllIntegrations();
      await loadData();
      Alert.alert('Success', 'All integrations synchronized successfully');
    } catch (error) {
      console.error('Error syncing all integrations:', error);
      Alert.alert('Sync Failed', 'Failed to synchronize all integrations');
    } finally {
      setIsRefreshing(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
        return '#10B981';
      case 'syncing':
        return '#F59E0B';
      case 'error':
        return '#EF4444';
      default:
        return colors.textSecondary;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'success':
        return 'Connected';
      case 'syncing':
        return 'Syncing';
      case 'error':
        return 'Error';
      default:
        return 'Pending';
    }
  };

  const renderIntegration = (integration: Integration) => (
    <View key={integration.id} style={styles.integrationCard}>
      <View style={styles.integrationHeader}>
        <Image
          source={{ uri: integration.provider_icon || 'https://via.placeholder.com/40' }}
          style={styles.providerIcon}
        />
        <View style={styles.integrationInfo}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.providerName}>{integration.provider_display_name}</Text>
            {integration.is_primary && (
              <View style={styles.primaryBadge}>
                <Text style={styles.primaryText}>PRIMARY</Text>
              </View>
            )}
          </View>
          <Text style={styles.accountEmail}>{integration.account_email}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <TouchableOpacity
            onPress={() => handleManualSync(integration)}
            disabled={isSyncing === integration.id}
            style={{ marginRight: 12 }}
          >
            {isSyncing === integration.id ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name="sync-outline" size={24} color={colors.primary} />
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDisconnect(integration)}>
            <Ionicons name="close-circle-outline" size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.integrationDetails}>
        <View style={styles.capabilities}>
          {integration.capabilities.slice(0, 3).map((capability, index) => (
            <View key={index} style={styles.capabilityChip}>
              <Text style={styles.capabilityText}>
                {capability.charAt(0).toUpperCase() + capability.slice(1)}
              </Text>
            </View>
          ))}
          {integration.capabilities.length > 3 && (
            <View style={styles.capabilityChip}>
              <Text style={styles.capabilityText}>+{integration.capabilities.length - 3}</Text>
            </View>
          )}
        </View>

        <View style={styles.statusContainer}>
          <View
            style={[styles.statusIndicator, { backgroundColor: getStatusColor(integration.sync_status) }]}
          />
          <Text style={[styles.statusText, { color: getStatusColor(integration.sync_status) }]}>
            {getStatusText(integration.sync_status)}
          </Text>
        </View>

        <Switch
          value={integration.is_active}
          onValueChange={(enabled) => toggleSync(integration, enabled)}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={'white'}
        />
      </View>
    </View>
  );

  const renderAddModal = () => (
    <Modal visible={showAddModal} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}>
            <Text style={styles.modalTitle}>Add Integration</Text>
            <TouchableOpacity
              style={{ position: 'absolute', right: 0 }}
              onPress={() => setShowAddModal(false)}
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView>
            {providers.map((provider) => (
              <View key={provider.id} style={styles.providerCard}>
                <View style={styles.providerHeader}>
                  <Image source={{ uri: provider.icon_url }} style={styles.providerIcon} />
                  <View style={styles.providerInfo}>
                    <Text style={styles.providerTitle}>{provider.display_name}</Text>
                    <Text style={styles.providerDescription}>{provider.description}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.connectButton}
                    onPress={() => handleConnect(provider)}
                    disabled={isConnecting === provider.id}
                  >
                    {isConnecting === provider.id ? (
                      <ActivityIndicator size="small" color="white" />
                    ) : (
                      <Text style={styles.connectButtonText}>Connect</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.subtitle, { marginTop: 16 }]}>Loading integrations...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={[colors.background, colors.surfaceVariant]} style={styles.gradient}>
        <View style={styles.header}>
          <Text style={styles.title}>Integration Hub</Text>
          <Text style={styles.subtitle}>
            Connect multiple accounts and services to unify your data across platforms
          </Text>
        </View>

        <ScrollView
          style={styles.content}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        >
          <View style={styles.section}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.sectionTitle}>Connected Accounts</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {integrations.length > 0 && (
                  <TouchableOpacity
                    onPress={handleSyncAll}
                    disabled={isRefreshing}
                    style={{ marginRight: 16 }}
                  >
                    {isRefreshing ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      <Ionicons name="sync" size={24} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={() => setShowAddModal(true)}>
                  <Ionicons name="add-circle-outline" size={24} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </View>

            {integrations.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="link-outline" size={64} color={colors.textSecondary} style={styles.emptyIcon} />
                <Text style={styles.emptyTitle}>No Integrations Yet</Text>
                <Text style={styles.emptyDescription}>
                  Connect your accounts to access emails, calendars, files, and more from multiple services in one place.
                </Text>
                <TouchableOpacity style={styles.addButton} onPress={() => setShowAddModal(true)}>
                  <Text style={styles.addButtonText}>Add Your First Integration</Text>
                </TouchableOpacity>
              </View>
            ) : (
              integrations.map(renderIntegration)
            )}
          </View>
        </ScrollView>

        {renderAddModal()}
      </LinearGradient>
    </SafeAreaView>
  );
}