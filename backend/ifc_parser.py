# backend/ifc_parser.py

import ifcopenshell
import pandas as pd

def get_base_quantities(entity):
    """Extract base quantities like Length, Width, Height if available."""
    quantities = {"Length": '', "Width": '', "Height": ''}
    
    if hasattr(entity, 'IsDefinedBy'):
        for rel in entity.IsDefinedBy:
            if rel.is_a('IfcRelDefinesByProperties'):
                property_set = rel.RelatingPropertyDefinition
                if property_set.is_a('IfcElementQuantity'):
                    for quantity in property_set.Quantities:
                        if quantity.is_a('IfcQuantityLength') and quantity.Name:
                            name = quantity.Name.lower()
                            if 'length' in name:
                                quantities["Length"] = quantity.LengthValue
                            elif 'width' in name:
                                quantities["Width"] = quantity.LengthValue
                            elif 'height' in name:
                                quantities["Height"] = quantity.LengthValue
    return quantities

def extract_entity_info(entity, parent_id=None):
    """Extract relevant information from a single IFC entity."""
    base_quantities = get_base_quantities(entity)

    info = {
        "description": entity.get_info().get('Description', ''),
        "global_id": getattr(entity, 'GlobalId', ''),
        "name": entity.get_info().get('Name', ''),
        "type": entity.is_a(),
        "parent_id": parent_id,
        "length": base_quantities.get("Length", ''),
        "width": base_quantities.get("Width", ''),
        "height": base_quantities.get("Height", ''),
    }
    return info

def traverse_entity(entity, data, parent_id=None):
    """Recursively traverse through IFC hierarchy and collect entity data."""
    if entity is None:
        return
    
    # Extract and append the current entity's information
    entity_info = extract_entity_info(entity, parent_id)
    data.append(entity_info)

    # Handle decomposition (e.g., Project -> Site -> Building -> Storey -> Space)
    if hasattr(entity, 'IsDecomposedBy'):
        for rel in entity.IsDecomposedBy:
            for child in rel.RelatedObjects:
                traverse_entity(child, data, parent_id=entity.GlobalId)

    # Handle spatial containment (e.g., Storey -> Walls, Slabs, etc.)
    if hasattr(entity, 'ContainsElements'):
        for rel in entity.ContainsElements:
            for related_element in rel.RelatedElements:
                traverse_entity(related_element, data, parent_id=entity.GlobalId)

def parse_ifc_file(file_path, output_csv_path):
    """Parse the IFC file and save hierarchy and properties to a CSV."""
    # Open IFC
    ifc_file = ifcopenshell.open(file_path)
    data = []

    # Start traversal from projects
    projects = ifc_file.by_type("IfcProject")
    for project in projects:
        traverse_entity(project, data)

    # Convert to DataFrame and save
    df = pd.DataFrame(data)
    df.to_csv(output_csv_path, index=False)
    print(f"✅ Parsing complete. CSV saved at {output_csv_path}")
