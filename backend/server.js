const express = require('express');
const cors = require('cors');
const neo4j = require('neo4j-driver');

const app = express();
app.use(cors());

const driver = neo4j.driver(
  'bolt://localhost:7687',
  neo4j.auth.basic('neo4j', 'Tcs123vizi')
);

app.get('/graph', async (req, res) => {
  const session = driver.session({ database: 'neo4j' });

  try {
    const result = await session.run('MATCH (n) OPTIONAL MATCH (n)-[r]->(m) RETURN n, r, m LIMIT 100');

    const nodes = [];
    const links = [];
    const nodeMap = new Map();

    result.records.forEach(record => {
      const n = record.get('n');
      const m = record.get('m');
      const r = record.get('r');

      const addNode = (node) => {
        if (!node) return;

        const id = node.identity.toString();
        if (!nodeMap.has(id)) {
          nodeMap.set(id, true);
          nodes.push({
            id,
            label: node.labels?.[0] || 'Node',
            name: node.properties.name || node.properties.id || 'Unnamed',
            globalId: node.properties.GlobalId || node.properties.globalId || '',
            raw: JSON.stringify(node.properties)
          });
        }
      };

      addNode(n);
      addNode(m);

      if (r && n && m) {
        links.push({
          source: n.identity.toString(),
          target: m.identity.toString(),
          label: r.type
        });
      }
    });

    res.json({ nodes, links });

  } catch (error) {
    console.error('Error querying Neo4j:', error);
    res.status(500).send({ message: 'Error fetching graph data', error: error.message });
  } finally {
    await session.close();
  }
});

app.listen(5000, () => {
  console.log('🚀 Backend running on http://localhost:5000');
});
