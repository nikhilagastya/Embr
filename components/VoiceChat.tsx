// import React, { useState, useEffect, useRef } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   TouchableOpacity,
//   Alert,
//   Animated,
//   ActivityIndicator,
//   Platform,
// } from 'react-native';
// import { Ionicons, MaterialIcons } from '@expo/vector-icons';
// import { VoiceService } from '../services/voiceService';
// import { useTheme } from '../contexts/ThemeContext';
// import * as FileSystem from 'expo-file-system';

// interface VoiceChatProps {
//   sessionId?: string;
//   onVoiceMessage?: (userText: string, aiText: string, audioData: ArrayBuffer) => void;
//   onVoiceModeChange?: (enabled: boolean) => void;
//   disabled?: boolean;
//   currentAppMode?: 'typing' | 'speech';
//   autoStartContinuous?: boolean;
// }

// export function VoiceChat({ 
//   sessionId, 
//   onVoiceMessage, 
//   onVoiceModeChange,
//   disabled = false,
//   currentAppMode = 'typing',
//   autoStartContinuous = false
// }: VoiceChatProps) {
//   const { colors } = useTheme();
//   const [isVoiceModeEnabled, setIsVoiceModeEnabled] = useState(false);
//   const [isRecording, setIsRecording] = useState(false);
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [isPlaying, setIsPlaying] = useState(false);
//   const [hasPermission, setHasPermission] = useState<boolean | null>(null);
//   const [isRehearing, setIsRehearing] = useState(false);
//   const [isContinuousMode, setIsContinuousMode] = useState(false);
//   const [isListening, setIsListening] = useState(false);

//   const voiceService = useRef<VoiceService>(new VoiceService());
//   const recordingAnimation = useRef(new Animated.Value(0)).current;
//   const pulseAnimation = useRef(new Animated.Value(1)).current;

//   const styles = StyleSheet.create({
//     container: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       padding: 8,
//     },
//     voiceModeToggle: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       backgroundColor: isVoiceModeEnabled ? colors.primary + '20' : colors.surfaceVariant,
//       borderRadius: 20,
//       paddingHorizontal: 12,
//       paddingVertical: 8,
//       marginRight: 8,
//       borderWidth: 1,
//       borderColor: isVoiceModeEnabled ? colors.primary : colors.border,
//     },
//     voiceModeText: {
//       marginLeft: 6,
//       fontSize: 12,
//       fontWeight: '600',
//       color: isVoiceModeEnabled ? colors.primary : colors.textSecondary,
//     },
//     recordButton: {
//       width: 44,
//       height: 44,
//       borderRadius: 22,
//       alignItems: 'center',
//       justifyContent: 'center',
//       marginRight: 8,
//       shadowOffset: { width: 0, height: 2 },
//       shadowOpacity: 0.3,
//       shadowRadius: 4,
//       elevation: 4,
//     },
//     recordingButton: {
//       backgroundColor: colors.error,
//       shadowColor: colors.error,
//     },
//     idleRecordButton: {
//       backgroundColor: colors.primary,
//       shadowColor: colors.primary,
//     },
//     processingButton: {
//       backgroundColor: colors.warning,
//       shadowColor: colors.warning,
//     },
//     playingButton: {
//       backgroundColor: colors.success,
//       shadowColor: colors.success,
//     },
//     disabledButton: {
//       backgroundColor: colors.surfaceVariant,
//       shadowOpacity: 0,
//       elevation: 0,
//     },
//     statusContainer: {
//       flex: 1,
//       flexDirection: 'row',
//       alignItems: 'center',
//       minHeight: 44,
//       paddingHorizontal: 12,
//       backgroundColor: colors.surfaceVariant,
//       borderRadius: 22,
//       borderWidth: 1,
//       borderColor: colors.border,
//     },
//     statusText: {
//       fontSize: 14,
//       color: colors.text,
//       marginLeft: 8,
//     },
//     permissionContainer: {
//       flex: 1,
//       flexDirection: 'row',
//       alignItems: 'center',
//       justifyContent: 'center',
//       paddingHorizontal: 12,
//       paddingVertical: 8,
//       backgroundColor: colors.warning + '20',
//       borderRadius: 22,
//       borderWidth: 1,
//       borderColor: colors.warning + '40',
//     },
//     permissionText: {
//       fontSize: 12,
//       color: colors.warning,
//       marginLeft: 6,
//     },
//     voiceSettings: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingHorizontal: 12,
//       paddingVertical: 6,
//       backgroundColor: colors.surfaceVariant,
//       borderRadius: 16,
//       marginLeft: 8,
//     },
//     voiceSettingsText: {
//       fontSize: 11,
//       color: colors.textSecondary,
//       marginLeft: 4,
//     },
//     rehearButton: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingHorizontal: 8,
//       paddingVertical: 4,
//       backgroundColor: colors.surfaceVariant,
//       borderRadius: 12,
//       marginLeft: 8,
//     },
//     rehearButtonText: {
//       fontSize: 10,
//       fontWeight: '600',
//       marginLeft: 4,
//     },
//     testButton: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingHorizontal: 6,
//       paddingVertical: 3,
//       backgroundColor: colors.warning + '20',
//       borderRadius: 10,
//       marginLeft: 8,
//     },
//     testButtonText: {
//       fontSize: 9,
//       fontWeight: '600',
//       marginLeft: 3,
//     },
//     continuousButton: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingHorizontal: 10,
//       paddingVertical: 6,
//       backgroundColor: colors.primary + '20',
//       borderRadius: 16,
//       marginLeft: 8,
//       borderWidth: 1,
//       borderColor: colors.primary + '40',
//     },
//     continuousButtonActive: {
//       backgroundColor: colors.primary,
//       borderColor: colors.primary,
//     },
//     continuousButtonText: {
//       fontSize: 11,
//       fontWeight: '700',
//       marginLeft: 4,
//     },
//     sendButton: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingHorizontal: 8,
//       paddingVertical: 6,
//       backgroundColor: colors.primary + '15',
//       borderRadius: 12,
//       marginLeft: 8,
//       borderWidth: 1,
//       borderColor: colors.primary + '30',
//     },
//     sendButtonText: {
//       fontSize: 10,
//       fontWeight: '600',
//       marginLeft: 3,
//     },
//     speechModeIndicator: {
//       flexDirection: 'row',
//       alignItems: 'center',
//       paddingHorizontal: 12,
//       paddingVertical: 6,
//       backgroundColor: colors.success + '15',
//       borderRadius: 16,
//       marginLeft: 8,
//       borderWidth: 1,
//       borderColor: colors.success + '30',
//     },
//     speechModeText: {
//       fontSize: 12,
//       fontWeight: '600',
//       marginLeft: 6,
//     },
//   });

