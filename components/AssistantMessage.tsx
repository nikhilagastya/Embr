import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { EventCard, EventDetails } from './EventCard';
import { AccountChips, Account } from './AccountChips';
import { CalendarIntegrationService } from '../services/calendarIntegration';

interface AssistantMessageProps {
  event: EventDetails;
  availableAccounts?: Account[]; // Now optional - will be fetched if not provided
  defaultAccount?: string;
  onAccountSelect?: (email: string, event: EventDetails) => void;
  onEventCreate?: (event: EventDetails, selectedAccount: string) => Promise<void>;
  onEventCreated?: (eventId: string, calendarLink?: string) => void;
  isCreating?: boolean;
  compact?: boolean;
  autoLoadAccounts?: boolean; // Whether to automatically load accounts from backend
  requireUserConfirmation?: boolean; // Whether to require explicit user action to create event (default: true)
  clickToCreate?: boolean; // Whether clicking account chip immediately creates event (default: false)
}

export const AssistantMessage: React.FC<AssistantMessageProps> = ({
  event,
  availableAccounts: providedAccounts,
  defaultAccount,
  onAccountSelect,
  onEventCreate,
  onEventCreated,
  isCreating = false,
  compact = false,
  autoLoadAccounts = true,
  requireUserConfirmation = true,
  clickToCreate = false,
}) => {
  const [loadedAccounts, setLoadedAccounts] = useState<Account[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(autoLoadAccounts && !providedAccounts);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Use provided accounts or loaded accounts
  const availableAccounts = providedAccounts || loadedAccounts;

  // Initialize selected account with the first active account or default
  const [selectedAccount, setSelectedAccount] = useState<string>(() => {
    if (defaultAccount) return defaultAccount;
    return '';
  });

  // Load accounts from backend if not provided
  useEffect(() => {
    if (autoLoadAccounts && !providedAccounts) {
      loadUserAccounts();
    }
  }, [autoLoadAccounts, providedAccounts]);

  // Update selected account when accounts are loaded
  useEffect(() => {
    if (availableAccounts.length > 0 && !selectedAccount) {
      const activeAccount = availableAccounts.find(acc => acc.isActive !== false);
      const firstAccount = activeAccount || availableAccounts[0];
      if (firstAccount) {
        setSelectedAccount(firstAccount.email);
      }
    }
  }, [availableAccounts, selectedAccount]);

  const loadUserAccounts = async () => {
    try {
      setLoadingAccounts(true);
      setLoadError(null);

      const accounts = await CalendarIntegrationService.getUserAccounts();
      setLoadedAccounts(accounts);

      console.log(`📋 Loaded ${accounts.length} user accounts`);
    } catch (error) {
      console.error('Failed to load user accounts:', error);
      setLoadError(error instanceof Error ? error.message : 'Failed to load accounts');
    } finally {
      setLoadingAccounts(false);
    }
  };

  const handleAccountSelect = useCallback((email: string) => {
    setSelectedAccount(email);

    // Notify parent component about account selection
    if (onAccountSelect) {
      onAccountSelect(email, event);
    }
  }, [event, onAccountSelect]);

  const handleAccountClick = useCallback(async (email: string) => {
    if (isCreating) return; // Prevent multiple clicks

    setSelectedAccount(email);

    // Immediately create the event when account is clicked
    try {
      if (onEventCreate) {
        // Use custom event creation handler
        await onEventCreate(event, email);
      } else {
        // Use built-in calendar service with proper confirmation
        const result = await CalendarIntegrationService.createEventWithConfirmation(
          event,
          email
        );

        if (result.success && result.eventId) {
          Alert.alert(
            'Event Created! ✅',
            `"${event.title}" has been added to your ${email} calendar.`,
            [
              { text: 'OK' },
              result.calendarLink ? {
                text: 'View Event',
                onPress: () => console.log('Open calendar link:', result.calendarLink),
              } : undefined,
            ].filter(Boolean) as any
          );

          if (onEventCreated) {
            onEventCreated(result.eventId, result.calendarLink);
          }
        }
      }
    } catch (error) {
      console.error('Failed to create event:', error);
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Failed to create the event. Please try again.',
        [{ text: 'OK' }]
      );
    }
  }, [event, onEventCreate, onEventCreated, isCreating]);

  const handleCreateEvent = useCallback(async () => {
    if (!selectedAccount) {
      Alert.alert('Error', 'Please select an account to create the event.');
      return;
    }

    try {
      if (onEventCreate) {
        // Use custom event creation handler
        await onEventCreate(event, selectedAccount);
      } else {
        // Use built-in calendar service with proper confirmation
        const result = await CalendarIntegrationService.createEventWithConfirmation(
          event,
          selectedAccount
        );

        if (result.success && result.eventId) {
          Alert.alert(
            'Event Created! ✅',
            `"${event.title}" has been added to your ${selectedAccount} calendar.`,
            [
              { text: 'OK' },
              result.calendarLink ? {
                text: 'View Event',
                onPress: () => console.log('Open calendar link:', result.calendarLink),
              } : undefined,
            ].filter(Boolean) as any
          );

          if (onEventCreated) {
            onEventCreated(result.eventId, result.calendarLink);
          }
        }
      }
    } catch (error) {
      console.error('Failed to create event:', error);
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Failed to create the event. Please try again.',
        [{ text: 'OK' }]
      );
    }
  }, [event, selectedAccount, onEventCreate, onEventCreated]);

  // Show loading state while fetching accounts
  if (loadingAccounts) {
    return (
      <View style={styles.container}>
        <Text style={styles.confirmationText}>
          I'll help you create this calendar event:
        </Text>
        <EventCard event={event} compact={compact} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading your calendar accounts...</Text>
        </View>
      </View>
    );
  }

  // Show error state if loading failed
  if (loadError) {
    return (
      <View style={styles.container}>
        <EventCard event={event} compact={compact} />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>
            ❌ {loadError}
          </Text>
        </View>
      </View>
    );
  }

  // Filter out accounts that don't have calendar access
  const calendarAccounts = availableAccounts.filter(account =>
    account.isActive !== false
  );

  if (calendarAccounts.length === 0) {
    return (
      <View style={styles.container}>
        <EventCard event={event} compact={compact} />
        <View style={styles.noAccountsContainer}>
          <Text style={styles.noAccountsText}>
            ⚠️ No calendar accounts available. Please connect a Google or Microsoft account to create events.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Event Confirmation Message */}
      <Text style={styles.confirmationText}>
        I'll help you create this calendar event:
      </Text>

      {/* Event Card */}
      <EventCard event={event} compact={compact} />

      {/* Account Selection */}
      <AccountChips
        accounts={calendarAccounts}
        selectedAccount={selectedAccount}
        onAccountSelect={handleAccountSelect}
        disabled={isCreating}
        showProvider={true}
        clickToCreate={clickToCreate}
        isCreating={isCreating}
        onAccountClick={clickToCreate ? handleAccountClick : undefined}
      />

      {/* Instructions */}
      {clickToCreate && !isCreating && (
        <View style={styles.instructionsContainer}>
          <Text style={styles.instructionsText}>
            👆 Click on an account to create the event
          </Text>
        </View>
      )}

      {/* Status Messages */}
      {isCreating && (
        <View style={styles.statusContainer}>
          <Text style={styles.creatingText}>
            🔄 Creating event in {selectedAccount}...
          </Text>
        </View>
      )}

      {selectedAccount && !isCreating && requireUserConfirmation && (
        <View style={styles.statusContainer}>
          <Text style={styles.readyText}>
            ✅ Ready to create event in {selectedAccount}
          </Text>
          <Text style={styles.instructionText}>
            Tap "Create Event" below to confirm
          </Text>
        </View>
      )}

      {selectedAccount && !isCreating && !requireUserConfirmation && (
        <View style={styles.statusContainer}>
          <Text style={styles.readyText}>
            ✅ Event will be created in {selectedAccount}
          </Text>
        </View>
      )}

      {/* Create Event Button - show only when user confirmation is required AND not in click-to-create mode */}
      {selectedAccount && requireUserConfirmation && !clickToCreate && (
        <View style={styles.actionContainer}>
          <TouchableOpacity
            style={[styles.createButton, isCreating && styles.createButtonDisabled]}
            onPress={handleCreateEvent}
            disabled={isCreating}
          >
            <Text style={styles.createButtonText}>
              {isCreating ? 'Creating Event...' : 'Create Event'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  confirmationText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 12,
    textAlign: 'center',
  },
  noAccountsContainer: {
    backgroundColor: '#fef3cd',
    borderRadius: 8,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  noAccountsText: {
    fontSize: 14,
    color: '#92400e',
    textAlign: 'center',
    lineHeight: 20,
  },
  statusContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
    alignItems: 'center',
  },
  creatingText: {
    fontSize: 14,
    color: '#3b82f6',
    fontWeight: '500',
  },
  readyText: {
    fontSize: 14,
    color: '#059669',
    fontWeight: '500',
  },
  instructionText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
    textAlign: 'center',
  },
  loadingContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 16,
    marginTop: 8,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: '#6b7280',
  },
  errorContainer: {
    backgroundColor: '#fef2f2',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  errorText: {
    fontSize: 14,
    color: '#dc2626',
    textAlign: 'center',
  },
  actionContainer: {
    marginTop: 12,
  },
  createButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  createButtonDisabled: {
    backgroundColor: '#9ca3af',
    opacity: 0.6,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  instructionsContainer: {
    backgroundColor: '#f0f9ff',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  instructionsText: {
    fontSize: 14,
    color: '#0369a1',
    textAlign: 'center',
    fontWeight: '500',
  },
});

export default AssistantMessage;