import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";

// Components
import Header from "./components/Header";
import Footer from "./components/Footer";
import ChatBot from "./components/ChatBot";

// Pages
import Home from "./pages/Home";
import SplitBimPointCloud from "./pages/SplitBimPointCloud"; // Renamed for clarity in this file
import GraphViewer from "./pages/GraphPanel";
import Neo4jGraphViewer from "./pages/Neo4jGraphViewer";
// ✅ Import the new converter page
import PointCloudToIfcConverter from "./pages/PointCloudToIfcConverter"; 
// ❌ The old IFCUploader is no longer needed
// import IFCUploader from "./components/IFCUploader"; 

// Styles
import "./index.css";
import "./components/Header.css";
import "./components/Footer.css";
import "./components/ChatBot.css";

function App() {
  return (
    <Router>
      <div className="app-wrapper">
        <div className="app-content">
          <Header />
          
          <main className="main-content">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/3d-viewer" element={<SplitBimPointCloud />} />
              <Route path="/graph-viewer" element={<GraphViewer />} />
              <Route path="/neo4j-graph" element={<Neo4jGraphViewer />} />
              {/* ✅ Replaced the old '/upload-ifc' route with the new '/converter' route */}
              <Route path="/converter" element={<PointCloudToIfcConverter />} />
            </Routes>
          </main>
          
          <Footer />
          <ChatBot />
        </div>
      </div>
    </Router>
  );
}

export default App;