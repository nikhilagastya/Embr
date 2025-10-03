import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { MCPService } from '../services/mcpService';

interface EmailComposeCardProps {
  initialTo: string;
  initialSubject: string;
  initialBody: string;
  mode: 'compose' | 'reply';
  originalEmailId?: string;
  threadId?: string;
  inReplyTo?: string;
  integrationId?: string; // Account to send from
  onSent?: () => void;
}

export function EmailComposeCard({
  initialTo,
  initialSubject,
  initialBody,
  mode,
  originalEmailId,
  threadId,
  inReplyTo,
  integrationId,
  onSent,
}: EmailComposeCardProps) {
  const { colors } = useTheme();
  const [to, setTo] = useState(initialTo);
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);
  const [context, setContext] = useState('');
  const [regenerating, setRegenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [showRegenerateInput, setShowRegenerateInput] = useState(false);

  const handleRegenerate = async () => {
    if (!context.trim()) {
      Alert.alert('Error', 'Please provide context for regeneration');
      return;
    }

    setRegenerating(true);
    try {
      if (mode === 'reply' && originalEmailId) {
        const result = await MCPService.executeTool('replyToEmail', {
          emailId: originalEmailId,
          context: context,
          tone: 'professional',
        });

        if (result.success && result.data) {
          setBody(result.data.replyBody || body);
          setSubject(result.data.replySubject || subject);
          setTo(result.data.replyTo || to);
          setContext('');
          setShowRegenerateInput(false);
          Alert.alert('Success', 'Email regenerated with your context');
        } else {
          Alert.alert('Error', result.error || 'Failed to regenerate email');
        }
      } else {
        const result = await MCPService.executeTool('composeEmail', {
          to,
          subject: subject || undefined,
          context: context,
          tone: 'professional',
          length: 'medium',
        });

        if (result.success && result.data) {
          setBody(result.data.body || body);
          setSubject(result.data.subject || subject);
          setContext('');
          setShowRegenerateInput(false);
          Alert.alert('Success', 'Email regenerated with your context');
        } else {
          Alert.alert('Error', result.error || 'Failed to regenerate email');
        }
      }
    } catch (error) {
      console.error('Error regenerating email:', error);
      Alert.alert('Error', 'Failed to regenerate email');
    } finally {
      setRegenerating(false);
    }
  };

  const handleSend = async () => {
    if (!to || !subject || !body) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setSending(true);
    try {
      const result = await MCPService.executeTool('sendEmail', {
        to,
        subject,
        body,
        inReplyTo,
        threadId,
        integrationId, // Pass the selected account
      });

      if (result.success) {
        Alert.alert('Success', 'Email sent successfully!');
        setEmailSent(true); // Mark as sent to hide button
        onSent?.();
      } else {
        Alert.alert('Error', result.error || 'Failed to send email');
      }
    } catch (error) {
      console.error('Error sending email:', error);
      Alert.alert('Error', 'Failed to send email');
    } finally {
      setSending(false);
    }
  };

  const styles = StyleSheet.create({
    container: {
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 16,
      marginVertical: 8,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    headerTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
    },
    badge: {
      backgroundColor: colors.primary,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 12,
    },
    badgeText: {
      fontSize: 12,
      fontWeight: '600',
      color: '#fff',
    },
    fieldLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.text,
      marginTop: 8,
      marginBottom: 4,
    },
    input: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      padding: 10,
      fontSize: 14,
      color: colors.text,
      minHeight: 40,
    },
    bodyInput: {
      minHeight: 120,
      textAlignVertical: 'top',
    },
    contextInput: {
      minHeight: 60,
      textAlignVertical: 'top',
    },
    buttonRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 12,
    },
    button: {
      flex: 1,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 6,
    },
    regenerateButton: {
      backgroundColor: colors.primary,
    },
    sendButton: {
      backgroundColor: '#4CAF50',
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    buttonText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '600',
    },
    regenerateToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      padding: 8,
    },
    regenerateToggleText: {
      fontSize: 13,
      color: colors.primary,
      fontWeight: '500',
    },
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          {mode === 'reply' ? '✉️ Email Reply' : '✉️ New Email'}
        </Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>AI Generated</Text>
        </View>
      </View>

      <Text style={styles.fieldLabel}>To</Text>
      <TextInput
        style={styles.input}
        value={to}
        onChangeText={setTo}
        placeholder="recipient@example.com"
        placeholderTextColor={colors.textSecondary}
        keyboardType="email-address"
        autoCapitalize="none"
        editable={mode !== 'reply'}
      />

      <Text style={styles.fieldLabel}>Subject</Text>
      <TextInput
        style={styles.input}
        value={subject}
        onChangeText={setSubject}
        placeholder="Email subject"
        placeholderTextColor={colors.textSecondary}
      />

      <Text style={styles.fieldLabel}>Body</Text>
      <TextInput
        style={[styles.input, styles.bodyInput]}
        value={body}
        onChangeText={setBody}
        placeholder="Email content"
        placeholderTextColor={colors.textSecondary}
        multiline
      />

      {/* Regenerate with context section */}
      <TouchableOpacity
        style={styles.regenerateToggle}
        onPress={() => setShowRegenerateInput(!showRegenerateInput)}
      >
        <Ionicons name={showRegenerateInput ? 'chevron-down' : 'chevron-forward'} size={16} color={colors.primary} />
        <Text style={styles.regenerateToggleText}>
          Regenerate with custom context
        </Text>
      </TouchableOpacity>

      {showRegenerateInput && (
        <>
          <TextInput
            style={[styles.input, styles.contextInput]}
            value={context}
            onChangeText={setContext}
            placeholder="Provide additional context for regeneration..."
            placeholderTextColor={colors.textSecondary}
            multiline
          />
          <TouchableOpacity
            style={[styles.button, styles.regenerateButton, regenerating && styles.buttonDisabled]}
            onPress={handleRegenerate}
            disabled={regenerating || !context.trim()}
          >
            {regenerating ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="sparkles" size={16} color="#fff" />
                <Text style={styles.buttonText}>Regenerate</Text>
              </>
            )}
          </TouchableOpacity>
        </>
      )}

      {/* Send button - hide after email is sent */}
      {!emailSent && (
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.button, styles.sendButton, sending && styles.buttonDisabled]}
            onPress={handleSend}
            disabled={sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="send" size={16} color="#fff" />
                <Text style={styles.buttonText}>Send Email</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Show sent confirmation */}
      {emailSent && (
        <View style={[styles.buttonRow, { justifyContent: 'center', marginTop: 12 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
            <Text style={{ color: '#4CAF50', fontWeight: '600', fontSize: 14 }}>
              Email sent successfully!
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}