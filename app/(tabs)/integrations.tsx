import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { GoogleWorkspaceAuth } from '../../services/googleWorkspaceAuth';
import { listGoogleIntegrations, Integration } from '../../services/integrations';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

export default function IntegrationsScreen() {
  const { colors } = useTheme();
  const {user}=useAuth()
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [integrations, setIntegrations] = useState<Integration[]>([]);

  const load = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      const list = await listGoogleIntegrations();

      console.log('📊 Loaded integrations:', list);
      setIntegrations(list);
    } catch (e: any) {
      console.error('Failed to load integrations', e);
    } finally {
      if (isRefresh) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  };

  const handleRefresh = () => load(true);

  useEffect(() => {
    load();
  }, []);

  const connectGoogle = async () => {
    try {
      setConnecting(true);
      const result = await GoogleWorkspaceAuth.connectGoogleWorkspace();

      console.log('🔗 Connection result:', result);

      if (result.success) {
        // Force reload integrations data
        console.log('✅ Connection successful, reloading integrations...');
        await load();

        const accountInfo = result.data?.account;
        const message = accountInfo?.email
          ? `Successfully connected ${accountInfo.email}!`
          : result.message;

        Alert.alert('🎉 Connected!', message);
      } else {
        console.error('❌ Connection failed:', result.message);
        Alert.alert('Connection Failed', result.message);
      }
    } catch (e: any) {
      console.error('❌ Connection error:', e);
      Alert.alert('Error', e?.message || 'Failed to connect');
    } finally {
      setConnecting(false);
    }
  };

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: 16 },
    header: { marginBottom: 12 },
    title: { fontSize: 22, fontWeight: '700', color: colors.text },
    subtitle: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
    button: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginVertical: 16 },
    buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
    card: { padding: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, marginBottom: 10 },
    row: { flexDirection: 'row', alignItems: 'center' },
    email: { fontSize: 16, fontWeight: '600', color: colors.text },
    name: { fontSize: 14, color: colors.textSecondary, marginTop: 2 },
    scopes: { fontSize: 12, color: colors.textSecondary, marginTop: 2, fontStyle: 'italic' },
    badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: colors.primary + '22', marginLeft: 8 },
    badgeText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
    iconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary + '22', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    empty: { marginTop: 48, alignItems: 'center', paddingHorizontal: 20 },
    emptyText: { color: colors.textSecondary, fontSize: 18, fontWeight: '600', marginTop: 16, textAlign: 'center' },
    emptySubtext: { color: colors.textSecondary, fontSize: 14, marginTop: 8, textAlign: 'center', lineHeight: 20 },
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Integrations</Text>
        <Text style={styles.subtitle}>Connect and manage your Google Workspace accounts</Text>
      </View>

      <TouchableOpacity style={styles.button} onPress={connectGoogle} disabled={connecting}>
        {connecting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Connect Google Account</Text>
        )}
      </TouchableOpacity>

      {loading ? (
        <ActivityIndicator />
      ) : (
        <FlatList
          data={integrations}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={() => (
            <View style={styles.empty}>
              <Ionicons name="link-outline" size={48} color={colors.textSecondary} />
              <Text style={styles.emptyText}>No connected Google accounts yet.</Text>
              <Text style={styles.emptySubtext}>
                Connect your Google Workspace to access Gmail, Calendar, and Drive.
              </Text>
            </View>
          )}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.row}>
                <View style={styles.iconWrap}>
                  <Ionicons name="logo-google" size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.email}>{item.account_email || 'Unknown Account'}</Text>
                  {!!item.account_name && <Text style={styles.name}>{item.account_name}</Text>}
                  {item.scopes && item.scopes.length > 0 && (
                    <Text style={styles.scopes}>
                      Scopes: {item.scopes.length} permissions granted
                    </Text>
                  )}
                </View>
                {item.is_active && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>Active</Text>
                  </View>
                )}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

