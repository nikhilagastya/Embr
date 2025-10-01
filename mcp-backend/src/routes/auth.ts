import express from 'express';
import { AuthController } from '../controllers/authController';
import { authenticateToken } from '../middleware/auth';

const router = express.Router();

// Authenticated route to generate Google auth URL with state
router.get('/google', authenticateToken, AuthController.getGoogleAuthUrl);

// Public callback (verifies signed state to associate user)
router.get('/google/callback', AuthController.handleGoogleCallback);
router.get('/status', authenticateToken, AuthController.getAuthStatus);
router.post('/google/revoke', authenticateToken, AuthController.revokeGoogleAccess);
router.post('/google/sync-tokens', authenticateToken, AuthController.syncGoogleTokens);
router.post('/google/store-auth-integration', authenticateToken, AuthController.storeAuthUserAsIntegration);
router.delete('/integration/:integrationId', authenticateToken, AuthController.disconnectIntegration);

export default router;
