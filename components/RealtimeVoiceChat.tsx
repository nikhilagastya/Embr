import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Animated,
  ActivityIndicator,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { realtimeVoiceService, ConversationCallbacks } from '../services/realtimeVoiceService';
import { useTheme } from '../contexts/ThemeContext';
import { LinearGradient } from 'expo-linear-gradient';
import { BackendTTSService, TTSVoice } from '../services/backendTTSService';

interface RealtimeVoiceChatProps {
  sessionId?: string;
  onVoiceMessage?: (userText: string, aiText: string, audioData: ArrayBuffer) => void;
  onRecordingStateChange?: (isRecording: boolean) => void;
  autoRecording?: boolean;
  naturalConversation?: boolean;
  disabled?: boolean;
  forceStop?: boolean; // New prop to force stop conversation
}

const processingMessages = [
  "Thinking...",
  "Processing your request...",
  "Analyzing...",
  "Generating response...",
  "Almost ready...",
  "Computing...",
  "Understanding...",
  "Preparing answer..."
];

export function RealtimeVoiceChat({
  sessionId,
  onVoiceMessage,
  onRecordingStateChange,
  autoRecording,
  naturalConversation,
  disabled = false,
  forceStop = false
}: RealtimeVoiceChatProps) {
  const { colors } = useTheme();
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSupported, setIsSupported] = useState<boolean | null>(null);
  const [conversationActive, setConversationActive] = useState(false);
  const [lastUserMessage, setLastUserMessage] = useState('');
  const [currentUserMessage, setCurrentUserMessage] = useState('');
  const [lastAIMessage, setLastAIMessage] = useState('');
  const [hasPermission, setHasPermission] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Initializing...');
  const [processingMessage, setProcessingMessage] = useState('');
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<TTSVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string | null>(null);

  const listeningAnimation = useRef(new Animated.Value(0)).current;
  const thinkingAnimation = useRef(new Animated.Value(1)).current;
  const speakingAnimation = useRef(new Animated.Value(1)).current;
  const glowAnimation = useRef(new Animated.Value(0)).current;

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
      paddingVertical: 40,
      minHeight: 500,
    },

    // Background Gradient
    backgroundGradient: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    },

    // Floating Card Container
    cardContainer: {
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderRadius: 32,
      padding: 32,
      marginHorizontal: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 20 },
      shadowOpacity: 0.15,
      shadowRadius: 30,
      elevation: 20,
      backdropFilter: 'blur(20px)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
      minHeight: 400,
      width: '100%',
      maxWidth: 400,
    },

    // Stunning Voice Button
    voiceButtonContainer: {
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 40,
    },
    voiceButton: {
      width: 100,
      height: 100,
      borderRadius: 50,
      alignItems: 'center',
      justifyContent: 'center',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.3,
      shadowRadius: 20,
      elevation: 15,
      position: 'relative',
      overflow: 'hidden',
    },

    // Gradient Button States
    idleButton: {
      shadowColor: '#FF6B35',
    },
    listeningButton: {
      shadowColor: '#00D4FF',
    },
    thinkingButton: {
      shadowColor: '#FFB800',
    },
    speakingButton: {
      shadowColor: '#FF3B82',
    },
    disabledButton: {
      shadowOpacity: 0.1,
      elevation: 5,
    },

    // Animated Rings
    outerRing: {
      position: 'absolute',
      borderRadius: 80,
      borderWidth: 2,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    middleRing: {
      position: 'absolute',
      borderRadius: 65,
      borderWidth: 2,
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    innerRing: {
      position: 'absolute',
      borderRadius: 55,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.4)',
    },

    // Status Section with Glass Effect
    statusContainer: {
      alignItems: 'center',
      marginBottom: 32,
      minHeight: 60,
      paddingHorizontal: 24,
      paddingVertical: 16,
      backgroundColor: 'rgba(255, 255, 255, 0.6)',
      borderRadius: 20,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    statusText: {
      fontSize: 18,
      color: '#1a1a1a',
      textAlign: 'center',
      fontWeight: '600',
      marginBottom: 4,
      letterSpacing: 0.5,
    },
    processingText: {
      fontSize: 14,
      color: '#666',
      textAlign: 'center',
      fontWeight: '500',
      fontStyle: 'italic',
    },

    // Beautiful Message Bubbles
    messageContainer: {
      width: '100%',
      paddingHorizontal: 8,
      marginBottom: 24,
    },
    messagePreview: {
      marginBottom: 12,
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderRadius: 25,
      maxWidth: '85%',
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.2,
      shadowRadius: 10,
      elevation: 8,
    },
    userMessagePreview: {
      alignSelf: 'flex-end',
      marginLeft: '15%',
    },
    aiMessagePreview: {
      alignSelf: 'flex-start',
      marginRight: '15%',
    },
    messageText: {
      fontSize: 15,
      lineHeight: 22,
      fontWeight: '500',
    },
    userMessageText: {
      color: 'white',
    },
    aiMessageText: {
      color: 'white',
    },

    // Floating Controls
    controlsContainer: {
      flexDirection: 'row',
      marginTop: 16,
      gap: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    controlButton: {
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 25,
      minWidth: 100,
      alignItems: 'center',
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.2,
      shadowRadius: 10,
      elevation: 8,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    controlButtonActive: {
      shadowOpacity: 0.3,
      elevation: 12,
    },
    controlButtonText: {
      fontSize: 16,
      fontWeight: '600',
      color: '#666',
    },
    controlButtonTextActive: {
      color: 'white',
    },

    // Voice Selection Button
    voiceSelectButton: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 20,
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.8)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.4)',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 5,
    },
    voiceSelectButtonText: {
      fontSize: 14,
      fontWeight: '600',
      color: '#666',
    },

    // Glass Effect Error States
    unsupportedContainer: {
      alignItems: 'center',
      padding: 40,
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
      borderRadius: 24,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
      margin: 20,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.15,
      shadowRadius: 20,
      elevation: 10,
    },
    unsupportedText: {
      fontSize: 16,
      color: '#666',
      textAlign: 'center',
      marginTop: 16,
      fontWeight: '500',
      lineHeight: 24,
    },
    errorText: {
      fontSize: 15,
      color: '#FF3B82',
      textAlign: 'center',
      marginTop: 12,
      fontWeight: '600',
    },

    // Stunning Modal
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      justifyContent: 'center',
      alignItems: 'center',
      backdropFilter: 'blur(10px)',
    },
    modalContainer: {
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      borderRadius: 24,
      padding: 32,
      margin: 20,
      maxHeight: '80%',
      minWidth: 340,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 20 },
      shadowOpacity: 0.25,
      shadowRadius: 30,
      elevation: 25,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    modalTitle: {
      fontSize: 22,
      fontWeight: '700',
      color: '#1a1a1a',
      textAlign: 'center',
      marginBottom: 32,
      letterSpacing: 0.5,
    },
    voiceOption: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 16,
      paddingHorizontal: 20,
      borderRadius: 16,
      marginBottom: 8,
      backgroundColor: 'rgba(255, 255, 255, 0.7)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.3)',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 3,
    },
    voiceOptionSelected: {
      backgroundColor: 'rgba(255, 107, 53, 0.1)',
      borderColor: 'rgba(255, 107, 53, 0.3)',
      shadowColor: '#FF6B35',
      shadowOpacity: 0.2,
    },
    voiceOptionText: {
      fontSize: 16,
      color: '#1a1a1a',
      marginLeft: 16,
      flex: 1,
      fontWeight: '600',
    },
    voiceOptionMeta: {
      fontSize: 13,
      color: '#666',
      marginLeft: 16,
      fontWeight: '500',
    },
    modalButtons: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 32,
      gap: 16,
    },
    modalButton: {
      paddingVertical: 16,
      paddingHorizontal: 24,
      borderRadius: 20,
      flex: 1,
      alignItems: 'center',
      shadowOffset: { width: 0, height: 5 },
      shadowOpacity: 0.2,
      shadowRadius: 10,
      elevation: 8,
    },
    modalButtonPrimary: {
      shadowColor: '#FF6B35',
    },
    modalButtonSecondary: {
      backgroundColor: 'rgba(255, 255, 255, 0.8)',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.4)',
      shadowColor: '#000',
      shadowOpacity: 0.1,
    },
    modalButtonText: {
      fontSize: 16,
      fontWeight: '700',
      color: 'white',
    },
    modalButtonTextSecondary: {
      color: '#666',
      fontWeight: '600',
    },
  });

  // Initialize voice service
  useEffect(() => {
    const initialize = async () => {
      try {
        console.log('🔧 Initializing RealtimeVoiceChat...');

        // Wait a bit for the service to initialize
        await new Promise(resolve => setTimeout(resolve, 500));

        const supported = realtimeVoiceService.isSupported();
        const permission = realtimeVoiceService.hasAudioPermission();

        console.log('🔍 Voice capabilities:', { supported, permission });

        setIsSupported(supported);
        setHasPermission(permission);

        // Load available Parler-TTS voices
        if (supported) {
          try {
            const voices = await BackendTTSService.getAvailableVoices();
            setAvailableVoices(voices);
            if (voices.length > 0) {
              setSelectedVoice(voices[0].id); // Default to first available voice
            }
          } catch (error) {
            console.error('❌ Error loading TTS voices:', error);
            // Fallback to default voices if backend is unavailable
            setAvailableVoices([
              { id: 'laura', name: 'Laura', description: 'Young woman with expressive voice', language: 'en-US' },
              { id: 'gary', name: 'Gary', description: 'Man with deep voice', language: 'en-US' },
              { id: 'jon', name: 'Jon', description: 'Man with moderate voice', language: 'en-US' },
              { id: 'lea', name: 'Lea', description: 'Young woman with high-pitched voice', language: 'en-US' }
            ]);
            setSelectedVoice('laura');
          }
        }

        if (!supported) {
          setStatusMessage('Voice features not supported');
        } else if (!permission) {
          setStatusMessage('Tap to enable microphone');
        } else {
          setStatusMessage('Ready to chat');
        }
      } catch (error) {
        console.error('❌ Error initializing realtime voice chat:', error);
        setIsSupported(false);
        setStatusMessage('Failed to initialize voice features');
      }
    };

    initialize();
  }, []);

  // Cleanup effect - stop conversation when component unmounts
  useEffect(() => {
    return () => {
      console.log('🧹 RealtimeVoiceChat component unmounting, stopping conversation...');
      if (conversationActive) {
        realtimeVoiceService.stopConversation().catch(console.error);
      }
    };
  }, [conversationActive]);

  // Handle force stop from parent component
  useEffect(() => {
    if (forceStop && conversationActive) {
      console.log('🛑 Force stopping conversation from parent component');
      stopConversation();
    }
  }, [forceStop, conversationActive]);

  // Auto-start conversation if enabled
  useEffect(() => {
    if (autoRecording && isSupported && hasPermission && sessionId && !conversationActive && !disabled) {
      console.log('🎤 Auto-starting conversation mode...');
      setTimeout(() => {
        if (!conversationActive) {
          startConversation();
        }
      }, 1000);
    }
  }, [autoRecording, isSupported, hasPermission, sessionId, conversationActive, disabled]);

  // Handle natural conversation mode
  useEffect(() => {
    if (naturalConversation && isSupported && hasPermission && sessionId && !conversationActive && !disabled) {
      console.log('💬 Starting natural conversation mode...');
      setTimeout(() => {
        if (!conversationActive) {
          startConversation();
        }
      }, 500);
    }
  }, [naturalConversation, isSupported, hasPermission, sessionId, conversationActive, disabled]);

  // Animations
  useEffect(() => {
    if (isListening) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(listeningAnimation, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(listeningAnimation, {
            toValue: 0.3,
            duration: 1200,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      listeningAnimation.setValue(0);
    }
  }, [isListening]);

  useEffect(() => {
    if (isThinking) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(thinkingAnimation, {
            toValue: 1.2,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(thinkingAnimation, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      thinkingAnimation.setValue(1);
    }
  }, [isThinking]);

  useEffect(() => {
    if (isSpeaking) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(speakingAnimation, {
            toValue: 1.1,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(speakingAnimation, {
            toValue: 0.95,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      speakingAnimation.setValue(1);
    }
  }, [isSpeaking]);

  // Glow animation for active states
  useEffect(() => {
    if (conversationActive) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnimation, {
            toValue: 1,
            duration: 2000,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnimation, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      glowAnimation.setValue(0);
    }
  }, [conversationActive]);

  // Processing message rotation
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isThinking) {
      let messageIndex = 0;
      setProcessingMessage(processingMessages[0]);

      interval = setInterval(() => {
        messageIndex = (messageIndex + 1) % processingMessages.length;
        setProcessingMessage(processingMessages[messageIndex]);
      }, 2000);
    } else {
      setProcessingMessage('');
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isThinking]);

  // Update parent recording state
  useEffect(() => {
    onRecordingStateChange?.(isListening || isThinking || isSpeaking);
  }, [isListening, isThinking, isSpeaking, onRecordingStateChange]);

  const startConversation = async () => {
    if (!sessionId || !isSupported || !hasPermission || conversationActive || disabled) {
      console.log('⚠️ Cannot start conversation:', {
        sessionId: !!sessionId,
        isSupported,
        hasPermission,
        conversationActive,
        disabled
      });
      return;
    }

    try {
      console.log('🚀 Starting conversation...');
      setStatusMessage('Starting conversation...');
      setCurrentUserMessage(''); // Reset for new conversation

      const callbacks: ConversationCallbacks = {
        onListening: () => {
          console.log('🎤 Listening callback');
          setIsListening(true);
          setIsThinking(false);
          setIsSpeaking(false);
          setStatusMessage('Listening... speak naturally');
        },

        onResults: (results) => {
          console.log('📝 Speech results callback:', results);
          if (results.length > 0) {
            const transcribedText = results[0];
            console.log('🎯 Setting current user message:', transcribedText);
            setCurrentUserMessage(transcribedText);
            setLastUserMessage(transcribedText);
          }
        },

        onSpeechStart: () => {
          console.log('🗣️ Speech start callback');
          setStatusMessage('I hear you speaking...');
        },

        onSpeechEnd: () => {
          console.log('🤐 Speech end callback');
          setIsListening(false);
        },

        onAIThinking: () => {
          console.log('🤔 AI thinking callback');
          setIsListening(false);
          setIsThinking(true);
          setIsSpeaking(false);
          setStatusMessage('AI is processing your request...');
        },

        onAIResponse: (aiText, userText) => {
          console.log('💬 AI response callback:', aiText.substring(0, 50));
          console.log('🎯 User text from service:', userText);
          setLastAIMessage(aiText);
          setIsThinking(false);
          setStatusMessage('AI responding...');

          // Notify parent component with voice message - use the userText from the service
          console.log('📤 Calling onVoiceMessage with:', { userText, aiText: aiText.substring(0, 50) });
          onVoiceMessage?.(userText || 'Voice input', aiText, new ArrayBuffer(0));
        },

        onAISpeaking: () => {
          console.log('🔊 AI speaking callback');
          setIsThinking(false);
          setIsSpeaking(true);
          setStatusMessage('AI is speaking...');
        },

        onError: (error) => {
          console.error('❌ Conversation error callback:', error);
          setIsListening(false);
          setIsThinking(false);
          setIsSpeaking(false);
          setStatusMessage('Error: ' + error);

          Alert.alert('Voice Error', `${error}`);
        },

        onConversationEnd: () => {
          console.log('🏁 Conversation end callback');
          setConversationActive(false);
          setIsListening(false);
          setIsThinking(false);
          setIsSpeaking(false);
          setCurrentUserMessage('');
          setStatusMessage('Conversation ended');
        },
      };

      await realtimeVoiceService.startConversation(sessionId, callbacks);
      setConversationActive(true);
      setStatusMessage('🔥 Conversation is blazing!');

    } catch (error) {
      console.error('❌ Error starting conversation:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to start conversation';
      setStatusMessage('Error: ' + errorMessage);
      Alert.alert('Voice Error', errorMessage);
    }
  };

  const stopConversation = async () => {
    try {
      console.log('🛑 Stopping conversation...');
      setStatusMessage('Stopping conversation...');

      await realtimeVoiceService.stopConversation();

      setConversationActive(false);
      setIsListening(false);
      setIsThinking(false);
      setIsSpeaking(false);
      setCurrentUserMessage('');
      setStatusMessage('Conversation stopped');
    } catch (error) {
      console.error('❌ Error stopping conversation:', error);
      setStatusMessage('Error stopping conversation');
    }
  };

  const handleButtonPress = async () => {
    if (disabled || !isSupported) {
      console.log('⚠️ Button press ignored:', { disabled, isSupported });
      return;
    }

    if (!hasPermission) {
      Alert.alert(
        'Microphone Permission Required',
        'Please allow microphone access to use voice features.',
        [{ text: 'OK' }]
      );
      return;
    }

    if (!sessionId) {
      Alert.alert('Error', 'No active session available');
      return;
    }

    console.log('🔘 Button pressed, current state:', { conversationActive, isListening, isThinking, isSpeaking });

    if (conversationActive) {
      await stopConversation();
    } else {
      await startConversation();
    }
  };

  const handleVoiceChange = (voiceName: string) => {
    const success = realtimeVoiceService.setVoice(voiceName);
    if (success) {
      setSelectedVoice(voiceName);
      setShowVoiceSelector(false);
    }
  };

  const getButtonStyle = () => {
    if (disabled || !isSupported || !hasPermission) return styles.disabledButton;
    if (isListening) return styles.listeningButton;
    if (isThinking) return styles.thinkingButton;
    if (isSpeaking) return styles.speakingButton;
    return styles.idleButton;
  };

  const getButtonIcon = () => {
    if (!isSupported || !hasPermission) return 'mic-off';
    if (isListening) return 'mic';
    if (isThinking) return 'auto-awesome';
    if (isSpeaking) return 'volume-up';
    if (conversationActive) return 'stop';
    return 'mic';
  };

  const getAnimatedScale = () => {
    if (isListening) return listeningAnimation.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 1.15],
    });
    if (isThinking) return thinkingAnimation;
    if (isSpeaking) return speakingAnimation;
    return 1;
  };

  const getButtonGradient = () => {
    if (isListening) return ['#00D4FF', '#0099CC'];
    if (isThinking) return ['#FFB800', '#FF8F00'];
    if (isSpeaking) return ['#FF3B82', '#E91E63'];
    return ['#FF6B35', '#E55A2B'];
  };

  const getBackgroundGradient = () => {
    if (isListening) return ['#E3F2FD', '#BBDEFB', '#90CAF9'];
    if (isThinking) return ['#FFF8E1', '#FFECB3', '#FFE082'];
    if (isSpeaking) return ['#FCE4EC', '#F8BBD9', '#F48FB1'];
    return ['#FFF3E0', '#FFE0B2', '#FFCC80'];
  };

  const getUserMessageGradient = () => ['#4FC3F7', '#29B6F6'];
  const getAIMessageGradient = () => ['#FF6B35', '#FF8A65'];
  const getControlGradient = () => ['#E3F2FD', '#BBDEFB'];

  if (isSupported === null) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={['#FFF3E0', '#FFE0B2', '#FFCC80']}
          style={styles.backgroundGradient}
        />
        <View style={styles.cardContainer}>
          <ActivityIndicator size="large" color="#FF6B35" />
          <Text style={styles.statusText}>Initializing voice...</Text>
        </View>
      </View>
    );
  }

  if (!isSupported) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={['#FFEBEE', '#FFCDD2', '#EF9A9A']}
          style={styles.backgroundGradient}
        />
        <View style={styles.unsupportedContainer}>
          <MaterialIcons name="mic-off" size={60} color="#FF3B82" />
          <Text style={styles.unsupportedText}>
            {Platform.OS === 'web'
              ? 'Voice features are not supported in this browser. Try Chrome or Firefox.'
              : 'Voice features are not available on this device.'
            }
          </Text>
        </View>
      </View>
    );
  }

  if (!hasPermission) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={['#FFF8E1', '#FFECB3', '#FFE082']}
          style={styles.backgroundGradient}
        />
        <View style={styles.unsupportedContainer}>
          <TouchableOpacity
            style={[styles.voiceButton, styles.disabledButton]}
            onPress={handleButtonPress}
          >
            <LinearGradient
              colors={['#BDBDBD', '#9E9E9E']}
              style={StyleSheet.absoluteFill}
            />
            <MaterialIcons name="mic-off" size={40} color="white" />
          </TouchableOpacity>
          <Text style={styles.errorText}>
            Microphone permission required
          </Text>
          <Text style={styles.statusText}>
            Tap to enable microphone access
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Dynamic Background Gradient */}
      <LinearGradient
        colors={getBackgroundGradient()}
        style={styles.backgroundGradient}
      />

      {/* Floating Glass Card */}
      <View style={styles.cardContainer}>
        {/* Beautiful Message Container */}
        <View style={styles.messageContainer}>
          {lastUserMessage && (
            <View style={[styles.messagePreview, styles.userMessagePreview]}>
              <LinearGradient
                colors={getUserMessageGradient()}
                style={StyleSheet.absoluteFill}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
              />
              <Text style={[styles.messageText, styles.userMessageText]}>
                {lastUserMessage.substring(0, 100)}{lastUserMessage.length > 100 ? '...' : ''}
              </Text>
            </View>
          )}

          {lastAIMessage && (
            <View style={[styles.messagePreview, styles.aiMessagePreview]}>
              <LinearGradient
                colors={getAIMessageGradient()}
                style={StyleSheet.absoluteFill}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
              />
              <Text style={[styles.messageText, styles.aiMessageText]}>
                {lastAIMessage.substring(0, 100)}{lastAIMessage.length > 100 ? '...' : ''}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.voiceButtonContainer}>
          {/* Animated Rings */}
          <Animated.View
            style={[
              styles.outerRing,
              {
                width: 160,
                height: 160,
                opacity: glowAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.2, 0.4],
                }),
                transform: [{
                  scale: glowAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.1],
                  }),
                }],
              }
            ]}
          />
          <Animated.View
            style={[
              styles.middleRing,
              {
                width: 130,
                height: 130,
                opacity: glowAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.3, 0.6],
                }),
                transform: [{
                  scale: glowAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.15],
                  }),
                }],
              }
            ]}
          />
          <Animated.View
            style={[
              styles.innerRing,
              {
                width: 110,
                height: 110,
                opacity: glowAnimation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.4, 0.8],
                }),
                transform: [{
                  scale: glowAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.2],
                  }),
                }],
              }
            ]}
          />

          <Animated.View
            style={[
              { transform: [{ scale: getAnimatedScale() }] }
            ]}
          >
            <TouchableOpacity
              style={[styles.voiceButton, getButtonStyle()]}
              onPress={handleButtonPress}
              disabled={disabled || !isSupported || !hasPermission}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={getButtonGradient()}
                style={StyleSheet.absoluteFill}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
              />
              <MaterialIcons
                name={getButtonIcon()}
                size={40}
                color="white"
              />
            </TouchableOpacity>
          </Animated.View>
        </View>

        <View style={styles.statusContainer}>
          <Text style={styles.statusText}>
            {statusMessage}
          </Text>

          {isThinking && processingMessage && (
            <Text style={styles.processingText}>
              {processingMessage}
            </Text>
          )}
        </View>

        {/* Beautiful Floating Controls */}
        <View style={styles.controlsContainer}>
          <TouchableOpacity
            style={[
              styles.controlButton,
              conversationActive && styles.controlButtonActive
            ]}
            onPress={handleButtonPress}
            disabled={!isSupported || disabled}
          >
            <LinearGradient
              colors={conversationActive ? ['#FF6B35', '#E55A2B'] : getControlGradient()}
              style={StyleSheet.absoluteFill}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 1}}
            />
            <Text style={[
              styles.controlButtonText,
              conversationActive && styles.controlButtonTextActive
            ]}>
              {conversationActive ? 'Stop' : 'Start'}
            </Text>
          </TouchableOpacity>

          {Platform.OS === 'web' && availableVoices.length > 0 && (
            <TouchableOpacity
              style={styles.voiceSelectButton}
              onPress={() => setShowVoiceSelector(true)}
            >
              <Text style={styles.voiceSelectButtonText}>
                Voice
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Stunning Voice Selector Modal */}
      <Modal
        visible={showVoiceSelector}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowVoiceSelector(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Choose AI Voice</Text>

            <ScrollView style={{ maxHeight: 300 }}>
              {availableVoices.map((voice) => (
                <TouchableOpacity
                  key={voice.name}
                  style={[
                    styles.voiceOption,
                    selectedVoice === voice.name && styles.voiceOptionSelected
                  ]}
                  onPress={() => handleVoiceChange(voice.name)}
                >
                  <MaterialIcons
                    name={selectedVoice === voice.name ? "radio-button-checked" : "radio-button-unchecked"}
                    size={24}
                    color={selectedVoice === voice.name ? "#FF6B35" : "#999"}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.voiceOptionText}>{voice.name}</Text>
                    <Text style={styles.voiceOptionMeta}>
                      {voice.lang} • {voice.localService ? 'Local' : 'Remote'}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonSecondary]}
                onPress={() => setShowVoiceSelector(false)}
              >
                <Text style={[styles.modalButtonText, styles.modalButtonTextSecondary]}>
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonPrimary]}
                onPress={() => setShowVoiceSelector(false)}
              >
                <LinearGradient
                  colors={['#FF6B35', '#E55A2B']}
                  style={StyleSheet.absoluteFill}
                  start={{x: 0, y: 0}}
                  end={{x: 1, y: 1}}
                />
                <Text style={styles.modalButtonText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Debug info for development */}
      {/* {__DEV__ && (
        <Text style={[styles.statusText, { fontSize: 10, color: colors.textSecondary, marginTop: 12 }]}>
          Debug: {JSON.stringify({ conversationActive, isListening, isThinking, isSpeaking })}
        </Text>
      )} */}
    </View>
  );
}