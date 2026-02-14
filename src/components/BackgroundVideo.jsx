import React from "react";
import "../styles/BackgroundVideo.css";  // Ensure this path is correct
import videoSrc from "../assets/vizi-bg.mp4";  // Ensure the video path is correct

const BackgroundVideo = () => {
  return (
    <div className="background-video-container">
      <video className="background-video" autoPlay loop muted>
        <source src={videoSrc} type="video/mp4" />
        Your browser does not support the video tag.
      </video>
    </div>
  );
};

export default BackgroundVideo;
