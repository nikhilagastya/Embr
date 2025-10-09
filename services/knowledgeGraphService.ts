/**
 * Knowledge Graph Service
 * Frontend service for accessing personal knowledge graph
 */

const MCP_BASE_URL = process.env.EXPO_PUBLIC_MCP_BASE_URL || 'http://localhost:3000/api';

export const knowledgeGraphService = {
  /**
   * Get all facts
   */
  async getFacts(
    token: string,
    category?: string,
    limit?: number
  ): Promise<{
    facts: any[];
    count: number;
    groupedByCategory: Record<string, any[]>;
    categories: string[];
  }> {
    try {
      const queryParams = new URLSearchParams();
      if (category) queryParams.append('category', category);
      if (limit) queryParams.append('limit', limit.toString());

      const response = await fetch(`${MCP_BASE_URL}/knowledge-graph/facts?${queryParams}`, {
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

      console.error('Failed to get facts:', result.error);
      return { facts: [], count: 0, groupedByCategory: {}, categories: [] };
    } catch (error) {
      console.error('Error fetching facts:', error);
      return { facts: [], count: 0, groupedByCategory: {}, categories: [] };
    }
  },

  /**
   * Get all entities
   */
  async getEntities(
    token: string,
    type?: string,
    limit?: number
  ): Promise<{
    entities: any[];
    count: number;
    groupedByType: Record<string, any[]>;
    types: string[];
    connections: any[];
  }> {
    try {
      const queryParams = new URLSearchParams();
      if (type) queryParams.append('type', type);
      if (limit) queryParams.append('limit', limit.toString());

      const response = await fetch(`${MCP_BASE_URL}/knowledge-graph/entities?${queryParams}`, {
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

      console.error('Failed to get entities:', result.error);
      return { entities: [], count: 0, groupedByType: {}, types: [], connections: [] };
    } catch (error) {
      console.error('Error fetching entities:', error);
      return { entities: [], count: 0, groupedByType: {}, types: [], connections: [] };
    }
  },

  /**
   * Get timeline view
   */
  async getTimeline(token: string, days: number = 30): Promise<{
    timeline: any[];
    count: number;
    groupedByDate: Record<string, any[]>;
    dateRange: {
      start: string;
      end: string;
      days: number;
    };
  }> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/knowledge-graph/timeline?days=${days}`, {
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

      console.error('Failed to get timeline:', result.error);
      return { timeline: [], count: 0, groupedByDate: {}, dateRange: { start: '', end: '', days: 0 } };
    } catch (error) {
      console.error('Error fetching timeline:', error);
      return { timeline: [], count: 0, groupedByDate: {}, dateRange: { start: '', end: '', days: 0 } };
    }
  },

  /**
   * Get relationships
   */
  async getRelationships(token: string): Promise<{
    relationships: any[];
    entityPairs: any[];
    stats: {
      totalFacts: number;
      totalEntities: number;
      factEntityRelationships: number;
      entityEntityRelationships: number;
    };
  }> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/knowledge-graph/relationships`, {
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

      console.error('Failed to get relationships:', result.error);
      return {
        relationships: [],
        entityPairs: [],
        stats: { totalFacts: 0, totalEntities: 0, factEntityRelationships: 0, entityEntityRelationships: 0 }
      };
    } catch (error) {
      console.error('Error fetching relationships:', error);
      return {
        relationships: [],
        entityPairs: [],
        stats: { totalFacts: 0, totalEntities: 0, factEntityRelationships: 0, entityEntityRelationships: 0 }
      };
    }
  },

  /**
   * Search knowledge graph
   */
  async search(token: string, query: string): Promise<{
    query: string;
    results: {
      facts: any[];
      entities: any[];
    };
    count: {
      facts: number;
      entities: number;
      total: number;
    };
  }> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/knowledge-graph/search?q=${encodeURIComponent(query)}`, {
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

      console.error('Failed to search knowledge graph:', result.error);
      return {
        query,
        results: { facts: [], entities: [] },
        count: { facts: 0, entities: 0, total: 0 }
      };
    } catch (error) {
      console.error('Error searching knowledge graph:', error);
      return {
        query,
        results: { facts: [], entities: [] },
        count: { facts: 0, entities: 0, total: 0 }
      };
    }
  },

  /**
   * Export knowledge graph
   */
  async export(token: string, format: 'json' | 'csv' = 'json'): Promise<any> {
    try {
      const response = await fetch(`${MCP_BASE_URL}/knowledge-graph/export?format=${format}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      if (format === 'csv') {
        return await response.text();
      }

      const result = await response.json();

      if (result.success) {
        return result.data;
      }

      console.error('Failed to export knowledge graph:', result.error);
      return null;
    } catch (error) {
      console.error('Error exporting knowledge graph:', error);
      return null;
    }
  },
};
