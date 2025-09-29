import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

export interface Account {
  email: string;
  displayName?: string;
  provider?: 'google' | 'microsoft' | 'other';
  isActive?: boolean;
}

interface AccountChipsProps {
  accounts: Account[];
  selectedAccount: string;
  onAccountSelect: (email: string) => void;
  disabled?: boolean;
  showProvider?: boolean;
}

export const AccountChips: React.FC<AccountChipsProps> = ({
  accounts,
  selectedAccount,
  onAccountSelect,
  disabled = false,
  showProvider = false,
}) => {
  const getProviderIcon = (provider?: string) => {
    switch (provider) {
      case 'google':
        return '🔵';
      case 'microsoft':
        return '🔷';
      default:
        return '📧';
    }
  };

  const getDisplayName = (account: Account) => {
    if (account.displayName) {
      return account.displayName;
    }
    // Extract name from email if no display name
    const nameFromEmail = account.email.split('@')[0];
    return nameFromEmail.charAt(0).toUpperCase() + nameFromEmail.slice(1);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Send from:</Text>
      <View style={styles.chipsContainer}>
        {accounts.map((account) => {
          const isSelected = account.email === selectedAccount;
          const isDisabled = disabled || (!account.isActive && account.isActive !== undefined);

          const handlePress = () => {
            if (isDisabled) return;

            if (clickToCreate && onAccountClick) {
              // Click-to-create mode: immediately trigger event creation
              onAccountClick(account.email);
            } else {
              // Normal mode: just select the account
              onAccountSelect(account.email);
            }
          };

          return (
            <TouchableOpacity
              key={account.email}
              style={[
                styles.chip,
                isSelected && styles.chipSelected,
                isDisabled && styles.chipDisabled,
                clickToCreate && styles.chipClickToCreate,
                isCreating && account.email === selectedAccount && styles.chipCreating,
              ]}
              onPress={handlePress}
              disabled={isDisabled || (clickToCreate && isCreating && account.email === selectedAccount)}
              activeOpacity={0.7}
            >
              <View style={styles.chipContent}>
                {showProvider && (
                  <Text style={styles.providerIcon}>
                    {getProviderIcon(account.provider)}
                  </Text>
                )}
                <View style={styles.accountInfo}>
                  <Text style={[
                    styles.accountName,
                    isSelected && styles.accountNameSelected,
                    isDisabled && styles.accountNameDisabled,
                  ]}>
                    {getDisplayName(account)}
                  </Text>
                  <Text style={[
                    styles.accountEmail,
                    isSelected && styles.accountEmailSelected,
                    isDisabled && styles.accountEmailDisabled,
                  ]}>
                    {account.email}
                  </Text>
                </View>
                {!clickToCreate && isSelected && (
                  <Text style={styles.selectedIcon}>✓</Text>
                )}
                {clickToCreate && (
                  <Text style={styles.createIcon}>
                    {isCreating && account.email === selectedAccount ? '⏳' : '📅'}
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 44,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  chipSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#3b82f6',
    borderWidth: 2,
    shadowColor: '#3b82f6',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  chipDisabled: {
    backgroundColor: '#f3f4f6',
    borderColor: '#d1d5db',
    opacity: 0.6,
  },
  chipContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  providerIcon: {
    fontSize: 12,
  },
  accountInfo: {
    flex: 1,
  },
  accountName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    lineHeight: 16,
  },
  accountNameSelected: {
    color: '#1d4ed8',
  },
  accountNameDisabled: {
    color: '#9ca3af',
  },
  accountEmail: {
    fontSize: 11,
    color: '#6b7280',
    lineHeight: 14,
    marginTop: 1,
  },
  accountEmailSelected: {
    color: '#3b82f6',
  },
  accountEmailDisabled: {
    color: '#9ca3af',
  },
  selectedIcon: {
    fontSize: 12,
    color: '#1d4ed8',
    fontWeight: 'bold',
  },
  chipClickToCreate: {
    borderColor: '#10b981',
    borderWidth: 2,
    backgroundColor: '#ecfdf5',
  },
  chipCreating: {
    backgroundColor: '#dbeafe',
    borderColor: '#3b82f6',
    opacity: 0.8,
  },
  createIcon: {
    fontSize: 14,
    color: '#059669',
  },
});

export default AccountChips;