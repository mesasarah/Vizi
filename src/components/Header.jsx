// src/components/Header.jsx
import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import "./Header.css";

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  // Function to close the menu when a link is clicked
  const handleLinkClick = () => {
    setMenuOpen(false);
  };

  return (
    <header className="header">
      <div className="header-content">
        {/* The logo now links back to the home page */}
        <Link to="/" className="logo">
          SmartPlant BIM
        </Link>

        {/* Hamburger menu icon for mobile */}
        <div className="hamburger" onClick={() => setMenuOpen(!menuOpen)}>
          <span className="bar"></span>
          <span className="bar"></span>
          <span className="bar"></span>
        </div>

        {/* Navigation links */}
        <nav className={menuOpen ? "nav-links active" : "nav-links"}>
          <NavLink to="/" onClick={handleLinkClick}>Home</NavLink>
          <NavLink to="/3d-viewer" onClick={handleLinkClick}>3D Viewer</NavLink>
          <NavLink to="/neo4j-graph" onClick={handleLinkClick}>Neo4j Graph</NavLink>
          {/* ✅ FIXED: The "Upload" link now points to the new converter page */}
          <NavLink to="/converter" onClick={handleLinkClick}>Converter</NavLink>
        </nav>
      </div>
    </header>
  );
}

export default Header;