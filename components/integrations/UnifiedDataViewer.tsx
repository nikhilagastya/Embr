import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { GoogleWorkspaceService } from '../../services/googleWorkspaceService';
import { supabase } from '../../lib/supabase';

interface UnifiedDataViewerProps {
  userId: string;
  visible: boolean;
  onClose: () => void;
}

interface AccountData {
  integration_id: string;
  account_name: string;
  account_email: string;
  sync_result: any;
}

export default function UnifiedDataViewer({ userId, visible, onClose }: UnifiedDataViewerProps) {
  const [accountsData, setAccountsData] = useState<Record<string, AccountData>>({});
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'emails' | 'calendar' | 'drive'>('emails');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (visible && userId) {
      fetchAllAccountsData();
    }
  }, [visible, userId]);

  const fetchAllAccountsData = async () => {
    setLoading(true);
    try {
      console.log('🔄 Fetching data from all Google accounts...');
      const result = await GoogleWorkspaceService.syncAllUserGoogleAccounts(userId);

      if (result.success) {
        setAccountsData(result.accountResults);
        console.log('✅ Retrieved data from', Object.keys(result.accountResults).length, 'accounts');
      } else {
        console.error('❌ Failed to fetch accounts data:', result.error);
      }
    } catch (error) {
      console.error('❌ Error fetching accounts data:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAllAccountsData();
    setRefreshing(false);
  };

  const renderEmails = () => {
    const allEmails: any[] = [];

    Object.entries(accountsData).forEach(([email, accountData]) => {
      const emails = accountData.sync_result?.results?.emails?.data?.messages || [];
      emails.forEach((emailItem: any) => {
        allEmails.push({
          ...emailItem,
          accountEmail: email,
          accountName: accountData.account_name
        });
      });
    });

    // Sort by date (most recent first)
    allEmails.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>📧 Unified Inbox ({allEmails.length} emails)</Text>
        {allEmails.slice(0, 20).map((email, index) => (
          <View key={`${email.accountEmail}-${email.id}-${index}`} style={styles.dataItem}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{email.subject}</Text>
              <Text style={styles.accountBadge}>{email.accountEmail}</Text>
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
    const allEvents: any[] = [];

    Object.entries(accountsData).forEach(([email, accountData]) => {
      const events = accountData.sync_result?.results?.calendarEvents?.data?.items || [];
      events.forEach((event: any) => {
        allEvents.push({
          ...event,
          accountEmail: email,
          accountName: accountData.account_name
        });
      });
    });

    // Sort by start time
    allEvents.sort((a, b) => {
      const aStart = new Date(a.start?.dateTime || a.start?.date).getTime();
      const bStart = new Date(b.start?.dateTime || b.start?.date).getTime();
      return aStart - bStart;
    });

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>📅 Unified Calendar ({allEvents.length} events)</Text>
        {allEvents.slice(0, 20).map((event, index) => (
          <View key={`${event.accountEmail}-${event.id}-${index}`} style={styles.dataItem}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{event.summary || 'Untitled Event'}</Text>
              <Text style={styles.accountBadge}>{event.accountEmail}</Text>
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
    const allFiles: any[] = [];

    Object.entries(accountsData).forEach(([email, accountData]) => {
      const files = accountData.sync_result?.results?.driveFiles?.data?.files || [];
      files.forEach((file: any) => {
        allFiles.push({
          ...file,
          accountEmail: email,
          accountName: accountData.account_name
        });
      });
    });

    // Sort by modification time
    allFiles.sort((a, b) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime());

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>📁 Unified Drive ({allFiles.length} files)</Text>
        {allFiles.slice(0, 20).map((file, index) => (
          <View key={`${file.accountEmail}-${file.id}-${index}`} style={styles.dataItem}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{file.name}</Text>
              <Text style={styles.accountBadge}>{file.accountEmail}</Text>
            </View>
            <Text style={styles.itemSubtitle}>Type: {file.mimeType}</Text>
            <Text style={styles.itemSubtitle}>Modified: {new Date(file.modifiedTime).toLocaleDateString()}</Text>
            {file.size && <Text style={styles.itemSubtitle}>Size: {(parseInt(file.size) / 1024 / 1024).toFixed(2)} MB</Text>}
          </View>
        ))}
      </View>
    );
  };

  const renderContacts = () => {
    const allContacts: any[] = [];

    Object.entries(accountsData).forEach(([email, accountData]) => {
      const contacts = accountData.sync_result?.results?.contacts?.data?.connections || [];
      contacts.forEach((contact: any) => {
        allContacts.push({
          ...contact,
          accountEmail: email,
          accountName: accountData.account_name
        });
      });
    });

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>👥 Unified Contacts ({allContacts.length} contacts)</Text>
        {allContacts.slice(0, 50).map((contact, index) => {
          const name = contact.names?.[0]?.displayName || 'Unknown';
          const emailAddr = contact.emailAddresses?.[0]?.value || 'No email';
          const phone = contact.phoneNumbers?.[0]?.value || 'No phone';

          return (
            <View key={`${contact.accountEmail}-${contact.resourceName}-${index}`} style={styles.dataItem}>
              <View style={styles.itemHeader}>
                <Text style={styles.itemTitle}>{name}</Text>
                <Text style={styles.accountBadge}>{contact.accountEmail}</Text>
              </View>
              <Text style={styles.itemSubtitle}>Email: {emailAddr}</Text>
              <Text style={styles.itemSubtitle}>Phone: {phone}</Text>
            </View>
          );
        })}
      </View>
    );
  };

  const renderTasks = () => {
    const allTasks: any[] = [];

    Object.entries(accountsData).forEach(([email, accountData]) => {
      const taskLists = accountData.sync_result?.results?.tasks?.data?.taskLists || [];
      taskLists.forEach((taskList: any) => {
        taskList.tasks?.forEach((task: any) => {
          allTasks.push({
            ...task,
            listName: taskList.listName,
            accountEmail: email,
            accountName: accountData.account_name
          });
        });
      });
    });

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>✅ Unified Tasks ({allTasks.length} tasks)</Text>
        {allTasks.slice(0, 30).map((task, index) => (
          <View key={`${task.accountEmail}-${task.id}-${index}`} style={styles.dataItem}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{task.title || 'Untitled Task'}</Text>
              <Text style={styles.accountBadge}>{task.accountEmail}</Text>
            </View>
            <Text style={styles.itemSubtitle}>List: {task.listName}</Text>
            <Text style={styles.itemSubtitle}>Status: {task.status}</Text>
            {task.due && <Text style={styles.itemSubtitle}>Due: {new Date(task.due).toLocaleDateString()}</Text>}
            {task.notes && <Text style={styles.itemContent}>{task.notes}</Text>}
          </View>
        ))}
      </View>
    );
  };

  const renderDocs = () => {
    const allDocs: any[] = [];

    Object.entries(accountsData).forEach(([email, accountData]) => {
      const docs = accountData.sync_result?.results?.docs?.data?.files || [];
      const sheets = accountData.sync_result?.results?.sheets?.data?.files || [];

      [...docs, ...sheets].forEach((doc: any) => {
        allDocs.push({
          ...doc,
          accountEmail: email,
          accountName: accountData.account_name
        });
      });
    });

    // Sort by modification time
    allDocs.sort((a, b) => new Date(b.modifiedTime).getTime() - new Date(a.modifiedTime).getTime());

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>📝 Unified Docs & Sheets ({allDocs.length} documents)</Text>
        {allDocs.slice(0, 20).map((doc, index) => (
          <View key={`${doc.accountEmail}-${doc.id}-${index}`} style={styles.dataItem}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{doc.name}</Text>
              <Text style={styles.accountBadge}>{doc.accountEmail}</Text>
            </View>
            <Text style={styles.itemSubtitle}>
              Type: {doc.mimeType?.includes('document') ? '📄 Google Doc' : '📊 Google Sheet'}
            </Text>
            <Text style={styles.itemSubtitle}>Modified: {new Date(doc.modifiedTime).toLocaleDateString()}</Text>
          </View>
        ))}
      </View>
    );
  };

  const renderPhotos = () => {
    const allPhotos: any[] = [];

    Object.entries(accountsData).forEach(([email, accountData]) => {
      const albums = accountData.sync_result?.results?.photos?.data?.albums || [];
      const media = accountData.sync_result?.results?.photos?.data?.recentMedia || [];

      media.forEach((item: any) => {
        allPhotos.push({
          ...item,
          accountEmail: email,
          accountName: accountData.account_name
        });
      });
    });

    return (
      <View style={styles.dataSection}>
        <Text style={styles.sectionTitle}>📸 Unified Photos ({allPhotos.length} recent items)</Text>
        {allPhotos.slice(0, 20).map((photo, index) => (
          <View key={`${photo.accountEmail}-${photo.id}-${index}`} style={styles.dataItem}>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{photo.filename || 'Untitled Photo'}</Text>
              <Text style={styles.accountBadge}>{photo.accountEmail}</Text>
            </View>
            <Text style={styles.itemSubtitle}>
              Created: {new Date(photo.mediaMetadata?.creationTime).toLocaleDateString()}
            </Text>
            <Text style={styles.itemSubtitle}>
              Type: {photo.mediaMetadata?.photo ? '📷 Photo' : '🎥 Video'}
            </Text>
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

  const connectedAccounts = Object.keys(accountsData).length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>🌐 Unified Google Workspace Data</Text>
        <Text style={styles.subtitle}>{connectedAccounts} connected accounts</Text>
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
            <Text style={styles.loadingText}>🔄 Loading data from all accounts...</Text>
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
    marginBottom: 15,
    color: '#333',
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