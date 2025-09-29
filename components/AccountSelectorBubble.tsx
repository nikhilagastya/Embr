import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { listGoogleIntegrations, Integration } from '../services/integrations';
import { useTheme } from '../contexts/ThemeContext';
import { AccountAvatar } from './AccountAvatar';

const SELECTED_ACCOUNT_KEY = 'selected_account_email';
const SELECTED_INTEGRATION_KEY = 'selected_integration_id';

interface AccountSelectorBubbleProps {
  onAccountSelect: (accountEmail: string, integrationId: string) => void;
  selectedAccount?: string;
  disabled?: boolean;
}

export const AccountSelectorBubble: React.FC<AccountSelectorBubbleProps> = ({
  onAccountSelect,
  selectedAccount,
  disabled = false,
}) => {
  const { colors } = useTheme();
  const [showModal, setShowModal] = useState(false);
  const [accounts, setAccounts] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAccounts();
  }, []);

  const loadAccounts = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('🔄 Loading Google integrations...');
      const integrations = await listGoogleIntegrations();
      console.log('✅ Loaded integrations:', integrations);

      // Filter for active accounts that have an email address
      const activeAccounts = integrations.filter(i =>
        i.is_active && i.account_email && i.account_email.trim() !== ''
      );

      console.log('✅ Filtered active accounts with emails:', activeAccounts);
      setAccounts(activeAccounts);

      // Try to load last selected account from storage
      const savedEmail = await AsyncStorage.getItem(SELECTED_ACCOUNT_KEY);
      const savedIntegrationId = await AsyncStorage.getItem(SELECTED_INTEGRATION_KEY);

      if (savedEmail && savedIntegrationId) {
        // Check if saved account still exists in active accounts
        const savedAccount = activeAccounts.find(a => a.account_email === savedEmail && a.id === savedIntegrationId);
        if (savedAccount) {
          console.log('🎯 Restoring saved account:', savedEmail);
          onAccountSelect(savedEmail, savedIntegrationId);
          return;
        }
      }

      // Auto-select first account if none selected or saved account not found
      if (!selectedAccount && activeAccounts.length > 0) {
        const firstAccount = activeAccounts[0];
        if (firstAccount.account_email) {
          console.log('🎯 Auto-selecting first account:', firstAccount.account_email);
          onAccountSelect(firstAccount.account_email, firstAccount.id);
          // Save to storage
          await AsyncStorage.setItem(SELECTED_ACCOUNT_KEY, firstAccount.account_email);
          await AsyncStorage.setItem(SELECTED_INTEGRATION_KEY, firstAccount.id);
        }
      }
    } catch (err) {
      console.error('❌ Error loading accounts:', err);
      setError(err instanceof Error ? err.message : 'Failed to load accounts');
    } finally {
      setLoading(false);
    }
  };

  const handleAccountPress = async (account: Integration) => {
    if (account.account_email) {
      console.log('✅ Selected account:', account.account_email, account.id);
      onAccountSelect(account.account_email, account.id);
      // Save to AsyncStorage
      await AsyncStorage.setItem(SELECTED_ACCOUNT_KEY, account.account_email);
      await AsyncStorage.setItem(SELECTED_INTEGRATION_KEY, account.id);
      setShowModal(false);
    }
  };

  const getSelectedAccount = () => {
    return accounts.find(a => a.account_email === selectedAccount);
  };

  const styles = StyleSheet.create({
    container: {
      // No padding - will be positioned inside input container
    },
    bubble: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.surfaceVariant,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 2,
      elevation: 2,
    },
    bubbleDisabled: {
      opacity: 0.5,
    },
    errorBubble: {
      backgroundColor: colors.error + '10',
      borderColor: colors.error + '40',
    },
    loadingText: {
      fontSize: 13,
      color: colors.textSecondary,
      marginLeft: 4,
    },
    errorText: {
      fontSize: 13,
      color: colors.error,
      marginLeft: 4,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalContainer: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 20,
      width: '90%',
      maxWidth: 400,
      maxHeight: '70%',
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 12,
      elevation: 10,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.text,
    },
    closeButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceVariant,
      justifyContent: 'center',
      alignItems: 'center',
    },
    accountItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      borderRadius: 12,
      marginBottom: 8,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    accountItemSelected: {
      backgroundColor: colors.primary + '15',
      borderColor: colors.primary,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 3,
    },
    accountInfo: {
      flex: 1,
      marginLeft: 12,
    },
    accountName: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 2,
    },
    accountEmail: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    accountsList: {
      flex: 1,
      minHeight: 100,
    },
    listContent: {
      paddingBottom: 8,
    },
    emptyState: {
      padding: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyStateText: {
      fontSize: 15,
      color: colors.textSecondary,
      textAlign: 'center',
      marginTop: 12,
      lineHeight: 22,
    },
    retryButton: {
      marginTop: 16,
      paddingHorizontal: 20,
      paddingVertical: 10,
      backgroundColor: colors.primary,
      borderRadius: 8,
    },
    retryButtonText: {
      color: '#ffffff',
      fontWeight: '600',
      fontSize: 14,
    },
  });

  if (loading && accounts.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.bubble}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.container}>
        <TouchableOpacity
          style={[styles.bubble, styles.errorBubble]}
          onPress={loadAccounts}
        >
          <Ionicons name="warning-outline" size={22} color={colors.error} />
        </TouchableOpacity>
      </View>
    );
  }

  if (accounts.length === 0) {
    return null;
  }

  const selectedAcc = getSelectedAccount();

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.bubble, disabled && styles.bubbleDisabled]}
        onPress={() => setShowModal(true)}
        disabled={disabled}
        activeOpacity={0.7}
      >
        {selectedAcc ? (
          <AccountAvatar
            email={selectedAcc.account_email || ''}
            name={selectedAcc.account_name || undefined}
            size={36}
            fontSize={14}
          />
        ) : (
          <Ionicons name="person-circle-outline" size={28} color={colors.primary} />
        )}
      </TouchableOpacity>

      <Modal
        visible={showModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowModal(false)}
        >
          <Pressable
            style={styles.modalContainer}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Account</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setShowModal(false)}
              >
                <Ionicons name="close" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.accountsList}>
              {accounts.length === 0 ? (
                <View style={styles.emptyState}>
                  <Ionicons name="mail-outline" size={48} color={colors.textSecondary} />
                  <Text style={styles.emptyStateText}>
                    No accounts found. Please connect a Google account from the Integrations tab.
                  </Text>
                  <TouchableOpacity
                    style={styles.retryButton}
                    onPress={() => {
                      setShowModal(false);
                      loadAccounts();
                    }}
                  >
                    <Text style={styles.retryButtonText}>Refresh</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <FlatList
                  data={accounts}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={[
                        styles.accountItem,
                        item.account_email === selectedAccount && styles.accountItemSelected,
                      ]}
                      onPress={() => handleAccountPress(item)}
                      activeOpacity={0.7}
                    >
                      <AccountAvatar
                        email={item.account_email || ''}
                        name={item.account_name || undefined}
                        size={48}
                        fontSize={18}
                      />
                      <View style={styles.accountInfo}>
                        {item.account_name && item.account_name.trim() !== '' && (
                          <Text style={styles.accountName} numberOfLines={1}>
                            {item.account_name}
                          </Text>
                        )}
                        <Text style={styles.accountEmail} numberOfLines={1}>
                          {item.account_email || 'Unknown Account'}
                        </Text>
                      </View>
                      {item.account_email === selectedAccount && (
                        <Ionicons name="checkmark-circle" size={26} color={colors.primary} />
                      )}
                    </TouchableOpacity>
                  )}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.listContent}
                  nestedScrollEnabled={true}
                />
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};