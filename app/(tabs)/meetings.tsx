import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { meetingIntelligenceService, MeetingBrief } from '@/services/meetingIntelligenceService';
import { Ionicons } from '@expo/vector-icons';

export default function MeetingsScreen() {
  const { session } = useAuth();
  const [meetings, setMeetings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<any>(null);
  const [meetingBrief, setMeetingBrief] = useState<MeetingBrief | null>(null);
  const [showBriefModal, setShowBriefModal] = useState(false);
  const [preparingBrief, setPreparingBrief] = useState(false);

  useEffect(() => {
    loadMeetings();
  }, []);

  const loadMeetings = async () => {
    if (!session?.access_token) return;

    setLoading(true);
    try {
      // For now, we'll use a placeholder - in production, fetch from Google Calendar
      // You can integrate with getTodaysEvents tool or calendar service
      const mockMeetings = [
        {
          id: '1',
          title: 'Team Standup',
          start: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          end: new Date(Date.now() + 90 * 60 * 1000).toISOString(),
          attendees: ['john@example.com', 'jane@example.com'],
          description: 'Daily team sync',
        },
        {
          id: '2',
          title: 'Product Review',
          start: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
          end: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
          attendees: ['pm@example.com', 'designer@example.com'],
          description: 'Review Q1 roadmap',
        },
      ];
      setMeetings(mockMeetings);
    } catch (error) {
      console.error('Error loading meetings:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadMeetings();
    setRefreshing(false);
  };

  const handlePrepareNow = async (meeting: any) => {
    if (!session?.access_token) return;

    setSelectedMeeting(meeting);
    setPreparingBrief(true);
    setShowBriefModal(true);

    try {
      const brief = await meetingIntelligenceService.getMeetingBrief(
        session.access_token,
        meeting.id
      );
      setMeetingBrief(brief);
    } catch (error) {
      console.error('Error preparing meeting brief:', error);
    } finally {
      setPreparingBrief(false);
    }
  };

  const getTimeUntilMeeting = (startTime: string) => {
    const now = new Date();
    const start = new Date(startTime);
    const diffMs = start.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 0) return 'In progress';
    if (diffMins < 60) return `In ${diffMins}m`;
    const diffHours = Math.floor(diffMins / 60);
    return `In ${diffHours}h ${diffMins % 60}m`;
  };

  const getMeetingStatus = (startTime: string, endTime: string) => {
    const now = new Date();
    const start = new Date(startTime);
    const end = new Date(endTime);

    if (now < start) {
      const diffMins = Math.floor((start.getTime() - now.getTime()) / 60000);
      if (diffMins <= 30) return 'upcoming';
      return 'scheduled';
    }
    if (now >= start && now <= end) return 'in-progress';
    return 'completed';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'upcoming':
        return '#FF9500';
      case 'in-progress':
        return '#34C759';
      case 'scheduled':
        return '#007AFF';
      case 'completed':
        return '#8E8E93';
      default:
        return '#8E8E93';
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading meetings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Meetings</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Ionicons name="refresh" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {meetings.map((meeting) => {
          const status = getMeetingStatus(meeting.start, meeting.end);
          return (
            <View key={meeting.id} style={styles.meetingCard}>
              <View style={styles.meetingHeader}>
                <View style={[styles.statusDot, { backgroundColor: getStatusColor(status) }]} />
                <Text style={styles.meetingTitle}>{meeting.title}</Text>
              </View>

              <View style={styles.meetingTime}>
                <Ionicons name="time-outline" size={16} color="#666" />
                <Text style={styles.meetingTimeText}>
                  {new Date(meeting.start).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  - {new Date(meeting.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
                <Text style={[styles.timeUntil, { color: getStatusColor(status) }]}>
                  {getTimeUntilMeeting(meeting.start)}
                </Text>
              </View>

              {meeting.attendees && meeting.attendees.length > 0 && (
                <View style={styles.attendees}>
                  <Ionicons name="people-outline" size={16} color="#666" />
                  <Text style={styles.attendeesText}>
                    {meeting.attendees.length} attendee{meeting.attendees.length > 1 ? 's' : ''}
                  </Text>
                </View>
              )}

              {meeting.description && (
                <Text style={styles.meetingDescription} numberOfLines={2}>
                  {meeting.description}
                </Text>
              )}

              <View style={styles.meetingActions}>
                <TouchableOpacity
                  style={styles.prepButton}
                  onPress={() => handlePrepareNow(meeting)}
                >
                  <Ionicons name="bulb-outline" size={18} color="#007AFF" />
                  <Text style={styles.prepButtonText}>Prepare Now</Text>
                </TouchableOpacity>

                {status === 'completed' && (
                  <TouchableOpacity style={styles.summaryButton}>
                    <Ionicons name="document-text-outline" size={18} color="#34C759" />
                    <Text style={styles.summaryButtonText}>Add Summary</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}

        {meetings.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={64} color="#ccc" />
            <Text style={styles.emptyText}>No meetings scheduled</Text>
            <Text style={styles.emptySubtext}>Your upcoming meetings will appear here</Text>
          </View>
        )}
      </ScrollView>

      {/* Meeting Brief Modal */}
      <Modal visible={showBriefModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Meeting Brief</Text>
              <TouchableOpacity onPress={() => setShowBriefModal(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            {selectedMeeting && (
              <View style={styles.meetingPreview}>
                <Text style={styles.meetingPreviewTitle}>{selectedMeeting.title}</Text>
                <Text style={styles.meetingPreviewTime}>
                  {new Date(selectedMeeting.start).toLocaleString()}
                </Text>
              </View>
            )}

            <ScrollView style={styles.briefContent}>
              {preparingBrief ? (
                <View style={styles.centerContainer}>
                  <ActivityIndicator size="large" color="#007AFF" />
                  <Text style={styles.loadingText}>Preparing your brief...</Text>
                </View>
              ) : meetingBrief ? (
                <>
                  {/* Talking Points */}
                  {meetingBrief.talkingPoints && meetingBrief.talkingPoints.length > 0 && (
                    <View style={styles.briefSection}>
                      <View style={styles.briefSectionHeader}>
                        <Ionicons name="chatbubbles-outline" size={20} color="#007AFF" />
                        <Text style={styles.briefSectionTitle}>Talking Points</Text>
                      </View>
                      {meetingBrief.talkingPoints.map((point: string, index: number) => (
                        <View key={index} style={styles.briefItem}>
                          <Text style={styles.briefItemText}>• {point}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Suggestions */}
                  {meetingBrief.suggestions && meetingBrief.suggestions.length > 0 && (
                    <View style={styles.briefSection}>
                      <View style={styles.briefSectionHeader}>
                        <Ionicons name="star-outline" size={20} color="#34C759" />
                        <Text style={styles.briefSectionTitle}>Suggestions</Text>
                      </View>
                      {meetingBrief.suggestions.map((suggestion: string, index: number) => (
                        <View key={index} style={styles.suggestionCard}>
                          <Text style={styles.suggestionText}>{suggestion}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Context */}
                  {meetingBrief.context && (
                    <View style={styles.briefSection}>
                      <View style={styles.briefSectionHeader}>
                        <Ionicons name="information-circle-outline" size={20} color="#FF9500" />
                        <Text style={styles.briefSectionTitle}>Context</Text>
                      </View>

                      {meetingBrief.context.lastMeetings &&
                        meetingBrief.context.lastMeetings.length > 0 && (
                          <View style={styles.contextCard}>
                            <Text style={styles.contextLabel}>Recent Meetings:</Text>
                            <Text style={styles.contextValue}>
                              {meetingBrief.context.lastMeetings.length} previous meeting(s)
                            </Text>
                          </View>
                        )}

                      {meetingBrief.context.relatedEmails &&
                        meetingBrief.context.relatedEmails.length > 0 && (
                          <View style={styles.contextCard}>
                            <Text style={styles.contextLabel}>Related Emails:</Text>
                            <Text style={styles.contextValue}>
                              {meetingBrief.context.relatedEmails.length} relevant thread(s)
                            </Text>
                          </View>
                        )}

                      {meetingBrief.context.sharedFacts &&
                        meetingBrief.context.sharedFacts.length > 0 && (
                          <View style={styles.contextCard}>
                            <Text style={styles.contextLabel}>From Knowledge Graph:</Text>
                            {meetingBrief.context.sharedFacts.map((fact: any, index: number) => (
                              <Text key={index} style={styles.factText}>
                                • {fact.fact_text || fact.text}
                              </Text>
                            ))}
                          </View>
                        )}
                    </View>
                  )}

                  {/* Potential Issues */}
                  {meetingBrief.potentialIssues && meetingBrief.potentialIssues.length > 0 && (
                    <View style={styles.briefSection}>
                      <View style={styles.briefSectionHeader}>
                        <Ionicons name="warning-outline" size={20} color="#FF3B30" />
                        <Text style={styles.briefSectionTitle}>Watch Out For</Text>
                      </View>
                      {meetingBrief.potentialIssues.map((issue: string, index: number) => (
                        <View key={index} style={styles.warningCard}>
                          <Text style={styles.warningText}>{issue}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              ) : (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyText}>Unable to load meeting brief</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
  },
  scrollView: {
    flex: 1,
  },
  meetingCard: {
    backgroundColor: '#fff',
    padding: 16,
    marginVertical: 6,
    marginHorizontal: 12,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  meetingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  meetingTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  meetingTime: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  meetingTimeText: {
    marginLeft: 6,
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  timeUntil: {
    fontSize: 12,
    fontWeight: '600',
  },
  attendees: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  attendeesText: {
    marginLeft: 6,
    fontSize: 14,
    color: '#666',
  },
  meetingDescription: {
    fontSize: 14,
    color: '#999',
    marginBottom: 12,
  },
  meetingActions: {
    flexDirection: 'row',
    gap: 8,
  },
  prepButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flex: 1,
  },
  prepButtonText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  summaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flex: 1,
  },
  summaryButtonText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#34C759',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  meetingPreview: {
    padding: 16,
    backgroundColor: '#f9f9f9',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  meetingPreviewTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  meetingPreviewTime: {
    fontSize: 14,
    color: '#666',
  },
  briefContent: {
    flex: 1,
  },
  briefSection: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  briefSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  briefSectionTitle: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  briefItem: {
    marginBottom: 8,
  },
  briefItemText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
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
  contextCard: {
    padding: 12,
    backgroundColor: '#fff3e0',
    borderRadius: 6,
    marginBottom: 8,
  },
  contextLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e65100',
    marginBottom: 4,
  },
  contextValue: {
    fontSize: 14,
    color: '#333',
  },
  factText: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },
  warningCard: {
    padding: 12,
    backgroundColor: '#fff3cd',
    borderLeftWidth: 4,
    borderLeftColor: '#FF3B30',
    borderRadius: 6,
    marginBottom: 8,
  },
  warningText: {
    fontSize: 14,
    color: '#856404',
  },
});
