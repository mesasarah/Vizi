// src/components/Footer.jsx
import React from "react";
import "./Footer.css";

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-copyright">
          © {currentYear} SmartPlant BIM. Developed by Sarah.
        </div>
      </div>
    </footer>
  );
};

export default Footer;