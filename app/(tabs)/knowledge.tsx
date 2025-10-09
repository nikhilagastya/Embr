import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  TextInput,
  Dimensions,
  Animated,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { knowledgeGraphService } from '@/services/knowledgeGraphService';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Text as SvgText, Defs, RadialGradient, Stop, G } from 'react-native-svg';
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide } from 'd3-force';

type ViewMode = 'graph' | 'facts' | 'entities' | 'timeline';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const GRAPH_WIDTH = SCREEN_WIDTH - 32;
const GRAPH_HEIGHT = 500;

export default function KnowledgeGraphScreen() {
  const { session } = useAuth();
  const [viewMode, setViewMode] = useState<ViewMode>('graph');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Data states
  const [facts, setFacts] = useState<any[]>([]);
  const [entities, setEntities] = useState<any[]>([]);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [searchResults, setSearchResults] = useState<any>(null);
  const [relationships, setRelationships] = useState<any>(null);

  // Graph visualization states
  const [nodes, setNodes] = useState<any[]>([]);
  const [edges, setEdges] = useState<any[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    if (!session?.access_token) return;

    setLoading(true);
    try {
      const [factsData, entitiesData, timelineData, relationshipsData] = await Promise.all([
        knowledgeGraphService.getFacts(session.access_token, undefined, 50),
        knowledgeGraphService.getEntities(session.access_token, undefined, 50),
        knowledgeGraphService.getTimeline(session.access_token, 30),
        knowledgeGraphService.getRelationships(session.access_token),
      ]);

      console.log('📊 Knowledge Graph Data Loaded:');
      console.log('  Facts:', factsData.facts?.length || 0);
      console.log('  Entities:', entitiesData.entities?.length || 0);
      console.log('  Timeline:', timelineData.timeline?.length || 0);
      console.log('  Sample fact:', factsData.facts?.[0]);
      console.log('  Sample entity:', entitiesData.entities?.[0]);

      setFacts(factsData.facts || []);
      setEntities(entitiesData.entities || []);
      setTimeline(timelineData.timeline || []);
      setRelationships(relationshipsData);

      // Build graph visualization
      buildGraphVisualization(entitiesData.entities || [], factsData.facts || []);
    } catch (error) {
      console.error('❌ Error loading knowledge graph:', error);
    } finally {
      setLoading(false);
    }
  };

  const buildGraphVisualization = (entities: any[], facts: any[]) => {
    if (entities.length === 0) {
      setNodes([]);
      setEdges([]);
      return;
    }

    // Create nodes from entities (limit to 25 for better visualization)
    const graphNodes = entities.slice(0, 25).map((entity, index) => ({
      id: entity.id || `entity-${index}`,
      name: entity.entity_name || entity.name || 'Unknown',
      type: entity.entity_type || 'generic',
      size: Math.min(30, 15 + (entity.mention_count || 1) * 2),
      x: GRAPH_WIDTH / 2 + (Math.random() - 0.5) * 100,
      y: GRAPH_HEIGHT / 2 + (Math.random() - 0.5) * 100,
    }));

    // Create edges from facts that mention multiple entities
    const graphEdges: any[] = [];
    const edgeSet = new Set<string>();

    facts.slice(0, 30).forEach((fact) => {
      const factText = (fact.value || fact.fact_text || '').toLowerCase();
      const relatedNodes = graphNodes.filter((node) =>
        factText.includes(node.name.toLowerCase())
      );

      // Connect all pairs of entities mentioned in the same fact
      for (let i = 0; i < relatedNodes.length; i++) {
        for (let j = i + 1; j < relatedNodes.length; j++) {
          const edgeKey = [relatedNodes[i].id, relatedNodes[j].id].sort().join('-');
          if (!edgeSet.has(edgeKey)) {
            edgeSet.add(edgeKey);
            graphEdges.push({
              source: relatedNodes[i].id,
              target: relatedNodes[j].id,
              category: fact.category || 'general',
            });
          }
        }
      }
    });

    // If no edges from facts, create edges based on entity types
    if (graphEdges.length === 0 && graphNodes.length > 1) {
      for (let i = 0; i < Math.min(graphNodes.length - 1, 5); i++) {
        graphEdges.push({
          source: graphNodes[i].id,
          target: graphNodes[i + 1].id,
          category: 'inferred',
        });
      }
    }

    // Apply force-directed layout
    const simulation = forceSimulation(graphNodes as any)
      .force('link', forceLink(graphEdges).id((d: any) => d.id).distance(80))
      .force('charge', forceManyBody().strength(-300))
      .force('center', forceCenter(GRAPH_WIDTH / 2, GRAPH_HEIGHT / 2))
      .force('collision', forceCollide().radius((d: any) => d.size + 10))
      .stop();

    // Run simulation
    for (let i = 0; i < 300; i++) {
      simulation.tick();
    }

    // Ensure nodes stay within bounds
    graphNodes.forEach((node: any) => {
      node.x = Math.max(40, Math.min(GRAPH_WIDTH - 40, node.x));
      node.y = Math.max(40, Math.min(GRAPH_HEIGHT - 40, node.y));
    });

    setNodes(graphNodes);
    setEdges(graphEdges);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleSearch = async () => {
    if (!session?.access_token || !searchQuery.trim()) return;

    setLoading(true);
    try {
      const results = await knowledgeGraphService.search(session.access_token, searchQuery);
      setSearchResults(results);
      setViewMode('facts');
    } catch (error) {
      console.error('Error searching:', error);
    } finally {
      setLoading(false);
    }
  };

  const getNodeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'person':
        return '#00D4FF'; // Bright cyan
      case 'place':
        return '#00FF88'; // Bright green
      case 'thing':
        return '#FF6B35'; // Bright orange
      case 'concept':
        return '#A78BFA'; // Bright purple
      case 'organization':
        return '#FFD60A'; // Bright yellow
      default:
        return '#64748B'; // Slate gray
    }
  };

  const getNodeGlow = (type: string) => {
    switch (type.toLowerCase()) {
      case 'person':
        return 'rgba(0, 212, 255, 0.3)';
      case 'place':
        return 'rgba(0, 255, 136, 0.3)';
      case 'thing':
        return 'rgba(255, 107, 53, 0.3)';
      case 'concept':
        return 'rgba(167, 139, 250, 0.3)';
      case 'organization':
        return 'rgba(255, 214, 10, 0.3)';
      default:
        return 'rgba(100, 116, 139, 0.3)';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category?.toLowerCase()) {
      case 'preference':
        return 'heart';
      case 'work':
        return 'briefcase';
      case 'personal':
        return 'person';
      case 'habit':
        return 'repeat';
      case 'goal':
        return 'flag';
      default:
        return 'information-circle';
    }
  };

  if (loading && facts.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading your knowledge graph...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Knowledge Graph</Text>
        <TouchableOpacity onPress={onRefresh}>
          <Ionicons name="refresh" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#8E8E93" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search facts and entities..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#8E8E93" />
          </TouchableOpacity>
        )}
      </View>

      {/* View Mode Tabs */}
      <View style={styles.viewModeTabs}>
        <TouchableOpacity
          style={[styles.viewModeTab, viewMode === 'graph' && styles.viewModeTabActive]}
          onPress={() => setViewMode('graph')}
        >
          <Ionicons
            name="git-network-outline"
            size={20}
            color={viewMode === 'graph' ? '#007AFF' : '#8E8E93'}
          />
          <Text
            style={[styles.viewModeText, viewMode === 'graph' && styles.viewModeTextActive]}
          >
            Graph
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.viewModeTab, viewMode === 'facts' && styles.viewModeTabActive]}
          onPress={() => setViewMode('facts')}
        >
          <Ionicons
            name="list-outline"
            size={20}
            color={viewMode === 'facts' ? '#007AFF' : '#8E8E93'}
          />
          <Text
            style={[styles.viewModeText, viewMode === 'facts' && styles.viewModeTextActive]}
          >
            Facts ({facts.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.viewModeTab, viewMode === 'entities' && styles.viewModeTabActive]}
          onPress={() => setViewMode('entities')}
        >
          <Ionicons
            name="cube-outline"
            size={20}
            color={viewMode === 'entities' ? '#007AFF' : '#8E8E93'}
          />
          <Text
            style={[styles.viewModeText, viewMode === 'entities' && styles.viewModeTextActive]}
          >
            Entities ({entities.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.viewModeTab, viewMode === 'timeline' && styles.viewModeTabActive]}
          onPress={() => setViewMode('timeline')}
        >
          <Ionicons
            name="time-outline"
            size={20}
            color={viewMode === 'timeline' ? '#007AFF' : '#8E8E93'}
          />
          <Text
            style={[styles.viewModeText, viewMode === 'timeline' && styles.viewModeTextActive]}
          >
            Timeline
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Graph View */}
        {viewMode === 'graph' && (
          <View style={styles.graphContainer}>
            <View style={styles.graphLegend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#00D4FF' }]} />
                <Text style={styles.legendText}>Person</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#00FF88' }]} />
                <Text style={styles.legendText}>Place</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#FF6B35' }]} />
                <Text style={styles.legendText}>Thing</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#A78BFA' }]} />
                <Text style={styles.legendText}>Concept</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#FFD60A' }]} />
                <Text style={styles.legendText}>Org</Text>
              </View>
            </View>

            <View style={styles.graphWrapper}>
              <Svg width={GRAPH_WIDTH} height={GRAPH_HEIGHT} style={styles.svg}>
                <Defs>
                  {nodes.map((node) => (
                    <RadialGradient
                      key={`gradient-${node.id}`}
                      id={`grad-${node.id}`}
                      cx="50%"
                      cy="50%"
                    >
                      <Stop offset="0%" stopColor={getNodeColor(node.type)} stopOpacity="1" />
                      <Stop offset="100%" stopColor={getNodeColor(node.type)} stopOpacity="0.6" />
                    </RadialGradient>
                  ))}
                </Defs>

                <G>
                  {/* Draw edges with gradient */}
                  {edges.map((edge, index) => {
                    const fromNode = nodes.find((n) => n.id === edge.source || n.id === edge.source.id);
                    const toNode = nodes.find((n) => n.id === edge.target || n.id === edge.target.id);
                    if (!fromNode || !toNode) return null;

                    return (
                      <Line
                        key={`edge-${index}`}
                        x1={fromNode.x}
                        y1={fromNode.y}
                        x2={toNode.x}
                        y2={toNode.y}
                        stroke="rgba(255, 255, 255, 0.1)"
                        strokeWidth="1.5"
                      />
                    );
                  })}

                  {/* Draw nodes with glow effect */}
                  {nodes.map((node) => (
                    <G key={`node-${node.id}`}>
                      {/* Outer glow */}
                      <Circle
                        cx={node.x}
                        cy={node.y}
                        r={node.size + 8}
                        fill={getNodeGlow(node.type)}
                        opacity="0.4"
                      />
                      {/* Middle glow */}
                      <Circle
                        cx={node.x}
                        cy={node.y}
                        r={node.size + 4}
                        fill={getNodeGlow(node.type)}
                        opacity="0.6"
                      />
                      {/* Main node with gradient */}
                      <Circle
                        cx={node.x}
                        cy={node.y}
                        r={node.size}
                        fill={`url(#grad-${node.id})`}
                      />
                      {/* Inner highlight */}
                      <Circle
                        cx={node.x - node.size / 4}
                        cy={node.y - node.size / 4}
                        r={node.size / 3}
                        fill="rgba(255, 255, 255, 0.3)"
                      />
                      {/* Label */}
                      <SvgText
                        x={node.x}
                        y={node.y + node.size + 16}
                        fontSize="11"
                        fill="#E5E7EB"
                        textAnchor="middle"
                        fontWeight="600"
                      >
                        {node.name.length > 10 ? node.name.substring(0, 10) + '...' : node.name}
                      </SvgText>
                    </G>
                  ))}
                </G>
              </Svg>
            </View>

            <View style={styles.graphStats}>
              <View style={styles.statCard}>
                <Ionicons name="cube" size={20} color="#00D4FF" />
                <Text style={styles.statValue}>{nodes.length}</Text>
                <Text style={styles.statLabel}>Nodes</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="git-network" size={20} color="#00FF88" />
                <Text style={styles.statValue}>{edges.length}</Text>
                <Text style={styles.statLabel}>Edges</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="library" size={20} color="#A78BFA" />
                <Text style={styles.statValue}>{facts.length}</Text>
                <Text style={styles.statLabel}>Facts</Text>
              </View>
            </View>
          </View>
        )}

        {/* Facts View */}
        {viewMode === 'facts' && (
          <View style={styles.listContainer}>
            {(searchResults ? searchResults.results.facts : facts).map((fact: any, index: number) => (
              <View key={index} style={styles.factCard}>
                <View style={styles.factHeader}>
                  <Ionicons
                    name={getCategoryIcon(fact.category)}
                    size={20}
                    color="#007AFF"
                  />
                  <Text style={styles.factCategory}>{fact.category || 'General'}</Text>
                </View>
                <Text style={styles.factText}>
                  {fact.key && fact.value ? `${fact.key}: ${fact.value}` : fact.value || fact.fact_text || fact.text}
                </Text>
                {(fact.last_updated_at || fact.created_at) && (
                  <Text style={styles.factDate}>
                    {new Date(fact.last_updated_at || fact.created_at).toLocaleDateString()}
                  </Text>
                )}
              </View>
            ))}

            {facts.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name="library-outline" size={64} color="#ccc" />
                <Text style={styles.emptyText}>No facts yet</Text>
                <Text style={styles.emptySubtext}>
                  Chat with the AI to build your knowledge graph
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Entities View */}
        {viewMode === 'entities' && (
          <View style={styles.listContainer}>
            <View style={styles.entityGrid}>
              {entities.map((entity: any, index: number) => {
                const entityName = entity.entity_name || entity.name || 'Unknown';
                const entityType = entity.entity_type || 'generic';
                return (
                  <View key={index} style={styles.entityCard}>
                    <View
                      style={[
                        styles.entityIcon,
                        { backgroundColor: getNodeColor(entityType) },
                      ]}
                    >
                      <Text style={styles.entityIconText}>
                        {entityName[0].toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.entityName} numberOfLines={2}>
                      {entityName}
                    </Text>
                    <Text style={styles.entityType}>
                      {entityType}
                    </Text>
                    {entity.mention_count && (
                      <Text style={styles.mentionCount}>
                        Mentioned {entity.mention_count}x
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>

            {entities.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name="cube-outline" size={64} color="#ccc" />
                <Text style={styles.emptyText}>No entities yet</Text>
              </View>
            )}
          </View>
        )}

        {/* Timeline View */}
        {viewMode === 'timeline' && (
          <View style={styles.timelineContainer}>
            {timeline.map((item: any, index: number) => (
              <View key={index} style={styles.timelineItem}>
                <View style={styles.timelineDot} />
                <View style={styles.timelineContent}>
                  <Text style={styles.timelineDate}>
                    {new Date(item.date || item.created_at).toLocaleDateString()}
                  </Text>
                  {item.type === 'fact' && (
                    <View style={styles.timelineFactCard}>
                      <Ionicons name="information-circle" size={16} color="#007AFF" />
                      <Text style={styles.timelineText}>
                        {item.key && item.value ? `${item.key}: ${item.value}` : item.value || ''}
                      </Text>
                    </View>
                  )}
                  {item.type === 'entity' && (
                    <View style={styles.timelineEntityCard}>
                      <Ionicons name="cube" size={16} color="#34C759" />
                      <Text style={styles.timelineText}>
                        {item.name} ({item.entityType})
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            ))}

            {timeline.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name="time-outline" size={64} color="#ccc" />
                <Text style={styles.emptyText}>No timeline data</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A', // Dark slate
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#0F172A',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#94A3B8',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#1E293B',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F1F5F9',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  searchIcon: {
    marginRight: 8,
    color: '#64748B',
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: '#F1F5F9',
  },
  viewModeTabs: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  viewModeTab: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  viewModeTabActive: {
    borderBottomColor: '#00D4FF',
  },
  viewModeText: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  viewModeTextActive: {
    color: '#00D4FF',
  },
  scrollView: {
    flex: 1,
  },
  graphContainer: {
    padding: 16,
  },
  graphLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    marginBottom: 16,
    backgroundColor: '#1E293B',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 8,
    marginVertical: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  graphWrapper: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  svg: {
    backgroundColor: '#0F172A',
  },
  graphStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
    gap: 8,
  },
  statCard: {
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    flex: 1,
    borderWidth: 1,
    borderColor: '#334155',
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#F1F5F9',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
    fontWeight: '600',
  },
  listContainer: {
    padding: 16,
  },
  factCard: {
    backgroundColor: '#1E293B',
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#00D4FF',
    borderWidth: 1,
    borderColor: '#334155',
  },
  factHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  factCategory: {
    marginLeft: 8,
    fontSize: 12,
    fontWeight: '600',
    color: '#00D4FF',
    textTransform: 'capitalize',
  },
  factText: {
    fontSize: 15,
    color: '#E5E7EB',
    lineHeight: 22,
    marginBottom: 8,
  },
  factDate: {
    fontSize: 12,
    color: '#64748B',
  },
  entityGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  entityCard: {
    backgroundColor: '#1E293B',
    width: '48%',
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  entityIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  entityIconText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
  },
  entityName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F1F5F9',
    textAlign: 'center',
    marginBottom: 4,
  },
  entityType: {
    fontSize: 11,
    color: '#64748B',
    textTransform: 'capitalize',
  },
  mentionCount: {
    fontSize: 10,
    color: '#475569',
    marginTop: 4,
  },
  timelineContainer: {
    padding: 16,
  },
  timelineItem: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#00D4FF',
    marginTop: 6,
    marginRight: 12,
    shadowColor: '#00D4FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
  },
  timelineContent: {
    flex: 1,
  },
  timelineDate: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 8,
  },
  timelineFactCard: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    padding: 12,
    borderRadius: 8,
    marginBottom: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#00D4FF',
    borderWidth: 1,
    borderColor: '#334155',
  },
  timelineEntityCard: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#00FF88',
    borderWidth: 1,
    borderColor: '#334155',
  },
  timelineText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#E5E7EB',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
  },
  emptyText: {
    fontSize: 18,
    color: '#64748B',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#475569',
    marginTop: 8,
    textAlign: 'center',
  },
});
