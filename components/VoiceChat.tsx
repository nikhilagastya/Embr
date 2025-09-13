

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
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { VoiceService } from '../services/voiceService';
import { useTheme } from '../contexts/ThemeContext';
import * as FileSystem from 'expo-file-system';

interface VoiceChatProps {
  sessionId?: string;
  onVoiceMessage?: (userText: string, aiText: string, audioData: ArrayBuffer) => void;
  onRecordingStateChange?: (isRecording: boolean) => void;
  autoRecording?: boolean;
  naturalConversation?: boolean; // New prop for natural conversation mode
  disabled?: boolean;
}

export function VoiceChat({ 
  sessionId, 
  onVoiceMessage, 
  onRecordingStateChange,
  autoRecording,
  naturalConversation = false,
  disabled = false
}: VoiceChatProps) {
  const { colors } = useTheme();
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isVoiceModeEnabled, setIsVoiceModeEnabled] = useState(false);
  const [supportedAudioFormat, setSupportedAudioFormat] = useState<string | null>(null);
  const [isInNaturalConversation, setIsInNaturalConversation] = useState(false);
  const [conversationStatus, setConversationStatus] = useState<string>('Ready to chat');
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [microphoneStream, setMicrophoneStream] = useState<MediaStream | null>(null);
  const [availableVoices, setAvailableVoices] = useState<Array<{name: string; displayName: string}>>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>('');
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);

  const voiceService = useRef<VoiceService>(new VoiceService());
  const recordingAnimation = useRef(new Animated.Value(0)).current;
  const pulseAnimation = useRef(new Animated.Value(1)).current;
  const rippleScale1 = useRef(new Animated.Value(0)).current;
  const rippleScale2 = useRef(new Animated.Value(0)).current;
  const rippleScale3 = useRef(new Animated.Value(0)).current;
  const volumeAnimation = useRef(new Animated.Value(0)).current;

  const styles = StyleSheet.create({
    container: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: 16,
    },
    voiceButton: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 6,
      elevation: 6,
      paddingHorizontal: 8,
      paddingVertical: 4,
      backgroundColor: colors.surfaceVariant,
     
      marginHorizontal: 4,
      borderWidth: 1,
      borderColor: colors.border,
    },
    idleButton: {
      backgroundColor: colors.primary,
      shadowColor: colors.primary,
    },
    recordingButton: {
      backgroundColor: colors.error,
      shadowColor: colors.error,
    },
    processingButton: {
      backgroundColor: colors.warning,
      shadowColor: colors.warning,
    },
    playingButton: {
      backgroundColor: colors.success,
      shadowColor: colors.success,
    },
    disabledButton: {
      backgroundColor: colors.surfaceVariant,
      shadowOpacity: 0,
      elevation: 0,
    },
    statusText: {
      marginTop: 12,
      fontSize: 14,
      color: colors.text,
      textAlign: 'center',
    },
    permissionContainer: {
      alignItems: 'center',
      padding: 20,
    },
    permissionText: {
      fontSize: 14,
      color: colors.warning,
      textAlign: 'center',
      marginTop: 8,
    },
    errorText: {
      fontSize: 12,
      color: colors.error,
      textAlign: 'center',
      marginTop: 4,
    },
    rippleContainer: {
      position: 'absolute',
      alignItems: 'center',
      justifyContent: 'center',
    },
    ripple: {
      position: 'absolute',
      borderWidth: 2,
      borderRadius: 100,
      backgroundColor: 'transparent',
    },
    ripple1: {
      borderColor: 'rgba(255, 69, 0, 0.3)',
    },
    ripple2: {
      borderColor: 'rgba(255, 140, 0, 0.4)',
    },
    ripple3: {
      borderColor: 'rgba(255, 215, 0, 0.5)',
    },
    voiceControls: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
      justifyContent: 'center',
    },
    
    voiceButtonActive: {
      backgroundColor: colors.primary + '20',
      borderColor: colors.primary,
    },
    voiceButtonText: {
      fontSize: 10,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    voiceButtonTextActive: {
      color: colors.primary,
    },
  });

  useEffect(() => { 
    console.log(isPlaying,'dd')
  }
  , [isPlaying])
  // Initialize voice service and check permissions
  useEffect(() => {
    initializeVoiceService();
    
    // Set up state callbacks
    VoiceService.setPlaybackStateCallback((isPlaying: boolean) => {
      console.log('🔊 Playback state changed:', isPlaying);
      setIsPlaying(isPlaying);
    });

    VoiceService.setRecordingStateCallback((isRecording: boolean) => {
      console.log('🎤 Recording state changed:', isRecording);
      setIsRecording(isRecording);
      onRecordingStateChange?.(isRecording);
    });

    VoiceService.setProcessingStateCallback((isProcessing: boolean) => {
      console.log('⚙️ Processing state changed:', isProcessing);
      setIsProcessing(isProcessing);
    });
    
    return () => {
      // Clean up callbacks on unmount
      VoiceService.setPlaybackStateCallback(() => {});
      VoiceService.setRecordingStateCallback(() => {});
      VoiceService.setProcessingStateCallback(() => {});
    };
  }, []);

  useEffect(() => {
    console.log('hi i pressed')
   if (autoRecording && hasPermission  ) {
    console.log('hi im inside')
      if (naturalConversation) {
        startNaturalConversationMode();
      } else {
        handleVoiceButtonPress();
      }
    }
  }, [hasPermission])

  // Effect to start natural conversation mode when enabled
  useEffect(() => {
    if (naturalConversation && hasPermission && sessionId && !isInNaturalConversation) {
      startNaturalConversationMode();
    } else if (!naturalConversation && isInNaturalConversation) {
      stopNaturalConversationMode();
    }
  }, [naturalConversation, hasPermission, sessionId]);

  // Audio level monitoring for volume-based ripples
  useEffect(() => {
    let audioContext: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let animationFrameId: number | null = null;

    const startAudioLevelMonitoring = async () => {
      if (!isRecording || !microphoneStream || Platform.OS !== 'web') {
        return;
      }

      try {
        audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        
        const source = audioContext.createMediaStreamSource(microphoneStream);
        source.connect(analyser);
        
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        
        const updateAudioLevel = () => {
          if (analyser) {
            analyser.getByteFrequencyData(dataArray);
            
            // Calculate average volume level (0-1)
            const average = dataArray.reduce((sum, value) => sum + value, 0) / dataArray.length;
            const normalizedLevel = Math.min(average / 128, 1); // Normalize to 0-1 range
            
            setAudioLevel(normalizedLevel);
            
            // Animate volume-based ripples
            Animated.timing(volumeAnimation, {
              toValue: normalizedLevel,
              duration: 100,
              useNativeDriver: false,
            }).start();
          }
          
          if (isRecording) {
            animationFrameId = requestAnimationFrame(updateAudioLevel);
          }
        };
        
        updateAudioLevel();
      } catch (error) {
        console.warn('⚠️ Could not initialize audio level monitoring:', error);
      }
    };

    if (isRecording) {
      startAudioLevelMonitoring();
    } else {
      setAudioLevel(0);
      volumeAnimation.setValue(0);
    }

    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      if (audioContext) {
        audioContext.close();
      }
    };
  }, [isRecording, microphoneStream]);
  
  // Volume-based ripple animations
  useEffect(() => {
    if (isRecording) {
      // Start staggered ripple animations
      const startRipple = (animation: Animated.Value, delay: number) => {
        setTimeout(() => {
          Animated.loop(
            Animated.sequence([
              Animated.timing(animation, {
                toValue: 1,
                duration: 2000,
                useNativeDriver: true,
              }),
              Animated.timing(animation, {
                toValue: 0,
                duration: 100,
                useNativeDriver: true,
              }),
            ])
          ).start();
        }, delay);
      };

      startRipple(rippleScale1, 0);
      startRipple(rippleScale2, 300);
      startRipple(rippleScale3, 600);
      
      // Fire-like recording indicator animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(recordingAnimation, {
            toValue: 1,
            duration: 150,
            useNativeDriver: false,
          }),
          Animated.timing(recordingAnimation, {
            toValue: 0.3,
            duration: 100,
            useNativeDriver: false,
          }),
          Animated.timing(recordingAnimation, {
            toValue: 0.9,
            duration: 80,
            useNativeDriver: false,
          }),
          Animated.timing(recordingAnimation, {
            toValue: 0.1,
            duration: 120,
            useNativeDriver: false,
          }),
          Animated.timing(recordingAnimation, {
            toValue: 0.8,
            duration: 90,
            useNativeDriver: false,
          }),
          Animated.timing(recordingAnimation, {
            toValue: 0.2,
            duration: 110,
            useNativeDriver: false,
          }),
        ])
      ).start();
    } else {
      recordingAnimation.setValue(0);
      rippleScale1.setValue(0);
      rippleScale2.setValue(0);
      rippleScale3.setValue(0);
    }
  }, [isRecording]);

  // Pulse animation for processing/playing
  useEffect(() => {
    if (isProcessing || isPlaying) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnimation, {
            toValue: 1.1,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnimation, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnimation.setValue(1);
    }
  }, [isProcessing, isPlaying]);

  const getSupportedAudioFormat = (): string | null => {
    if (Platform.OS !== 'web' || typeof MediaRecorder === 'undefined') {
      return null; // Native platforms handle this automatically
    }

    // List of formats in order of preference
    const supportedTypes = [
      // 'audio/webm;codecs=opus',
      'audio/webm',
      // 'audio/mp4;codecs=mp4a.40.2',
      // 'audio/mp4',
      // 'audio/ogg;codecs=opus',
      // 'audio/ogg',
      // 'audio/wav',
      // 'audio/mpeg'
    ];
    
    for (const type of supportedTypes) {
      if (MediaRecorder.isTypeSupported(type)) {
        console.log('✅ Using supported audio format:', type);
        return type;
      }
    }
    
    console.warn('⚠️ No supported audio formats found for MediaRecorder');
    return null;
  };

  const initializeVoiceService = async () => {
    try {
      // Check for supported audio format on web
      if (Platform.OS === 'web') {
        const format = getSupportedAudioFormat();
        setSupportedAudioFormat(format);
        
        if (!format) {
          console.error('❌ No supported audio formats available');
          setHasPermission(false);
          return;
        }
      }

      // Check microphone permissions
      const permission = await VoiceService.initialize();
      setHasPermission(permission);

      if (permission) {
        // Load available voices
        await loadAvailableVoices();
        
        // Enable voice mode automatically when permissions are granted
        if (sessionId) {
          const result = await VoiceService.enableConversationMode(sessionId);
          if (result.success) {
            setIsVoiceModeEnabled(true);
          }
        }
      }
    } catch (error) {
      console.error('❌ Error initializing voice service:', error);
      setHasPermission(false);
    }
  };

  const loadAvailableVoices = async () => {
    try {
      const result = await VoiceService.getAvailableVoices();
      if (result.success && result.voices) {
        setAvailableVoices(result.voices);
        if (result.voices.length > 0 && !selectedVoice) {
          setSelectedVoice(result.voices[0].name);
        }
      }
    } catch (error) {
      console.warn('⚠️ Could not load available voices:', error);
    }
  };

  const changeVoice = async (voiceName: string) => {
    try {
      const result = await VoiceService.setVoice(voiceName);
      if (result.success) {
        setSelectedVoice(voiceName);
        console.log('✅ Voice changed to:', voiceName);
      }
    } catch (error) {
      console.warn('⚠️ Failed to change voice:', error);
    }
  };

  const startNaturalConversationMode = async () => {
    if (!sessionId || !hasPermission || isInNaturalConversation) return;

    try {
      console.log('🗣️ Starting natural conversation mode...');
      setIsInNaturalConversation(true);
      setConversationStatus('Starting conversation...');

      // Start the natural conversation using the voice service
      await voiceService.current.startNaturalConversation(sessionId, (message) => {
        console.log('📢 Natural conversation message received:', message);
        
        // Update UI states
        if (message.userText) {
          setIsRecording(false);
          setIsProcessing(true);
          onRecordingStateChange?.(false);
          setConversationStatus('AI is thinking...');
        }
        
        if (message.aiText) {
          setIsProcessing(false);
          setIsPlaying(true);
          setConversationStatus('Playing response...');
        }
        
        // Notify parent component
        if (onVoiceMessage && message.userText && message.aiText) {
          onVoiceMessage(message.userText, message.aiText, message.audioData);
        }
        
        // Update status when complete
        setTimeout(() => {
          setIsPlaying(false);
          setConversationStatus('Listening... speak naturally');
        }, 500);
      });

      setConversationStatus('Listening... speak naturally');
      console.log('✅ Natural conversation mode started!');

    } catch (error) {
      console.error('❌ Error starting natural conversation:', error);
      setIsInNaturalConversation(false);
      setConversationStatus('Error starting conversation');
    }
  };

  const stopNaturalConversationMode = async () => {
    if (!isInNaturalConversation) return;

    try {
      console.log('🛑 Stopping natural conversation mode...');
      await voiceService.current.stopNaturalConversation();
      
      setIsInNaturalConversation(false);
      setIsRecording(false);
      setIsProcessing(false);
      setIsPlaying(false);
      setConversationStatus('Ready to chat');
      
      onRecordingStateChange?.(false);
      
      console.log('✅ Natural conversation mode stopped');
    } catch (error) {
      console.error('❌ Error stopping natural conversation:', error);
      setConversationStatus('Error stopping conversation');
    }
  };

  const handleVoiceButtonPress = async () => {
    if (disabled) return;

    console.log('👆 Voice button pressed. States:', { 
      isInNaturalConversation, 
      isRecording, 
      isProcessing, 
      isPlaying,
      naturalConversation 
    });

    // If in natural conversation mode, handle different states
    if (isInNaturalConversation) {
      // If currently playing AI response, stop it and restart listening
      if (isPlaying) {
        console.log('👆 Interrupting AI response in natural conversation');
        const stopped = await VoiceService.stopAudioPlayback();
        if (stopped) {
          // Immediately restart listening after stopping audio
          setTimeout(async () => {
            console.log('🔄 Restarting listening after interruption...');
            try {
              await voiceService.current.beginConversationLoop();
            } catch (error) {
              console.error('❌ Error restarting conversation:', error);
            }
          }, 150); // Small delay for cleanup
        }
        return;
      }
      
      // If processing, let it continue (don't interrupt processing)
      if (isProcessing) {
        console.log('⏳ Processing in progress, ignoring tap');
        return;
      }
      
      // If recording, let it continue (user is speaking)
      if (isRecording) {
        console.log('🎤 Recording in progress, user is speaking');
        return;
      }
      
      // Otherwise, stop natural conversation mode
      console.log('🛑 Stopping natural conversation mode');
      await stopNaturalConversationMode();
      return;
    }

    // If natural conversation is enabled, start it instead of manual recording
    if (naturalConversation && sessionId && hasPermission) {
      await startNaturalConversationMode();
      return;
    }

    // Continue with manual voice button press logic (non-natural conversation mode)
    
    // Check if we have a supported audio format on web
    if (Platform.OS === 'web' && !supportedAudioFormat) {
      alert(
        'Audio Not Supported Your browser does not support audio recording. Please try using a different browser like Chrome or Firefox.'
       
      );
      return;
    }

    // If no permission, request it
    if (!hasPermission) {
      console.log('🎤 Requesting microphone permissions...');
      const permissionGranted = await VoiceService.initialize();
      if (!permissionGranted) {
        alert(
          
          'Voice features need microphone access. Please enable it in your device settings and try again.',

        );
        return;
      }
      setHasPermission(true);
      
      // Enable voice mode after getting permission
      if (sessionId) {
        const result = await VoiceService.enableConversationMode(sessionId);
        if (result.success) {
          setIsVoiceModeEnabled(true);
        }
      }
      return;
    }

    // If currently recording, stop recording and process
    if (isRecording) {
      await stopRecording();
      return;
    }

    // If processing, do nothing
    if (isProcessing) {
      return;
    }
    
    // If playing, stop playback and start recording (tap-to-stop functionality)
    if (isPlaying) {
      console.log('👆 User tapped to stop audio and start recording');
      const stopped = await VoiceService.stopAudioPlayback();
      if (stopped) {
        // Start recording immediately after stopping playback
        setTimeout(async () => {
          await startRecording();
        }, 100); // Small delay to ensure audio cleanup
      }
      return;
    }

    // Start recording
    await startRecording();
  };

  const startRecording = async () => {
    try {
      // Pass the supported format to the voice service if on web
      const recordingOptions = Platform.OS === 'web' && supportedAudioFormat 
        ? { audioFormat: supportedAudioFormat }
        : undefined;

      await voiceService.current.startRecording();
      
      // Capture microphone stream for volume monitoring on web
      if (Platform.OS === 'web') {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          setMicrophoneStream(stream);
        } catch (streamError) {
          console.warn('⚠️ Could not access microphone stream for volume monitoring:', streamError);
        }
      }
      
      // Note: setIsRecording will be called by VoiceService callback
      console.log('🎤 Started recording...');
    } catch (error) {
      console.error('❌ Error starting recording:', error);
      
      // Provide more specific error messages
      let errorMessage = 'Failed to start recording';
      if (error instanceof Error) {
        if (error.name === 'NotSupportedError') {
          errorMessage = 'Audio recording is not supported in this browser. Please try Chrome or Firefox.';
        } else if (error.name === 'NotAllowedError') {
          errorMessage = 'Microphone access was denied. Please enable microphone permissions and try again.';
        } else if (error.name === 'NotFoundError') {
          errorMessage = 'No microphone found. Please connect a microphone and try again.';
        } else {
          errorMessage = error.message;
        }
      }
      
      Alert.alert('Recording Error', errorMessage);
    }
  };

  const stopRecording = async () => {
    try {
      // Clean up microphone stream
      if (microphoneStream) {
        microphoneStream.getTracks().forEach(track => track.stop());
        setMicrophoneStream(null);
      }
      
      console.log('⏹️ Stopping recording and processing...');
      // Note: setIsRecording(false) and setIsProcessing(true) will be called by VoiceService callbacks

      const audioUri = await voiceService.current.stopRecording();
      
      // Process the voice message
      const result = await VoiceService.processVoiceMessage(audioUri);
      console.log(result)
      if (result.success && result.audioData && result.userText && result.aiText) {
        console.log('✅ Voice processing successful');
        
        // Notify parent component
        onVoiceMessage?.(result.userText, result.aiText, result.audioData);
        
        // Play the AI response
        // Note: setIsProcessing(false) and setIsPlaying(true) will be called by VoiceService callbacks
        await VoiceService.playAudioResponse(result.audioData);
        // Note: setIsPlaying(false) will be called by VoiceService callback when done

        // Clean up the temporary audio file
        if (Platform.OS !== 'web') {
          FileSystem.deleteAsync(audioUri, { idempotent: true }).catch(console.warn);
        }
      } else {
        Alert.alert('Error', result.error || 'Voice processing failed');
      }
    } catch (error) {
      console.error('❌ Error processing voice:', error);
      Alert.alert('Error', 'Failed to process voice message');
    } finally {
      // Don't set states here as they're managed by VoiceService callbacks
    }
  };

  const getButtonStyle = () => {
    if (disabled || !hasPermission || (Platform.OS === 'web' && !supportedAudioFormat)) {
      return styles.disabledButton;
    }
    if (isInNaturalConversation && (isRecording || isProcessing || isPlaying)) {
      // In natural conversation, show active state during any activity
      if (isRecording) return styles.recordingButton;
      if (isProcessing) return styles.processingButton;
      if (isPlaying) return styles.playingButton;
    }
    if (isInNaturalConversation) {
      // Special style for natural conversation listening mode
      return styles.recordingButton; // Show as active when in natural conversation
    }
    if (isRecording) return styles.recordingButton;
    if (isProcessing) return styles.processingButton;
    if (isPlaying) return styles.playingButton;
    return styles.idleButton;
  };

  const getButtonIcon = () => {
    if (!hasPermission || (Platform.OS === 'web' && !supportedAudioFormat)) {
      return 'mic-off';
    }
    if (isInNaturalConversation) {
      if (isProcessing) return '🤔'; // Thinking emoji
      if (isPlaying) return 'volume-up';
      return 'chat'; // Show chat icon when in natural conversation
    }
    if (isRecording) return 'stop';
    if (isProcessing) return '🤔'; // Thinking emoji
    if (isPlaying) return 'volume-up';
    return 'mic';
  };

  const getStatusText = () => {
    if (Platform.OS === 'web' && !supportedAudioFormat) {
      return 'Audio recording not supported in this browser';
    }
    if (!hasPermission) return 'Tap to enable microphone';
    if (isInNaturalConversation) {
      if (isPlaying) {
        return 'AI speaking... tap to interrupt and speak again';
      }
      if (isProcessing) {
        return 'AI is thinking... please wait';
      }
      if (isRecording) {
        const volumeStatus = audioLevel > 0.1 ? ' (🔊 voice detected)' : ' (speak now)';
        return `Listening...${volumeStatus}`;
      }
      return 'Ready to listen... speak naturally';
    }
    if (isRecording) {
      const volumeStatus = audioLevel > 0.1 ? ' (🔊 detected)' : ' (speak louder)';
      return `Recording...${volumeStatus} tap to stop`;
    }
    if (isProcessing) return 'AI is thinking... please wait';
    if (isPlaying) return 'Playing response... tap to interrupt';
    if (naturalConversation) return 'Tap to start natural conversation';
    return 'Tap to speak';
  };

  if (hasPermission === null) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.statusText}>Initializing voice...</Text>
      </View>
    );
  }

  // Show error state if audio is not supported on web
  if (Platform.OS === 'web' && !supportedAudioFormat) {
    return (
      <View style={styles.permissionContainer}>
        <TouchableOpacity 
          style={[styles.voiceButton, styles.disabledButton]}
          disabled
        >
          <MaterialIcons name="mic-off" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
        <Text style={styles.errorText}>
          Audio recording not supported in this browser
        </Text>
        <Text style={[styles.permissionText, { fontSize: 12, marginTop: 4 }]}>
          Try using Chrome or Firefox for voice features
        </Text>
      </View>
    );
  }

  if (!hasPermission) {
    return (
      <View style={styles.permissionContainer}>
        <TouchableOpacity 
          style={[styles.voiceButton, styles.disabledButton]}
          onPress={handleVoiceButtonPress}
        >
          <MaterialIcons name="mic-off" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
        <Text style={styles.permissionText}>
          Tap to enable microphone for voice chat
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Volume-based ripples during recording */}
      {/* {isRecording && (
        <View style={styles.rippleContainer}>
          <Animated.View
            style={[
              styles.ripple,
              styles.ripple1,
              {
                width: rippleScale1.interpolate({
                  inputRange: [0, 1],
                  outputRange: [60, 140 + (audioLevel * 40)], // Volume affects size
                }),
                height: rippleScale1.interpolate({
                  inputRange: [0, 1],
                  outputRange: [60, 140 + (audioLevel * 40)],
                }),
                opacity: rippleScale1.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0.5, 0.8, 0],
                }),
                transform: [{
                  scale: rippleScale1.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.5 + (audioLevel * 0.5)], // Volume affects scale
                  }),
                }],
              }
            ]}
          />
          <Animated.View
            style={[
              styles.ripple,
              styles.ripple2,
              {
                width: rippleScale2.interpolate({
                  inputRange: [0, 1],
                  outputRange: [60, 120 + (audioLevel * 30)],
                }),
                height: rippleScale2.interpolate({
                  inputRange: [0, 1],
                  outputRange: [60, 120 + (audioLevel * 30)],
                }),
                opacity: rippleScale2.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0.6, 0.9, 0],
                }),
                transform: [{
                  scale: rippleScale2.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.3 + (audioLevel * 0.4)],
                  }),
                }],
              }
            ]}
          />
          <Animated.View
            style={[
              styles.ripple,
              styles.ripple3,
              {
                width: rippleScale3.interpolate({
                  inputRange: [0, 1],
                  outputRange: [60, 100 + (audioLevel * 20)],
                }),
                height: rippleScale3.interpolate({
                  inputRange: [0, 1],
                  outputRange: [60, 100 + (audioLevel * 20)],
                }),
                opacity: rippleScale3.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0.7, 1, 0],
                }),
                transform: [{
                  scale: rippleScale3.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.2 + (audioLevel * 0.3)],
                  }),
                }],
              }
            ]}
          />
        </View>
      )} */}
      
      <Animated.View
        style={[
          { transform: [{ scale: pulseAnimation }] }
        ]}
      >
        <TouchableOpacity
          style={[styles.voiceButton, getButtonStyle()]}
          onPress={handleVoiceButtonPress}
          disabled={disabled}
          activeOpacity={0.8}
        >
          {isProcessing ? (
            <Text style={{ fontSize: 24 }}>🤔</Text>
          ) : (
            <MaterialIcons
              name={getButtonIcon()}
              size={24}
              color="white"
            />
          )}
          
          {/* Fire-like recording indicators */}
          {isRecording && (
            <>
              {/* Main fire indicator */}
              <Animated.View
                style={{
                  position: 'absolute',
                  top: 3,
                  right: 3,
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: '#FF4500', // Orange-red fire color
                  opacity: recordingAnimation,
                  shadowColor: '#FF4500',
                  shadowOffset: { width: 0, height: 0 },
                  shadowOpacity: 0.8,
                  shadowRadius: 4,
                  elevation: 4,
                }}
              />
              {/* Secondary fire indicator */}
              <Animated.View
                style={{
                  position: 'absolute',
                  top: 5,
                  right: 5,
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: '#FFD700', // Golden fire color
                  opacity: recordingAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.2, 0.9],
                  }),
                }}
              />
              {/* Outer glow effect */}
              <Animated.View
                style={{
                  position: 'absolute',
                  top: 1,
                  right: 1,
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  backgroundColor: 'rgba(255, 69, 0, 0.3)',
                  opacity: recordingAnimation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 0.6],
                  }),
                }}
              />
            </>
          )}
        </TouchableOpacity>
      </Animated.View>

      <Text style={styles.statusText}>
        {getStatusText()}
      </Text>

      {/* Voice Controls */}
      {hasPermission && availableVoices.length > 0 && !isInNaturalConversation && (
        <View style={styles.voiceControls}>
          <TouchableOpacity
            style={[styles.voiceButton, showVoiceSelector && styles.voiceButtonActive]}
            onPress={() => setShowVoiceSelector(!showVoiceSelector)}
          >
            <Text style={[styles.voiceButtonText, showVoiceSelector && styles.voiceButtonTextActive]}>
              Voice
            </Text>
          </TouchableOpacity>
          
          {showVoiceSelector && availableVoices.slice(0, 3).map((voice) => (
            <TouchableOpacity
              key={voice.name}
              style={[styles.voiceButton, selectedVoice === voice.name && styles.voiceButtonActive]}
              onPress={() => {
                changeVoice(voice.name);
                setShowVoiceSelector(false);
              }}
            >
              <Text style={[styles.voiceButtonText, selectedVoice === voice.name && styles.voiceButtonTextActive]}>
                {voice.displayName}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Show supported format info in development */}
      {__DEV__ && Platform.OS === 'web' && supportedAudioFormat && (
        <Text style={[styles.statusText, { fontSize: 10, color: colors.textSecondary }]}>
          Using: {supportedAudioFormat}
        </Text>
      )}
    </View>
  );
}