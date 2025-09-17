import { Router } from 'express';
import { TTSController } from '../controllers/ttsController';
import rateLimit from 'express-rate-limit';

const router = Router();

// Rate limiting for TTS endpoints
const ttsRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 30, // max 30 requests per minute per IP
  message: {
    success: false,
    error: 'Too many TTS requests, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const streamRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 15, // max 15 stream requests per minute per IP
  message: {
    success: false,
    error: 'Too many TTS stream requests, please try again later'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// TTS Routes

/**
 * @route POST /api/tts/generate
 * @desc Generate speech from text and return audio URL
 * @access Public (with rate limiting)
 * @body { text: string, voice?: string, speed?: number, pitch?: number }
 */
router.post('/generate', ttsRateLimit, TTSController.generateSpeech);

/**
 * @route POST /api/tts/stream
 * @desc Generate speech from text and stream audio directly
 * @access Public (with rate limiting)
 * @body { text: string, voice?: string, speed?: number, pitch?: number }
 */
router.post('/stream', streamRateLimit, TTSController.streamAudio);

/**
 * @route GET /api/tts/voices
 * @desc Get available TTS voices
 * @access Public
 */
router.get('/voices', TTSController.getVoices);

/**
 * @route GET /api/tts/status
 * @desc Get TTS service status
 * @access Public
 */
router.get('/status', TTSController.getStatus);

/**
 * @route POST /api/tts/initialize
 * @desc Initialize TTS service (for cold starts)
 * @access Public
 */
router.post('/initialize', TTSController.initialize);

/**
 * @route POST /api/tts/cleanup
 * @desc Clean up old cached audio files
 * @access Public
 * @body { maxAgeHours?: number }
 */
router.post('/cleanup', TTSController.cleanupCache);

/**
 * @route GET /api/tts/library
 * @desc Get audio library statistics and info
 * @access Public
 */
router.get('/library', TTSController.getAudioLibrary);

export default router;