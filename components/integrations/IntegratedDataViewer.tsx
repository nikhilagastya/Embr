import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { IntegrationService } from '../../services/integrationService';
import { IntegratedData, UserIntegration } from '../../types/database';
import { MaterialIcons } from '@expo/vector-icons';

interface IntegratedDataViewerProps {
  integration: UserIntegration;
  visible: boolean;
  onClose: () => void;
}

export function IntegratedDataViewer({ integration, visible, onClose }: IntegratedDataViewerProps) {
  const { colors } = useTheme();
  const [data, setData] = useState<IntegratedData[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDataType, setSelectedDataType] = useState<string>('all');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const dataTypes = [
    { key: 'all', label: 'All Data', icon: 'apps' },
    { key: 'email', label: 'Emails', icon: 'email' },
    { key: 'drive_file', label: 'Drive Files', icon: 'folder' },
    { key: 'calendar_event', label: 'Calendar', icon: 'event' },
  ];

  useEffect(() => {
    if (visible) {
      loadData();
    }
  }, [visible, selectedDataType]);

  const loadData = async () => {
    try {
      setLoading(true);
      const integratedData = await IntegrationService.getIntegratedData(
        integration.id,
        selectedDataType === 'all' ? undefined : selectedDataType,
        50,
        0
      );
      setData(integratedData);
    } catch (error) {
      console.error('Error loading integrated data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const toggleExpanded = (itemId: string) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(itemId)) {
      newExpanded.delete(itemId);
    } else {
      newExpanded.add(itemId);
    }
    setExpandedItems(newExpanded);
  };

  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  const getDataTypeIcon = (dataType: string) => {
    switch (dataType) {
      case 'email':
        return 'email';
      case 'drive_file':
        return 'insert-drive-file';
      case 'calendar_event':
        return 'event';
      default:
        return 'description';
    }
  };

  const getDataTypeColor = (dataType: string) => {
    switch (dataType) {
      case 'email':
        return '#EA4335'; // Gmail red
      case 'drive_file':
        return '#0F9D58'; // Drive green
      case 'calendar_event':
        return '#4285F4'; // Calendar blue
      default:
        return colors.textSecondary;
    }
  };

  const renderDataItem = (item: IntegratedData) => {
    const isExpanded = expandedItems.has(item.id);
    const typeColor = getDataTypeColor(item.data_type);

    return (
      <View key={item.id} style={[styles.dataItem, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TouchableOpacity
          style={styles.dataItemHeader}
          onPress={() => toggleExpanded(item.id)}
        >
          <View style={styles.dataItemLeft}>
            <MaterialIcons
              name={getDataTypeIcon(item.data_type)}
              size={20}
              color={typeColor}
              style={styles.dataTypeIcon}
            />
            <View style={styles.dataItemText}>
              <Text style={[styles.dataItemTitle, { color: colors.text }]} numberOfLines={isExpanded ? undefined : 1}>
                {item.title || 'Untitled'}
              </Text>
              <Text style={[styles.dataItemSubtitle, { color: colors.textSecondary }]}>
                {item.data_type.replace('_', ' ')} • {formatDate(item.synced_at)}
              </Text>
            </View>
          </View>
          <MaterialIcons
            name={isExpanded ? 'expand-less' : 'expand-more'}
            size={24}
            color={colors.textSecondary}
          />
        </TouchableOpacity>

        {isExpanded && (
          <View style={[styles.dataItemContent, { borderTopColor: colors.border }]}>
            {item.content && (
              <View style={styles.contentSection}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Content:</Text>
                <Text style={[styles.contentText, { color: colors.text }]}>
                  {item.content}
                </Text>
              </View>
            )}

            {item.metadata && Object.keys(item.metadata).length > 0 && (
              <View style={styles.contentSection}>
                <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Details:</Text>
                {item.data_type === 'email' && item.metadata.from && (
                  <Text style={[styles.metadataText, { color: colors.text }]}>
                    From: {item.metadata.from}
                  </Text>
                )}
                {item.data_type === 'drive_file' && item.metadata.mimeType && (
                  <Text style={[styles.metadataText, { color: colors.text }]}>
                    Type: {item.metadata.mimeType}
                  </Text>
                )}
                {item.data_type === 'calendar_event' && item.metadata.start && (
                  <Text style={[styles.metadataText, { color: colors.text }]}>
                    Start: {formatDate(item.metadata.start.dateTime || item.metadata.start.date)}
                  </Text>
                )}
              </View>
            )}

            {item.source_url && (
              <TouchableOpacity style={styles.linkButton}>
                <MaterialIcons name="open-in-new" size={16} color={colors.primary} />
                <Text style={[styles.linkText, { color: colors.primary }]}>
                  Open in {item.data_type === 'email' ? 'Gmail' : item.data_type === 'drive_file' ? 'Drive' : 'Calendar'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  const getFilteredCount = (dataType: string) => {
    if (dataType === 'all') return data.length;
    return data.filter(item => item.data_type === dataType).length;
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <MaterialIcons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              {integration.account_email || 'Integrated Data'}
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
              Google Workspace Data
            </Text>
          </View>
        </View>

        {/* Filter Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterContainer}>
          {dataTypes.map((type) => {
            const count = getFilteredCount(type.key);
            const isSelected = selectedDataType === type.key;

            return (
              <TouchableOpacity
                key={type.key}
                style={[
                  styles.filterTab,
                  { borderColor: colors.border },
                  isSelected && { backgroundColor: colors.primary, borderColor: colors.primary }
                ]}
                onPress={() => setSelectedDataType(type.key)}
              >
                <MaterialIcons
                  name={type.icon as any}
                  size={16}
                  color={isSelected ? 'white' : colors.textSecondary}
                />
                <Text style={[
                  styles.filterTabText,
                  { color: isSelected ? 'white' : colors.textSecondary }
                ]}>
                  {type.label} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Content */}
        <ScrollView
          style={styles.content}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
          }
        >
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                Loading data...
              </Text>
            </View>
          ) : data.length === 0 ? (
            <View style={styles.emptyContainer}>
              <MaterialIcons name="inbox" size={64} color={colors.textSecondary} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No Data Found
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                {selectedDataType === 'all'
                  ? 'No synced data available. Try syncing your integration.'
                  : `No ${selectedDataType.replace('_', ' ')} data found.`}
              </Text>
            </View>
          ) : (
            <View style={styles.dataList}>
              {data
                .filter(item => selectedDataType === 'all' || item.data_type === selectedDataType)
                .map(renderDataItem)}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  closeButton: {
    marginRight: 16,
    padding: 4,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  filterContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxHeight: 60,
  },
  filterTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterTabText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  dataList: {
    padding: 16,
  },
  dataItem: {
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
  },
  dataItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  dataItemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dataTypeIcon: {
    marginRight: 12,
  },
  dataItemText: {
    flex: 1,
  },
  dataItemTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  dataItemSubtitle: {
    fontSize: 12,
    textTransform: 'capitalize',
  },
  dataItemContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderTopWidth: 1,
  },
  contentSection: {
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  contentText: {
    fontSize: 14,
    lineHeight: 20,
  },
  metadataText: {
    fontSize: 13,
    marginBottom: 2,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 6,
  },
});