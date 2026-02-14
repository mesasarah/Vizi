# app.py

# --- Imports ---
from flask import Flask, jsonify, request, make_response
from flask_cors import CORS
from neo4j import GraphDatabase, basic_auth
import traceback
import ifcopenshell
import uuid
import time

# --- Flask App Setup ---
app = Flask(__name__)
CORS(app)

# --- Neo4j Configuration (Unchanged) ---
NEO4J_URI = "bolt://localhost:7687"
NEO4J_USER = "neo4j"
NEO4J_PASSWORD = "TCS12345"
driver = None

def get_neo4j_driver():
    global driver
    if driver is None:
        try:
            driver = GraphDatabase.driver(NEO4J_URI, auth=basic_auth(NEO4J_USER, NEO4J_PASSWORD))
            driver.verify_connectivity()
            print("Successfully connected to Neo4j.")
        except Exception as e:
            print(f"Failed to create Neo4j driver: {e}")
            driver = None
    return driver

# --- Existing Neo4j Helper Functions and Route (Unchanged) ---
# ... (All your existing Neo4j code is left untouched)
def format_data_for_d3_hierarchy(nodes, links):
    root = {"name": "graph", "children": []}
    grouped_nodes = {}

    # This part is correct: It creates the hierarchy and defines what the paths should be.
    for n in nodes:
        l = n['label']
        # Create a copy of the node dict and add the 'path' to it.
        node_with_path = {**n, 'path': f"{l}.{n['name']}"}
        grouped_nodes.setdefault(l, []).append(node_with_path)

    for l, c in grouped_nodes.items():
        root['children'].append({
            "name": l,
            "children": [{"name": n['name'], "path": n['path']} for n in c]
        })

    # This line is not strictly needed for the fix but is part of your original code.
    m = {n['path']: n for l in grouped_nodes.values() for n in l}
    links_f = []

    # This is the corrected loop for processing links.
    for l in links:
        # Find the source and target nodes from the original list.
        s = next((n for n in nodes if n['id'] == l['source']), None)
        t = next((n for n in nodes if n['id'] == l['target']), None)

        if s and t:
            # Reconstruct the path for the source and target nodes on the fly.
            source_path = f"{s['label']}.{s['name']}"
            target_path = f"{t['label']}.{t['name']}"
            links_f.append({"source": source_path, "target": target_path})

    return {"hierarchy": root, "links": links_f}
def fetch_graph_data_tx(tx):
    nodes,links,node_id_map,idx=[],[],{},0
    res_nodes=tx.run("MATCH(n)WHERE n:Movie OR n:Person WITH n LIMIT 150 RETURN id(n)AS neo4j_id,labels(n)[0]AS pL,n.title AS mT,n.name AS pN")
    for r in res_nodes:
        if r["neo4j_id"]not in node_id_map:
            node_id_map[r["neo4j_id"]]=idx;lbl,name=r["pL"],r["mT"]if r["pL"]=="Movie"else r["pN"]
            if not name:continue
            nodes.append({"id":idx,"neo4j_id":r["neo4j_id"],"label":lbl,"name":name});idx+=1
    if not nodes:return{"nodes":[],"links":[]}
    res_links=tx.run("MATCH(n1)-[r]->(n2)WHERE id(n1)IN $ids AND id(n2)IN $ids RETURN id(n1)AS s,id(n2)AS t,type(r)AS rel LIMIT 300",ids=list(node_id_map.keys()))
    for r in res_links:
        s,t=node_id_map.get(r["s"]),node_id_map.get(r["t"])
        if s is not None and t is not None:links.append({"source":s,"target":t})
    return{"nodes":nodes,"links":links}
@app.route('/api/get-movie-graph', methods=['GET'])
def get_movie_graph_api():
    d=get_neo4j_driver()
    if not d:return jsonify({"error":"Neo4j connection failed."}),500
    try:
        with d.session(database="neo4j")as s:data=s.execute_read(fetch_graph_data_tx)
        if not data["nodes"]:return jsonify({"message":"No movie data found.","graphData":None}),200
        d3=format_data_for_d3_hierarchy(data['nodes'],data['links'])
        return jsonify({"message":"Graph data fetched successfully.","graphData":d3}),200
    except Exception as e:print(f"Error fetching graph data: {e}");traceback.print_exc();return jsonify({"error":f"Error on server: {str(e)}"}),500


