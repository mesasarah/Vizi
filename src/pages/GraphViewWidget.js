import React, { useState, useEffect, useRef } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import neo4j from 'neo4j-driver';
import * as THREE from 'three';

// Mock semanticBus since it's causing a build error.  In a real application,
// you'd need to make sure this module is correctly set up.
const semanticBus = {
  on: (event, handler) => {
    // In a real implementation, this would register an event handler.
    // For this mock, we'll just store it.
    if (!semanticBus.handlers) {
      semanticBus.handlers = {};
    }
    semanticBus.handlers[event] = handler;
  },
  all: {
    clear: () => {
      semanticBus.handlers = {};
    },
  },
  emit: (event, data) => {
     if (semanticBus.handlers && semanticBus.handlers[event]) {
        semanticBus.handlers[event](data);
     }
  }
};


const NEO4J_URI = "bolt://localhost:3000";
const NEO4J_USER = "Vizi";
const NEO4J_PASSWORD = "tcs@1234";

const cypherQuery = `
  MATCH (n)-[r]-(m)
  RETURN n, r, m
`;

const fetchData = async () => {
  const driver = neo4j.driver(NEO4J_URI, neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD));
  const session = driver.session();

  try {
    const result = await session.run(cypherQuery);

    const rawData = result.records.map(record => ({
      source: record.get('n'),
      target: record.get('m'),
      rel: record.get('r'),
    }));

    return transformNeo4jData(rawData);
  } catch (err) {
    console.error("Neo4j Fetch Error:", err);
    return { nodes: [], links: [] };
  } finally {
    await session.close();
    await driver.close();
  }
};

const transformNeo4jData = (neo4jData) => {
  const nodeMap = new Map();
  const links = [];

  neo4jData.forEach(({ source, target, rel }) => {
    const sourceId = source.identity.toString();
    const targetId = target.identity.toString();

    const getNodeColor = (labels, properties) => {
        if (!labels || labels.length === 0) return '#cccccc';
        if (labels.includes('Entity')) return '#ef5350';
        if (labels.includes('IfcBuildingStorey')) return '#ab47bc';
        if (labels.includes('IfcSpace')) return '#4caf50';
        if (labels.includes('IfcMember')) return '#ff7043';
        if (labels.includes('IfcBeam')) return '#29b6f6';
        if (labels.includes('IfcRailing')) return '#f9a8d4';
        if (labels.includes('IfcSlab')) return '#a1887f';
        if (labels.includes('IfcWallStandardCase')) return '#607d8b';
        if (labels.includes('IfcWindow')) return '#81c784';
        if (labels.includes('IfcAnnotation')) return '#ffb74d';
        if (labels.includes('IfcProject')) return '#42a5f5';
        if (labels.includes('IfcSite')) return '#9ccc65';
        if (labels.includes('IfcBuilding')) return '#7986cb';
        if (labels.includes('IfcDoor')) return '#f06292';
        if (labels.includes('IfcStair')) return '#ba68c8';
        return '#cccccc';
    };

    if (!nodeMap.has(sourceId)) {
      nodeMap.set(sourceId, {
        id: sourceId,
        label: source.labels?.[0] || 'Entity',
        caption: source.properties.name || source.properties.id || 'Unnamed',
        color: getNodeColor(source.labels, source.properties),
        size: source.labels?.[0] === 'Cluster' ? 20 : 8,
      });
    }

    if (!nodeMap.has(targetId)) {
      nodeMap.set(targetId, {
        id: targetId,
        label: target.labels?.[0] || 'Entity',
        caption: target.properties.name || target.properties.id || 'Unnamed',
        color: getNodeColor(target.labels, target.properties),
        size: target.labels?.[0] === 'Cluster' ? 20 : 8,
      });
    }

    links.push({
      source: sourceId,
      target: targetId,
      type: rel.type || 'RELATED',
      color: 'rgba(150, 150, 150, 0.3)',
    });
  });

  return {
    nodes: Array.from(nodeMap.values()),
    links,
  };
};

const GraphViewWidget = () => {
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const originalGraphData = useRef(null);
  const graphRef = useRef();

  useEffect(() => {
    const load = async () => {
      const data = await fetchData();
      setGraphData(data);
      originalGraphData.current = data;
    };
    load();

    semanticBus.on('query', ({ segmentationLabel, semanticLabel }) => {
      if (!originalGraphData.current) return;

      const filteredNodes = originalGraphData.current.nodes.filter(
        n =>
          (!segmentationLabel || n.label?.toLowerCase().includes(segmentationLabel.toLowerCase())) &&
          (!semanticLabel || n.caption?.toLowerCase().includes(semanticLabel.toLowerCase()))
      );

      const filteredNodeIds = new Set(filteredNodes.map(n => n.id));
      const filteredLinks = originalGraphData.current.links.filter(
        l => filteredNodeIds.has(l.source) && filteredNodeIds.has(l.target)
      );

      setGraphData({ nodes: filteredNodes, links: filteredLinks });
    });

    return () => semanticBus.all.clear();
  }, []);

  const handleNodeClick = (node) => {
    if (graphRef.current) {
      const { x, y, z } = node;
      graphRef.current.cameraPosition(
        { x: x * 1.2, y: y * 1.2, z: z * 1.2 },
        { duration: 800 }
      );
    }
  };

  return (
    <div style={{ flex: 1 }}>
      <ForceGraph3D
        ref={graphRef}
        graphData={graphData}
        backgroundColor="#0c1018"
        nodeLabel={node => `${node.label}: ${node.caption}`}
        linkLabel={link => link.type}
        nodeColor={node => node.color}
        nodeOpacity={0.9}
        nodeResolution={32}
        linkCurvature={0.2}
        linkWidth={1.5}
        linkColor={link => link.color}
        linkOpacity={0.7}
        showNavInfo={false}
        onNodeClick={handleNodeClick}
        nodeThreeObject={node => {
            const geometry = new THREE.SphereGeometry(node.size || 8, 32, 32);
            const material = new THREE.MeshLambertMaterial({ color: node.color, transparent: true, opacity: 0.9 });
            const mesh = new THREE.Mesh(geometry, material);
            return mesh;
        }}
        linkDirectionalArrowLength={5}
        linkDirectionalArrowRelPosition={0.5}
        linkDirectionalArrowColor={link => link.color}
        enableNodeClustering
        nodeClusterLabelAccessor="label"
        lineOpacity={0.7}
        // Add this to fix right-click drag
        controlType="orbit"
      />
    </div>
  );
};

export default GraphViewWidget;
