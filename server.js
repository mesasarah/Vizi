// server.js
const express = require('express');
const fileUpload = require('express-fileupload');
const cors = require('cors');
const neo4j = require('neo4j-driver');
const fs = require('fs');

const app = express();
const PORT = 5000;

// Middleware
app.use(cors());
app.use(fileUpload());
app.use(express.json());

const NEO4J_URI = 'bolt://localhost:7687';
const NEO4J_USERNAME = 'neo4j';
const NEO4J_PASSWORD = 'vizi1515';

const driver = neo4j.driver(
  NEO4J_URI,
  neo4j.auth.basic(NEO4J_USERNAME, NEO4J_PASSWORD)
);

// Parse IFC
const parseIFCData = (text) => {
  const lines = text.split('\n');
  const entities = [];
  const relationships = [];

  const entityPattern = /#(\d+)\s*=\s*(IFC[A-Z0-9_]+)\((.*?)\);/;

  lines.forEach(line => {
    const match = line.match(entityPattern);
    if (match) {
      const [_, id, type, content] = match;
      const props = content.split(',').map(p => p.trim());
      const name = props.find(p => /^'.*'$/.test(p)) || `'${type}_${id}'`;
      entities.push({ id, type, name: name.replace(/'/g, ''), raw: content });

      props.forEach(p => {
        if (p.startsWith('#')) {
          relationships.push({ source: id, target: p.replace('#', '') });
        }
      });
    }
  });

  return { entities, relationships };
};

// Upload endpoint
app.post('/upload-ifc', async (req, res) => {
  try {
    if (!req.files || !req.files.file) {
      return res.status(400).send('No file uploaded');
    }

    const file = req.files.file;
    const content = file.data.toString('utf-8');
    const { entities, relationships } = parseIFCData(content);

    const session = driver.session();

    for (const ent of entities) {
      await session.run(
        `MERGE (n:${ent.type} {ifcId: $id}) SET n.name = $name, n.raw = $raw`,
        { id: ent.id, name: ent.name, raw: ent.raw }
      );
    }

    for (const rel of relationships) {
      await session.run(
        `MATCH (a {ifcId: $source}), (b {ifcId: $target})
         MERGE (a)-[:CONNECTS_TO]->(b)`,
        { source: rel.source, target: rel.target }
      );
    }

    await session.close();

    res.send({ success: true });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).send('Upload failed');
  }
});

// Graph fetch endpoint
app.get('/graph', async (req, res) => {
  const session = driver.session();

  try {
    const result = await session.run('MATCH (n)-[r]->(m) RETURN n, r, m LIMIT 500');
    const nodesMap = new Map();
    const links = [];

    result.records.forEach(record => {
      const n = record.get('n');
      const m = record.get('m');
      const r = record.get('r');

      const sourceId = n.identity.toString();
      const targetId = m.identity.toString();

      if (!nodesMap.has(sourceId)) {
        nodesMap.set(sourceId, {
          id: sourceId,
          label: n.labels[0],
          name: n.properties.name,
          raw: n.properties.raw,
          ifcId: n.properties.ifcId,
        });
      }

      if (!nodesMap.has(targetId)) {
        nodesMap.set(targetId, {
          id: targetId,
          label: m.labels[0],
          name: m.properties.name,
          raw: m.properties.raw,
          ifcId: m.properties.ifcId,
        });
      }

      links.push({
        source: sourceId,
        target: targetId,
        label: r.type,
      });
    });

    res.json({
      nodes: Array.from(nodesMap.values()),
      links,
    });
  } catch (error) {
    console.error('Graph fetch error:', error);
    res.status(500).send('Failed to fetch graph');
  } finally {
    await session.close();
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
