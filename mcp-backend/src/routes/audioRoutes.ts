import { Router } from 'express';
import { TTSController } from '../controllers/ttsController';

const router = Router();

/**
 * @route GET /api/audio/:fileName
 * @desc Serve cached audio files
 * @access Public
 * @params fileName - The audio file name (e.g., tts_123456_abc.wav)
 */
router.get('/:fileName', TTSController.getCachedAudio);

export default router;