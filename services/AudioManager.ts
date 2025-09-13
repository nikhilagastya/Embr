import { Audio } from 'expo-av';
import { Buffer } from 'buffer';

export interface AudioPlaybackOptions {
  volume?: number;
  shouldPlay?: boolean;
  isLooping?: boolean;
}

export interface AudioManagerCallbacks {
  onPlaybackStart?: () => void;
  onPlaybackFinish?: () => void;
  onPlaybackError?: (error: string) => void;
  onPlaybackStop?: () => void;
}

/**
 * Singleton AudioManager class for centralized audio management
 * Based on working SpeakerManager implementation
 */
export class AudioManager {
  private static instance: AudioManager | null = null;
  public isPlaying: boolean = false;
  private currentSound: Audio.Sound | null = null;
  private currentUri: string | null = null;
  private callbacks: AudioManagerCallbacks = {};
  private isDestroyed: boolean = false;
  private isInitialized: boolean = false;
  private playbackPromise: Promise<void> | null = null;

  // Private constructor to enforce singleton pattern
  private constructor() {
    console.log('🎵 AudioManager instance created (based on SpeakerManager)');
  }

  /**
   * Get the singleton instance
   */
  static getInstance(): AudioManager {
    if (!AudioManager.instance) {
      AudioManager.instance = new AudioManager();
    }
    return AudioManager.instance;
  }

  /**
   * Initialize audio system with optimal settings
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) return true;

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      this.isInitialized = true;
      console.log('✅ AudioManager initialized successfully');
      return true;
    } catch (error) {
      console.error('❌ AudioManager initialization failed:', error);
      return false;
    }
  }

  /**
   * Set callbacks for audio events
   */
  setCallbacks(callbacks: AudioManagerCallbacks): void {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  /**
   * Check if audio is currently playing (SpeakerManager style)
   */
  isAudioPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Get current sound object (for status checks)
   */
  getCurrentSound(): Audio.Sound | null {
    return this.currentSound;
  }

  /**
   * Play audio from ArrayBuffer (SpeakerManager style)
   */
  async playFromArrayBuffer(
    audioData: ArrayBuffer, 
    options: AudioPlaybackOptions = {}
  ): Promise<void> {
    try {
      console.log('🎵 Starting audio playback from ArrayBuffer (SpeakerManager style)');
      
      // Set audio mode like SpeakerManager
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      // Stop any currently playing audio first
      if (this.currentSound) {
        await this.stopAudio();
      }

      // Convert ArrayBuffer to base64 URI
      const base64Audio = Buffer.from(audioData).toString('base64');
      const audioUri = `data:audio/wav;base64,${base64Audio}`;
      
      // Create and play sound (SpeakerManager approach)
      const { sound } = await Audio.Sound.createAsync({ uri: audioUri });
      this.currentSound = sound;
      this.currentUri = audioUri;
      this.isPlaying = true;

      // Notify callbacks immediately when we set isPlaying = true
      console.log('🎵 Notifying UI that playback started...');
      this.callbacks.onPlaybackStart?.();

      // Set up playback status monitoring (like SpeakerManager)
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          console.log('✅ Audio playback finished naturally');
          this.isPlaying = false;
          this.callbacks.onPlaybackFinish?.();
          this.cleanup(); // Clean up like SpeakerManager
        }
      });

