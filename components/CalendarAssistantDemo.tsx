import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { AssistantMessage } from './AssistantMessage';
import { EventDetails } from './EventCard';
import { Account } from './AccountChips';

export const CalendarAssistantDemo: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<'initial' | 'event-proposed' | 'event-created'>('initial');

  // Sample accounts (these would come from your backend)
  const sampleAccounts: Account[] = [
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
    {
      email: 'team@organization.com',
      displayName: 'Team Calendar',
      provider: 'google',
      isActive: true,
    },
  ];

  // Sample proposed event
  const proposedEvent: EventDetails = {
    title: 'Team Planning Meeting',
    date: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Day after tomorrow
    startTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 14 * 60 * 60 * 1000).toISOString(), // 2 PM
    endTime: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 15 * 60 * 60 * 1000).toISOString(), // 3 PM
    location: 'Conference Room A',
    description: 'Quarterly planning session to review goals and set priorities for next quarter.',
    attendees: [
      { email: 'sarah@company.com', displayName: 'Sarah Johnson' },
      { email: 'mike@company.com', displayName: 'Mike Chen' },
      { email: 'alex@company.com', displayName: 'Alex Rivera' },
    ],
  };

  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [isCreating, setIsCreating] = useState(false);

  const handleAccountSelect = (email: string, event: EventDetails) => {
    setSelectedAccount(email);
    console.log(`🏷️ Account selected: ${email} for event: ${event.title}`);
  };

  const handleEventCreate = async (event: EventDetails, accountEmail: string) => {
    console.log(`📅 Creating event "${event.title}" in account: ${accountEmail}`);

    setIsCreating(true);

    try {
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Simulate success
      const success = Math.random() > 0.1; // 90% success rate

      if (success) {
        Alert.alert(
          '✅ Event Created Successfully!',
          `"${event.title}" has been added to your ${accountEmail} calendar.`,
          [
            { text: 'Great!', onPress: () => setCurrentStep('event-created') }
          ]
        );
      } else {
        throw new Error('Failed to create event');
      }
    } catch (error) {
      console.error('Event creation failed:', error);
      Alert.alert(
        '❌ Event Creation Failed',
        'Unable to create the event. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsCreating(false);
    }
  };

  const simulateAIProposal = () => {
    setCurrentStep('event-proposed');
    setSelectedAccount(''); // Reset selection
  };

  const resetDemo = () => {
    setCurrentStep('initial');
    setSelectedAccount('');
    setIsCreating(false);
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Calendar Assistant Demo</Text>
          <Text style={styles.headerSubtitle}>
            See how account selection works with real backend integration
          </Text>
        </View>

        {/* Step Indicator */}
        <View style={styles.stepIndicator}>
          <View style={[styles.step, currentStep === 'initial' && styles.stepActive]}>
            <Text style={styles.stepNumber}>1</Text>
            <Text style={styles.stepText}>AI Suggestion</Text>
          </View>
          <View style={styles.stepConnector} />
          <View style={[styles.step, currentStep === 'event-proposed' && styles.stepActive]}>
            <Text style={styles.stepNumber}>2</Text>
            <Text style={styles.stepText}>Account Selection</Text>
          </View>
          <View style={styles.stepConnector} />
          <View style={[styles.step, currentStep === 'event-created' && styles.stepActive]}>
            <Text style={styles.stepNumber}>3</Text>
            <Text style={styles.stepText}>Event Created</Text>
          </View>
        </View>

        {/* Content based on current step */}
        {currentStep === 'initial' && (
          <View style={styles.initialStep}>
            <Text style={styles.aiMessage}>
              🤖 <Text style={styles.aiBold}>AI Assistant:</Text> "I noticed you mentioned a team planning meeting. Would you like me to schedule it for you?"
            </Text>

            <TouchableOpacity style={styles.suggestButton} onPress={simulateAIProposal}>
              <Text style={styles.suggestButtonText}>Yes, create the meeting</Text>
            </TouchableOpacity>
          </View>
        )}

        {currentStep === 'event-proposed' && (
          <View style={styles.eventProposedStep}>
            <Text style={styles.assistantNote}>
              ✨ <Text style={styles.assistantBold}>Now showing account selection:</Text>
            </Text>

            <AssistantMessage
              event={proposedEvent}
              availableAccounts={sampleAccounts}
              defaultAccount="work@company.com"
              onAccountSelect={handleAccountSelect}
              onEventCreate={handleEventCreate}
              isCreating={isCreating}
              clickToCreate={true} // Enable click-to-create mode
              requireUserConfirmation={false} // No separate button needed
            />

            <View style={styles.debugInfo}>
              <Text style={styles.debugTitle}>Debug Info:</Text>
              <Text style={styles.debugText}>Selected Account: {selectedAccount || 'None'}</Text>
              <Text style={styles.debugText}>Available Accounts: {sampleAccounts.length}</Text>
              <Text style={styles.debugText}>Creating: {isCreating ? 'Yes' : 'No'}</Text>
            </View>
          </View>
        )}

        {currentStep === 'event-created' && (
          <View style={styles.successStep}>
            <Text style={styles.successTitle}>🎉 Success!</Text>
            <Text style={styles.successMessage}>
              Your event has been created in the selected Google account.
              The account chips allowed you to choose exactly where to create the event.
            </Text>

            <TouchableOpacity style={styles.resetButton} onPress={resetDemo}>
              <Text style={styles.resetButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Instructions */}
        <View style={styles.instructions}>
          <Text style={styles.instructionsTitle}>How it works:</Text>
          <Text style={styles.instructionStep}>1. AI suggests creating an event</Text>
          <Text style={styles.instructionStep}>2. Account chips show all your connected Google accounts</Text>
          <Text style={styles.instructionStep}>3. You select which account to use</Text>
          <Text style={styles.instructionStep}>4. Click "Create Event" to confirm</Text>
          <Text style={styles.instructionStep}>5. Event is created in the chosen account</Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
  },
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    paddingHorizontal: 16,
  },
  step: {
    alignItems: 'center',
    flex: 1,
  },
  stepActive: {
    opacity: 1,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#e2e8f0',
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 32,
    fontWeight: '600',
    marginBottom: 4,
  },
  stepText: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
  },
  stepConnector: {
    flex: 1,
    height: 2,
    backgroundColor: '#e2e8f0',
    marginHorizontal: 8,
    marginBottom: 20,
  },
  initialStep: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  aiMessage: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
    marginBottom: 16,
  },
  aiBold: {
    fontWeight: '600',
    color: '#1e293b',
  },
  suggestButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignSelf: 'center',
  },
  suggestButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  eventProposedStep: {
    marginBottom: 24,
  },
  assistantNote: {
    fontSize: 14,
    color: '#059669',
    marginBottom: 12,
    textAlign: 'center',
    backgroundColor: '#ecfdf5',
    padding: 8,
    borderRadius: 6,
  },
  assistantBold: {
    fontWeight: '600',
  },
  debugInfo: {
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  debugTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  debugText: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 2,
  },
  successStep: {
    backgroundColor: '#ecfdf5',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#065f46',
    marginBottom: 12,
  },
  successMessage: {
    fontSize: 16,
    color: '#047857',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  resetButton: {
    backgroundColor: '#059669',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  resetButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  instructions: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  instructionsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 12,
  },
  instructionStep: {
    fontSize: 14,
    color: '#64748b',
    marginBottom: 6,
    paddingLeft: 8,
  },
});

export default CalendarAssistantDemo;