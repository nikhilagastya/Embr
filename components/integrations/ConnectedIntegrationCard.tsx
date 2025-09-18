import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Alert,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { UserIntegration } from '../../types/database';
import { MaterialIcons } from '@expo/vector-icons';
import { IntegratedDataViewer } from './IntegratedDataViewer';

interface ConnectedIntegrationCardProps {
  integration: UserIntegration & {
    integration_providers?: {
      id: string;
      name: string;
      display_name: string;
      icon_url?: string;
    };
  };
  onDisconnect: () => void;
  onSync: () => void;
}

const providerIcons: Record<string, string> = {
  google: '🔵',
  microsoft: '🟦',
  slack: '🟪',
  notion: '⚫',
  github: '⚫',
  trello: '🔵',
  dropbox: '🔵',
  linkedin: '🔵',
  twitter: '⚫',
  zoom: '🔵',
};

export function ConnectedIntegrationCard({
  integration,
  onDisconnect,
  onSync
}: ConnectedIntegrationCardProps) {
  const { colors } = useTheme();
  const [syncing, setSyncing] = useState(false);
  const [showDataViewer, setShowDataViewer] = useState(false);

  const provider = integration.integration_providers;
  const isExpired = integration.token_expires_at &&
    new Date(integration.token_expires_at) < new Date();

  const getProviderIcon = () => {
    if (!provider?.name) return '🔗';
    return providerIcons[provider.name] || '🔗';
  };

  const formatLastSync = () => {
    if (!integration.last_sync_at) return 'Never synced';

    const lastSync = new Date(integration.last_sync_at);
    const now = new Date();
    const diffInMs = now.getTime() - lastSync.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInDays < 7) return `${diffInDays}d ago`;
    return lastSync.toLocaleDateString();
  };

  const handleSync = async () => {
    if (isExpired) {
      Alert.alert(
        'Token Expired',
        'Your access token has expired. Please reconnect this integration.',
        [{ text: 'OK' }]
      );
      return;
    }

    setSyncing(true);
    try {
      await onSync();
    } finally {
      setSyncing(false);
    }
  };

  const getStatusColor = () => {
    if (!integration.is_active) return colors.error;
    if (isExpired) return colors.warning || '#FFA500';
    return colors.success || '#4CAF50';
  };

  const getStatusText = () => {
    if (!integration.is_active) return 'Disconnected';
    if (isExpired) return 'Token Expired';
    return 'Connected';
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={styles.providerInfo}>
          <View style={styles.iconContainer}>
            {provider?.icon_url ? (
              <Image source={{ uri: provider.icon_url }} style={styles.icon} />
            ) : (
              <Text style={styles.iconEmoji}>{getProviderIcon()}</Text>
            )}
          </View>
          <View style={styles.textContainer}>
            <Text style={[styles.providerName, { color: colors.text }]}>
              {provider?.display_name || 'Unknown Provider'}
            </Text>
            <Text style={[styles.accountEmail, { color: colors.textSecondary }]}>
              {integration.account_email || integration.account_name || 'Connected Account'}
            </Text>
            <View style={styles.statusContainer}>
              <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
              <Text style={[styles.statusText, { color: getStatusColor() }]}>
                {getStatusText()}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.menuButton}
          onPress={() => {
            Alert.alert(
              'Integration Options',
              `Manage your ${provider?.display_name || 'integration'} connection`,
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Disconnect', style: 'destructive', onPress: onDisconnect },
              ]
            );
          }}
        >
          <MaterialIcons name="more-vert" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <View style={styles.details}>
        <View style={styles.detailRow}>
          <MaterialIcons name="schedule" size={16} color={colors.textSecondary} />
          <Text style={[styles.detailText, { color: colors.textSecondary }]}>
            Last sync: {formatLastSync()}
          </Text>
        </View>

        {integration.scopes && integration.scopes.length > 0 && (
          <View style={styles.detailRow}>
            <MaterialIcons name="security" size={16} color={colors.textSecondary} />
            <Text style={[styles.detailText, { color: colors.textSecondary }]}>
              {integration.scopes.length} permission{integration.scopes.length !== 1 ? 's' : ''} granted
            </Text>
          </View>
        )}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[
            styles.actionButton,
            styles.syncButton,
            { backgroundColor: colors.primary },
            (syncing || isExpired) && styles.disabledButton
          ]}
          onPress={handleSync}
          disabled={syncing || isExpired}
        >
          <MaterialIcons
            name={syncing ? "sync" : "refresh"}
            size={16}
            color="white"
            style={syncing ? styles.spinning : undefined}
          />
          <Text style={styles.actionButtonText}>
            {syncing ? 'Syncing...' : 'Sync Now'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.viewButton, { borderColor: colors.border }]}
          onPress={() => setShowDataViewer(true)}
        >
          <MaterialIcons name="visibility" size={16} color={colors.textSecondary} />
          <Text style={[styles.viewButtonText, { color: colors.textSecondary }]}>
            View Data
          </Text>
        </TouchableOpacity>
      </View>

      {/* Data Viewer Modal */}
      <IntegratedDataViewer
        integration={integration}
        visible={showDataViewer}
        onClose={() => setShowDataViewer(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  providerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  iconEmoji: {
    fontSize: 24,
  },
  textContainer: {
    flex: 1,
  },
  providerName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  accountEmail: {
    fontSize: 14,
    marginBottom: 8,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  menuButton: {
    padding: 4,
  },
  details: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailText: {
    fontSize: 13,
    marginLeft: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  syncButton: {
    // backgroundColor set dynamically
  },
  viewButton: {
    borderWidth: 1,
  },
  disabledButton: {
    opacity: 0.6,
  },
  actionButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  viewButtonText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  spinning: {
    // Note: CSS-like animations aren't directly supported in React Native
    // You would need to use Animated API for rotation animation
  },
});