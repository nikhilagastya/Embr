import fs from 'fs';
import path from 'path';
import { Buffer } from 'buffer';

// Mock pipeline implementation
const mockPipeline = {
  // Mock implementation - will be replaced with actual Parler-TTS
};

export interface TTSOptions {
  text: string;
  voice?: 'laura' | 'gary' | 'jon' | 'lea';
  speed?: number;
  pitch?: number;
}

export interface TTSResult {
  success: boolean;
  audioBuffer?: Buffer;
  audioUrl?: string;
  error?: string;
  metadata?: {
    text: string;
    voice: string;
    duration?: number;
    sampleRate: number;
  };
}

export class TTSService {
  private static instance: TTSService;
  private ttsModel: any | null = null;
  private isInitialized = false;
  private initializationPromise: Promise<void> | null = null;
  private audioDir: string;

  private constructor() {
    // Create audio directory for storing generated files
    this.audioDir = path.join(process.cwd(), 'audio_cache');
    if (!fs.existsSync(this.audioDir)) {
      fs.mkdirSync(this.audioDir, { recursive: true });
    }
  }

  public static getInstance(): TTSService {
    if (!TTSService.instance) {
      TTSService.instance = new TTSService();
    }
    return TTSService.instance;
  }

  /**
   * Initialize the Parler-TTS model
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    if (this.initializationPromise) {
      return this.initializationPromise;
    }

    this.initializationPromise = this._initializeModel();
    return this.initializationPromise;
  }

  private async _initializeModel(): Promise<void> {
    try {
      console.log('🎙️ Initializing Mock TTS service (Parler-TTS disabled for now)...');

      // Mock implementation - will be replaced with actual Parler-TTS
      this.ttsModel = mockPipeline;

      this.isInitialized = true;
      console.log('✅ Mock TTS service initialized successfully');
    } catch (error) {
      console.error('❌ Error initializing TTS model:', error);
      this.isInitialized = false;
      this.initializationPromise = null;
      throw new Error(`Failed to initialize TTS model: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate speech from text using Parler-TTS
   */
  public async generateSpeech(options: TTSOptions): Promise<TTSResult> {
    try {
      // Ensure model is initialized
      if (!this.isInitialized) {
        await this.initialize();
      }

      if (!this.ttsModel) {
        throw new Error('TTS model not initialized');
      }

      const { text, voice = 'laura', speed = 1.0 } = options;

      // Validate input
      if (!text || text.trim().length === 0) {
        return {
          success: false,
          error: 'Text input is required'
        };
      }

      if (text.length > 1000) {
        return {
          success: false,
          error: 'Text is too long (max 1000 characters)'
        };
      }

      console.log(`🎙️ Generating speech for: "${text.substring(0, 50)}..." with voice: ${voice}`);

      // Prepare voice description for Parler-TTS
      const voiceDescriptions = {
        laura: "A young woman with a slightly low-pitched voice delivers her words quite expressively, in a very confined sounding environment with clear audio quality.",
        gary: "A man with a deep voice speaks slowly with clear audio quality in a very confined sounding environment.",
        jon: "A man with a moderate voice speaks at a normal pace with clear audio quality in a very confined sounding environment.",
        lea: "A young woman with a high-pitched voice speaks quite fast with clear audio quality in a very confined sounding environment."
      };

      const voiceDescription = voiceDescriptions[voice] || voiceDescriptions.laura;

      // Mock audio generation (temporary - will be replaced with Parler-TTS)
      const startTime = Date.now();
      console.log(`🎙️ Mock TTS: Generating speech for "${text}" with voice ${voice}`);

      // Create a simple tone/beep as mock audio (1 second, 440Hz)
      const sampleRate = 16000;
      const duration = 1; // seconds
      const frequency = 440; // Hz (A4 note)
      const samples = sampleRate * duration;

      const audioData = new Float32Array(samples);
      for (let i = 0; i < samples; i++) {
        audioData[i] = Math.sin(2 * Math.PI * frequency * i / sampleRate) * 0.3;
      }

      // Convert to 16-bit PCM
      const int16Array = new Int16Array(audioData.length);
      for (let i = 0; i < audioData.length; i++) {
        int16Array[i] = Math.max(-32768, Math.min(32767, audioData[i] * 32767));
      }
      const audioBuffer = Buffer.from(int16Array.buffer);

      const elapsedTime = Date.now() - startTime;
      console.log(`✅ Mock speech generated in ${elapsedTime}ms`);

      // Mock result object
      const result = {
        audio: audioBuffer,
        sampling_rate: sampleRate
      };

      // Save audio to cache file
      const fileName = `tts_${Date.now()}_${Math.random().toString(36).substring(7)}.wav`;
      const filePath = path.join(this.audioDir, fileName);

      // Create WAV header for the PCM data
      const wavBuffer = this.createWavBuffer(audioBuffer, result.sampling_rate || 16000);
      fs.writeFileSync(filePath, wavBuffer);

      const audioUrl = `/api/audio/${fileName}`;

      return {
        success: true,
        audioBuffer: wavBuffer,
        audioUrl,
        metadata: {
          text,
          voice,
          duration: duration,
          sampleRate: result.sampling_rate || 16000
        }
      };

    } catch (error) {
      console.error('❌ Error generating speech:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to generate speech'
      };
    }
  }

