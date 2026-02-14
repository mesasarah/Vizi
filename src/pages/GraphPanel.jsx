// src/pages/GraphPanel.jsx
import React, { useState, useEffect } from 'react';
import neo4j from 'neo4j-driver';
import * as d3 from 'd3';
import './GraphPanel.css';

function GraphPanel() {
  const [file, setFile] = useState(null);
  const [graphData, setGraphData] = useState(null);

  const handleFileChange = (event) => {
    setFile(event.target.files[0]);
  };

  const handleUpload = async () => {
    if (!file) {
      alert('Please select a file to upload.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target.result;
      const jsonData = JSON.parse(text);
      await sendDataToNeo4j(jsonData);
      await fetchGraphData();
    };
    reader.readAsText(file);
  };

  const sendDataToNeo4j = async (data) => {
    const driver = neo4j.driver(
      'bolt://localhost:7687', // ⚠️ Replace with your Neo4j URI
      neo4j.auth.basic('neo4j', 'password') // ⚠️ Replace with your credentials
    );
    const session = driver.session();

    try {
      for (const node of data.nodes) {
        await session.run(
          'MERGE (n:Node {id: $id, label: $label})',
          { id: node.id, label: node.label }
        );
      }

      for (const link of data.links) {
        await session.run(
          'MATCH (a:Node {id: $source}), (b:Node {id: $target}) ' +
          'MERGE (a)-[:RELATION]->(b)',
          { source: link.source, target: link.target }
        );
      }
    } catch (error) {
      console.error('Error writing to Neo4j:', error);
    } finally {
      await session.close();
      await driver.close();
    }
  };

  const fetchGraphData = async () => {
    const driver = neo4j.driver(
      'bolt://localhost:7687', // ⚠️ Replace with your Neo4j URI
      neo4j.auth.basic('neo4j', 'password') // ⚠️ Replace with your credentials
    );
    const session = driver.session();

    try {
      const result = await session.run('MATCH (n)-[r]->(m) RETURN n, r, m');

      const nodes = [];
      const links = [];
      const nodeMap = new Map();

      result.records.forEach((record) => {
        const source = record.get('n').properties;
        const target = record.get('m').properties;
        const relationship = record.get('r');

        if (!nodeMap.has(source.id)) {
          nodeMap.set(source.id, { id: source.id, label: source.label });
          nodes.push(nodeMap.get(source.id));
        }

        if (!nodeMap.has(target.id)) {
          nodeMap.set(target.id, { id: target.id, label: target.label });
          nodes.push(nodeMap.get(target.id));
        }

        links.push({
          source: source.id,
          target: target.id,
          type: relationship.type,
        });
      });

      setGraphData({ nodes, links });
    } catch (error) {
      console.error('Error fetching data from Neo4j:', error);
    } finally {
      await session.close();
      await driver.close();
    }
  };

  useEffect(() => {
    if (graphData) {
      renderGraph();
    }
  }, [graphData]);

  const renderGraph = () => {
    const width = 800;
    const height = 600;

    d3.select('#graph').selectAll('*').remove();

    const svg = d3.select('#graph')
      .attr('width', width)
      .attr('height', height);

    const simulation = d3.forceSimulation(graphData.nodes)
      .force('link', d3.forceLink(graphData.links).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300))
      .force('center', d3.forceCenter(width / 2, height / 2));

    const link = svg.append('g')
      .selectAll('line')
      .data(graphData.links)
      .enter().append('line')
      .attr('stroke-width', 2)
      .attr('stroke', '#aaa');

    const node = svg.append('g')
      .selectAll('circle')
      .data(graphData.nodes)
      .enter().append('circle')
      .attr('r', 10)
      .attr('fill', '#7c3aed')
      .call(d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended));

    node.append('title')
      .text(d => d.label);

    simulation.on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y);

      node
        .attr('cx', d => d.x)
        .attr('cy', d => d.y);
    });

    function dragstarted(event, d) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event, d) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event, d) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }
  };

  return (
    <div className="graph-panel-container">
      <h2>📊 Knowledge Graph Viewer</h2>
      <input type="file" accept=".json" onChange={handleFileChange} />
      <button onClick={handleUpload}>Upload & Render Graph</button>
      <svg id="graph" className="graph-canvas"></svg>
    </div>
  );
}

export default GraphPanel;
