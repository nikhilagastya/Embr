import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmailList } from '../../components/EmailList';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { emailTriageService, EmailReplySuggestion } from '@/services/emailTriageService';
import { Ionicons } from '@expo/vector-icons';

type ViewMode = 'inbox' | 'triage';
type TriageCategory = 'urgent' | 'important' | 'fyi' | 'spam';

export default function EmailsScreen() {
  const { colors } = useTheme();
  const { session } = useAuth();
  const [viewMode, setViewMode] = useState<ViewMode>('inbox');
  const [triageData, setTriageData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<TriageCategory>('urgent');
  const [selectedEmail, setSelectedEmail] = useState<any>(null);
  const [smartReplies, setSmartReplies] = useState<EmailReplySuggestion[]>([]);
  const [showReplyModal, setShowReplyModal] = useState(false);

  const loadTriageData = async () => {
    if (!session?.access_token) return;

    setLoading(true);
    try {
      const data = await emailTriageService.triageInbox(session.access_token);
      setTriageData(data);
    } catch (error) {
      console.error('Error loading triage data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTriageData();
    setRefreshing(false);
  };

  const handleEmailPress = async (email: any) => {
    setSelectedEmail(email);
    if (email.id && session?.access_token) {
      const replies = await emailTriageService.getSuggestedReplies(
        session.access_token,
        email.id,
        ['professional', 'friendly']
      );
      setSmartReplies(replies);
      setShowReplyModal(true);
    }
  };

  const getCategoryColor = (category: TriageCategory) => {
    switch (category) {
      case 'urgent':
        return '#FF3B30';
      case 'important':
        return '#FF9500';
      case 'fyi':
        return '#007AFF';
      case 'spam':
        return '#8E8E93';
      default:
        return '#8E8E93';
    }
  };

  const getCategoryIcon = (category: TriageCategory) => {
    switch (category) {
      case 'urgent':
        return 'flash';
      case 'important':
        return 'star';
      case 'fyi':
        return 'information-circle';
      case 'spam':
        return 'trash';
      default:
        return 'mail';
    }
  };

  if (viewMode === 'inbox') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Inbox</Text>
          <TouchableOpacity
            style={styles.triageButton}
            onPress={() => {
              setViewMode('triage');
              loadTriageData();
            }}
          >
            <Ionicons name="funnel" size={20} color="#007AFF" />
            <Text style={styles.triageButtonText}>Smart Triage</Text>
          </TouchableOpacity>
        </View>
        <EmailList maxResults={100} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setViewMode('inbox')} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#007AFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Smart Triage</Text>
        <TouchableOpacity onPress={onRefresh} disabled={loading}>
          <Ionicons name="refresh" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {loading && !triageData ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <Text style={styles.loadingText}>Analyzing your inbox...</Text>
        </View>
      ) : (
        <>
          {/* Category Tabs */}
          <View style={styles.categoryTabs}>
            {(['urgent', 'important', 'fyi', 'spam'] as TriageCategory[]).map((category) => (
              <TouchableOpacity
                key={category}
                style={[
                  styles.categoryTab,
                  selectedCategory === category && styles.categoryTabActive,
                  { borderBottomColor: selectedCategory === category ? getCategoryColor(category) : 'transparent' },
                ]}
                onPress={() => setSelectedCategory(category)}
              >
                <Ionicons
                  name={getCategoryIcon(category)}
                  size={20}
                  color={selectedCategory === category ? getCategoryColor(category) : '#8E8E93'}
                />
                <Text
                  style={[
                    styles.categoryTabText,
                    selectedCategory === category && { color: getCategoryColor(category) },
                  ]}
                >
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                </Text>
                {triageData?.[category] && (
                  <View style={[styles.badge, { backgroundColor: getCategoryColor(category) }]}>
                    <Text style={styles.badgeText}>{triageData[category].length}</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* Email List */}
          <ScrollView
            style={styles.emailList}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          >
            {triageData?.[selectedCategory]?.map((email: any, index: number) => (
              <TouchableOpacity
                key={index}
                style={styles.emailCard}
                onPress={() => handleEmailPress(email)}
              >
                <View style={styles.emailHeader}>
                  <Ionicons
                    name={getCategoryIcon(selectedCategory)}
                    size={16}
                    color={getCategoryColor(selectedCategory)}
                  />
                  <Text style={styles.emailFrom} numberOfLines={1}>
                    {email.from}
                  </Text>
                </View>
                <Text style={styles.emailSubject} numberOfLines={2}>
                  {email.subject}
                </Text>
                {email.snippet && (
                  <Text style={styles.emailSnippet} numberOfLines={2}>
                    {email.snippet}
                  </Text>
                )}
                <View style={styles.emailFooter}>
                  <Text style={styles.emailTime}>{email.time || 'Recent'}</Text>
                  <TouchableOpacity style={styles.replyButton}>
                    <Ionicons name="chatbubble-outline" size={16} color="#007AFF" />
                    <Text style={styles.replyButtonText}>Smart Reply</Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}

            {triageData?.[selectedCategory]?.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name={getCategoryIcon(selectedCategory)} size={64} color="#ccc" />
                <Text style={styles.emptyText}>No {selectedCategory} emails</Text>
              </View>
            )}
          </ScrollView>
        </>
      )}

      {/* Smart Reply Modal */}
      <Modal visible={showReplyModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Smart Replies</Text>
              <TouchableOpacity onPress={() => setShowReplyModal(false)}>
                <Ionicons name="close" size={24} color="#000" />
              </TouchableOpacity>
            </View>

            {selectedEmail && (
              <View style={styles.emailPreview}>
                <Text style={styles.emailPreviewFrom}>{selectedEmail.from}</Text>
                <Text style={styles.emailPreviewSubject}>{selectedEmail.subject}</Text>
              </View>
            )}

            <ScrollView style={styles.repliesList}>
              {smartReplies.map((reply, index) => (
                <TouchableOpacity key={index} style={styles.replyCard}>
                  <View style={styles.replyHeader}>
                    <Text style={styles.replyStyle}>{reply.style}</Text>
                    <Text style={styles.replyConfidence}>{Math.round(reply.confidence * 100)}%</Text>
                  </View>
                  <Text style={styles.replyText}>{reply.text}</Text>
                  <TouchableOpacity style={styles.useReplyButton}>
                    <Text style={styles.useReplyButtonText}>Use This Reply</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}

              {smartReplies.length === 0 && (
                <View style={styles.emptyState}>
                  <ActivityIndicator size="large" color="#007AFF" />
                  <Text style={styles.loadingText}>Generating smart replies...</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  backButton: {
    padding: 4,
  },
  triageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  triageButtonText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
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
  categoryTabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  categoryTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderBottomWidth: 3,
  },
  categoryTabActive: {
    borderBottomWidth: 3,
  },
  categoryTabText: {
    marginLeft: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8E93',
  },
  badge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
  },
  emailList: {
    flex: 1,
  },
  emailCard: {
    backgroundColor: '#fff',
    padding: 16,
    marginVertical: 4,
    marginHorizontal: 8,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  emailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  emailFrom: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  emailSubject: {
    fontSize: 16,
    fontWeight: '500',
    color: '#000',
    marginBottom: 4,
  },
  emailSnippet: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  emailFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emailTime: {
    fontSize: 12,
    color: '#999',
  },
  replyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E3F2FD',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  replyButtonText: {
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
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
  emailPreview: {
    padding: 16,
    backgroundColor: '#f9f9f9',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  emailPreviewFrom: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  emailPreviewSubject: {
    fontSize: 14,
    color: '#666',
  },
  repliesList: {
    flex: 1,
  },
  replyCard: {
    padding: 16,
    margin: 8,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
  },
  replyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  replyStyle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#007AFF',
    textTransform: 'capitalize',
  },
  replyConfidence: {
    fontSize: 12,
    fontWeight: '600',
    color: '#34C759',
  },
  replyText: {
    fontSize: 14,
    color: '#000',
    lineHeight: 20,
    marginBottom: 12,
  },
  useReplyButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  useReplyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});