      // Start playback
      await sound.playAsync();
      console.log('🎵 Audio playback started successfully, isPlaying =', this.isPlaying);

    } catch (error) {
      console.error('❌ Error playing audio from ArrayBuffer:', error);
      
      // Clean up on error
      this.currentSound = null;
      this.currentUri = null;
      this.isPlaying = false;
      
      this.callbacks.onPlaybackError?.(error instanceof Error ? error.message : 'Unknown error');
      throw error;
    }
  }

  /**
   * Play audio from URI with automatic resource management
   */
  async playFromUri(
    uri: string, 
    options: AudioPlaybackOptions = {}
  ): Promise<void> {
    if (this.isDestroyed) {
      throw new Error('AudioManager has been destroyed');
    }

    // Stop any currently playing audio first
    await this.stopAudio();

    // Initialize if not already done
    if (!this.isInitialized) {
      const initialized = await this.initialize();
      if (!initialized) {
        throw new Error('Failed to initialize AudioManager');
      }
    }

    try {
      console.log('🎵 Starting audio playback from URI:', uri);

      // Create sound with options
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        {
          shouldPlay: options.shouldPlay ?? true,
          volume: options.volume ?? 1.0,
          isLooping: options.isLooping ?? false,
        }
      );

      // Store reference for management
      this.currentSound = sound;
      this.isPlaying = true;

      // Notify callbacks
      this.callbacks.onPlaybackStart?.();

      // Set up status monitoring
      this.playbackPromise = new Promise((resolve, reject) => {
        sound.setOnPlaybackStatusUpdate((status) => {
          if (!status.isLoaded) {
            if (status.error) {
              console.error('❌ Audio playback error:', status.error);
              this.callbacks.onPlaybackError?.(status.error);
              this.cleanup();
              reject(new Error(status.error));
            }
            return;
          }

          // Handle playback completion
          if (status.didJustFinish) {
            console.log('✅ Audio playback completed successfully');
            this.isPlaying = false;
            this.callbacks.onPlaybackFinish?.();
            this.cleanup();
            resolve();
          }
        });
      });

      // Wait for playback to complete
      await this.playbackPromise;

    } catch (error) {
      console.error('❌ Error in playFromUri:', error);
      this.cleanup();
      this.callbacks.onPlaybackError?.(error instanceof Error ? error.message : 'Unknown error');
      throw error;
    }
  }

  /**
   * Stop current audio playback (based on SpeakerManager)
   */
  async stopAudio(): Promise<boolean> {
    console.log('🛑 AudioManager: Stopping audio (SpeakerManager method)...');
    
    try {
      if (this.currentSound) {
        console.log('🔥 Stopping and unloading current sound...');
        
        await this.currentSound.stopAsync();
        await this.currentSound.unloadAsync();
        
        this.currentSound = null;
        this.currentUri = null;
        this.isPlaying = false;
        
        // Notify callbacks
        this.callbacks.onPlaybackStop?.();
        
        console.log('✅ AudioManager: Audio stopped successfully');
        return true;
      } else {
        console.log('ℹ️ No audio currently playing');
        this.isPlaying = false; // Ensure state is correct
        return true;
      }
    } catch (error) {
      console.error('❌ Error stopping audio:', error);
      
      // Force cleanup on error
      this.currentSound = null;
      this.currentUri = null;
      this.isPlaying = false;
      
      // Still notify callbacks
      this.callbacks.onPlaybackStop?.();
      
      return false;
    }
  }

  /**
   * Pause current audio (if supported)
   */
  async pauseAudio(): Promise<boolean> {
    if (!this.currentSound) {
      return false;
    }

    try {
      await this.currentSound.pauseAsync();
      console.log('⏸️ Audio paused');
      return true;
    } catch (error) {
      console.error('❌ Error pausing audio:', error);
      return false;
    }
  }

  /**
   * Resume current audio (if paused)
   */
  async resumeAudio(): Promise<boolean> {
    if (!this.currentSound) {
      return false;
    }

    try {
      await this.currentSound.playAsync();
      console.log('▶️ Audio resumed');
      return true;
    } catch (error) {
      console.error('❌ Error resuming audio:', error);
      return false;
    }
  }

  /**
   * Set volume for current audio
   */
  async setVolume(volume: number): Promise<boolean> {
    if (!this.currentSound) {
      return false;
    }

    try {
      await this.currentSound.setVolumeAsync(Math.max(0, Math.min(1, volume)));
      return true;
    } catch (error) {
      console.error('❌ Error setting volume:', error);
      return false;
    }
  }

  /**
   * Get current playback status
   */
  async getStatus(): Promise<Audio.AVPlaybackStatus | null> {
    if (!this.currentSound) {
      return null;
    }

    try {
      return await this.currentSound.getStatusAsync();
    } catch (error) {
      console.error('❌ Error getting audio status:', error);
      return null;
    }
  }

  /**
   * Clean up current audio resources
   */
  private cleanup(): void {
    if (this.currentSound) {
      this.currentSound.unloadAsync().catch(error => {
        console.warn('⚠️ Error during audio cleanup:', error);
      });
      this.currentSound = null;
    }
    this.currentUri = null;
    this.isPlaying = false;
    this.playbackPromise = null;
  }

  /**
   * Destroy the AudioManager instance (for cleanup)
   */
  async destroy(): Promise<void> {
    console.log('🗑️ Destroying AudioManager instance...');
    
    this.isDestroyed = true;
    await this.stopAudio();
    this.callbacks = {};
    this.isInitialized = false;
    
    // Clear singleton instance
    AudioManager.instance = null;
    
    console.log('✅ AudioManager destroyed');
  }

  /**
   * Reset audio mode for recording
   */
  async resetAudioModeForRecording(): Promise<boolean> {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });
      return true;
    } catch (error) {
      console.error('❌ Error resetting audio mode:', error);
      return false;
    }
  }

  /**
   * Global audio interrupt - forcefully stops ALL audio in the system
   * This is the nuclear option for when normal stopping doesn't work
   */
  async globalAudioInterrupt(): Promise<boolean> {
    console.log('💥 GLOBAL AUDIO INTERRUPT - STOPPING ALL SYSTEM AUDIO');
    
    try {
      // Stop our managed audio
      await this.stopAudio();
      
      // Force reset the entire audio system
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: false, // Temporarily disable silent mode
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
        interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_DO_NOT_MIX,
        interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
      });

      // Small delay to let the audio system reset
      await new Promise(resolve => setTimeout(resolve, 100));

      // Reset back to recording mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        playThroughEarpieceAndroid: false,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      console.log('✅ Global audio interrupt completed');
      return true;

    } catch (error) {
      console.error('❌ Error during global audio interrupt:', error);
      return false;
    }
  }
}

// Export singleton instance getter
export const getAudioManager = () => AudioManager.getInstance();