  /**
   * Create WAV file buffer from PCM data
   */
  private createWavBuffer(pcmBuffer: Buffer, sampleRate: number): Buffer {
    const numChannels = 1; // Mono
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * bitsPerSample / 8;
    const blockAlign = numChannels * bitsPerSample / 8;
    const dataSize = pcmBuffer.length;
    const fileSize = 36 + dataSize;

    const wavHeader = Buffer.alloc(44);
    let offset = 0;

    // RIFF header
    wavHeader.write('RIFF', offset); offset += 4;
    wavHeader.writeUInt32LE(fileSize, offset); offset += 4;
    wavHeader.write('WAVE', offset); offset += 4;

    // fmt chunk
    wavHeader.write('fmt ', offset); offset += 4;
    wavHeader.writeUInt32LE(16, offset); offset += 4; // fmt chunk size
    wavHeader.writeUInt16LE(1, offset); offset += 2; // audio format (PCM)
    wavHeader.writeUInt16LE(numChannels, offset); offset += 2;
    wavHeader.writeUInt32LE(sampleRate, offset); offset += 4;
    wavHeader.writeUInt32LE(byteRate, offset); offset += 4;
    wavHeader.writeUInt16LE(blockAlign, offset); offset += 2;
    wavHeader.writeUInt16LE(bitsPerSample, offset); offset += 2;

    // data chunk
    wavHeader.write('data', offset); offset += 4;
    wavHeader.writeUInt32LE(dataSize, offset);

    return Buffer.concat([wavHeader, pcmBuffer]);
  }

  /**
   * Get cached audio file
   */
  public getCachedAudio(fileName: string): Buffer | null {
    try {
      const filePath = path.join(this.audioDir, fileName);
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath);
      }
      return null;
    } catch (error) {
      console.error('Error reading cached audio:', error);
      return null;
    }
  }

  /**
   * Clean up old cached audio files
   */
  public cleanupCache(maxAgeMs: number = 24 * 60 * 60 * 1000): void {
    try {
      const files = fs.readdirSync(this.audioDir);
      const now = Date.now();

      for (const file of files) {
        const filePath = path.join(this.audioDir, file);
        const stats = fs.statSync(filePath);

        if (now - stats.mtime.getTime() > maxAgeMs) {
          fs.unlinkSync(filePath);
          console.log(`🗑️ Cleaned up old audio file: ${file}`);
        }
      }
    } catch (error) {
      console.error('Error cleaning up audio cache:', error);
    }
  }

  /**
   * Get available voices
   */
  public getAvailableVoices(): Array<{
    id: string;
    name: string;
    description: string;
    language: string;
  }> {
    return [
      {
        id: 'laura',
        name: 'Laura',
        description: 'Young woman with expressive, slightly low-pitched voice',
        language: 'en-US'
      },
      {
        id: 'gary',
        name: 'Gary',
        description: 'Man with deep voice, speaks slowly and clearly',
        language: 'en-US'
      },
      {
        id: 'jon',
        name: 'Jon',
        description: 'Man with moderate voice, normal pace',
        language: 'en-US'
      },
      {
        id: 'lea',
        name: 'Lea',
        description: 'Young woman with high-pitched voice, speaks quickly',
        language: 'en-US'
      }
    ];
  }

  /**
   * Check if the service is ready
   */
  public isReady(): boolean {
    return this.isInitialized && this.ttsModel !== null;
  }

  /**
   * Get service status
   */
  public getStatus(): {
    initialized: boolean;
    modelLoaded: boolean;
    availableVoices: number;
  } {
    return {
      initialized: this.isInitialized,
      modelLoaded: this.ttsModel !== null,
      availableVoices: this.getAvailableVoices().length
    };
  }
}

// Export singleton instance
export const ttsService = TTSService.getInstance();