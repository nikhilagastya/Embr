import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { EmailCard } from './EmailCard';
import { EmailComposerModal } from './EmailComposerModal';
import { MCPService } from '../services/mcpService';

interface Email {
  id: string;
  threadId?: string;
  subject: string;
  from: string;
  to?: string[];
  date: string;
  snippet: string;
  body?: string;
  unread?: boolean;
  important?: boolean;
  starred?: boolean;
  needsReply?: boolean;
  replyReason?: string;
  labels?: string[];
  attachments?: Array<{
    name: string;
    mimeType: string;
    size?: number;
  }>;
  source?: string;
}

interface EmailListProps {
  onEmailsFetched?: (emails: Email[]) => void;
  maxResults?: number;
  query?: string;
}

export function EmailList({ onEmailsFetched, maxResults = 50, query }: EmailListProps) {
  const { colors } = useTheme();
  const [emails, setEmails] = useState<Email[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [emailComposerVisible, setEmailComposerVisible] = useState(false);
  const [emailComposerMode, setEmailComposerMode] = useState<'compose' | 'reply'>('compose');
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [summary, setSummary] = useState<any>(null);
  const [filterAccount, setFilterAccount] = useState<string>('all');
  const [filterUnread, setFilterUnread] = useState<boolean>(false);
  const [filterNeedsReply, setFilterNeedsReply] = useState<boolean>(false);
  const [accounts, setAccounts] = useState<string[]>([]);

  useEffect(() => {
    fetchEmails();
  }, [maxResults, query]);

  const fetchEmails = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      console.log('📧 Fetching emails...');

      // Call the getEmails tool directly through MCPService
      const result = await MCPService.executeTool('getEmails', {
        maxResults: maxResults,
        query: query || undefined,
        includeBody: true,
        format: 'full',
        allAccounts: true, // Fetch from all connected accounts
      });

      console.log('📧 Email fetch result:', result);

      if (result.success && result.data) {
        const fetchedEmails = result.data.messages || [];
        const summaryData = result.data.summary || {};

        console.log(`✅ Fetched ${fetchedEmails.length} emails`);
        console.log('📊 Summary:', summaryData);

        // Extract unique accounts
        const uniqueAccounts = Array.from(new Set(fetchedEmails.map((e: Email) => e.source).filter(Boolean)));
        setAccounts(uniqueAccounts as string[]);

        setEmails(fetchedEmails);
        setSummary(summaryData);
        onEmailsFetched?.(fetchedEmails);
      } else {
        console.error('❌ Failed to fetch emails:', result.error);
        Alert.alert('Error', result.error || 'Failed to fetch emails');
      }
    } catch (error) {
      console.error('❌ Error fetching emails:', error);
      Alert.alert('Error', 'Failed to fetch emails. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    fetchEmails(true);
  };

  const handleReply = (email: Email) => {
    setSelectedEmail(email);
    setEmailComposerMode('reply');
    setEmailComposerVisible(true);
  };

  const handleCompose = () => {
    setSelectedEmail(null);
    setEmailComposerMode('compose');
    setEmailComposerVisible(true);
  };

  const handleEmailPress = (email: Email) => {
    // Show full email details
    Alert.alert(
      email.subject,
      `From: ${email.from}\nDate: ${new Date(email.date).toLocaleString()}\n\n${email.body || email.snippet}`,
      [
        { text: 'Close', style: 'cancel' },
        {
          text: 'Reply',
          onPress: () => handleReply(email),
        },
      ]
    );
  };

  // Filter emails based on selected filters
  const filteredEmails = emails.filter((email) => {
    // Filter by account
    if (filterAccount !== 'all' && email.source !== filterAccount) {
      return false;
    }

    // Filter by unread
    if (filterUnread && !email.unread) {
      return false;
    }

    // Filter by needs reply
    if (filterNeedsReply && !email.needsReply) {
      return false;
    }

    return true;
  });

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      backgroundColor: colors.card,
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    title: {
      fontSize: 24,
      fontWeight: '700',
      color: colors.text,
    },
    composeButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 20,
      gap: 6,
    },
    composeButtonText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '600',
    },
    summaryRow: {
      flexDirection: 'row',
      gap: 16,
    },
    summaryItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    summaryText: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    summaryBadge: {
      backgroundColor: colors.primary,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
      minWidth: 24,
      alignItems: 'center',
    },
    summaryBadgeText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#fff',
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 40,
    },
    loadingText: {
      marginTop: 12,
      fontSize: 16,
      color: colors.textSecondary,
    },
    emptyContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 40,
    },
    emptyIcon: {
      marginBottom: 16,
    },
    emptyText: {
      fontSize: 18,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 8,
    },
    emptySubtext: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    list: {
      flex: 1,
    },
    filterBadge: {
      backgroundColor: '#FFF3E0',
      paddingVertical: 8,
      paddingHorizontal: 16,
      margin: 12,
      borderRadius: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    filterBadgeText: {
      fontSize: 14,
      color: '#E65100',
      fontWeight: '600',
    },
  });

  if (loading && emails.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Inbox</Text>
          </View>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading emails...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header with Summary */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Inbox</Text>
          <TouchableOpacity style={styles.composeButton} onPress={handleCompose}>
            <Ionicons name="create-outline" size={18} color="#fff" />
            <Text style={styles.composeButtonText}>Compose</Text>
          </TouchableOpacity>
        </View>

        {summary && (
          <View style={styles.summaryRow}>
            {summary.total > 0 && (
              <View style={styles.summaryItem}>
                <Text style={styles.summaryText}>Total:</Text>
                <View style={styles.summaryBadge}>
                  <Text style={styles.summaryBadgeText}>{summary.total}</Text>
                </View>
              </View>
            )}
            {summary.unread > 0 && (
              <View style={styles.summaryItem}>
                <Text style={styles.summaryText}>Unread:</Text>
                <View style={[styles.summaryBadge, { backgroundColor: '#FF6B35' }]}>
                  <Text style={styles.summaryBadgeText}>{summary.unread}</Text>
                </View>
              </View>
            )}
            {summary.needsReply > 0 && (
              <View style={styles.summaryItem}>
                <Text style={styles.summaryText}>Needs Reply:</Text>
                <View style={[styles.summaryBadge, { backgroundColor: '#FFB300' }]}>
                  <Text style={styles.summaryBadgeText}>{summary.needsReply}</Text>
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Needs Reply Filter Badge */}
      {summary?.needsReply > 0 && (
        <View style={styles.filterBadge}>
          <Ionicons name="alert-circle-outline" size={18} color="#E65100" />
          <Text style={styles.filterBadgeText}>
            {summary.needsReply} {summary.needsReply === 1 ? 'email needs' : 'emails need'} your attention
          </Text>
        </View>
      )}

      {/* Email List */}
      {emails.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="mail-outline" size={64} color={colors.textSecondary} style={styles.emptyIcon} />
          <Text style={styles.emptyText}>No emails found</Text>
          <Text style={styles.emptySubtext}>
            {query ? 'Try adjusting your search' : 'Your inbox is empty'}
          </Text>
        </View>
      ) : (
        <FlatList
          style={styles.list}
          data={emails}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <EmailCard
              email={item}
              onReply={() => handleReply(item)}
              onPress={() => handleEmailPress(item)}
            />
          )}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        />
      )}

      {/* Email Composer Modal */}
      <EmailComposerModal
        visible={emailComposerVisible}
        onClose={() => {
          setEmailComposerVisible(false);
          setSelectedEmail(null);
        }}
        mode={emailComposerMode}
        emailData={
          selectedEmail
            ? {
                id: selectedEmail.id,
                threadId: selectedEmail.threadId,
                to: selectedEmail.from,
                subject: selectedEmail.subject,
                body: selectedEmail.body,
                originalFrom: selectedEmail.from,
                originalSubject: selectedEmail.subject,
              }
            : undefined
        }
        onSent={() => {
          Alert.alert('Success', 'Email sent successfully!');
          handleRefresh(); // Refresh the list
        }}
      />
    </View>
  );
}