import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { MCPService } from '../services/mcpService';

interface EmailComposerModalProps {
  visible: boolean;
  onClose: () => void;
  mode: 'compose' | 'reply';
  emailData?: {
    id?: string; // For replies
    threadId?: string;
    to?: string;
    subject?: string;
    body?: string;
    originalFrom?: string;
    originalSubject?: string;
    messageId?: string;
  };
  onSent?: () => void;
}

export function EmailComposerModal({
  visible,
  onClose,
  mode,
  emailData,
  onSent,
}: EmailComposerModalProps) {
  const { colors } = useTheme();
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [context, setContext] = useState('');
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);

  useEffect(() => {
    if (visible) {
      // Reset or populate fields based on mode and emailData
      if (mode === 'reply' && emailData) {
        setTo(emailData.originalFrom || emailData.to || '');
        setSubject(emailData.subject || '');
        setBody(emailData.body || '');
        setHasGenerated(!!emailData.body);
      } else if (mode === 'compose' && emailData) {
        setTo(emailData.to || '');
        setSubject(emailData.subject || '');
        setBody(emailData.body || '');
        setHasGenerated(!!emailData.body);
      } else {
        setTo('');
        setSubject('');
        setBody('');
        setContext('');
        setHasGenerated(false);
      }
    }
  }, [visible, mode, emailData]);

  const handleGenerate = async () => {
    if (mode === 'compose' && !to) {
      Alert.alert('Error', 'Please enter recipient email address');
      return;
    }

    if (mode === 'compose' && !context && !hasGenerated) {
      Alert.alert('Error', 'Please provide context for the email');
      return;
    }

    setGenerating(true);

    try {
      if (mode === 'reply' && emailData?.id) {
        // Generate reply
        const result = await MCPService.executeTool('replyToEmail', {
          emailId: emailData.id,
          context: context || undefined,
          tone: 'professional',
        });

        if (result.success && result.data?.replyBody) {
          setBody(result.data.replyBody);
          setSubject(result.data.replySubject || subject);
          setTo(result.data.replyTo || to);
          setHasGenerated(true);
        } else {
          Alert.alert('Error', result.error || 'Failed to generate reply');
        }
      } else if (mode === 'compose') {
        // Generate new email
        const result = await MCPService.executeTool('composeEmail', {
          to: to,
          subject: subject || undefined,
          context: context,
          tone: 'professional',
          length: 'medium',
        });

        if (result.success && result.data?.body) {
          setBody(result.data.body);
          setSubject(result.data.subject || subject);
          setHasGenerated(true);
        } else {
          Alert.alert('Error', result.error || 'Failed to generate email');
        }
      }
    } catch (error) {
      console.error('Error generating email:', error);
      Alert.alert('Error', 'Failed to generate email content');
    } finally {
      setGenerating(false);
    }
  };

  const handleSend = async () => {
    if (!to || !subject || !body) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    setSending(true);

    try {
      // Send email directly without going through AI again
      const result = await MCPService.executeTool('sendEmail', {
        to: to,
        subject: subject,
        body: body,
        inReplyTo: emailData?.messageId,
        threadId: emailData?.threadId,
      });

      if (result.success) {
        Alert.alert('Success', 'Email sent successfully!');
        onSent?.();
        onClose();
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
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
    },
    modalContent: {
      backgroundColor: colors.card,
      borderRadius: 16,
      width: '90%',
      maxHeight: '80%',
      padding: 20,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 5,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },
    headerTitle: {
      fontSize: 20,
      fontWeight: '700',
      color: colors.text,
    },
    closeButton: {
      padding: 4,
    },
    scrollContent: {
      flexGrow: 1,
    },
    fieldLabel: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 8,
      marginTop: 12,
    },
    input: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      padding: 12,
      fontSize: 16,
      color: colors.text,
      minHeight: 44,
    },
    bodyInput: {
      minHeight: 150,
      textAlignVertical: 'top',
    },
    contextInput: {
      minHeight: 80,
      textAlignVertical: 'top',
    },
    buttonRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 20,
      gap: 12,
    },
    button: {
      flex: 1,
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: 8,
    },
    generateButton: {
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
      fontSize: 16,
      fontWeight: '600',
    },
    helperText: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 4,
      fontStyle: 'italic',
    },
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {mode === 'reply' ? 'Reply to Email' : 'Compose Email'}
            </Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={28} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent}>
            {/* To Field */}
            <Text style={styles.fieldLabel}>To *</Text>
            <TextInput
              style={styles.input}
              value={to}
              onChangeText={setTo}
              placeholder="recipient@example.com"
              placeholderTextColor={colors.textSecondary}
              keyboardType="email-address"
              autoCapitalize="none"
              editable={!generating && !sending && mode !== 'reply'}
            />

            {/* Subject Field */}
            <Text style={styles.fieldLabel}>Subject *</Text>
            <TextInput
              style={styles.input}
              value={subject}
              onChangeText={setSubject}
              placeholder="Email subject"
              placeholderTextColor={colors.textSecondary}
              editable={!generating && !sending}
            />

            {/* Context Field (only show if not generated yet) */}
            {!hasGenerated && (
              <>
                <Text style={styles.fieldLabel}>
                  Context {mode === 'compose' ? '*' : '(Optional)'}
                </Text>
                <TextInput
                  style={[styles.input, styles.contextInput]}
                  value={context}
                  onChangeText={setContext}
                  placeholder={
                    mode === 'reply'
                      ? 'Additional context for the reply (optional)'
                      : 'What should this email be about?'
                  }
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  editable={!generating && !sending}
                />
                <Text style={styles.helperText}>
                  {mode === 'reply'
                    ? 'Add any specific points you want to include in your reply'
                    : 'Describe what you want to communicate in this email'}
                </Text>
              </>
            )}

            {/* Body Field */}
            <Text style={styles.fieldLabel}>Email Body *</Text>
            <TextInput
              style={[styles.input, styles.bodyInput]}
              value={body}
              onChangeText={setBody}
              placeholder="Email content will appear here after generation"
              placeholderTextColor={colors.textSecondary}
              multiline
              editable={!generating && !sending}
            />
            <Text style={styles.helperText}>
              You can edit the generated content before sending
            </Text>

            {/* Buttons */}
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[
                  styles.button,
                  styles.generateButton,
                  (generating || sending) && styles.buttonDisabled,
                ]}
                onPress={handleGenerate}
                disabled={generating || sending}
              >
                {generating ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="sparkles" size={20} color="#fff" />
                    <Text style={styles.buttonText}>
                      {hasGenerated ? 'Regenerate' : 'Generate'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.button,
                  styles.sendButton,
                  (!hasGenerated || generating || sending) && styles.buttonDisabled,
                ]}
                onPress={handleSend}
                disabled={!hasGenerated || generating || sending}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="send" size={20} color="#fff" />
                    <Text style={styles.buttonText}>Send</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}