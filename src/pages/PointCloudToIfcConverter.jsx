import React, { useRef, useState, useEffect } from 'react';
import * as THREE from 'three';
import './PointCloudToIfcConverter.css';

// --- Reusable Point Cloud Viewer Component (No changes needed here) ---
const PointCloudViewer = ({ points }) => {
    const containerRef = useRef(null);
    const pointCloudRef = useRef(null);
    const sceneRef = useRef(new THREE.Scene());

    useEffect(() => {
        const container = containerRef.current; if (!container) return;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.setClearColor(0x000000, 0);
        container.appendChild(renderer.domElement);
        const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
        camera.position.set(0, 0, 15);
        const animate = () => { requestAnimationFrame(animate); if (pointCloudRef.current) { pointCloudRef.current.rotation.y += 0.002; } renderer.render(sceneRef.current, camera); };
        animate();
        return () => { if (container.contains(renderer.domElement)) { container.removeChild(renderer.domElement); } };
    }, []);

    useEffect(() => {
        const scene = sceneRef.current;
        if (pointCloudRef.current) { scene.remove(pointCloudRef.current); pointCloudRef.current.geometry.dispose(); pointCloudRef.current.material.dispose(); }
        if (points && points.length > 0) {
            const geometry = new THREE.BufferGeometry().setFromPoints(points);
            geometry.center();
            const material = new THREE.PointsMaterial({ color: 0x00c6c0, size: 0.05 });
            const pointCloud = new THREE.Points(geometry, material);
            pointCloudRef.current = pointCloud;
            scene.add(pointCloud);
        }
    }, [points]);

    return <div ref={containerRef} className="viewer-canvas-container" />;
};


// --- Main Page Component (Updated to call the backend) ---
const PointCloudToIfcConverter = () => {
    const [points, setPoints] = useState([]);
    const [uploadedFile, setUploadedFile] = useState(null); // ✅ Store the actual file object
    const [fileName, setFileName] = useState("");
    const [isConverting, setIsConverting] = useState(false);
    const [conversionResult, setConversionResult] = useState(null);
    const [error, setError] = useState(null);

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // ✅ Store the file itself for the backend call
        setUploadedFile(file);
        
        // Reset state for the new file
        setFileName(file.name);
        setError(null);
        setConversionResult(null);

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const text = event.target.result;
                const parsedPoints = text.split('\n').map(line => {
                    const parts = line.trim().split(/\s+/);
                    if (parts.length === 3) {
                        const [x, y, z] = [parseFloat(parts[0]), parseFloat(parts[1]), parseFloat(parts[2])];
                        if (![x, y, z].some(isNaN)) return new THREE.Vector3(x, y, z);
                    }
                    return null;
                }).filter(p => p !== null);

                if (parsedPoints.length === 0) throw new Error("No valid points found in the file.");
                setPoints(parsedPoints);
            } catch (err) {
                setError("Failed to parse file. Please ensure it's a valid .xyz point cloud.");
                setPoints([]);
            }
        };
        reader.readAsText(file);
    };

    // ✅ This function now makes a REAL backend request
    const handleConvert = async () => {
        if (!uploadedFile) {
            setError("No file has been uploaded.");
            return;
        }

        setIsConverting(true);
        setConversionResult(null);
        setError(null);

        // Use FormData to send the file
        const formData = new FormData();
        formData.append("pointCloudFile", uploadedFile);

        try {
            // Make the POST request to your running Python backend
            const response = await fetch("http://127.0.0.1:5000/convert", {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                // Get error message from backend if available
                const errorText = await response.text();
                throw new Error(`Server responded with ${response.status}: ${errorText}`);
            }

            // The response body is the IFC file itself as a 'blob'
            const ifcBlob = await response.blob();
            setConversionResult({
                message: "Conversion successful!",
                blob: ifcBlob, // Store the blob for download
            });

        } catch (err) {
            console.error("Conversion failed:", err);
            setError(`Conversion failed. Make sure your backend server is running. Error: ${err.message}`);
        } finally {
            setIsConverting(false);
        }
    };

    // ✅ This function now downloads the REAL file received from the backend
    const handleDownload = () => {
        if (!conversionResult || !conversionResult.blob) return;

        // Create a temporary URL for the blob object
        const url = URL.createObjectURL(conversionResult.blob);
        const a = document.createElement('a');
        a.href = url;
        // Create a new filename for the downloaded file
        a.download = `converted-${fileName.split('.')[0] || 'model'}.ifc`;
        document.body.appendChild(a);
        a.click(); // Trigger the download
        
        // Clean up the temporary URL
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="viewer-page-container">
            <h1 className="viewer-page-title">Point Cloud to IFC Converter</h1>
            <div className="viewer-grid">
                {/* Left Panel: Upload and Preview */}
                <div className="viewer-card">
                    <h2 className="viewer-card-title">1. Upload & Preview</h2>
                    <div className="file-input-wrapper">
                        <input type="file" accept=".xyz,.asc" onChange={handleFileChange} />
                    </div>
                    <PointCloudViewer points={points} />
                    <p className="viewer-card-caption">
                        {error ? <span style={{color: 'red'}}>{error}</span> : (fileName || 'Upload a .xyz file to begin.')}
                    </p>
                </div>
                {/* Right Panel: Convert and Download */}
                <div className="viewer-card">
                    <h2 className="viewer-card-title">2. Convert & Download</h2>
                    <div className="ifc-result-panel">
                        {!conversionResult && !isConverting && (
                            <>
                                <p>Once your point cloud is loaded, click below to start the conversion.</p>
                                <button className="convert-button" onClick={handleConvert} disabled={points.length === 0}>
                                    Convert to IFC
                                </button>
                            </>
                        )}
                        {isConverting && <p>Converting, please wait...</p>}
                        {conversionResult && (
                            <>
                                <p className="success-message">{conversionResult.message}</p>
                                <button className="convert-button" onClick={handleDownload}>
                                    Download IFC File
                                </button>
                            </>
                        )}
                    </div>
                    <p className="viewer-card-caption">
                        This process uses a real backend to generate the IFC file.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default PointCloudToIfcConverter;