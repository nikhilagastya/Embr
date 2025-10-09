/**
 * Email Triage Service
 * Frontend service for smart email categorization and management
 */

const MCP_BASE_URL = process.env.EXPO_PUBLIC_MCP_BASE_URL || 'http://localhost:3000/api';

export interface EmailCategory {
  category: 'urgent' | 'important' | 'fyi' | 'spam' | 'promotional';
  priority: 'high' | 'medium' | 'low';
  reasoning: string;
  suggestedAction: 'respond-today' | 'respond-this-week' | 'read-later' | 'archive' | 'delete';
  estimatedReadTime: number;
  requiresAction: boolean;
}

export interface EmailReplySuggestion {
  style: 'formal' | 'casual' | 'brief' | 'detailed';
  subject: string;
  body: string;
  reasoning: string;
  confidence: number;
}

export interface ActionItem {
  task: string;
  deadline?: string;
  priority: 'high' | 'medium' | 'low';
  category: string;
  context: string;
}

export const emailTriageService = {
  /**
   * Categorize a single email
   */
  async categorizeEmail(token: string, emailId: string): Promise<EmailCategory | null> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/email/categorize/${emailId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        return result.data;
      }

      console.error('Failed to categorize email:', result.error);
      return null;
    } catch (error) {
      console.error('Error categorizing email:', error);
      return null;
    }
  },

  /**
   * Get smart reply suggestions for an email
   */
  async getSuggestedReplies(
    token: string,
    emailId: string,
    styles?: Array<'formal' | 'casual' | 'brief' | 'detailed'>
  ): Promise<EmailReplySuggestion[]> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/email/suggest-reply/${emailId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ styles }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        return result.data.suggestions || [];
      }

      console.error('Failed to get reply suggestions:', result.error);
      return [];
    } catch (error) {
      console.error('Error getting reply suggestions:', error);
      return [];
    }
  },

  /**
   * Extract action items from an email
   */
  async extractTasks(token: string, emailId: string): Promise<ActionItem[]> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/email/extract-tasks/${emailId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        return result.data.actionItems || [];
      }

      console.error('Failed to extract tasks:', result.error);
      return [];
    } catch (error) {
      console.error('Error extracting tasks:', error);
      return [];
    }
  },

  /**
   * Triage entire inbox
   */
  async triageInbox(token: string): Promise<{
    urgent: any[];
    important: any[];
    fyi: any[];
    spam: any[];
  }> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/email/triage`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        return result.data.emails || { urgent: [], important: [], fyi: [], spam: [] };
      }

      console.error('Failed to triage inbox:', result.error);
      return { urgent: [], important: [], fyi: [], spam: [] };
    } catch (error) {
      console.error('Error triaging inbox:', error);
      return { urgent: [], important: [], fyi: [], spam: [] };
    }
  },

  /**
   * Schedule automatic email processing
   */
  async scheduleEmailProcessing(token: string, intervalHours: number): Promise<boolean> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/email/schedule-processing`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ interval: intervalHours }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        console.log('✅ Email processing scheduled:', result.data);
        return true;
      }

      console.error('Failed to schedule email processing:', result.error);
      return false;
    } catch (error) {
      console.error('Error scheduling email processing:', error);
      return false;
    }
  },

  /**
   * Trigger immediate email triage
   */
  async processNow(token: string): Promise<{
    urgent: number;
    important: number;
    fyi: number;
    spam: number;
  } | null> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/email/process-now`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        return result.data.summary || null;
      }

      console.error('Failed to process emails:', result.error);
      return null;
    } catch (error) {
      console.error('Error processing emails:', error);
      return null;
    }
  },
};
