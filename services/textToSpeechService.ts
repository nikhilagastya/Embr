import { Audio } from 'expo-av';
import { Platform } from 'react-native';
import { BackendTTSService, BackendTTSOptions } from './backendTTSService';

export interface TTSOptions {
  language?: string;
  pitch?: number;
  rate?: number;
  voice?: 'laura' | 'gary' | 'jon' | 'lea';
  onStart?: () => void;
  onDone?: () => void;
  onStopped?: () => void;
  onError?: (error: any) => void;
}

export interface TTSState {
  isSpeaking: boolean;
  isPaused: boolean;
  currentText: string | null;
  isBackendAvailable: boolean;
  currentVoice: string;
}

class TextToSpeechService {
  private state: TTSState = {
    isSpeaking: false,
    isPaused: false,
    currentText: null,
    isBackendAvailable: false,
    currentVoice: 'laura',
  };

  private listeners: Set<(state: TTSState) => void> = new Set();
  private currentSound: Audio.Sound | null = null;

  constructor() {
    this.initializeService();
  }

  private async initializeService() {
    try {
      console.log('🎙️ Initializing Enhanced Text-to-Speech service...');

      // Configure audio mode for TTS playback
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

      // Check backend TTS availability
      const serviceStatus = await BackendTTSService.checkServiceAvailability();

      if (serviceStatus.available) {
        console.log('✅ Backend TTS service is available');
        this.updateState({ isBackendAvailable: true });

        // Get available voices
        const voices = await BackendTTSService.getAvailableVoices();
        console.log('🎤 Available Parler-TTS voices:', voices.length);

        if (voices.length > 0) {
          console.log('🎤 Available voices:', voices.map(v => ({ id: v.id, name: v.name })));
          // Set default voice to first available
          this.updateState({ currentVoice: voices[0].id });
        }
      } else {
        console.warn('⚠️ Backend TTS service is not available:', serviceStatus.error);
        this.updateState({ isBackendAvailable: false });

        // Try to initialize the backend service
        console.log('🔄 Attempting to initialize backend TTS service...');
        const initResult = await BackendTTSService.initializeService();

        if (initResult.success) {
          console.log('✅ Backend TTS service initialized successfully');
          this.updateState({ isBackendAvailable: true });
        } else {
          console.error('❌ Failed to initialize backend TTS service:', initResult.error);
        }
      }

      console.log('✅ TTS service setup complete');

    } catch (error) {
      console.error('❌ Error initializing TTS service:', error);
    }
  }

  /**
   * Check if TTS is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      const serviceStatus = await BackendTTSService.checkServiceAvailability();
      return serviceStatus.available;
    } catch {
      return false;
    }
  }

  /**
   * Get available voices for TTS
   */
  async getAvailableVoices() {
    try {
      return await BackendTTSService.getAvailableVoices();
    } catch (error) {
      console.error('❌ Error getting available voices:', error);
      return [];
    }
  }

  /**
   * Set the current voice
   */
  setVoice(voice: 'laura' | 'gary' | 'jon' | 'lea'): void {
    this.updateState({ currentVoice: voice });
    console.log('🎤 Voice changed to:', voice);
  }

  /**
   * Get current voice
   */
  getCurrentVoice(): string {
    return this.state.currentVoice;
  }

  /**
   * Speak text using enhanced TTS
   */
  async speak(text: string, options: TTSOptions = {}): Promise<void> {
    try {
      if (!text || text.trim().length === 0) {
        console.warn('⚠️ No text provided for TTS');
        return;
      }

      console.log('🎙️ Speaking text with Parler-TTS:', text.substring(0, 50) + (text.length > 50 ? '...' : ''));

      // Stop any current speech
      await this.stop();

      // Update state
      this.updateState({
        isSpeaking: true,
        isPaused: false,
        currentText: text,
      });

      // Prepare TTS options for backend
      const backendOptions: BackendTTSOptions = {
        text,
        voice: options.voice || this.state.currentVoice as 'laura' | 'gary' | 'jon' | 'lea',
        speed: options.rate || 1.0,
        pitch: options.pitch || 1.0,
      };

      // Call onStart immediately
      options.onStart?.();

      // Generate speech using backend TTS
      const result = await BackendTTSService.speak(backendOptions);

      if (result.success && result.sound) {
        console.log('✅ TTS audio generated successfully');
        this.currentSound = result.sound;

        // Set up sound event listeners
        result.sound.setOnPlaybackStatusUpdate((status) => {
          if (!status.isLoaded) return;

          if (status.didJustFinish) {
            console.log('✅ TTS playback finished');
            this.updateState({
              isSpeaking: false,
              isPaused: false,
              currentText: null,
            });
            options.onDone?.();
          }
        });

        // Play the audio
        await result.sound.playAsync();

      } else {
        console.error('❌ TTS generation failed:', result.error);
        this.updateState({
          isSpeaking: false,
          isPaused: false,
          currentText: null,
        });
        options.onError?.(new Error(result.error || 'TTS generation failed'));
      }

    } catch (error) {
      console.error('❌ Error in TTS speak:', error);
      this.updateState({
        isSpeaking: false,
        isPaused: false,
        currentText: null,
      });
      options.onError?.(error);
    }
  }