//   // Initialize voice service and check permissions
//   useEffect(() => {
//     initializeVoiceService();
//   }, []);

//   // Handle voice mode changes
//   useEffect(() => {
//     onVoiceModeChange?.(isVoiceModeEnabled);
//   }, [isVoiceModeEnabled, onVoiceModeChange]);

//   // Auto-start continuous mode when app is in speech mode
//   useEffect(() => {
//     const autoStartContinuousMode = async () => {
//       if (autoStartContinuous && sessionId && hasPermission && !isContinuousMode && !disabled) {
//         console.log('🎤 Auto-starting continuous voice mode...');
//         try {
//           // Enable voice mode first
//           if (!isVoiceModeEnabled) {
//             const result = await VoiceService.enableConversationMode(sessionId);
//             if (result.success) {
//               setIsVoiceModeEnabled(true);
//             }
//           }
          
//           // Start continuous mode with a slight delay
//           setTimeout(async () => {
//             if (sessionId) {
//               await toggleContinuousMode();
//             }
//           }, 1000);
          
//         } catch (error) {
//           console.error('❌ Error auto-starting continuous mode:', error);
//         }
//       }
//     };

//     autoStartContinuousMode();
//   }, [autoStartContinuous, sessionId, hasPermission, isContinuousMode, disabled, isVoiceModeEnabled]);

//   // Recording animation
//   useEffect(() => {
//     if (isRecording) {
//       Animated.loop(
//         Animated.sequence([
//           Animated.timing(recordingAnimation, {
//             toValue: 1,
//             duration: 500,
//             useNativeDriver: false,
//           }),
//           Animated.timing(recordingAnimation, {
//             toValue: 0,
//             duration: 500,
//             useNativeDriver: false,
//           }),
//         ])
//       ).start();
//     } else {
//       recordingAnimation.setValue(0);
//     }
//   }, [isRecording]);

//   // Pulse animation for processing
//   useEffect(() => {
//     if (isProcessing || isPlaying) {
//       Animated.loop(
//         Animated.sequence([
//           Animated.timing(pulseAnimation, {
//             toValue: 1.2,
//             duration: 600,
//             useNativeDriver: true,
//           }),
//           Animated.timing(pulseAnimation, {
//             toValue: 1,
//             duration: 600,
//             useNativeDriver: true,
//           }),
//         ])
//       ).start();
//     } else {
//       pulseAnimation.setValue(1);
//     }
//   }, [isProcessing, isPlaying]);

//   const initializeVoiceService = async () => {
//     try {
//       // Check microphone permissions
//       const permission = await VoiceService.initialize();
//       setHasPermission(permission);

