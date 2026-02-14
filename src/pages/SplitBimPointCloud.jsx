import React, { useRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import './SplitBimPointCloud.css'; // Your existing CSS is perfect

// --- VIEWER COMPONENT for the 3D MESH MODEL (High-Fidelity Replica) ---
const BimViewer = () => {
    const containerRef = useRef(null);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        // 1. Scene, Camera, Renderer Setup
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xffffff); // White background to match image
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        container.appendChild(renderer.domElement);

        const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 1000);
        // Positioned to match the screenshot's perspective exactly
        camera.position.set(20, 10, 22);

        // 2. Lighting
        scene.add(new THREE.AmbientLight(0xffffff, 0.8));
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.6);
        dirLight.position.set(40, 50, 30);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 4096;
        dirLight.shadow.mapSize.height = 4096;
        scene.add(dirLight);

        // 3. Create House Model (Exact Replica of the Image)
        const houseGroup = new THREE.Group();
        scene.add(houseGroup);

        // --- Define House Dimensions based on Image Proportions ---
        const houseWidth = 14;
        const houseDepth = 18;
        const wallHeight = 6;
        const roofHeight = 3.5;
        const foundationHeight = 0.5;
        const wallThickness = 0.3;

        // --- Materials ---
        const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xefede7, roughness: 0.95 });
        const roofMaterial = new THREE.MeshStandardMaterial({ color: 0xb25f49 });
        const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x2e6b2e });
        const woodFrameMaterial = new THREE.MeshStandardMaterial({ color: 0xc19a6b });
        const doorMaterial = new THREE.MeshStandardMaterial({ color: 0xd2b48c });
        const glassMaterial = new THREE.MeshStandardMaterial({ color: 0xadd8e6, opacity: 0.4, transparent: true, roughness: 0.2 });
        const gutterMaterial = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.3, metalness: 0.5 });

        // --- Helper function for windows ---
        const createWindow = (w, h, mullions = 1) => {
            const group = new THREE.Group();
            const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.4), woodFrameMaterial);
            const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, h - 0.2, 0.2), glassMaterial);
            group.add(frame, glass);
            if (mullions > 0) {
                for (let i = 1; i <= mullions; i++) {
                    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.15, h, 0.25), woodFrameMaterial);
                    mullion.position.x = (i * (w / (mullions + 1))) - (w / 2);
                    group.add(mullion);
                }
            }
            group.castShadow = true;
            return group;
        };

        // --- Ground and Foundation ---
        const ground = new THREE.Mesh(new THREE.BoxGeometry(24, foundationHeight, 30), groundMaterial);
        ground.receiveShadow = true;
        houseGroup.add(ground);
        
        const mainStructure = new THREE.Group();
        mainStructure.position.y = foundationHeight / 2;
        houseGroup.add(mainStructure);

        // --- Walls ---
        const walls = new THREE.Mesh(new THREE.BoxGeometry(houseWidth, wallHeight, houseDepth), wallMaterial);
        walls.position.y = wallHeight / 2;
        walls.castShadow = true;
        walls.receiveShadow = true;
        mainStructure.add(walls);

        // --- Roof and Gables ---
        const roof = new THREE.Mesh(new THREE.CylinderGeometry(Math.hypot(houseWidth / 2, roofHeight) + 0.1, Math.hypot(houseWidth / 2, roofHeight) + 0.1, houseDepth, 3), roofMaterial);
        roof.rotation.x = -Math.PI / 2;
        roof.position.y = wallHeight + roofHeight / 2;
        roof.scale.y = roofHeight / (houseWidth / 2);
        roof.castShadow = true;
        mainStructure.add(roof);

        const gableShape = new THREE.Shape().moveTo(-houseWidth / 2, wallHeight).lineTo(houseWidth / 2, wallHeight).lineTo(0, wallHeight + roofHeight).closePath();
        const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(gableShape, { depth: wallThickness, bevelEnabled: false }), wallMaterial);
        gable.position.z = houseDepth / 2 - wallThickness / 2;
        mainStructure.add(gable);
        const gableBack = gable.clone();
        gableBack.position.z = -houseDepth / 2 + wallThickness / 2;
        mainStructure.add(gableBack);

        // --- Roof Details (Fascia, Gutter, Awning) ---
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, houseDepth), woodFrameMaterial);
        fascia.position.set(houseWidth / 2 + wallThickness, wallHeight - 0.3, 0);
        mainStructure.add(fascia);
        const fascia2 = fascia.clone();
        fascia2.position.x = -fascia.position.x;
        mainStructure.add(fascia2);
        
        const gutter = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, houseDepth, 8), gutterMaterial);
        gutter.rotation.x = Math.PI / 2;
        gutter.position.set(houseWidth / 2 + wallThickness + 0.2, wallHeight - 0.4, 0);
        mainStructure.add(gutter);

        const awningGlass = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.1, 1.5), glassMaterial);
        awningGlass.position.set(houseWidth/2 + wallThickness + 1.2, wallHeight - 1, 3);
        mainStructure.add(awningGlass);
        const support1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2), gutterMaterial);
        support1.rotation.z = Math.PI / 4;
        support1.position.set(houseWidth/2 + wallThickness, wallHeight - 1.4, 3.5);
        mainStructure.add(support1);
        const support2 = support1.clone();
        support2.position.z = 2.5;
        mainStructure.add(support2);
        
        // --- Windows and Doors ---
        const frontZ = houseDepth / 2 + wallThickness / 2;
        const rightX = houseWidth / 2 + wallThickness / 2;

        // Front Face (Left to Right)
        const frontDoor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 4, 0.3), doorMaterial);
        frontDoor.position.set(-4.5, 2, frontZ);
        mainStructure.add(frontDoor);

        const frontWindow1 = createWindow(2.5, 2.2, 1); // Two-pane
        frontWindow1.position.set(-0.5, 3, frontZ);
        mainStructure.add(frontWindow1);

        const frontWindow2 = createWindow(1.8, 2.2, 0); // Single-pane
        frontWindow2.position.set(4, 3, frontZ);
        mainStructure.add(frontWindow2);

        // Right Side Face (Front to Back)
        const frenchDoor = createWindow(2.2, 4.5, 1);
        frenchDoor.position.set(rightX, 2.25, 3);
        frenchDoor.rotation.y = Math.PI/2;
        mainStructure.add(frenchDoor);
        
        const shutteredWindow = createWindow(1.8, 2, 0);
        shutteredWindow.position.set(rightX, 3, -2);
        shutteredWindow.rotation.y = Math.PI/2;
        const louver = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.1), gutterMaterial);
        for(let i=0; i<10; i++) {
            const l = louver.clone();
            l.position.y = 0.8 - i * 0.18;
            l.rotation.x = -Math.PI/6;
            shutteredWindow.children[1].add(l);
        }
        mainStructure.add(shutteredWindow);
        
        const sideWindow = createWindow(1.5, 2.2, 0);
        sideWindow.position.set(rightX, 3, -6.5);
        sideWindow.rotation.y = Math.PI/2;
        mainStructure.add(sideWindow);

        // Circular Gable Window
        const circleWindowFrame = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 8, 32), woodFrameMaterial);
        circleWindowFrame.position.set(0, wallHeight + roofHeight * 0.6, frontZ);
        mainStructure.add(circleWindowFrame);
        const circleGlass = new THREE.Mesh(new THREE.CircleGeometry(0.85, 32), glassMaterial);
        circleGlass.position.copy(circleWindowFrame.position);
        mainStructure.add(circleGlass);

        // 4. Controls & Animation
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.target.set(0, wallHeight/2, 0);
        controls.update();

        const animate = () => {
            requestAnimationFrame(animate);
            controls.update();
            renderer.render(scene, camera);
        };
        animate();

        return () => { container.removeChild(renderer.domElement); };
    }, []);

    return <div ref={containerRef} className="viewer-canvas-container" />;
};


