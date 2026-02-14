const express = require('express');
const cors = require('cors');
const fileUpload = require('express-fileupload');
const neo4j = require('neo4j-driver');
const fs = require('fs');

const app = express();
const PORT = 5000;

app.use(cors());
app.use(fileUpload());
app.use(express.json());

const driver = neo4j.driver(
  'bolt://localhost:7687',
  neo4j.auth.basic('neo4j', 'vizi1515')
);

// Basic IFC parser
function parseIFCText(text) {
  const lines = text.split('\n');
  const entities = [];
  const relationships = [];

  const entityPattern = /#(\d+)\s*=\s*(IFC[A-Z0-9_]+)\((.*?)\);/;

  for (const line of lines) {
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
  }

  return { entities, relationships };
}

// Upload endpoint
app.post('/upload-ifc', async (req, res) => {
  const file = req.files?.file;
  if (!file) return res.status(400).send('No file uploaded');

  const text = file.data.toString('utf-8');
  const { entities, relationships } = parseIFCText(text);

  const session = driver.session();
  try {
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

    res.send({ message: 'Uploaded and processed successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).send('Neo4j insert failed');
  } finally {
    await session.close();
  }
});

// Graph data endpoint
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

    res.send({ nodes: [...nodesMap.values()], links });
  } catch (error) {
    console.error(error);
    res.status(500).send('Neo4j fetch failed');
  } finally {
    await session.close();
  }
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
