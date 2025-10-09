import express from 'express';
import authRoutes from './auth';
import mcpRoutes from './mcp';
import aiRoutes from './ai';
import sessionRoutes from './sessions';
import streamingRoutes from './streaming';
import externalMcpRoutes from './externalMcp';
import conversationRoutes from './conversation';
import userPreferencesRoutes from './userPreferences';
import memoryRoutes from './memory';
import briefingRoutes from './briefing';
import emailRoutes from './email';
import meetingRoutes from './meeting';
import knowledgeGraphRoutes from './knowledgeGraph';

const router = express.Router();

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'healthy',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    },
  });
});

// API info endpoint
router.get('/', (req, res) => {
  res.json({
    success: true,
    data: {
      name: 'MCP Orchestrator Backend',
      version: '1.0.0',
      description: 'MCP backend with Google Workspace integration and Supabase authentication',
      endpoints: {
        auth: '/api/auth/*',
        mcp: '/api/mcp/*',
        'external-mcp': '/api/external-mcp/*',
        ai: '/api/ai/*',
        sessions: '/api/sessions/*',
        streaming: '/api/streaming/*',
        conversation: '/api/conversation/*',
        'user-preferences': '/api/user/*',
        memory: '/api/memory/*',
        briefing: '/api/briefing/*',
        email: '/api/email/*',
        meeting: '/api/meeting/*',
        'knowledge-graph': '/api/knowledge-graph/*',
        health: '/api/health',
      },
    },
    timestamp: new Date().toISOString(),
  });
});

// Mount route modules
router.use('/auth', authRoutes);
router.use('/mcp', mcpRoutes);
router.use('/external-mcp', externalMcpRoutes);
router.use('/ai', aiRoutes);
router.use('/sessions', sessionRoutes);
router.use('/streaming', streamingRoutes);
router.use('/conversation', conversationRoutes);
router.use('/user', userPreferencesRoutes);
router.use('/memory', memoryRoutes);
router.use('/briefing', briefingRoutes);
router.use('/email', emailRoutes);
router.use('/meeting', meetingRoutes);
router.use('/knowledge-graph', knowledgeGraphRoutes);

export default router;