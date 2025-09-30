import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

interface EmailCardProps {
  email: {
    id: string;
    subject: string;
    from: string;
    date: string;
    snippet: string;
    unread?: boolean;
    important?: boolean;
    starred?: boolean;
    needsReply?: boolean;
    replyReason?: string;
    threadId?: string;
  };
  onReply?: () => void;
  onPress?: () => void;
}

export function EmailCard({ email, onReply, onPress }: EmailCardProps) {
  const { colors } = useTheme();

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffHours < 1) {
      return 'Just now';
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else if (diffDays < 7) {
      return `${diffDays}d ago`;
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
  };

  const extractSenderName = (from: string) => {
    // Extract name from "Name <email>" format
    const match = from.match(/^(.+?)\s*<.+>$/);
    if (match) {
      return match[1].trim();
    }
    // If no name, extract email username
    const emailMatch = from.match(/^(.+?)@/);
    return emailMatch ? emailMatch[1] : from;
  };

  const styles = StyleSheet.create({
    card: {
      backgroundColor: email.unread ? colors.card : colors.background,
      borderRadius: 12,
      padding: 16,
      marginVertical: 6,
      marginHorizontal: 12,
      borderWidth: email.needsReply ? 2 : 1,
      borderColor: email.needsReply ? '#FF6B35' : colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1,
      shadowRadius: 3,
      elevation: 2,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 8,
    },
    senderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      gap: 6,
    },
    sender: {
      fontSize: 16,
      fontWeight: email.unread ? '700' : '600',
      color: colors.text,
      flex: 1,
    },
    badges: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    dateText: {
      fontSize: 12,
      color: colors.textSecondary,
      marginLeft: 8,
    },
    subject: {
      fontSize: 15,
      fontWeight: email.unread ? '600' : '500',
      color: colors.text,
      marginBottom: 6,
      lineHeight: 20,
    },
    snippet: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 18,
      marginBottom: 8,
    },
    footer: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    replyBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: '#FFF3E0',
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 8,
      marginTop: 8,
      gap: 8,
    },
    replyBannerText: {
      fontSize: 13,
      color: '#E65100',
      fontWeight: '600',
      flex: 1,
    },
    replyButton: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 8,
      gap: 6,
    },
    replyButtonText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '600',
    },
  });

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.header}>
        <View style={styles.senderRow}>
          <Text style={styles.sender} numberOfLines={1}>
            {extractSenderName(email.from)}
          </Text>
          <View style={styles.badges}>
            {email.unread && (
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: colors.primary,
                }}
              />
            )}
            {email.important && (
              <Ionicons name="alert-circle" size={16} color="#FF6B35" />
            )}
            {email.starred && (
              <Ionicons name="star" size={16} color="#FFD700" />
            )}
          </View>
        </View>
        <Text style={styles.dateText}>{formatDate(email.date)}</Text>
      </View>

      <Text style={styles.subject} numberOfLines={2}>
        {email.subject}
      </Text>

      <Text style={styles.snippet} numberOfLines={3}>
        {email.snippet}
      </Text>

      {email.needsReply && email.replyReason && (
        <View style={styles.replyBanner}>
          <Ionicons name="alert-circle-outline" size={18} color="#E65100" />
          <Text style={styles.replyBannerText}>{email.replyReason}</Text>
        </View>
      )}

      {email.needsReply && onReply && (
        <View style={styles.footer}>
          <TouchableOpacity style={styles.replyButton} onPress={onReply}>
            <Ionicons name="mail-outline" size={18} color="#fff" />
            <Text style={styles.replyButtonText}>Reply</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );
}