// src/components/ChatBot.jsx

import React, { useState, useRef, useEffect } from "react";
import "./ChatBot.css";
import { FaRobot } from "react-icons/fa";
import { IoSend } from "react-icons/io5";

function ChatBot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      text: "Hello! I'm your SmartPlant BIM assistant. How can I help you with your model today?",
      sender: "bot",
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = () => {
    if (inputValue.trim() === "") return;

    const newUserMessage = {
      id: messages.length + 1,
      text: inputValue,
      sender: "user",
    };
    
    const updatedMessages = [...messages, newUserMessage];
    setMessages(updatedMessages);
    
    // Get bot response immediately after setting user message
    getBotResponse(inputValue, updatedMessages);
    setInputValue("");
  };

  const getBotResponse = (userInput, currentMessages) => {
    setTimeout(() => {
      const lowerCaseInput = userInput.toLowerCase();
      let botText = "I'm sorry, I don't understand that. You can ask me about 'help', 'BIM', or 'point cloud'.";

      if (lowerCaseInput.includes("hello") || lowerCaseInput.includes("hi")) {
        botText = "Hello there! How can I assist you?";
      } else if (lowerCaseInput.includes("help")) {
        botText = "You can ask me questions about your BIM model, query specific properties, or get information on how to use the viewers.";
      } else if (lowerCaseInput.includes("bim") || lowerCaseInput.includes("ifc")) {
        botText = "The BIM viewer on the left allows you to see the full 3D model from your uploaded IFC file.";
      } else if (lowerCaseInput.includes("point cloud")) {
        botText = "The Point Cloud viewer on the right shows a representation of your model using thousands of individual points.";
      }

      const newBotMessage = {
        id: currentMessages.length + 1, // Base ID on the latest message array
        text: botText,
        sender: "bot",
      };
      setMessages((prevMessages) => [...prevMessages, newBotMessage]);
    }, 1000);
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      handleSendMessage();
    }
  };

  return (
    <div className="chatbot-container">
      {open && (
        <div className="chatbot-box">
          <div className="chatbot-header">
            <h3>SmartPlant Assistant</h3>
          </div>
          <div className="chatbot-messages">
            {messages.map((msg) => (
              <div key={msg.id} className={`message ${msg.sender}`}>
                {msg.text}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          <div className="chatbot-input-form">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask a question..."
              className="chatbot-input"
            />
            <button onClick={handleSendMessage} className="chatbot-send-btn">
              <IoSend size={20} />
            </button>
          </div>
        </div>
      )}
      <button className="chatbot-toggle" onClick={() => setOpen(!open)}>
        <FaRobot size={24} />
      </button>
    </div>
  );
}

export default ChatBot;