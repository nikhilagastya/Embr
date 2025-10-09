/**
 * Briefing Service
 * Frontend service to interact with backend briefing APIs
 */

const MCP_BASE_URL = process.env.EXPO_PUBLIC_MCP_BASE_URL || 'http://localhost:3000/api';

export interface BriefingData {
  greeting: string;
  summary: string;
  calendar: {
    total: number;
    upcoming: any[];
    conflicts?: string[];
  };
  emails: {
    unread: number;
    important: any[];
    needsAction: any[];
  };
  reminders: string[];
  insights: string[];
  suggestions: string[];
  continueConversation?: {
    summary: string;
    lastTopics: string[];
  };
  generatedAt: string;
}

export const briefingService = {
  /**
   * Get morning briefing
   */
  async getMorningBriefing(token: string): Promise<BriefingData | null> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/briefing/morning`, {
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
        return result.data;
      }

      console.error('Failed to get morning briefing:', result.error);
      return null;
    } catch (error) {
      console.error('Error fetching morning briefing:', error);
      return null;
    }
  },

  /**
   * Get evening briefing
   */
  async getEveningBriefing(token: string): Promise<BriefingData | null> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/briefing/evening`, {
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
        return result.data;
      }

      console.error('Failed to get evening briefing:', result.error);
      return null;
    } catch (error) {
      console.error('Error fetching evening briefing:', error);
      return null;
    }
  },

  /**
   * Get weekly briefing
   */
  async getWeeklyBriefing(token: string): Promise<BriefingData | null> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/briefing/weekly`, {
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
        return result.data;
      }

      console.error('Failed to get weekly briefing:', result.error);
      return null;
    } catch (error) {
      console.error('Error fetching weekly briefing:', error);
      return null;
    }
  },

  /**
   * Schedule recurring briefing
   */
  async scheduleBriefing(
    token: string,
    type: 'morning' | 'evening' | 'weekly',
    time: string,
    timezone?: string
  ): Promise<boolean> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/briefing/schedule`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type, time, timezone }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        console.log('✅ Briefing scheduled:', result.data);
        return true;
      }

      console.error('Failed to schedule briefing:', result.error);
      return false;
    } catch (error) {
      console.error('Error scheduling briefing:', error);
      return false;
    }
  },

  /**
   * Trigger immediate briefing generation (for testing)
   */
  async triggerBriefing(
    token: string,
    type: 'morning' | 'evening' | 'weekly'
  ): Promise<boolean> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/briefing/trigger`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ type }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        console.log('✅ Briefing triggered:', result.data);
        return true;
      }

      console.error('Failed to trigger briefing:', result.error);
      return false;
    } catch (error) {
      console.error('Error triggering briefing:', error);
      return false;
    }
  },

  /**
   * Get briefing history
   */
  async getBriefingHistory(
    token: string,
    limit: number = 10,
    type?: 'morning' | 'evening' | 'weekly'
  ): Promise<any[]> {
    try {
      const queryParams = new URLSearchParams({ limit: limit.toString() });
      if (type) {
        queryParams.append('type', type);
      }

      const response = await fetch(`${MCP_BASE_URL}/briefing/history?${queryParams}`, {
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
        return result.data.briefings || [];
      }

      console.error('Failed to get briefing history:', result.error);
      return [];
    } catch (error) {
      console.error('Error fetching briefing history:', error);
      return [];
    }
  },
};
