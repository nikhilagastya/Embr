import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { HybridGoogleAuth } from '../../services/hybridGoogleAuth';

interface BackendDataViewerProps {
  userId: string;
  visible: boolean;
  onClose: () => void;
}

export default function BackendDataViewer({ userId, visible, onClose }: BackendDataViewerProps) {
  const [data, setData] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'emails' | 'calendar' | 'drive'>('emails');
  const [refreshing, setRefreshing] = useState(false);
  const [integrations, setIntegrations] = useState<any[]>([]);

  useEffect(() => {
    if (visible && userId) {
      loadIntegrations();
      fetchData();
    }
  }, [visible, userId]);

  const loadIntegrations = async () => {
    try {
      const result = await HybridGoogleAuth.getUserIntegrations();
      if (result.success) {
        setIntegrations(result.integrations || []);
      }
    } catch (error) {
      console.error('❌ Error loading integrations:', error);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      console.log('🔄 Fetching data from backend...');
      const result = await HybridGoogleAuth.fetchGoogleData(['emails', 'calendar', 'drive']);

      if (result.success) {
        setData(result.data || {});
        console.log('✅ Retrieved data from backend:', {
          emails: result.data?.emails?.length || 0,
          calendar: result.data?.calendar?.length || 0,
          drive: result.data?.drive?.length || 0
        });
      } else {
        console.error('❌ Failed to fetch data:', result.error);
      }
    } catch (error) {
      console.error('❌ Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const renderEmails = () => {
    const emails = data.emails || [];

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>📧 Unified Inbox ({emails.length} emails)</Text>
        <Text style={styles.accountSummary}>
          From {integrations.length} connected Google account{integrations.length !== 1 ? 's' : ''}
        </Text>
        {emails.slice(0, 20).map((email: any, index: number) => (
          <View key={`${email.sourceAccount}-${email.id}-${index}`} style={styles.dataItem}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{email.subject || 'No Subject'}</Text>
              <View style={styles.sourceBadge}>
                <Text style={styles.accountBadge}>
                  {email.sourceType === 'main' ? '🔐' : '🔗'} {email.sourceAccount}
                </Text>
              </View>
            </View>
            <Text style={styles.itemSubtitle}>From: {email.from}</Text>
            <Text style={styles.itemSubtitle}>Date: {new Date(email.date).toLocaleDateString()}</Text>
            <Text style={styles.itemContent}>{email.snippet}</Text>
          </View>
        ))}
      </View>
    );
  };

  const renderCalendar = () => {
    const events = data.calendar || [];

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>📅 Unified Calendar ({events.length} events)</Text>
        <Text style={styles.accountSummary}>
          From {integrations.length} connected Google account{integrations.length !== 1 ? 's' : ''}
        </Text>
        {events.slice(0, 20).map((event: any, index: number) => (
          <View key={`${event.sourceAccount}-${event.id}-${index}`} style={styles.dataItem}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{event.summary || 'Untitled Event'}</Text>
              <View style={styles.sourceBadge}>
                <Text style={styles.accountBadge}>
                  {event.sourceType === 'main' ? '🔐' : '🔗'} {event.sourceAccount}
                </Text>
              </View>
            </View>
            <Text style={styles.itemSubtitle}>
              Start: {new Date(event.start?.dateTime || event.start?.date).toLocaleString()}
            </Text>
            {event.location && <Text style={styles.itemSubtitle}>Location: {event.location}</Text>}
            {event.description && <Text style={styles.itemContent}>{event.description}</Text>}
          </View>
        ))}
      </View>
    );
  };

  const renderDrive = () => {
    const files = data.drive || [];

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>📁 Unified Drive ({files.length} files)</Text>
        <Text style={styles.accountSummary}>
          From {integrations.length} connected Google account{integrations.length !== 1 ? 's' : ''}
        </Text>
        {files.slice(0, 20).map((file: any, index: number) => (
          <View key={`${file.sourceAccount}-${file.id}-${index}`} style={styles.dataItem}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{file.name}</Text>
              <View style={styles.sourceBadge}>
                <Text style={styles.accountBadge}>
                  {file.sourceType === 'main' ? '🔐' : '🔗'} {file.sourceAccount}
                </Text>
              </View>
            </View>
            <Text style={styles.itemSubtitle}>Type: {file.mimeType}</Text>
            <Text style={styles.itemSubtitle}>Modified: {new Date(file.modifiedTime).toLocaleDateString()}</Text>
            {file.size && <Text style={styles.itemSubtitle}>Size: {(parseInt(file.size) / 1024 / 1024).toFixed(2)} MB</Text>}
          </View>
        ))}
      </View>
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'emails': return renderEmails();
      case 'calendar': return renderCalendar();
      case 'drive': return renderDrive();
      default: return renderEmails();
    }
  };

  if (!visible) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🌐 Backend Google Data</Text>
        <Text style={styles.subtitle}>
          {integrations.length} connected account{integrations.length !== 1 ? 's' : ''} via secure backend
        </Text>
        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
          <Text style={styles.closeButtonText}>✕ Close</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabContainer}>
        {[
          { key: 'emails', label: '📧 Emails', icon: '📧' },
          { key: 'calendar', label: '📅 Calendar', icon: '📅' },
          { key: 'drive', label: '📁 Drive', icon: '📁' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            onPress={() => setActiveTab(tab.key as any)}
            style={[styles.tab, activeTab === tab.key && styles.activeTab]}
          >
            <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>🔄 Loading data from backend...</Text>
          </View>
        ) : (
          renderContent()
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'white',
    zIndex: 1000,
  },
  header: {
    padding: 20,
    backgroundColor: '#f8f9fa',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
    marginBottom: 10,
  },
  closeButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    backgroundColor: '#dc3545',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  closeButtonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  tabContainer: {
    backgroundColor: '#f8f9fa',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    marginRight: 10,
    backgroundColor: 'white',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  activeTab: {
    backgroundColor: '#007bff',
    borderColor: '#007bff',
  },
  tabText: {
    fontSize: 14,
    color: '#495057',
  },
  activeTabText: {
    color: 'white',
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  loadingText: {
    fontSize: 18,
    color: '#666',
  },
  dataSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  accountSummary: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
    fontStyle: 'italic',
  },
  sourceBadge: {
    flexShrink: 0,
  },
  dataItem: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    marginBottom: 10,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#007bff',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    flex: 1,
    marginRight: 10,
  },
  accountBadge: {
    backgroundColor: '#007bff',
    color: 'white',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 'bold',
  },
  itemSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  itemContent: {
    fontSize: 14,
    color: '#333',
    marginTop: 8,
    lineHeight: 20,
  },
});