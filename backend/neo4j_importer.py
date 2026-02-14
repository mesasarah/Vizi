from neo4j import GraphDatabase
import csv

NEO4J_URI = "bolt://localhost:5000"
NEO4J_USER = "Vizi"
NEO4J_PASSWORD = "tcs@1234"

class IFCGraphImporter:
    def __init__(self, uri, user, password):
        try:
            self.driver = GraphDatabase.driver(uri, auth=(user, password))
            print("Neo4j driver initialized successfully.")
        except Exception as e:
            print(f"Error initializing Neo4j driver: {e}")

    def close(self):
        try:
            self.driver.close()
            print("Neo4j driver closed.")
        except Exception as e:
            print(f"Error closing Neo4j driver: {e}")

    def clear_graph(self):
        """Delete all nodes and relationships."""
        try:
            with self.driver.session() as session:
                session.run("MATCH (n) DETACH DELETE n")
                print("Graph cleared successfully.")
        except Exception as e:
            print(f"Error clearing graph: {e}")

    def create_constraints(self):
        """Create uniqueness constraints on global_id."""
        try:
            with self.driver.session() as session:
                session.run(""" CREATE CONSTRAINT entity_id_unique IF NOT EXISTS 
                                FOR (e:Entity) REQUIRE e.global_id IS UNIQUE
                            """)
                print("Constraints created successfully.")
        except Exception as e:
            print(f"Error creating constraints: {e}")

    def import_from_csv(self, csv_path):
        """Import nodes and relationships from parsed IFC CSV."""
        try:
            with self.driver.session() as session:
                nodes = {}
                with open(csv_path, newline='', encoding='utf-8') as csvfile:
                    reader = csv.DictReader(csvfile)

                    # First pass: Create all nodes
                    for row in reader:
                        global_id = row['global_id']
                        name = row.get('name', '')
                        description = row.get('description', '')
                        height = self._to_float(row.get('height'))
                        width = self._to_float(row.get('width'))
                        length = self._to_float(row.get('length'))
                        entity_type = row.get('type', 'Entity')

                        session.run(f"""
                            MERGE (n:{entity_type}:Entity {{global_id: $global_id}})
                            SET n.name = $name,
                                n.description = $description,
                                n.height = $height,
                                n.width = $width,
                                n.length = $length
                        """, global_id=global_id, name=name, description=description,
                             height=height, width=width, length=length)

                        nodes[global_id] = row.get('parent_id')

                # Second pass: Create relationships
                for child_id, parent_id in nodes.items():
                    if parent_id:
                        session.run(""" 
                            MATCH (parent:Entity {global_id: $parent_id})
                            MATCH (child:Entity {global_id: $child_id})
                            MERGE (parent)-[:CONTAINS]->(child)
                        """, parent_id=parent_id, child_id=child_id)

                print("CSV data imported into Neo4j successfully.")
        except Exception as e:
            print(f"Error importing CSV data: {e}")

    @staticmethod
    def _to_float(value):
        """Helper method to safely convert to float."""
        try:
            return float(value) if value else None
        except (ValueError, TypeError):
            return None

if __name__ == "__main__":
    CSV_PATH = "parsed_ifc_hierarchy_with_wall_dimensions.csv"  # Change if needed

    try:
        importer = IFCGraphImporter(NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD)

        print("Clearing existing data...")
        importer.clear_graph()

        print("Creating constraints...")
        importer.create_constraints()

        print("Importing IFC data into Neo4j...")
        importer.import_from_csv(CSV_PATH)

        print("Import completed successfully!")
    except Exception as e:
        print(f"Error in the main execution: {e}")
    finally:
        if importer:
            importer.close()
