// Neo4jGraphViewer.jsx
import React, { useEffect, useState, useRef } from 'react';
import * as d3 from 'd3';

// --- D3.js Hierarchical Edge Bundling Component ---
const HierarchicalEdgeBundling = ({ data }) => {
    const svgRef = useRef(null);
    const legendRef = useRef(null);

    useEffect(() => {
        if (!data || !data.hierarchy || !data.links) return;

        const width = 1152;
        const radius = width / 2;

        // Clean up previous renders
        d3.select(svgRef.current).selectAll("*").remove();
        d3.select(legendRef.current).selectAll("*").remove();

        // Create the color scale
        const color = d3.scaleOrdinal(d3.schemeCategory10);

        // Create the cluster layout
        const cluster = d3.cluster()
            .size([2 * Math.PI, radius - 100]); // Use a circle

        // Create a root node from the hierarchical data
        const root = d3.hierarchy(data.hierarchy)
            .sort((a, b) => d3.ascending(a.data.name, b.data.name));
        
        cluster(root);
        
        const leaves = root.leaves();
        const idToNode = new Map(leaves.map(d => [d.data.path, d]));

        // Create the line generator
        const line = d3.lineRadial()
            .curve(d3.curveBundle.beta(0.85))
            .radius(d => d.y)
            .angle(d => d.x);

        const svg = d3.select(svgRef.current)
            .attr("width", width)
            .attr("height", width)
            .attr("viewBox", [-width / 2, -width / 2, width, width])
            .attr("style", "width: 100%; height: auto; font: 10px sans-serif;");

        // --- Draw links ---
        const link = svg.append("g")
            .attr("stroke", "#ccc")
            .attr("fill", "none")
            .selectAll("path")
            .data(data.links)
            .join("path")
            .attr("d", d => {
                const source = idToNode.get(d.source);
                const target = idToNode.get(d.target);
                if (source && target) {
                    // path() method returns the array of nodes for the line generator
                    return line(source.path(target));
                }
            });

        // --- Draw nodes ---
        const node = svg.append("g")
            .selectAll("g")
            .data(leaves)
            .join("g")
            .attr("transform", d => `rotate(${d.x * 180 / Math.PI - 90}) translate(${d.y},0)`)
            .append("text")
            .attr("dy", "0.31em")
            .attr("x", d => d.x < Math.PI ? 6 : -6)
            .attr("text-anchor", d => d.x < Math.PI ? "start" : "end")
            .attr("transform", d => d.x >= Math.PI ? "rotate(180)" : null)
            .text(d => d.data.name)
            .attr("fill", d => color(d.parent.data.name))
            .on("mouseover", (event, d) => {
                link.style("stroke", l => {
                    return (l.source === d.data.path || l.target === d.data.path) ? color(d.parent.data.name) : "#ccc";
                }).style("stroke-opacity", l => {
                    return (l.source === d.data.path || l.target === d.data.path) ? 1 : 0.2;
                });
                
                node.attr("font-weight", n => n === d ? "bold" : null)
                    .attr("fill", n => (n === d || idToNode.get(n.data.path)?.path(d).length > 1) ? color(n.parent.data.name) : "#aaa");
            })
            .on("mouseout", (event, d) => {
                link.style("stroke", null).style("stroke-opacity", null);
                node.attr("font-weight", null).attr("fill", n => color(n.parent.data.name));
            });
            
        // --- Create a legend ---
        const legendSvg = d3.select(legendRef.current);
        const legend = legendSvg.selectAll(".legend-item")
            .data(root.children) // data are the "Movie", "Person" groups
            .enter().append("g")
            .attr("class", "legend-item")
            .attr("transform", (d, i) => `translate(0, ${i * 20})`);
            
        legend.append("rect")
            .attr("x", 0)
            .attr("width", 18)
            .attr("height", 18)
            .style("fill", d => color(d.data.name));
            
        legend.append("text")
            .attr("x", 24)
            .attr("y", 9)
            .attr("dy", ".35em")
            .style("text-anchor", "start")
            .text(d => d.data.name);

    }, [data]);

    return (
        <div>
            <svg ref={legendRef} width={200} height={data.hierarchy?.children.length * 20 || 0}></svg>
            <svg ref={svgRef}></svg>
        </div>
    );
};


// --- Main Application Component ---
const Neo4jGraphViewer = () => {
    const [graphData, setGraphData] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);

    const API_BASE_URL = "http://localhost:5000/api";

    useEffect(() => {
        setIsLoading(true);
        setError(null);
        fetch(`${API_BASE_URL}/get-movie-graph`)
            .then(res => {
                if (!res.ok) {
                    return res.json().then(errData => {
                        throw new Error(errData.error || `HTTP error! Status: ${res.status}`);
                    });
                }
                return res.json();
            })
            .then(result => {
                if (result.graphData) {
                    setGraphData(result.graphData);
                } else {
                    setError(result.message || "No graph data returned from the server.");
                }
            })
            .catch(err => {
                setError(err.message || "Failed to fetch graph data from backend.");
            })
            .finally(() => setIsLoading(false));
    }, []);

    return (
        <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
            <h1 style={{ color: '#333' }}>depoGraph - Hierarchical Edge Bundling</h1>
            <p style={{ color: '#666' }}>Visualizing dependencies from Neo4j. Mouse over a name to highlight its connections.</p>
            <hr style={{ border: 'none', borderBottom: '1px solid #eee', margin: '20px 0' }} />
            
            <div style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                {isLoading && <p>🔄 Loading Graph Data...</p>}
                {error && <p style={{ color: 'red' }}>⚠️ Error: {error}</p>}
                {!isLoading && !error && graphData && <HierarchicalEdgeBundling data={graphData} />}
            </div>
        </div>
    );
};

export default Neo4jGraphViewer;