# -------------------------------------------------------------------
# --- Point Cloud to IFC Converter Route (DEFINITIVELY CORRECTED) ---
# -------------------------------------------------------------------
@app.route('/convert', methods=['POST'])
def convert_point_cloud():
    if 'pointCloudFile' not in request.files: return "No file part", 400
    file = request.files['pointCloudFile']
    if file.filename == '': return "No selected file", 400

    if file:
        point_cloud_data = file.read().decode("utf-8")
        lines = point_cloud_data.strip().split('\n')
        points = [
            [float(p) for p in line.strip().split()]
            for line in lines if len(line.strip().split()) == 3
        ]
        if not points: return "Could not parse any valid points from the file.", 400

        # Create a new IFC file using the low-level method
        f = ifcopenshell.file(schema="IFC4")

        # --- Manually create all required boilerplate entities ---
        # This replaces all the failing ifcopenshell.api.run() calls

        # 1. Create Owner and Application Info
        person = f.create_entity("IfcPerson", GivenName="SmartPlant", FamilyName="User")
        organization = f.create_entity("IfcOrganization", Name="SmartPlant BIM")
        person_and_org = f.create_entity("IfcPersonAndOrganization", ThePerson=person, TheOrganization=organization)
        application = f.create_entity("IfcApplication", ApplicationDeveloper=organization, Version="1.0", ApplicationFullName="SmartPlant BIM Backend")
        owner_history = f.create_entity("IfcOwnerHistory", OwningUser=person_and_org, OwningApplication=application, ChangeAction="ADDED")

        # 2. Create Project Units
        length_unit = f.create_entity("IfcSIUnit", UnitType="LENGTHUNIT", Name="METRE")
        area_unit = f.create_entity("IfcSIUnit", UnitType="AREAUNIT", Name="SQUARE_METRE")
        volume_unit = f.create_entity("IfcSIUnit", UnitType="VOLUMEUNIT", Name="CUBIC_METRE")
        unit_assignment = f.create_entity("IfcUnitAssignment", Units=[length_unit, area_unit, volume_unit])

        # 3. Create Project Context
        world_coordinate_system = f.create_entity("IfcAxis2Placement3D", Location=f.create_entity("IfcCartesianPoint", Coordinates=(0.0, 0.0, 0.0)))
        model_context = f.create_entity("IfcGeometricRepresentationContext", ContextIdentifier="Model", ContextType="Model", CoordinateSpaceDimension=3, Precision=1e-05, WorldCoordinateSystem=world_coordinate_system)
        
        # 4. Create the Project itself
        project = f.create_entity("IfcProject", GlobalId=ifcopenshell.guid.new(), OwnerHistory=owner_history, Name="Point Cloud Project", UnitsInContext=unit_assignment, RepresentationContexts=[model_context])

        # 5. Create the Spatial Structure (Site, Building, Storey)
        site_placement = f.create_entity("IfcLocalPlacement", RelativePlacement=world_coordinate_system)
        site = f.create_entity("IfcSite", GlobalId=ifcopenshell.guid.new(), OwnerHistory=owner_history, Name="Default Site", ObjectPlacement=site_placement)
        
        building_placement = f.create_entity("IfcLocalPlacement", PlacementRelTo=site_placement, RelativePlacement=world_coordinate_system)
        building = f.create_entity("IfcBuilding", GlobalId=ifcopenshell.guid.new(), OwnerHistory=owner_history, Name="Default Building", ObjectPlacement=building_placement)
        
        storey_placement = f.create_entity("IfcLocalPlacement", PlacementRelTo=building_placement, RelativePlacement=world_coordinate_system)
        storey = f.create_entity("IfcBuildingStorey", GlobalId=ifcopenshell.guid.new(), OwnerHistory=owner_history, Name="Ground Floor", ObjectPlacement=storey_placement)

        # 6. Relate the Spatial Structure together
        f.create_entity("IfcRelAggregates", GlobalId=ifcopenshell.guid.new(), OwnerHistory=owner_history, RelatingObject=project, RelatedObjects=[site])
        f.create_entity("IfcRelAggregates", GlobalId=ifcopenshell.guid.new(), OwnerHistory=owner_history, RelatingObject=site, RelatedObjects=[building])
        f.create_entity("IfcRelAggregates", GlobalId=ifcopenshell.guid.new(), OwnerHistory=owner_history, RelatingObject=building, RelatedObjects=[storey])

        # 7. Create a sub-context for the geometry of the points
        body_context = f.create_entity("IfcGeometricRepresentationSubContext", ContextIdentifier="Body", ContextType="Model", ParentContext=model_context, TargetView="MODEL_VIEW")

        # --- Loop through points and create a cube for each one ---
        for x, y, z in points:
            # Create a placement for the cube at the point's coordinates
            point_location = f.create_entity("IfcCartesianPoint", Coordinates=(x, y, z))
            placement = f.create_entity("IfcLocalPlacement", PlacementRelTo=storey_placement, RelativePlacement=f.create_entity("IfcAxis2Placement3D", Location=point_location))
            
            # Create the geometry of the cube
            position = f.create_entity("IfcAxis2Placement3D", Location=f.create_entity("IfcCartesianPoint", Coordinates=(0.0, 0.0, 0.0)))
            extrusion = f.create_entity("IfcExtrudedAreaSolid", SweptArea=f.create_entity("IfcRectangleProfileDef", ProfileType="AREA", XDim=0.1, YDim=0.1), ExtrudedDirection=f.create_entity("IfcDirection", DirectionRatios=(0.0, 0.0, 1.0)), Depth=0.1, Position=position)
            
            # Create the shape representation for the cube
            shape_representation = f.create_entity("IfcShapeRepresentation", ContextOfItems=body_context, RepresentationIdentifier="Body", RepresentationType="SweptSolid", Items=[extrusion])

            # Create the building element proxy (a generic BIM element)
            product_definition_shape = f.create_entity("IfcProductDefinitionShape", Representations=[shape_representation])
            element = f.create_entity("IfcBuildingElementProxy", GlobalId=ifcopenshell.guid.new(), OwnerHistory=owner_history, Name="Point", ObjectPlacement=placement, Representation=product_definition_shape)
            
            # Add the element to the building storey
            f.create_entity("IfcRelContainedInSpatialStructure", GlobalId=ifcopenshell.guid.new(), OwnerHistory=owner_history, RelatingStructure=storey, RelatedElements=[element])
        
        # --- Send the generated file back to the frontend ---
        response = make_response(f.to_string())
        response.headers['Content-Disposition'] = f'attachment; filename=converted_model_{int(time.time())}.ifc'
        response.mimetype = 'application/x-step'
        return response

    return "An unknown error occurred", 500

# --- Main Entry Point (Unchanged) ---
if __name__ == '__main__':
    app.run(debug=True, port=5000)