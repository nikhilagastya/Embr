import { Audio } from 'expo-av';

export interface BackendTTSOptions {
  text: string;
  voice?: 'laura' | 'gary' | 'jon' | 'lea';
  speed?: number;
  pitch?: number;
}

export interface BackendTTSResult {
  success: boolean;
  sound?: Audio.Sound;
  audioUrl?: string;
  error?: string;
  metadata?: {
    text: string;
    voice: string;
    duration?: number;
    sampleRate: number;
  };
}

export interface TTSVoice {
  id: string;
  name: string;
  description: string;
  language: string;
}

export class BackendTTSService {
  private static baseUrl = process.env.EXPO_PUBLIC_MCP_BASE_URL || 'http://localhost:3001';
  private static soundCache = new Map<string, Audio.Sound>();

  /**
   * Get available TTS voices from backend
   */
  static async getAvailableVoices(): Promise<TTSVoice[]> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tts/voices`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.success) {
        return data.voices;
      } else {
        throw new Error(data.error || 'Failed to get voices');
      }
    } catch (error) {
      console.error('❌ Error getting TTS voices:', error);
      return [
        {
          id: 'laura',
          name: 'Laura',
          description: 'Young woman with expressive voice',
          language: 'en-US'
        },
        {
          id: 'gary',
          name: 'Gary',
          description: 'Man with deep voice',
          language: 'en-US'
        },
        {
          id: 'jon',
          name: 'Jon',
          description: 'Man with moderate voice',
          language: 'en-US'
        },
        {
          id: 'lea',
          name: 'Lea',
          description: 'Young woman with high-pitched voice',
          language: 'en-US'
        }
      ];
    }
  }

  /**
   * Generate speech using backend Parler-TTS
   */
  static async speak(options: BackendTTSOptions): Promise<BackendTTSResult> {
    try {
      const { text, voice = 'laura', speed = 1.0, pitch = 1.0 } = options;

      // Validate input
      if (!text || text.trim().length === 0) {
        return {
          success: false,
          error: 'Text is required'
        };
      }

      if (text.length > 1000) {
        return {
          success: false,
          error: 'Text is too long (max 1000 characters)'
        };
      }

      console.log(`🎙️ Backend TTS request: "${text.substring(0, 50)}..." with voice: ${voice}`);

      // Check cache first
      const cacheKey = `${text}_${voice}_${speed}_${pitch}`;
      const cachedSound = this.soundCache.get(cacheKey);

      if (cachedSound) {
        console.log('📋 Using cached TTS audio');
        return {
          success: true,
          sound: cachedSound,
          metadata: {
            text,
            voice,
            sampleRate: 16000
          }
        };
      }

      // Request speech generation from backend
      const response = await fetch(`${this.baseUrl}/api/tts/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          voice,
          speed,
          pitch
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (!data.success) {
        return {
          success: false,
          error: data.error || 'TTS generation failed'
        };
      }

      // Load audio from backend URL
      const audioUrl = `${this.baseUrl}${data.audioUrl}`;
      console.log('🎵 Loading audio from:', audioUrl);

      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUrl },
        { shouldPlay: false }
      );

      // Cache the sound
      this.soundCache.set(cacheKey, sound);

      // Clean cache if it gets too large
      if (this.soundCache.size > 50) {
        await this.cleanCache();
      }

      return {
        success: true,
        sound,
        audioUrl,
        metadata: data.metadata
      };

    } catch (error) {
      console.error('❌ Backend TTS Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to generate speech'
      };
    }
  }

  /**
   * Stream speech directly from backend
   */
  static async speakStream(options: BackendTTSOptions): Promise<BackendTTSResult> {
    try {
      const { text, voice = 'laura', speed = 1.0, pitch = 1.0 } = options;

      // Validate input
      if (!text || text.trim().length === 0) {
        return {
          success: false,
          error: 'Text is required'
        };
      }

      console.log(`🎙️ Backend TTS stream: "${text.substring(0, 50)}..." with voice: ${voice}`);

      // Stream audio directly from backend
      const response = await fetch(`${this.baseUrl}/api/tts/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          voice,
          speed,
          pitch
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }

      // Create audio blob from response
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);

      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUrl },
        { shouldPlay: false }
      );

      return {
        success: true,
        sound,
        audioUrl,
        metadata: {
          text,
          voice,
          sampleRate: 16000
        }
      };

    } catch (error) {
      console.error('❌ Backend TTS Stream Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to stream speech'
      };
    }
  }

  /**
   * Play generated audio
   */
  static async playAudio(sound: Audio.Sound): Promise<void> {
    try {
      await sound.replayAsync();
    } catch (error) {
      console.error('❌ Error playing audio:', error);
      throw error;
    }
  }

  /**
   * Stop audio playback
   */
  static async stopAudio(sound: Audio.Sound): Promise<void> {
    try {
      await sound.stopAsync();
    } catch (error) {
      console.error('❌ Error stopping audio:', error);
      throw error;
    }
  }

  /**
   * Check if backend TTS service is available
   */
  static async checkServiceAvailability(): Promise<{
    available: boolean;
    status?: any;
    error?: string;
  }> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tts/status`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        return {
          available: false,
          error: `HTTP ${response.status}: ${response.statusText}`
        };
      }

      const data = await response.json();

      return {
        available: data.success && data.status?.ready,
        status: data.status,
        error: data.success ? undefined : data.error
      };

    } catch (error) {
      console.error('❌ Error checking TTS service:', error);
      return {
        available: false,
        error: error.message || 'Service check failed'
      };
    }
  }

  /**
   * Initialize backend TTS service
   */
  static async initializeService(): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('🎙️ Initializing backend TTS service...');

      const response = await fetch(`${this.baseUrl}/api/tts/initialize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.success) {
        console.log('✅ Backend TTS service initialized');
        return { success: true };
      } else {
        return {
          success: false,
          error: data.error || 'Initialization failed'
        };
      }

    } catch (error) {
      console.error('❌ Error initializing TTS service:', error);
      return {
        success: false,
        error: error.message || 'Initialization failed'
      };
    }
  }

  /**
   * Clean up old cached sounds
   */
  private static async cleanCache(): Promise<void> {
    try {
      console.log('🗑️ Cleaning TTS cache...');

      // Unload half of the cached sounds (oldest first)
      const entries = Array.from(this.soundCache.entries());
      const toRemove = entries.slice(0, Math.floor(entries.length / 2));

      for (const [key, sound] of toRemove) {
        try {
          await sound.unloadAsync();
          this.soundCache.delete(key);
        } catch (error) {
          console.warn('Warning: Failed to unload sound:', error);
          this.soundCache.delete(key); // Remove from cache anyway
        }
      }

      console.log(`🗑️ Cleaned ${toRemove.length} cached sounds`);
    } catch (error) {
      console.error('❌ Error cleaning cache:', error);
    }
  }

  /**
   * Clear all cached sounds
   */
  static async clearCache(): Promise<void> {
    try {
      console.log('🗑️ Clearing all TTS cache...');

      for (const [key, sound] of this.soundCache.entries()) {
        try {
          await sound.unloadAsync();
        } catch (error) {
          console.warn('Warning: Failed to unload sound:', error);
        }
      }

      this.soundCache.clear();
      console.log('✅ TTS cache cleared');
    } catch (error) {
      console.error('❌ Error clearing cache:', error);
    }
  }

  /**
   * Get cache statistics
   */
  static getCacheStats(): {
    cachedSounds: number;
    cacheKeys: string[];
  } {
    return {
      cachedSounds: this.soundCache.size,
      cacheKeys: Array.from(this.soundCache.keys())
    };
  }
}