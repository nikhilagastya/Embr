import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { AssistantMessage } from './AssistantMessage';
import { EventDetails } from './EventCard';
import { Account } from './AccountChips';

// Mock service for demonstration
class CalendarService {
  static async createEvent(event: EventDetails, accountEmail: string): Promise<boolean> {
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 2000));

    console.log(`Creating event "${event.title}" in account: ${accountEmail}`);

    // Simulate success/failure (90% success rate)
    return Math.random() > 0.1;
  }

  static async getUserAccounts(): Promise<Account[]> {
    // Simulate fetching user's connected accounts
    return [
      {
        email: 'work@company.com',
        displayName: 'Work Account',
        provider: 'google',
        isActive: true,
      },
      {
        email: 'personal@gmail.com',
        displayName: 'Personal',
        provider: 'google',
        isActive: true,
      },
      {
        email: 'team@organization.com',
        displayName: 'Team Calendar',
        provider: 'microsoft',
        isActive: true,
      },
      {
        email: 'inactive@example.com',
        displayName: 'Inactive Account',
        provider: 'google',
        isActive: false, // This account will appear disabled
      },
    ];
  }
}

export const EventCreationExample: React.FC = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isCreating, setIsCreating] = useState(false);

  // Sample event data
  const sampleEvent: EventDetails = {
    title: 'Team Standup Meeting',
    date: '2024-01-15',
    startTime: '2024-01-15T10:00:00Z',
    endTime: '2024-01-15T10:30:00Z',
    location: 'Conference Room A / Zoom',
    description: 'Weekly team standup to discuss progress, blockers, and upcoming tasks.',
    attendees: [
      {
        email: 'john@company.com',
        displayName: 'John Smith',
        responseStatus: 'accepted',
      },
      {
        email: 'sarah@company.com',
        displayName: 'Sarah Johnson',
        responseStatus: 'tentative',
      },
      {
        email: 'mike@company.com',
        displayName: 'Mike Chen',
        responseStatus: 'needsAction',
      },
    ],
  };

  useEffect(() => {
    // Load user's available accounts
    CalendarService.getUserAccounts().then(setAccounts);
  }, []);

  const handleAccountSelect = (email: string, event: EventDetails) => {
    console.log(`Account selected: ${email} for event: ${event.title}`);
    // Here you could trigger any logic needed when account changes
    // For example, validate account permissions, update UI, etc.
  };

  const handleEventCreate = async (event: EventDetails, selectedAccount: string) => {
    setIsCreating(true);

    try {
      const success = await CalendarService.createEvent(event, selectedAccount);

      if (success) {
        console.log('✅ Event created successfully!');
        // Here you would typically:
        // - Show success message
        // - Update local state
        // - Navigate to calendar view
        // - Refresh calendar data
      } else {
        throw new Error('Failed to create event');
      }
    } catch (error) {
      console.error('❌ Event creation failed:', error);
      // Error handling is done in AssistantMessage component
      throw error;
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        {/* Full Example */}
        <AssistantMessage
          event={sampleEvent}
          availableAccounts={accounts}
          defaultAccount="work@company.com"
          onAccountSelect={handleAccountSelect}
          onEventCreate={handleEventCreate}
          isCreating={isCreating}
        />

        {/* Compact Example */}
        <AssistantMessage
          event={{
            ...sampleEvent,
            title: 'Quick Meeting',
            attendees: sampleEvent.attendees?.slice(0, 2),
          }}
          availableAccounts={accounts}
          onAccountSelect={handleAccountSelect}
          onEventCreate={handleEventCreate}
          compact={true}
        />
      </View>
    </ScrollView>
  );
};

// Usage in your main app component:
export const ExampleUsage = () => {
  return (
    <View style={styles.app}>
      <EventCreationExample />
    </View>
  );
};

const styles = StyleSheet.create({
  app: {
    flex: 1,
    backgroundColor: '#f1f5f9',
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
});

export default EventCreationExample;