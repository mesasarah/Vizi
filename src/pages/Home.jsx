import React from "react";
import { Link } from "react-router-dom"; // Import Link for navigation
import "./Home.css";

function Home() {
  return (
    <main className="home-container">
      {/* Optional: Add a subtle animated background component here in the future */}
      <div className="home-content">
        <h1 className="home-title">
          Welcome to Smart Plant BIM 
        </h1>
        <p className="home-subtitle">
          Bring your designs to life. Upload your IFC or 3D files and explore them 
          in interactive 3D and knowledge graph views, powered by Neo4j.
        </p>
        <div className="home-cta">
          {/* This Link will take the user to your main app page */}
          <Link to="/visualize" className="cta-button">
            Get Started
          </Link>
        </div>
      </div>
    </main>
  );
}

export default Home;