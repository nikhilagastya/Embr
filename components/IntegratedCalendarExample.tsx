import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, RefreshControl } from 'react-native';
import { AssistantMessage } from './AssistantMessage';
import { EventDetails } from './EventCard';
import { Account } from './AccountChips';
import { CalendarIntegrationService } from '../services/calendarIntegration';
import { useAuth } from '../contexts/AuthContext'; // Assuming you have auth context

interface DashboardData {
  accounts: Account[];
  recentEvents: any[];
  recentEmails: any[];
  driveFiles: any[];
}

export const IntegratedCalendarExample: React.FC = () => {
  const { user } = useAuth(); // Get current user from auth context
  const [dashboardData, setDashboardData] = useState<DashboardData>({
    accounts: [],
    recentEvents: [],
    recentEmails: [],
    driveFiles: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Sample event that might come from AI assistant
  const [proposedEvent, setProposedEvent] = useState<EventDetails>({
    title: 'Weekly Team Standup',
    date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0], // Tomorrow
    startTime: new Date(Date.now() + 24 * 60 * 60 * 1000 + 10 * 60 * 60 * 1000).toISOString(), // Tomorrow at 10 AM
    endTime: new Date(Date.now() + 24 * 60 * 60 * 1000 + 10.5 * 60 * 60 * 1000).toISOString(), // Tomorrow at 10:30 AM
    location: 'Conference Room B',
    description: 'Weekly standup to discuss progress and blockers',
    attendees: [
      { email: 'sarah@company.com', displayName: 'Sarah Johnson' },
      { email: 'mike@company.com', displayName: 'Mike Chen' },
    ],
  });

  const loadDashboardData = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      console.log('🔄 Loading integrated dashboard data...');

      // Load all data in parallel using your backend
      const [accounts, allGoogleData] = await Promise.all([
        CalendarIntegrationService.getUserAccounts(),
        CalendarIntegrationService.getAllGoogleData({
          maxEmails: 10,
          includeCalendar: true,
          includeDrive: true,
        }),
      ]);

      setDashboardData({
        accounts,
        recentEvents: allGoogleData?.aggregated?.events || [],
        recentEmails: allGoogleData?.aggregated?.emails || [],
        driveFiles: allGoogleData?.aggregated?.drive_files || [],
      });

      console.log('✅ Dashboard data loaded successfully');
      console.log(`📊 Found: ${accounts.length} accounts, ${allGoogleData?.aggregated?.events?.length || 0} events, ${allGoogleData?.aggregated?.emails?.length || 0} emails`);

    } catch (error) {
      console.error('❌ Failed to load dashboard data:', error);
      Alert.alert(
        'Error',
        'Failed to load your data. Please check your internet connection and try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user]);

  const handleAccountSelect = (email: string, event: EventDetails) => {
    console.log(`📅 Account selected: ${email} for event: ${event.title}`);
    // Here you could show preview of how the event would look in that calendar
  };

  const handleEventCreated = (eventId: string, calendarLink?: string) => {
    console.log('🎉 Event created successfully!', { eventId, calendarLink });

    // Refresh dashboard to show the new event
    loadDashboardData(true);

    // Clear the proposed event
    setProposedEvent(null as any);
  };

  if (!user) {
    return (
      <View style={styles.container}>
        <Text style={styles.authMessage}>Please log in to manage your calendar events.</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading your integrated data...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => loadDashboardData(true)} />
      }
    >
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Calendar Assistant</Text>
          <Text style={styles.headerSubtitle}>
            Connected to {dashboardData.accounts.length} Google account{dashboardData.accounts.length !== 1 ? 's' : ''}
          </Text>
        </View>

        {/* Event Creation Section */}
        {proposedEvent && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>✨ AI Assistant Proposal</Text>
            <AssistantMessage
              event={proposedEvent}
              availableAccounts={dashboardData.accounts}
              defaultAccount={dashboardData.accounts.find(acc => acc.email.includes('work'))?.email}
              onAccountSelect={handleAccountSelect}
              onEventCreated={handleEventCreated}
              autoLoadAccounts={false} // We already have accounts
              clickToCreate={true} // Enable click-to-create mode
              requireUserConfirmation={false} // No separate button needed
            />
          </View>
        )}

        {/* Recent Events Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📅 Upcoming Events</Text>
          {dashboardData.recentEvents.length > 0 ? (
            <View style={styles.dataList}>
              {dashboardData.recentEvents.slice(0, 5).map((event, index) => (
                <View key={`${event.id}-${index}`} style={styles.dataItem}>
                  <Text style={styles.dataTitle}>{event.summary}</Text>
                  <Text style={styles.dataSubtitle}>
                    {new Date(event.start.dateTime || event.start.date).toLocaleDateString()} • {event.source}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyState}>No upcoming events found</Text>
          )}
        </View>

        {/* Recent Emails Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📧 Recent Emails</Text>
          {dashboardData.recentEmails.length > 0 ? (
            <View style={styles.dataList}>
              {dashboardData.recentEmails.slice(0, 5).map((email, index) => (
                <View key={`${email.id}-${index}`} style={styles.dataItem}>
                  <Text style={styles.dataTitle}>{email.subject}</Text>
                  <Text style={styles.dataSubtitle}>
                    From: {email.from} • {email.source}
                  </Text>
                  <Text style={styles.dataSnippet}>{email.snippet}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyState}>No recent emails found</Text>
          )}
        </View>

        {/* Drive Files Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📁 Recent Drive Files</Text>
          {dashboardData.driveFiles.length > 0 ? (
            <View style={styles.dataList}>
              {dashboardData.driveFiles.slice(0, 5).map((file, index) => (
                <View key={`${file.id}-${index}`} style={styles.dataItem}>
                  <Text style={styles.dataTitle}>{file.name}</Text>
                  <Text style={styles.dataSubtitle}>
                    Modified: {new Date(file.modifiedTime).toLocaleDateString()} • {file.source}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyState}>No recent files found</Text>
          )}
        </View>

        {/* Accounts Status Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔗 Connected Accounts</Text>
          <View style={styles.accountsList}>
            {dashboardData.accounts.map((account) => (
              <View key={account.email} style={styles.accountItem}>
                <Text style={styles.accountEmail}>{account.email}</Text>
                <View style={[styles.statusDot, account.isActive ? styles.statusActive : styles.statusInactive]} />
              </View>
            ))}
          </View>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    fontSize: 16,
    color: '#6b7280',
  },
  authMessage: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    margin: 24,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 24,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#64748b',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 12,
  },
  dataList: {
    gap: 12,
  },
  dataItem: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  dataTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  dataSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 2,
  },
  dataSnippet: {
    fontSize: 13,
    color: '#9ca3af',
    marginTop: 4,
  },
  emptyState: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    padding: 20,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  accountsList: {
    gap: 8,
  },
  accountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  accountEmail: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusActive: {
    backgroundColor: '#10b981',
  },
  statusInactive: {
    backgroundColor: '#ef4444',
  },
});

export default IntegratedCalendarExample;