//       if (permission) {
//         // Load available voices
//         await loadAvailableVoices();
        
//         // Check if user is already in conversation mode
//         await checkConversationStatus();
//       }
//     } catch (error) {
//       console.error('❌ Error initializing voice service:', error);
//       setHasPermission(false);
//     }
//   };

//   const loadAvailableVoices = async () => {
//     try {
//       const result = await VoiceService.getAvailableVoices();
//       if (result.success && result.voices) {
//         setAvailableVoices(result.voices);
//         if (result.voices.length > 0 && !selectedVoice) {
//           setSelectedVoice(result.voices[0].name);
//         }
//       }
//     } catch (error) {
//       console.warn('⚠️ Could not load available voices:', error);
//     }
//   };

//   const checkConversationStatus = async () => {
//     try {
//       const result = await VoiceService.getConversationStatus();
//       if (result.success && result.conversationMode?.enabled) {
//         setIsVoiceModeEnabled(true);
//       }
//     } catch (error) {
//       console.warn('⚠️ Could not check conversation status:', error);
//     }
//   };

//   const toggleVoiceMode = async () => {
//     if (disabled) return;

//     try {
//       const newVoiceMode = !isVoiceModeEnabled;
      
//       if (newVoiceMode) {
//         // Auto-request permissions when enabling voice mode
//         if (!hasPermission) {
//           console.log('🎤 Auto-requesting microphone permissions...');
//           const permissionGranted = await VoiceService.initialize();
//           if (!permissionGranted) {
//             Alert.alert(
//               'Microphone Access Required',
//               'Voice features need microphone access. Please enable it in your device settings and try again.',
//               [{ text: 'OK', style: 'default' }]
//             );
//             return;
//           }
//           setHasPermission(true);
//         }

//         const result = await VoiceService.enableConversationMode(sessionId);
//         if (result.success) {
//           setIsVoiceModeEnabled(true);
//           console.log('✅ Voice mode enabled successfully');
//         } else {
//           Alert.alert('Error', 'Failed to enable voice mode');
//         }
//       } else {
//         // Disable continuous mode if it's active
//         if (isContinuousMode) {
//           await voiceService.current.stopContinuousMode();
//           setIsContinuousMode(false);
//           setIsListening(false);
//         }

//         const result = await VoiceService.disableConversationMode();
//         if (result.success) {
//           setIsVoiceModeEnabled(false);
//           // Cancel any ongoing recording
//           if (isRecording) {
//             voiceService.current.cancelRecording();
//             setIsRecording(false);
//           }
//           console.log('✅ Voice mode disabled successfully');
//         } else {
//           Alert.alert('Error', 'Failed to disable voice mode');
//         }
//       }
//     } catch (error) {
//       console.error('❌ Error toggling voice mode:', error);
//       Alert.alert('Error', 'Failed to toggle voice mode');
//     }
//   };

//   const toggleContinuousMode = async () => {
//     if (disabled || !isVoiceModeEnabled) return;

//     try {
//       if (!isContinuousMode) {
//         // Start continuous mode
//         if (!sessionId) {
//           Alert.alert('Error', 'Session ID is required for continuous mode');
//           return;
//         }

//         await voiceService.current.startContinuousMode(sessionId, (message) => {
//           console.log('📢 Continuous message received:', message);
          
//           // Update UI to show the conversation
//           if (onVoiceMessage) {
//             onVoiceMessage(message.userText, message.aiText, message.audioData);
//           }
//         });

//         setIsContinuousMode(true);
//         setIsListening(true);
        
//         // Start listening animation
//         startListeningAnimation();
        
//       } else {
//         // Stop continuous mode
//         await voiceService.current.stopContinuousMode();
        
//         setIsContinuousMode(false);
//         setIsListening(false);
        
//         // Stop listening animation
//         recordingAnimation.setValue(0);
//       }
//     } catch (error) {
//       console.error('❌ Error toggling continuous mode:', error);
//       Alert.alert('Error', 'Failed to toggle continuous mode');
//       setIsContinuousMode(false);
//       setIsListening(false);
//     }
//   };

//   const startListeningAnimation = () => {
//     const pulse = Animated.loop(
//       Animated.sequence([
//         Animated.timing(recordingAnimation, {
//           toValue: 1,
//           duration: 1000,
//           useNativeDriver: false,
//         }),
//         Animated.timing(recordingAnimation, {
//           toValue: 0,
//           duration: 1000,
//           useNativeDriver: false,
//         }),
//       ])
//     );
//     pulse.start();
//   };

//   const startRecording = async () => {
//     if (!isVoiceModeEnabled || disabled || isRecording || isProcessing) return;

