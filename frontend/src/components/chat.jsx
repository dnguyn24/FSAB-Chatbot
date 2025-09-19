import { useState } from "react";
import { sendMessage } from "../services/api";
import MessageInput from "./message";

export default function Chat() {
  const [messages, setMessages] = useState([]);

  const handleSend = async (text) => {
    const userMessage = { sender: "user", text };
    setMessages([...messages, userMessage]);

    const response = await sendMessage(text);
    setMessages((prev) => [...prev, { sender: "bot", text: response.reply }]);
  };

  return (
    <div className="chat-window">
      <div className="messages">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`message ${msg.sender === "user" ? "user" : "bot"}`}
          >
            {msg.text}
          </div>
        ))}
      </div>
      <MessageInput onSend={handleSend} />
    </div>
  );
}
