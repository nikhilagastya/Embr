import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { briefingService, BriefingData } from '@/services/briefingService';
import { useAuth } from '@/contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

export default function BriefingScreen() {
  const { session } = useAuth();
  const [briefing, setBriefing] = useState<BriefingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedType, setSelectedType] = useState<'morning' | 'evening' | 'weekly'>('morning');

  useEffect(() => {
    loadBriefing();
  }, [selectedType]);

  const loadBriefing = async () => {
    if (!session?.access_token) return;

    setLoading(true);
    try {
      let data: BriefingData | null = null;

      switch (selectedType) {
        case 'morning':
          data = await briefingService.getMorningBriefing(session.access_token);
          break;
        case 'evening':
          data = await briefingService.getEveningBriefing(session.access_token);
          break;
        case 'weekly':
          data = await briefingService.getWeeklyBriefing(session.access_token);
          break;
      }

      setBriefing(data);
    } catch (error) {
      console.error('Error loading briefing:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBriefing();
    setRefreshing(false);
  };

  if (loading && !briefing) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Generating your briefing...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Type Selector */}
      <View style={styles.typeSelector}>
        <TouchableOpacity
          style={[styles.typeButton, selectedType === 'morning' && styles.typeButtonActive]}
          onPress={() => setSelectedType('morning')}
        >
          <Ionicons
            name="sunny"
            size={20}
            color={selectedType === 'morning' ? '#fff' : '#666'}
          />
          <Text style={[styles.typeButtonText, selectedType === 'morning' && styles.typeButtonTextActive]}>
            Morning
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.typeButton, selectedType === 'evening' && styles.typeButtonActive]}
          onPress={() => setSelectedType('evening')}
        >
          <Ionicons
            name="moon"
            size={20}
            color={selectedType === 'evening' ? '#fff' : '#666'}
          />
          <Text style={[styles.typeButtonText, selectedType === 'evening' && styles.typeButtonTextActive]}>
            Evening
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.typeButton, selectedType === 'weekly' && styles.typeButtonActive]}
          onPress={() => setSelectedType('weekly')}
        >
          <Ionicons
            name="calendar"
            size={20}
            color={selectedType === 'weekly' ? '#fff' : '#666'}
          />
          <Text style={[styles.typeButtonText, selectedType === 'weekly' && styles.typeButtonTextActive]}>
            Weekly
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {briefing ? (
          <>
            {/* Greeting */}
            <View style={styles.greetingSection}>
              <Text style={styles.greeting}>{briefing.greeting}</Text>
              <Text style={styles.summary}>{briefing.summary}</Text>
            </View>

            {/* Calendar Section */}
            {briefing.calendar.total > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="calendar-outline" size={24} color="#007AFF" />
                  <Text style={styles.sectionTitle}>Today's Schedule</Text>
                </View>
                <Text style={styles.sectionSubtitle}>{briefing.calendar.total} events</Text>

                {briefing.calendar.conflicts && briefing.calendar.conflicts.length > 0 && (
                  <View style={styles.warningBox}>
                    <Ionicons name="warning-outline" size={20} color="#FF9500" />
                    <Text style={styles.warningText}>
                      {briefing.calendar.conflicts.length} conflict(s) detected
                    </Text>
                  </View>
                )}

                {briefing.calendar.upcoming.slice(0, 5).map((event: any, index: number) => (
                  <View key={index} style={styles.card}>
                    <Text style={styles.cardTitle}>{event.summary || 'Untitled Event'}</Text>
                    <Text style={styles.cardTime}>
                      {event.start?.dateTime ? new Date(event.start.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'No time'}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Emails Section */}
            {briefing.emails.unread > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="mail-outline" size={24} color="#007AFF" />
                  <Text style={styles.sectionTitle}>Important Emails</Text>
                </View>
                <Text style={styles.sectionSubtitle}>{briefing.emails.unread} unread</Text>

                {briefing.emails.important.slice(0, 3).map((email: any, index: number) => (
                  <View key={index} style={styles.card}>
                    <Text style={styles.cardTitle}>{email.subject || 'No Subject'}</Text>
                    <Text style={styles.cardSubtitle}>{email.from || 'Unknown'}</Text>
                  </View>
                ))}

                {briefing.emails.needsAction.length > 0 && (
                  <View style={styles.warningBox}>
                    <Ionicons name="alert-circle-outline" size={20} color="#FF3B30" />
                    <Text style={styles.warningText}>
                      {briefing.emails.needsAction.length} email(s) need your action
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Reminders Section */}
            {briefing.reminders && briefing.reminders.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="notifications-outline" size={24} color="#007AFF" />
                  <Text style={styles.sectionTitle}>Reminders</Text>
                </View>
                {briefing.reminders.map((reminder: string, index: number) => (
                  <View key={index} style={styles.reminderCard}>
                    <Text style={styles.reminderText}>{reminder}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Insights Section */}
            {briefing.insights && briefing.insights.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="bulb-outline" size={24} color="#FF9500" />
                  <Text style={styles.sectionTitle}>Insights</Text>
                </View>
                {briefing.insights.map((insight: string, index: number) => (
                  <View key={index} style={styles.insightCard}>
                    <Text style={styles.insightText}>{insight}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Suggestions Section */}
            {briefing.suggestions && briefing.suggestions.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="star-outline" size={24} color="#34C759" />
                  <Text style={styles.sectionTitle}>Suggestions</Text>
                </View>
                {briefing.suggestions.map((suggestion: string, index: number) => (
                  <View key={index} style={styles.suggestionCard}>
                    <Text style={styles.suggestionText}>{suggestion}</Text>
                  </View>
                ))}
              </View>
            )}

            {/* Continue Conversation */}
            {briefing.continueConversation && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="chatbubble-outline" size={24} color="#5856D6" />
                  <Text style={styles.sectionTitle}>Continue Where You Left Off</Text>
                </View>
                <View style={styles.card}>
                  <Text style={styles.cardText}>{briefing.continueConversation.summary}</Text>
                  {briefing.continueConversation.lastTopics.length > 0 && (
                    <View style={styles.topicsContainer}>
                      {briefing.continueConversation.lastTopics.map((topic: string, index: number) => (
                        <View key={index} style={styles.topicChip}>
                          <Text style={styles.topicText}>{topic}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            )}

            <View style={styles.timestampContainer}>
              <Text style={styles.timestamp}>
                Generated {new Date(briefing.generatedAt).toLocaleString()}
              </Text>
            </View>
          </>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No briefing available</Text>
            <Text style={styles.emptySubtext}>Pull to refresh</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  typeSelector: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  typeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginHorizontal: 4,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
  },
  typeButtonActive: {
    backgroundColor: '#007AFF',
  },
  typeButtonText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  typeButtonTextActive: {
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  greetingSection: {
    padding: 20,
    backgroundColor: '#fff',
    marginBottom: 12,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 8,
  },
  summary: {
    fontSize: 16,
    color: '#666',
    lineHeight: 22,
  },
  section: {
    backgroundColor: '#fff',
    padding: 16,
    marginBottom: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginLeft: 8,
    color: '#000',
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  card: {
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
    color: '#666',
  },
  cardTime: {
    fontSize: 14,
    color: '#007AFF',
  },
  cardText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  reminderCard: {
    padding: 12,
    backgroundColor: '#fff3cd',
    borderLeftWidth: 4,
    borderLeftColor: '#ffc107',
    borderRadius: 6,
    marginBottom: 8,
  },
  reminderText: {
    fontSize: 14,
    color: '#856404',
  },
  insightCard: {
    padding: 12,
    backgroundColor: '#fff4e6',
    borderLeftWidth: 4,
    borderLeftColor: '#FF9500',
    borderRadius: 6,
    marginBottom: 8,
  },
  insightText: {
    fontSize: 14,
    color: '#663c00',
  },
  suggestionCard: {
    padding: 12,
    backgroundColor: '#e8f5e9',
    borderLeftWidth: 4,
    borderLeftColor: '#34C759',
    borderRadius: 6,
    marginBottom: 8,
  },
  suggestionText: {
    fontSize: 14,
    color: '#1b5e20',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#fff3cd',
    borderRadius: 8,
    marginBottom: 12,
  },
  warningText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#856404',
    fontWeight: '500',
  },
  topicsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  topicChip: {
    backgroundColor: '#e0e0e0',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginRight: 8,
    marginBottom: 8,
  },
  topicText: {
    fontSize: 12,
    color: '#666',
  },
  timestampContainer: {
    padding: 16,
    alignItems: 'center',
  },
  timestamp: {
    fontSize: 12,
    color: '#999',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
  },
  emptyText: {
    fontSize: 18,
    color: '#999',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#ccc',
    marginTop: 8,
  },
});