//     try {
//       await voiceService.current.startRecording();
//       setIsRecording(true);
//     } catch (error) {
//       console.error('❌ Error starting recording:', error);
//       Alert.alert('Error', 'Failed to start recording');
//     }
//   };

//   const stopRecording = async () => {
//     if (!isRecording) return;

//     try {
//       setIsRecording(false);
//       setIsProcessing(true);

//       const audioUri = await voiceService.current.stopRecording();
      
//       // Process the voice message
//       const result = await VoiceService.processVoiceMessage(audioUri);
      
//       if (result.success && result.audioData && result.userText && result.aiText) {
        
//         // Notify parent component
//         onVoiceMessage?.(result.userText, result.aiText, result.audioData);
        
//         // Play the AI response
//         setIsPlaying(true);
//         await VoiceService.playAudioResponse(result.audioData);
//         setIsPlaying(false);


//         // Clean up the temporary audio file
//         if (Platform.OS !== 'web') {
//           FileSystem.deleteAsync(audioUri, { idempotent: true }).catch(console.warn);
//         }
//       } else {
//         Alert.alert('Error', result.error || 'Voice processing failed');
//       }
//     } catch (error) {
//       console.error('❌ Error processing voice:', error);
//       Alert.alert('Error', 'Failed to process voice message');
//     } finally {
//       setIsProcessing(false);
//       setIsPlaying(false);
//     }
//   };

//   const changeVoice = async (voiceName: string) => {
//     try {
//       const result = await VoiceService.setVoice(voiceName);
//       if (result.success) {
//         setSelectedVoice(voiceName);
//       }
//     } catch (error) {
//       console.warn('⚠️ Failed to change voice:', error);
//     }
//   };

//   const rehearLastRecording = async () => {
//     if (!voiceService.current.hasRecordingToRehear()) {
//       Alert.alert('No Recording', 'No recording available to rehear');
//       return;
//     }

//     try {
//       setIsRehearing(true);
//       await voiceService.current.rehearLastRecording();
//     } catch (error) {
//       console.error('❌ Error rehearing recording:', error);
//       Alert.alert('Error', 'Failed to play back recording');
//     } finally {
//       setIsRehearing(false);
//     }
//   };

//   const testAudioProcessing = async () => {
//     if (!voiceService.current.hasRecordingToRehear()) {
//       Alert.alert('No Recording', 'Please record something first to test audio processing');
//       return;
//     }

//     try {
//       setIsProcessing(true);
//       const result = await VoiceService.testAudioProcessing(voiceService.current.lastRecordingUri!);
      
//       if (result.success) {
//         const { results } = result;
//         let message = 'Audio Test Results:\n\n';
        
//         if (results.bufferStream) {
//           message += `Buffer Stream: ${results.bufferStream.success ? 'SUCCESS' : 'FAILED'}\n`;
//           if (results.bufferStream.success) {
//             message += `Text: "${results.bufferStream.text}"\n`;
//           } else {
//             message += `Error: ${results.bufferStream.error}\n`;
//           }
//         }
        
//         if (results.base64) {
//           message += `\nBase64: ${results.base64.success ? 'SUCCESS' : 'FAILED'}\n`;
//           if (results.base64.success) {
//             message += `Text: "${results.base64.text}"\n`;
//           } else {
//             message += `Error: ${results.base64.error}\n`;
//           }
//         }
        
//         Alert.alert('Audio Test Results', message);
//       } else {
//         Alert.alert('Test Failed', result.error || 'Audio test failed');
//       }
//     } catch (error) {
//       console.error('❌ Error testing audio:', error);
//       Alert.alert('Error', 'Failed to test audio processing');
//     } finally {
//       setIsProcessing(false);
//     }
//   };

//   const getRecordButtonStyle = () => {
//     if (disabled || !isVoiceModeEnabled) return styles.disabledButton;
//     if (isRecording) return styles.recordingButton;
//     if (isProcessing) return styles.processingButton;
//     if (isPlaying) return styles.playingButton;
//     return styles.idleRecordButton;
//   };

//   const getRecordButtonIcon = () => {
//     if (isProcessing) return 'hourglass-empty';
//     if (isPlaying) return 'volume-up';
//     if (isRecording) return 'stop';
//     return 'mic';
//   };

//   const getStatusText = () => {
//     if (!hasPermission) return 'Tap voice button to enable microphone';
//     if (!isVoiceModeEnabled) return 'Tap voice button to start';
//     if (isContinuousMode && isListening) return 'Listening... take your time, speak completely';
//     if (isContinuousMode && !isListening) return 'Processing your complete message...';
//     if (isRecording) return 'Recording... speak your full message';
//     if (isProcessing) return 'AI is processing your complete message...';
//     if (isPlaying) return 'Playing response...';
//     if (isRehearing) return 'Playing your recording...';
//     return 'Tap mic or use Auto Chat for hands-free conversation';
//   };

