import React, { useState } from 'react';

const IFCUploader = () => {
  const [file, setFile] = useState(null);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const handleUpload = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("http://localhost:8000/upload-ifc", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      alert("Uploaded and processed: " + data.message);
    } catch (err) {
      console.error("Upload failed", err);
    }
  };

  return (
    <div style={{ padding: "2rem", color: "#fff" }}>
      <h2>Upload IFC File</h2>
      <input type="file" accept=".ifc" onChange={handleFileChange} />
      <button onClick={handleUpload} style={{ marginLeft: "1rem" }}>
        Upload
      </button>
    </div>
  );
};

export default IFCUploader;
