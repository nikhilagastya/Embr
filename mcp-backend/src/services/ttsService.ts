import fs from 'fs';
import path from 'path';
import { Buffer } from 'buffer';
import { AzureSpeechService } from './azureSpeechService';

// Voice mapping for Parler-TTS names to Azure voices
const VOICE_MAPPING = {
  laura: 'en-US-JennyMultilingualNeural', // Young woman with expressive voice
  gary: 'en-US-BrandonNeural',          // Man with deep voice
  jon: 'en-US-RyanMultilingualNeural',  // Man with moderate voice
  lea: 'en-US-AriaNeural'               // Young woman with high-pitched voice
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
  private azureSpeechService: AzureSpeechService | null = null;
  private isInitialized = false;
  private initializationPromise: Promise<void> | null = null;
  private audioDir: string;

  private constructor() {
    // Create organized TTS audio directory structure
    this.audioDir = path.join(process.cwd(), 'tts_audio');
    this.initializeDirectories();
  }

  private initializeDirectories(): void {
    // Create main TTS audio directories
    const dirs = [
      this.audioDir,
      path.join(this.audioDir, 'generated'),
      path.join(this.audioDir, 'archived'),
      path.join(this.audioDir, 'generated', 'laura'),
      path.join(this.audioDir, 'generated', 'gary'),
      path.join(this.audioDir, 'generated', 'jon'),
      path.join(this.audioDir, 'generated', 'lea'),
    ];

    for (const dir of dirs) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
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
      console.log('🎙️ Initializing Azure TTS service...');

      // Initialize Azure Speech Service
      this.azureSpeechService = AzureSpeechService.getInstance();

      this.isInitialized = true;
      console.log('✅ Azure TTS service initialized successfully');
    } catch (error) {
      console.error('❌ Error initializing Azure TTS service:', error);
      this.isInitialized = false;
      this.initializationPromise = null;
      throw new Error(`Failed to initialize Azure TTS service: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate speech from text using Azure TTS
   */
  public async generateSpeech(options: TTSOptions): Promise<TTSResult> {
    try {
      // Ensure service is initialized
      if (!this.isInitialized) {
        await this.initialize();
      }

      if (!this.azureSpeechService) {
        throw new Error('Azure TTS service not initialized');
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

      // Get Azure voice name for the selected voice
      const azureVoiceName = VOICE_MAPPING[voice] || VOICE_MAPPING.laura;

      // Temporarily set the voice for this request
      const originalConfig = this.azureSpeechService as any;
      if (originalConfig.speechConfig) {
        originalConfig.speechConfig.speechSynthesisVoiceName = azureVoiceName;
      }

      const startTime = Date.now();
      console.log(`🎙️ Azure TTS: Generating speech with voice "${azureVoiceName}"`);

      // Generate speech using Azure TTS
      const result = await this.azureSpeechService.textToSpeech(text);

      if (!result.success || !result.audioData) {
        return {
          success: false,
          error: result.error || 'Failed to generate speech'
        };
      }

      const elapsedTime = Date.now() - startTime;
      console.log(`✅ Speech generated in ${elapsedTime}ms`);

      const audioBuffer = result.audioData;

      // Save audio to organized voice-specific directory
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
      const randomId = Math.random().toString(36).substring(7);
      const fileName = `${voice}_${timestamp}_${randomId}.wav`;
      const voiceDir = path.join(this.audioDir, 'generated', voice);
      const filePath = path.join(voiceDir, fileName);

      // Save the audio data (Azure TTS returns WAV format)
      fs.writeFileSync(filePath, audioBuffer);

      // Calculate estimated duration (approximate)
      const estimatedDuration = Math.ceil(text.length / 10); // Rough estimate: ~10 chars per second

      // Also save metadata
      const metadataPath = path.join(voiceDir, fileName.replace('.wav', '.json'));
      const metadata = {
        text,
        voice,
        azureVoice: azureVoiceName,
        speed,
        timestamp: new Date().toISOString(),
        duration: estimatedDuration,
        sampleRate: 16000, // Azure default
        fileName,
        textLength: text.length
      };
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

      const audioUrl = `/api/audio/${voice}/${fileName}`;

      return {
        success: true,
        audioBuffer: audioBuffer,
        audioUrl,
        metadata: {
          text,
          voice,
          duration: estimatedDuration,
          sampleRate: 16000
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
   * Get cached audio file (legacy method for backward compatibility)
   */
  public getCachedAudio(fileName: string): Buffer | null {
    try {
      // First try the old audio_cache directory
      const legacyPath = path.join(process.cwd(), 'audio_cache', fileName);
      if (fs.existsSync(legacyPath)) {
        return fs.readFileSync(legacyPath);
      }

      // Then try the new structure - search all voice directories
      const voiceNames = ['laura', 'gary', 'jon', 'lea'];
      for (const voice of voiceNames) {
        const filePath = path.join(this.audioDir, 'generated', voice, fileName);
        if (fs.existsSync(filePath)) {
          return fs.readFileSync(filePath);
        }
      }

      return null;
    } catch (error) {
      console.error('Error reading cached audio:', error);
      return null;
    }
  }

  /**
   * Get voice-specific audio file
   */
  public getVoiceAudio(voice: string, fileName: string): Buffer | null {
    try {
      const filePath = path.join(this.audioDir, 'generated', voice, fileName);
      if (fs.existsSync(filePath)) {
        return fs.readFileSync(filePath);
      }
      return null;
    } catch (error) {
      console.error('Error reading voice audio:', error);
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
    return this.isInitialized && this.azureSpeechService !== null;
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
      modelLoaded: this.azureSpeechService !== null,
      availableVoices: this.getAvailableVoices().length
    };
  }

  /**
   * Get audio library statistics
   */
  public getAudioLibrary(): {
    totalFiles: number;
    voiceStats: Record<string, { audioFiles: number; metadataFiles: number; totalSize: number }>;
    recentFiles: Array<{ voice: string; fileName: string; timestamp: string; textLength: number }>;
  } {
    const library = {
      totalFiles: 0,
      voiceStats: {} as Record<string, { audioFiles: number; metadataFiles: number; totalSize: number }>,
      recentFiles: [] as Array<{ voice: string; fileName: string; timestamp: string; textLength: number }>
    };

    const voiceNames = ['laura', 'gary', 'jon', 'lea'];

    for (const voice of voiceNames) {
      const voiceDir = path.join(this.audioDir, 'generated', voice);

      if (fs.existsSync(voiceDir)) {
        const files = fs.readdirSync(voiceDir);
        const audioFiles = files.filter(f => f.endsWith('.wav'));
        const metadataFiles = files.filter(f => f.endsWith('.json'));

        let totalSize = 0;
        for (const file of files) {
          const stats = fs.statSync(path.join(voiceDir, file));
          totalSize += stats.size;

          // Add to recent files if it's a metadata file
          if (file.endsWith('.json')) {
            try {
              const metadata = JSON.parse(fs.readFileSync(path.join(voiceDir, file), 'utf8'));
              library.recentFiles.push({
                voice,
                fileName: metadata.fileName,
                timestamp: metadata.timestamp,
                textLength: metadata.textLength
              });
            } catch (error) {
              // Ignore invalid metadata files
            }
          }
        }

        library.voiceStats[voice] = {
          audioFiles: audioFiles.length,
          metadataFiles: metadataFiles.length,
          totalSize
        };

        library.totalFiles += audioFiles.length;
      }
    }

    // Sort recent files by timestamp (newest first)
    library.recentFiles.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    library.recentFiles = library.recentFiles.slice(0, 20); // Keep only last 20

    return library;
  }
}

// Export singleton instance
export const ttsService = TTSService.getInstance();