//   const getStatusIcon = () => {
//     if (!hasPermission) return 'warning-amber';
//     if (!isVoiceModeEnabled) return 'mic-off';
//     if (isRecording) return 'mic';
//     if (isProcessing) return 'animation';
//     if (isPlaying) return 'volume-up';
//     return 'mic-outline';
//   };

//   if (hasPermission === null) {
//     return (
//       <View style={styles.container}>
//         <ActivityIndicator size="small" color={colors.primary} />
//         <Text style={[styles.statusText, { marginLeft: 8 }]}>
//           Initializing voice...
//         </Text>
//       </View>
//     );
//   }

//   return (
//     <View style={styles.container}>
//       {/* Voice Mode Toggle - Hidden in speech mode since it auto-starts */}
//       {currentAppMode !== 'speech' && (
//         <TouchableOpacity 
//           style={styles.voiceModeToggle}
//           onPress={toggleVoiceMode}
//           disabled={disabled}
//         >
//           <MaterialIcons
//             name={isVoiceModeEnabled ? "mic" : "mic-off"}
//             size={16}
//             color={isVoiceModeEnabled ? colors.primary : colors.textSecondary}
//           />
//           <Text style={styles.voiceModeText}>
//             {isVoiceModeEnabled ? 'Voice' : 'Voice'}
//           </Text>
//         </TouchableOpacity>
//       )}

//       {/* Record Button - Hidden in speech mode since continuous mode auto-starts */}
//       {currentAppMode !== 'speech' && (
//         <Animated.View
//           style={[
//             { transform: [{ scale: pulseAnimation }] }
//           ]}
//         >
//           <TouchableOpacity
//             style={[styles.recordButton, getRecordButtonStyle()]}
//             onPress={isRecording ? stopRecording : startRecording}
//             disabled={disabled || !isVoiceModeEnabled || isProcessing || isPlaying}
//             activeOpacity={0.8}
//           >
//             {isProcessing ? (
//               <ActivityIndicator size="small" color="white" />
//             ) : (
//               <MaterialIcons
//                 name={getRecordButtonIcon()}
//                 size={20}
//                 color="white"
//               />
//             )}
//           </TouchableOpacity>
//         </Animated.View>
//       )}

//       {/* Status Display */}
//       {!hasPermission ? (
//         <TouchableOpacity 
//           style={styles.permissionContainer}
//           onPress={initializeVoiceService}
//         >
//           <MaterialIcons name="mic-off" size={16} color={colors.warning} />
//           <Text style={styles.permissionText}>Tap to enable microphone</Text>
//         </TouchableOpacity>
//       ) : (
//         <View style={styles.statusContainer}>
//           <MaterialIcons
//             name={getStatusIcon()}
//             size={16}
//             color={
//               isRecording ? colors.error :
//               isProcessing ? colors.warning :
//               isPlaying ? colors.success :
//               isVoiceModeEnabled ? colors.primary :
//               colors.textSecondary
//             }
//           />
//           <Text style={styles.statusText}>
//             {getStatusText()}
//           </Text>
          
//           {/* Recording Animation */}
//           {isRecording && (
//             <Animated.View
//               style={{
//                 marginLeft: 8,
//                 width: 8,
//                 height: 8,
//                 borderRadius: 4,
//                 backgroundColor: colors.error,
//                 opacity: recordingAnimation,
//               }}
//             />
//           )}
//         </View>
//       )}


//       {/* Manual Send Button - Show when in continuous mode and listening */}
//       {isContinuousMode && isListening && (
//         <TouchableOpacity 
//           style={styles.sendButton}
//           onPress={async () => {
//             // Manually trigger processing of current recording
//             if (voiceService.current.getIsRecording()) {
//               console.log('👆 User manually ended speech');
//               // This will trigger the processContinuousRecording
//               await voiceService.current.stopRecording();
//             }
//           }}
//         >
//           <MaterialIcons name="send" size={18} color={colors.primary} />
//           <Text style={[styles.sendButtonText, { color: colors.primary }]}>
//             Send
//           </Text>
//         </TouchableOpacity>
//       )}

