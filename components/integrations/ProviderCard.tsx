import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { IntegrationProvider } from '../../types/database';
import { MaterialIcons } from '@expo/vector-icons';

interface ProviderCardProps {
  provider: IntegrationProvider;
  onConnect: () => void;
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

export function ProviderCard({ provider, onConnect }: ProviderCardProps) {
  const { colors } = useTheme();

  const getProviderIcon = () => {
    return providerIcons[provider.name] || '🔗';
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.cardContent}>
        <View style={styles.providerInfo}>
          <View style={styles.iconContainer}>
            {provider.icon_url ? (
              <Image source={{ uri: provider.icon_url }} style={styles.icon} />
            ) : (
              <Text style={styles.iconEmoji}>{getProviderIcon()}</Text>
            )}
          </View>
          <View style={styles.textContainer}>
            <Text style={[styles.providerName, { color: colors.text }]}>
              {provider.display_name}
            </Text>
            <Text style={[styles.providerDescription, { color: colors.textSecondary }]}>
              {provider.description}
            </Text>
            <View style={styles.authTypeContainer}>
              <MaterialIcons name="security" size={12} color={colors.textSecondary} />
              <Text style={[styles.authType, { color: colors.textSecondary }]}>
                {provider.auth_type.toUpperCase()} Authentication
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.connectButton, { backgroundColor: colors.primary }]}
          onPress={() => {
            console.log('🔗 Connect button pressed for provider:', provider.name);
            onConnect();
          }}
        >
          <MaterialIcons name="add" size={20} color="white" />
          <Text style={styles.connectButtonText}>Connect</Text>
        </TouchableOpacity>
      </View>

      {provider.scopes && provider.scopes.length > 0 && (
        <View style={[styles.scopesContainer, { borderTopColor: colors.border }]}>
          <Text style={[styles.scopesTitle, { color: colors.textSecondary }]}>
            Permissions:
          </Text>
          <View style={styles.scopesList}>
            {provider.scopes.slice(0, 3).map((scope, index) => (
              <View key={index} style={[styles.scopeChip, { backgroundColor: colors.background }]}>
                <Text style={[styles.scopeText, { color: colors.textSecondary }]}>
                  {scope.split('.').pop() || scope}
                </Text>
              </View>
            ))}
            {provider.scopes.length > 3 && (
              <Text style={[styles.moreScopes, { color: colors.textSecondary }]}>
                +{provider.scopes.length - 3} more
              </Text>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    overflow: 'hidden',
  },
  cardContent: {
    padding: 16,
  },
  providerInfo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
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
  providerDescription: {
    fontSize: 14,
    marginBottom: 8,
    lineHeight: 20,
  },
  authTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authType: {
    fontSize: 12,
    marginLeft: 4,
    fontWeight: '500',
  },
  connectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  connectButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 6,
  },
  scopesContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  scopesTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  scopesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  scopeChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 4,
  },
  scopeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  moreScopes: {
    fontSize: 11,
    fontStyle: 'italic',
    marginLeft: 4,
  },
});