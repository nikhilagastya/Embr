import { Router } from 'express';
import { TTSController } from '../controllers/ttsController';

const router = Router();

/**
 * @route GET /api/audio/:fileName
 * @desc Serve cached audio files (legacy route)
 * @access Public
 * @params fileName - The audio file name (e.g., tts_123456_abc.wav)
 */
router.get('/:fileName', TTSController.getCachedAudio);

/**
 * @route GET /api/audio/:voice/:fileName
 * @desc Serve voice-specific cached audio files
 * @access Public
 * @params voice - The voice ID (laura, gary, jon, lea)
 * @params fileName - The audio file name (e.g., laura_20240101T120000_abc.wav)
 */
router.get('/:voice/:fileName', TTSController.getVoiceAudio);

export default router;