//       {/* Continuous Mode Button - Hidden in speech mode since it auto-starts */}
//       {currentAppMode !== 'speech' && isVoiceModeEnabled && sessionId && (
//         <TouchableOpacity 
//           style={[
//             styles.continuousButton,
//             isContinuousMode && styles.continuousButtonActive
//           ]}
//           onPress={toggleContinuousMode}
//           disabled={isRecording || isProcessing || isPlaying || isRehearing}
//         >
//           <MaterialIcons 
//             name={isContinuousMode ? "stop" : "autorenew"} 
//             size={18} 
//             color={isContinuousMode ? colors.background : colors.primary} 
//           />
//           {isListening && (
//             <Animated.View
//               style={{
//                 marginLeft: 4,
//                 width: 6,
//                 height: 6,
//                 borderRadius: 3,
//                 backgroundColor: isContinuousMode ? colors.background : colors.success,
//                 opacity: recordingAnimation,
//               }}
//             />
//           )}
//           <Text style={[
//             styles.continuousButtonText, 
//             { color: isContinuousMode ? colors.background : colors.primary }
//           ]}>
//             {isContinuousMode ? 'Stop Auto' : 'Auto Chat'}
//           </Text>
//         </TouchableOpacity>
//       )}
      
//       {/* In speech mode, show a simple indicator */}
//       {currentAppMode === 'speech' && isContinuousMode && (
//         <View style={[styles.speechModeIndicator]}>
//           <MaterialIcons 
//             name="mic" 
//             size={16} 
//             color={colors.success} 
//           />
//           {isListening && (
//             <Animated.View
//               style={{
//                 marginLeft: 6,
//                 width: 6,
//                 height: 6,
//                 borderRadius: 3,
//                 backgroundColor: colors.success,
//                 opacity: recordingAnimation,
//               }}
//             />
//           )}
//           <Text style={[styles.speechModeText, { color: colors.success }]}>
//             {isListening ? 'Listening...' : 'Voice Ready'}
//           </Text>
//         </View>
//       )}
//     </View>
//   );
// }

// import React, { useState, useEffect, useRef } from 'react';
// import {
//   View,
//   Text,
//   StyleSheet,
//   TouchableOpacity,
//   Alert,
//   Animated,
//   ActivityIndicator,
//   Platform,
// } from 'react-native';
// import { MaterialIcons } from '@expo/vector-icons';
// import { VoiceService } from '../services/voiceService';
// import { useTheme } from '../contexts/ThemeContext';
// import * as FileSystem from 'expo-file-system';

// interface VoiceChatProps {
//   sessionId?: string;
//   onVoiceMessage?: (userText: string, aiText: string, audioData: ArrayBuffer) => void;
//   disabled?: boolean;
// }

// export function VoiceChat({ 
//   sessionId, 
//   onVoiceMessage, 
//   disabled = false
// }: VoiceChatProps) {
//   const { colors } = useTheme();
//   const [isRecording, setIsRecording] = useState(false);
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [isPlaying, setIsPlaying] = useState(false);
//   const [hasPermission, setHasPermission] = useState<boolean | null>(null);
//   const [isVoiceModeEnabled, setIsVoiceModeEnabled] = useState(false);

//   const voiceService = useRef<VoiceService>(new VoiceService());
//   const recordingAnimation = useRef(new Animated.Value(0)).current;
//   const pulseAnimation = useRef(new Animated.Value(1)).current;

//   const styles = StyleSheet.create({
//     container: {
//       alignItems: 'center',
//       justifyContent: 'center',
//       padding: 16,
//     },
//     voiceButton: {
//       width: 60,
//       height: 60,
//       borderRadius: 30,
//       alignItems: 'center',
//       justifyContent: 'center',
//       shadowOffset: { width: 0, height: 4 },
//       shadowOpacity: 0.3,
//       shadowRadius: 6,
//       elevation: 6,
//     },
//     idleButton: {
//       backgroundColor: colors.primary,
//       shadowColor: colors.primary,
//     },
//     recordingButton: {
//       backgroundColor: colors.error,
//       shadowColor: colors.error,
//     },
//     processingButton: {
//       backgroundColor: colors.warning,
//       shadowColor: colors.warning,
//     },
//     playingButton: {
//       backgroundColor: colors.success,
//       shadowColor: colors.success,
//     },
//     disabledButton: {
//       backgroundColor: colors.surfaceVariant,
//       shadowOpacity: 0,
//       elevation: 0,
//     },
//     statusText: {
//       marginTop: 12,
//       fontSize: 14,
//       color: colors.text,
//       textAlign: 'center',
//     },
//     permissionContainer: {
//       alignItems: 'center',
//       padding: 20,
//     },
//     permissionText: {
//       fontSize: 14,
//       color: colors.warning,
//       textAlign: 'center',
//       marginTop: 8,
//     },
//   });

//   // Initialize voice service and check permissions
//   useEffect(() => {
//     initializeVoiceService();
//   }, []);

//   // Recording animation
//   useEffect(() => {
//     if (isRecording) {
//       Animated.loop(
//         Animated.sequence([
//           Animated.timing(recordingAnimation, {
//             toValue: 1,
//             duration: 500,
//             useNativeDriver: false,
//           }),
//           Animated.timing(recordingAnimation, {
//             toValue: 0,
//             duration: 500,
//             useNativeDriver: false,
//           }),
//         ])
//       ).start();
//     } else {
//       recordingAnimation.setValue(0);
//     }
//   }, [isRecording]);

