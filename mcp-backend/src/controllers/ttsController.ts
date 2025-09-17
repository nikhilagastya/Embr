import { Request, Response } from 'express';
import { ttsService, TTSOptions } from '../services/ttsService';

export class TTSController {
  /**
   * Get TTS audio statistics and library info
   */
  public static async getAudioLibrary(req: Request, res: Response): Promise<void> {
    try {
      const library = ttsService.getAudioLibrary();

      res.status(200).json({
        success: true,
        library
      });

    } catch (error) {
      console.error('❌ TTS Library Error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }
  /**
   * Generate speech from text
   */
  public static async generateSpeech(req: Request, res: Response): Promise<void> {
    try {
      const { text, voice, speed, pitch } = req.body as TTSOptions;

      // Validate request
      if (!text || typeof text !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Text is required and must be a string'
        });
        return;
      }

      if (text.length > 1000) {
        res.status(400).json({
          success: false,
          error: 'Text is too long (max 1000 characters)'
        });
        return;
      }

      console.log(`🎙️ TTS request for: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}" with voice: ${voice || 'laura'}`);

      // Generate speech
      const result = await ttsService.generateSpeech({
        text,
        voice: voice || 'laura',
        speed: speed || 1.0,
        pitch: pitch || 1.0
      });

      if (result.success) {
        res.status(200).json({
          success: true,
          audioUrl: result.audioUrl,
          metadata: result.metadata
        });
      } else {
        res.status(500).json({
          success: false,
          error: result.error || 'Failed to generate speech'
        });
      }

    } catch (error) {
      console.error('❌ TTS Controller Error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  /**
   * Stream audio directly
   */
  public static async streamAudio(req: Request, res: Response): Promise<void> {
    try {
      const { text, voice, speed, pitch } = req.body as TTSOptions;

      // Validate request
      if (!text || typeof text !== 'string') {
        res.status(400).json({
          success: false,
          error: 'Text is required and must be a string'
        });
        return;
      }

      console.log(`🎙️ TTS stream request for: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}" with voice: ${voice || 'laura'}`);

      // Generate speech
      const result = await ttsService.generateSpeech({
        text,
        voice: voice || 'laura',
        speed: speed || 1.0,
        pitch: pitch || 1.0
      });

      if (result.success && result.audioBuffer) {
        // Set headers for audio streaming
        res.set({
          'Content-Type': 'audio/wav',
          'Content-Length': result.audioBuffer.length.toString(),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-cache',
          'X-TTS-Voice': voice || 'laura',
          'X-TTS-Text-Length': text.length.toString()
        });

        res.status(200).send(result.audioBuffer);
      } else {
        res.status(500).json({
          success: false,
          error: result.error || 'Failed to generate speech'
        });
      }

    } catch (error) {
      console.error('❌ TTS Stream Error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  /**
   * Get cached audio file
   */
  public static async getCachedAudio(req: Request, res: Response): Promise<void> {
    try {
      const { fileName } = req.params;

      if (!fileName || !fileName.endsWith('.wav')) {
        res.status(400).json({
          success: false,
          error: 'Invalid audio file name'
        });
        return;
      }

      const audioBuffer = ttsService.getCachedAudio(fileName);

      if (audioBuffer) {
        res.set({
          'Content-Type': 'audio/wav',
          'Content-Length': audioBuffer.length.toString(),
          'Cache-Control': 'public, max-age=3600' // Cache for 1 hour
        });

        res.status(200).send(audioBuffer);
      } else {
        res.status(404).json({
          success: false,
          error: 'Audio file not found'
        });
      }

    } catch (error) {
      console.error('❌ TTS Cache Error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  /**
   * Get voice-specific cached audio file
   */
  public static async getVoiceAudio(req: Request, res: Response): Promise<void> {
    try {
      const { voice, fileName } = req.params;

      if (!voice || !['laura', 'gary', 'jon', 'lea'].includes(voice)) {
        res.status(400).json({
          success: false,
          error: 'Invalid voice ID. Must be one of: laura, gary, jon, lea'
        });
        return;
      }

      if (!fileName || !fileName.endsWith('.wav')) {
        res.status(400).json({
          success: false,
          error: 'Invalid audio file name'
        });
        return;
      }

      const audioBuffer = ttsService.getVoiceAudio(voice, fileName);

      if (audioBuffer) {
        res.set({
          'Content-Type': 'audio/wav',
          'Content-Length': audioBuffer.length.toString(),
          'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
          'X-TTS-Voice': voice,
          'X-TTS-File': fileName
        });

        res.status(200).send(audioBuffer);
      } else {
        res.status(404).json({
          success: false,
          error: 'Audio file not found'
        });
      }

    } catch (error) {
      console.error('❌ TTS Voice Audio Error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  /**
   * Get available voices
   */
  public static async getVoices(req: Request, res: Response): Promise<void> {
    try {
      const voices = ttsService.getAvailableVoices();

      res.status(200).json({
        success: true,
        voices
      });

    } catch (error) {
      console.error('❌ TTS Voices Error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  /**
   * Get TTS service status
   */
  public static async getStatus(req: Request, res: Response): Promise<void> {
    try {
      const status = ttsService.getStatus();

      res.status(200).json({
        success: true,
        status: {
          ...status,
          ready: ttsService.isReady()
        }
      });

    } catch (error) {
      console.error('❌ TTS Status Error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Internal server error'
      });
    }
  }

  /**
   * Initialize TTS service
   */
  public static async initialize(req: Request, res: Response): Promise<void> {
    try {
      console.log('🎙️ Initializing TTS service...');

      await ttsService.initialize();

      res.status(200).json({
        success: true,
        message: 'TTS service initialized successfully',
        status: ttsService.getStatus()
      });

    } catch (error) {
      console.error('❌ TTS Initialization Error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to initialize TTS service'
      });
    }
  }

  /**
   * Clean up old audio cache files
   */
  public static async cleanupCache(req: Request, res: Response): Promise<void> {
    try {
      const { maxAgeHours = 24 } = req.body;
      const maxAgeMs = maxAgeHours * 60 * 60 * 1000;

      ttsService.cleanupCache(maxAgeMs);

      res.status(200).json({
        success: true,
        message: `Cache cleanup completed for files older than ${maxAgeHours} hours`
      });

    } catch (error) {
      console.error('❌ TTS Cleanup Error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to cleanup cache'
      });
    }
  }
}