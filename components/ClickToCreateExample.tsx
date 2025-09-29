import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { AssistantMessage } from './AssistantMessage';
import { EventDetails } from './EventCard';
import { Account } from './AccountChips';

export const ClickToCreateExample: React.FC = () => {
  const [isCreating, setIsCreating] = useState(false);

  // Sample accounts
  const accounts: Account[] = [
    {
      email: 'work@company.com',
      displayName: 'Work Account',
      provider: 'google',
      isActive: true,
    },
    {
      email: 'personal@gmail.com',
      displayName: 'Personal Gmail',
      provider: 'google',
      isActive: true,
    },
  ];

  // Sample event
  const event: EventDetails = {
    title: 'Team Meeting',
    date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Tomorrow
    startTime: new Date(Date.now() + 24 * 60 * 60 * 1000 + 14 * 60 * 60 * 1000).toISOString(), // 2 PM
    endTime: new Date(Date.now() + 24 * 60 * 60 * 1000 + 15 * 60 * 60 * 1000).toISOString(), // 3 PM
    location: 'Conference Room A',
    description: 'Weekly team standup meeting',
    attendees: [
      { email: 'john@company.com', displayName: 'John' },
      { email: 'sarah@company.com', displayName: 'Sarah' },
    ],
  };

  const handleAccountSelect = (email: string, event: EventDetails) => {
    console.log(`Account selected: ${email} for event: ${event.title}`);
  };

  const handleEventCreate = async (event: EventDetails, selectedAccount: string) => {
    console.log(`Creating event "${event.title}" in account: ${selectedAccount}`);

    setIsCreating(true);

    try {
      // Simulate event creation
      await new Promise(resolve => setTimeout(resolve, 2000));

      Alert.alert(
        '✅ Event Created!',
        `"${event.title}" has been created in ${selectedAccount}`,
        [{ text: 'Great!' }]
      );
    } catch (error) {
      Alert.alert('❌ Error', 'Failed to create event');
    } finally {
      setIsCreating(false);
    }
  };

  const handleEventCreated = (eventId: string, calendarLink?: string) => {
    console.log('Event created successfully:', { eventId, calendarLink });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Click-to-Create Calendar Event</Text>
        <Text style={styles.subtitle}>
          Simply click on an account chip to create the event instantly!
        </Text>
      </View>

      <AssistantMessage
        event={event}
        availableAccounts={accounts}
        onAccountSelect={handleAccountSelect}
        onEventCreate={handleEventCreate}
        onEventCreated={handleEventCreated}
        isCreating={isCreating}
        clickToCreate={true} // 🎯 This enables the click-to-create mode
        autoLoadAccounts={false}
      />

      <View style={styles.explanation}>
        <Text style={styles.explanationTitle}>How it works:</Text>
        <Text style={styles.explanationText}>• Account chips have green borders and calendar icons</Text>
        <Text style={styles.explanationText}>• Click any chip to instantly create the event in that account</Text>
        <Text style={styles.explanationText}>• No separate "Create Event" button needed</Text>
        <Text style={styles.explanationText}>• Loading state shows while creating the event</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    padding: 16,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  explanation: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  explanationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  explanationText: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 6,
  },
});

export default ClickToCreateExample;