//   // Pulse animation for processing/playing
//   useEffect(() => {
//     if (isProcessing || isPlaying) {
//       Animated.loop(
//         Animated.sequence([
//           Animated.timing(pulseAnimation, {
//             toValue: 1.1,
//             duration: 600,
//             useNativeDriver: true,
//           }),
//           Animated.timing(pulseAnimation, {
//             toValue: 1,
//             duration: 600,
//             useNativeDriver: true,
//           }),
//         ])
//       ).start();
//     } else {
//       pulseAnimation.setValue(1);
//     }
//   }, [isProcessing, isPlaying]);

//   const initializeVoiceService = async () => {
//     try {
//       // Check microphone permissions
//       const permission = await VoiceService.initialize();
//       setHasPermission(permission);

//       if (permission) {
//         // Enable voice mode automatically when permissions are granted
//         if (sessionId) {
//           const result = await VoiceService.enableConversationMode(sessionId);
//           if (result.success) {
//             setIsVoiceModeEnabled(true);
//           }
//         }
        
//         // On web, check if MediaRecorder supports required formats
//         if (Platform.OS === 'web' && typeof MediaRecorder !== 'undefined') {
//           const supportedTypes = [
//             'audio/webm',
//             'audio/webm;codecs=opus',
//             'audio/mp4',
//             'audio/wav'
//           ];
          
//           const supported = supportedTypes.find(type => MediaRecorder.isTypeSupported(type));
//           if (!supported) {
//             console.warn('⚠️ No supported audio formats found for MediaRecorder');
//           } else {
//             console.log('✅ Supported audio format:', supported);
//           }
//         }
//       }
//     } catch (error) {
//       console.error('❌ Error initializing voice service:', error);
//       setHasPermission(false);
//     }
//   };

//   const handleVoiceButtonPress = async () => {
//     if (disabled) return;

//     // If no permission, request it
//     if (!hasPermission) {
//       console.log('🎤 Requesting microphone permissions...');
//       const permissionGranted = await VoiceService.initialize();
//       if (!permissionGranted) {
//         Alert.alert(
//           'Microphone Access Required',
//           'Voice features need microphone access. Please enable it in your device settings and try again.',
//           [{ text: 'OK', style: 'default' }]
//         );
//         return;
//       }
//       setHasPermission(true);
      
//       // Enable voice mode after getting permission
//       if (sessionId) {
//         const result = await VoiceService.enableConversationMode(sessionId);
//         if (result.success) {
//           setIsVoiceModeEnabled(true);
//         }
//       }
//       return;
//     }

//     // If currently recording, stop recording and process
//     if (isRecording) {
//       await stopRecording();
//       return;
//     }

//     // If processing or playing, do nothing
//     if (isProcessing || isPlaying) {
//       return;
//     }

//     // Start recording
//     await startRecording();
//   };

//   const startRecording = async () => {
//     try {
//       await voiceService.current.startRecording();
//       setIsRecording(true);
//       console.log('🎤 Started recording...');
//     } catch (error) {
//       console.error('❌ Error starting recording:', error);
//       Alert.alert('Error', 'Failed to start recording');
//     }
//   };

//   const stopRecording = async () => {
//     try {
//       setIsRecording(false);
//       setIsProcessing(true);
//       console.log('⏹️ Stopping recording and processing...');

//       const audioUri = await voiceService.current.stopRecording();
      
//       // Process the voice message
//       const result = await VoiceService.processVoiceMessage(audioUri);
      
//       if (result.success && result.audioData && result.userText && result.aiText) {
//         console.log('✅ Voice processing successful');
        
//         // Notify parent component
//         onVoiceMessage?.(result.userText, result.aiText, result.audioData);
        
//         // Play the AI response
//         setIsProcessing(false);
//         setIsPlaying(true);
//         await VoiceService.playAudioResponse(result.audioData);
//         setIsPlaying(false);

//         // Clean up the temporary audio file
//         if (Platform.OS !== 'web') {
//           FileSystem.deleteAsync(audioUri, { idempotent: true }).catch(console.warn);
//         }
//       } else {
//         Alert.alert('Error', result.error || 'Voice processing failed');
//       }
//     } catch (error) {
//       console.error('❌ Error processing voice:', error);
//       Alert.alert('Error', 'Failed to process voice message');
//     } finally {
//       setIsProcessing(false);
//       setIsPlaying(false);
//     }
//   };

