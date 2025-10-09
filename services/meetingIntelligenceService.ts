/**
 * Meeting Intelligence Service
 * Frontend service for meeting preparation and action tracking
 */

const MCP_BASE_URL = process.env.EXPO_PUBLIC_MCP_BASE_URL || 'http://localhost:3000/api';

export interface MeetingBrief {
  meeting: {
    id: string;
    title: string;
    start: string;
    end: string;
    attendees: string[];
    description?: string;
  };
  context: {
    lastMeetings: any[];
    relatedEmails: any[];
    attendeeInfo: any[];
    sharedFacts: any[];
  };
  suggestions: string[];
  talkingPoints: string[];
  potentialIssues: string[];
  generatedAt: string;
}

export interface MeetingActionItem {
  task: string;
  assignedTo?: string;
  deadline?: string;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'in-progress' | 'completed';
  context: string;
  meetingId: string;
}

export interface MeetingSummary {
  meetingId: string;
  title: string;
  date: string;
  attendees: string[];
  keyPoints: string[];
  decisions: string[];
  actionItems: MeetingActionItem[];
  nextSteps: string[];
  sentiment: 'positive' | 'neutral' | 'concerning';
}

export const meetingIntelligenceService = {
  /**
   * Get pre-meeting brief
   */
  async getMeetingBrief(token: string, meetingId: string): Promise<MeetingBrief | null> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/meeting/brief/${meetingId}`, {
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

      console.error('Failed to get meeting brief:', result.error);
      return null;
    } catch (error) {
      console.error('Error fetching meeting brief:', error);
      return null;
    }
  },

  /**
   * Extract action items from meeting notes
   */
  async extractActionItems(
    token: string,
    meetingId: string,
    notes: string
  ): Promise<MeetingActionItem[]> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/meeting/extract-actions/${meetingId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ notes }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        return result.data.actionItems || [];
      }

      console.error('Failed to extract action items:', result.error);
      return [];
    } catch (error) {
      console.error('Error extracting action items:', error);
      return [];
    }
  },

  /**
   * Generate meeting summary
   */
  async getMeetingSummary(
    token: string,
    meetingId: string,
    notes: string
  ): Promise<MeetingSummary | null> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/meeting/summary/${meetingId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ notes }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        return result.data;
      }

      console.error('Failed to get meeting summary:', result.error);
      return null;
    } catch (error) {
      console.error('Error fetching meeting summary:', error);
      return null;
    }
  },

  /**
   * Get meeting history with specific attendee
   */
  async getMeetingHistory(token: string, attendeeEmail: string): Promise<any[]> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/meeting/history/${encodeURIComponent(attendeeEmail)}`, {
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
        return result.data.meetings || [];
      }

      console.error('Failed to get meeting history:', result.error);
      return [];
    } catch (error) {
      console.error('Error fetching meeting history:', error);
      return [];
    }
  },

  /**
   * Schedule automatic meeting prep
   */
  async scheduleMeetingPrep(token: string, minutesBefore: number = 30): Promise<boolean> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/meeting/schedule-prep`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ minutesBefore }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();

      if (result.success) {
        console.log('✅ Meeting prep scheduled:', result.data);
        return true;
      }

      console.error('Failed to schedule meeting prep:', result.error);
      return false;
    } catch (error) {
      console.error('Error scheduling meeting prep:', error);
      return false;
    }
  },

  /**
   * Trigger immediate meeting prep
   */
  async prepareNow(token: string, meetingId: string): Promise<boolean> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/meeting/prep-now/${meetingId}`, {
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
        console.log('✅ Meeting prep triggered:', result.data);
        return true;
      }

      console.error('Failed to trigger meeting prep:', result.error);
      return false;
    } catch (error) {
      console.error('Error triggering meeting prep:', error);
      return false;
    }
  },
};
