import React, { useEffect } from 'react';
import * as THREE from 'three';
import { IFCLoader } from 'web-ifc-three';

const IFCViewer = () => {
  let scene, camera, renderer;

  useEffect(() => {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 10;

    renderer = new THREE.WebGLRenderer();
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.getElementById('viewer-container').appendChild(renderer.domElement);

    const animate = () => {
      requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };

    animate();
  }, []);

  const handleIFCUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const loader = new IFCLoader();
    const reader = new FileReader();

    reader.onload = async (e) => {
      const arrayBuffer = e.target.result;
      const blob = new Blob([arrayBuffer]);
      const url = URL.createObjectURL(blob);

      try {
        const model = await loader.loadAsync(url);
        scene.add(model);
      } catch (error) {
        console.error('Error loading IFC:', error);
      }
    };

    reader.readAsArrayBuffer(file);
  };

  return (
    <div>
      <input type="file" accept=".ifc" onChange={handleIFCUpload} />
      <div id="viewer-container" style={{ width: '100vw', height: '100vh' }}></div>
    </div>
  );
};

export default IFCViewer;