//   const getButtonStyle = () => {
//     if (disabled || !hasPermission) return styles.disabledButton;
//     if (isRecording) return styles.recordingButton;
//     if (isProcessing) return styles.processingButton;
//     if (isPlaying) return styles.playingButton;
//     return styles.idleButton;
//   };

//   const getButtonIcon = () => {
//     if (!hasPermission) return 'mic-off';
//     if (isRecording) return 'stop';
//     if (isProcessing) return '🤔'; // Thinking emoji
//     if (isPlaying) return 'volume-up';
//     return 'mic';
//   };

//   const getStatusText = () => {
//     if (!hasPermission) return 'Tap to enable microphone';
//     if (isRecording) return 'Recording... tap to stop';
//     if (isProcessing) return 'AI is thinking...';
//     if (isPlaying) return 'Playing response... tap to interrupt';
//     return 'Tap to speak';
//   };

//   if (hasPermission === null) {
//     return (
//       <View style={styles.container}>
//         <ActivityIndicator size="large" color={colors.primary} />
//         <Text style={styles.statusText}>Initializing voice...</Text>
//       </View>
//     );
//   }

//   if (!hasPermission) {
//     return (
//       <View style={styles.permissionContainer}>
//         <TouchableOpacity 
//           style={[styles.voiceButton, styles.disabledButton]}
//           onPress={handleVoiceButtonPress}
//         >
//           <MaterialIcons name="mic-off" size={24} color={colors.textSecondary} />
//         </TouchableOpacity>
//         <Text style={styles.permissionText}>
//           Tap to enable microphone for voice chat
//         </Text>
//       </View>
//     );
//   }

//   return (
//     <View style={styles.container}>
//       <Animated.View
//         style={[
//           { transform: [{ scale: pulseAnimation }] }
//         ]}
//       >
//         <TouchableOpacity
//           style={[styles.voiceButton, getButtonStyle()]}
//           onPress={handleVoiceButtonPress}
//           disabled={disabled}
//           activeOpacity={0.8}
//         >
//           {isProcessing ? (
//             <Text style={{ fontSize: 24 }}>🤔</Text>
//           ) : (
//             <MaterialIcons
//               name={getButtonIcon()}
//               size={24}
//               color="white"
//             />
//           )}
          
//           {/* Recording indicator */}
//           {isRecording && (
//             <Animated.View
//               style={{
//                 position: 'absolute',
//                 top: 4,
//                 right: 4,
//                 width: 8,
//                 height: 8,
//                 borderRadius: 4,
//                 backgroundColor: 'white',
//                 opacity: recordingAnimation,
//               }}
//             />
//           )}
//         </TouchableOpacity>
//       </Animated.View>

//       <Text style={styles.statusText}>
//         {getStatusText()}
//       </Text>
//     </View>
//   );
// }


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
    voiceButton: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      backgroundColor: colors.surfaceVariant,
      borderRadius: 12,
      marginHorizontal: 4,
      borderWidth: 1,
      borderColor: colors.border,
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
        console.log('👆 BUTTON TAPPED - Interrupting AI response in natural conversation');
        console.log('🔍 Current audio state:', { 
          isPlaying, 
          isProcessing, 
          isRecording,
          isInNaturalConversation 
        });
        
        try {
          const stopped = await VoiceService.stopAudioPlayback();
          console.log('🛑 Audio stop result:', stopped);
          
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
          } else {
            console.warn('⚠️ Audio stop returned false, but continuing anyway...');
            // Try to restart anyway
            setTimeout(async () => {
              try {
                await voiceService.current.beginConversationLoop();
              } catch (error) {
                console.error('❌ Error restarting conversation after failed stop:', error);
              }
            }, 200);
          }
        } catch (error) {
          console.error('❌ Error during audio stop:', error);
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
        Alert.alert(
          'Microphone Access Required',
          'Voice features need microphone access. Please enable it in your device settings and try again.',
          [{ text: 'OK', style: 'default' }]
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
      console.log('👆 BUTTON TAPPED - User tapped to stop audio and start recording');
      console.log('🔍 Manual mode audio state:', { 
        isPlaying, 
        isProcessing, 
        isRecording 
      });
      
      try {
        const stopped = await VoiceService.stopAudioPlayback();
        console.log('🛑 Manual mode audio stop result:', stopped);
        
        if (stopped) {
          // Start recording immediately after stopping playback
          setTimeout(async () => {
            console.log('🎤 Starting recording after audio stop...');
            await startRecording();
          }, 100); // Small delay to ensure audio cleanup
        } else {
          console.warn('⚠️ Manual mode audio stop failed, trying to start recording anyway...');
          setTimeout(async () => {
            await startRecording();
          }, 150);
        }
      } catch (error) {
        console.error('❌ Error during manual mode audio stop:', error);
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
      {isRecording && (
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
      )}
      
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