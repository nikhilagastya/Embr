import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

interface BrowserAutomationCardProps {
  tool: string;
  status: 'pending' | 'running' | 'success' | 'error';
  url?: string;
  data?: any;
  error?: string;
  onRetry?: () => void;
}

export const BrowserAutomationCard: React.FC<BrowserAutomationCardProps> = ({
  tool,
  status,
  url,
  data,
  error,
  onRetry
}) => {
  const { colors } = useTheme();

  const styles = StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 16,
      marginVertical: 8,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 12,
    },
    iconContainer: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primary + '20',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    headerText: {
      flex: 1,
    },
    title: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 2,
    },
    subtitle: {
      fontSize: 13,
      color: colors.textSecondary,
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '600',
    },
    contentSection: {
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    label: {
      fontSize: 12,
      color: colors.textSecondary,
      marginBottom: 4,
      fontWeight: '600',
    },
    value: {
      fontSize: 14,
      color: colors.text,
      marginBottom: 8,
    },
    errorText: {
      fontSize: 14,
      color: colors.error,
      fontStyle: 'italic',
    },
    retryButton: {
      marginTop: 12,
      paddingVertical: 10,
      paddingHorizontal: 16,
      backgroundColor: colors.primary,
      borderRadius: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    retryButtonText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '600',
      marginLeft: 6,
    },
  });

  const getStatusColor = () => {
    switch (status) {
      case 'running': return colors.warning;
      case 'success': return colors.success;
      case 'error': return colors.error;
      default: return colors.textSecondary;
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'pending': return 'Pending';
      case 'running': return 'Running';
      case 'success': return 'Complete';
      case 'error': return 'Failed';
    }
  };

  const getToolDisplayName = () => {
    const toolNames: Record<string, string> = {
      browser_navigate: 'Navigate',
      browser_click: 'Click Element',
      browser_fill: 'Fill Form',
      browser_screenshot: 'Screenshot',
      browser_evaluate: 'Execute JavaScript',
      browser_get_text: 'Extract Text',
      browser_wait_for_selector: 'Wait for Element',
      browser_close: 'Close Browser',
    };
    return toolNames[tool] || tool;
  };

  const getToolIcon = () => {
    const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
      browser_navigate: 'navigate',
      browser_click: 'hand-left',
      browser_fill: 'create',
      browser_screenshot: 'camera',
      browser_evaluate: 'code-slash',
      browser_get_text: 'text',
      browser_wait_for_selector: 'time',
      browser_close: 'close-circle',
    };
    return icons[tool] || 'globe';
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.iconContainer}>
          {status === 'running' ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons
              name={getToolIcon()}
              size={20}
              color={colors.primary}
            />
          )}
        </View>

        <View style={styles.headerText}>
          <Text style={styles.title}>{getToolDisplayName()}</Text>
          {url && <Text style={styles.subtitle} numberOfLines={1}>{url}</Text>}
        </View>

        <View style={[styles.statusBadge, { backgroundColor: getStatusColor() + '20' }]}>
          <Text style={[styles.statusText, { color: getStatusColor() }]}>
            {getStatusText()}
          </Text>
        </View>
      </View>

      {status === 'error' && error && (
        <View style={styles.contentSection}>
          <Text style={styles.label}>Error</Text>
          <Text style={styles.errorText}>{error}</Text>
          {onRetry && (
            <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
              <Ionicons name="refresh" size={16} color="#fff" />
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {status === 'success' && data && (
        <View style={styles.contentSection}>
          {data.title && (
            <>
              <Text style={styles.label}>Page Title</Text>
              <Text style={styles.value}>{data.title}</Text>
            </>
          )}
          {data.text && (
            <>
              <Text style={styles.label}>Extracted Text</Text>
              <Text style={styles.value} numberOfLines={3}>{data.text}</Text>
            </>
          )}
          {data.filename && (
            <>
              <Text style={styles.label}>Screenshot</Text>
              <Text style={styles.value}>{data.filename}</Text>
            </>
          )}
          {data.message && (
            <>
              <Text style={styles.label}>Result</Text>
              <Text style={styles.value}>{data.message}</Text>
            </>
          )}
        </View>
      )}
    </View>
  );
};