// --- The rest of your file can remain unchanged ---

// --- VIEWER COMPONENT for the POINT CLOUD ---
const PointCloudViewer = ({ points, colors }) => {
    const containerRef = useRef(null);
    useEffect(() => {
        const container = containerRef.current; if (!container) return;
        const scene = new THREE.Scene();
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.setClearColor(0x000000, 0);
        container.appendChild(renderer.domElement);
        const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
        camera.position.set(12, 12, 12);
        camera.lookAt(0, 0, 0);
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        const material = new THREE.PointsMaterial({ size: 0.1, vertexColors: true });
        const pointCloud = new THREE.Points(geometry, material);
        scene.add(pointCloud);
        const animate = () => { requestAnimationFrame(animate); pointCloud.rotation.y += 0.002; renderer.render(scene, camera); };
        animate();
        return () => { if(container && renderer.domElement) container.removeChild(renderer.domElement); };
    }, [points, colors]);

    return <div ref={containerRef} className="viewer-canvas-container" />;
};

// --- Main Page Component ---
const SplitBimPointCloud = () => {
    const { points, colors } = useMemo(() => {
        const tempPoints = [];
        const tempColors = [];
        const houseSize = 4, roofHeight = 3, density = 0.25;
        for (let x = -houseSize; x <= houseSize; x += density) { for (let y = 0; y <= houseSize; y += density) { for (let z = -houseSize; z <= houseSize; z += density) { if (Math.abs(x) > houseSize - density || Math.abs(z) > houseSize - density || y < density) { tempPoints.push(x, y, z); tempColors.push(1, 0.8, 0.2); } } } }
        for (let x = -houseSize; x <= houseSize; x += density) { for (let z = -houseSize; z <= houseSize; z += density) { const dist = Math.max(Math.abs(x), Math.abs(z)); const y = houseSize + (roofHeight * (1 - dist / houseSize)); if (y > houseSize) { tempPoints.push(x, y, z); tempColors.push(1, 0.3, 0.3); } } }
        for (let x = -8; x <= 8; x += density*1.5) { for (let z = -8; z <= 8; z += density*1.5) { tempPoints.push(x, -0.2, z); tempColors.push(0.3, 0.8, 0.3); } }
        return { points: tempPoints, colors: tempColors };
    }, []);

    const handleDownloadPointCloud = () => {
        let xyzContent = "";
        for (let i = 0; i < points.length; i += 3) {
            xyzContent += `${points[i]} ${points[i + 1]} ${points[i + 2]}\n`;
        }
        const blob = new Blob([xyzContent], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `dummy-house-point-cloud.xyz`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="viewer-page-container">
            <h1 className="viewer-page-title">BIM & Point Cloud Viewer</h1>
            <div className="viewer-grid">
                <div className="viewer-card">
                    <h2 className="viewer-card-title">BIM IFC Viewer</h2>
                    <BimViewer />
                    <p className="viewer-card-caption">
                        High-fidelity model. Drag to orbit, scroll to zoom, right-click to pan.
                    </p>
                </div>
                <div className="viewer-card">
                    <h2 className="viewer-card-title">Point Cloud House</h2>
                    <PointCloudViewer points={points} colors={colors} />
                    <p className="viewer-card-caption">
                        Point cloud visualization of the sample model.
                    </p>
                    <div className="file-input-wrapper">
                         <button className="convert-button" onClick={handleDownloadPointCloud}>
                             Download Point Cloud (.xyz)
                         </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SplitBimPointCloud;