  /**
   * Speak text with streaming capability (for long responses)
   */
  async speakWithStreaming(text: string, options: TTSOptions = {}): Promise<void> {
    // For streaming, split long text into sentences and speak them sequentially
    const sentences = this.splitIntoSentences(text);

    console.log(`🎙️ Speaking ${sentences.length} sentences with streaming...`);

    // Update state for streaming
    this.updateState({
      isSpeaking: true,
      isPaused: false,
      currentText: text,
    });

    // Call onStart for the first sentence
    options.onStart?.();

    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i].trim();
      if (sentence.length === 0) continue;

      try {
        const isLast = i === sentences.length - 1;

        // Generate speech for this sentence
        const result = await BackendTTSService.speak({
          text: sentence,
          voice: options.voice || this.state.currentVoice as 'laura' | 'gary' | 'jon' | 'lea',
          speed: options.rate || 1.0,
          pitch: options.pitch || 1.0,
        });

        if (result.success && result.sound) {
          this.currentSound = result.sound;

          // Play and wait for completion
          await new Promise<void>((resolve, reject) => {
            result.sound!.setOnPlaybackStatusUpdate((status) => {
              if (!status.isLoaded) return;

              if (status.didJustFinish) {
                if (isLast) {
                  this.updateState({
                    isSpeaking: false,
                    isPaused: false,
                    currentText: null,
                  });
                  options.onDone?.();
                }
                resolve();
              }
            });

            result.sound!.playAsync().catch(reject);
          });

          // Small delay between sentences for natural flow
          if (!isLast) {
            await new Promise(resolve => setTimeout(resolve, 300));
          }

        } else {
          console.error(`❌ Error generating sentence ${i}:`, result.error);
          if (i === 0) {
            // If first sentence fails, call error callback
            options.onError?.(new Error(result.error || 'TTS generation failed'));
          }
          break;
        }

      } catch (error) {
        console.error(`❌ Error speaking sentence ${i}:`, error);
        if (i === 0) {
          options.onError?.(error);
        }
        break;
      }
    }
  }

  /**
   * Stop current TTS
   */
  async stop(): Promise<void> {
    try {
      if (this.state.isSpeaking && this.currentSound) {
        console.log('⏹️ Stopping TTS...');
        await this.currentSound.stopAsync();
        await this.currentSound.unloadAsync();
        this.currentSound = null;

        this.updateState({
          isSpeaking: false,
          isPaused: false,
          currentText: null,
        });
      }
    } catch (error) {
      console.error('❌ Error stopping TTS:', error);
    }
  }

  /**
   * Pause current TTS
   */
  async pause(): Promise<void> {
    try {
      if (this.state.isSpeaking && this.currentSound) {
        console.log('⏸️ Pausing TTS...');
        await this.currentSound.pauseAsync();

        this.updateState({
          isSpeaking: false,
          isPaused: true,
        });
      }
    } catch (error) {
      console.error('❌ Error pausing TTS:', error);
    }
  }

  /**
   * Resume paused TTS
   */
  async resume(): Promise<void> {
    try {
      if (this.state.isPaused && this.currentSound) {
        console.log('▶️ Resuming TTS...');
        await this.currentSound.playAsync();

        this.updateState({
          isSpeaking: true,
          isPaused: false,
        });
      }
    } catch (error) {
      console.error('❌ Error resuming TTS:', error);
    }
  }

  /**
   * Get current TTS state
   */
  getState(): TTSState {
    return { ...this.state };
  }

  /**
   * Subscribe to TTS state changes
   */
  subscribe(listener: (state: TTSState) => void): () => void {
    this.listeners.add(listener);
    
    // Return unsubscribe function
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Update state and notify listeners
   */
  private updateState(newState: Partial<TTSState>): void {
    this.state = { ...this.state, ...newState };
    
    // Notify all listeners
    this.listeners.forEach(listener => {
      try {
        listener(this.state);
      } catch (error) {
        console.error('❌ Error in TTS state listener:', error);
      }
    });
  }

  /**
   * Split text into sentences for streaming
   */
  private splitIntoSentences(text: string): string[] {
    // Split by sentence endings, keeping the punctuation
    return text
      .split(/(?<=[.!?])\s+/)
      .filter(sentence => sentence.trim().length > 0)
      .map(sentence => sentence.trim());
  }
}

// Export singleton instance
export const textToSpeechService = new TextToSpeechService();
export default textToSpeechService;