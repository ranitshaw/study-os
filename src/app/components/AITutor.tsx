
"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

type Message = {
  role: "user" | "assistant";
  content: string;
};

const welcome: Message = {
  role: "assistant",
  content:
    "Welcome to Study OS AI! Ask me about college subjects, programming, or AI.",
};

type AITutorProps = {
  initialQuestion?: string;
};

export default function AITutor({
  initialQuestion = "",
}: AITutorProps) {
  const [messages, setMessages] = useState<Message[]>([welcome]);
  const [input, setInput] = useState("");
  useEffect(() => {
  if (initialQuestion) {
    setInput(initialQuestion);
  }
}, [initialQuestion]);
  const [subject, setSubject] = useState("General");
  const [loaded, setLoaded] = useState(false);
const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("study-os-ai-chat");

      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setMessages(parsed);
        }
      }
    } catch (error) {
      console.error("Failed to load chat:", error);
    }

    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;

    localStorage.setItem(
      "study-os-ai-chat",
      JSON.stringify(messages)
    );
  }, [messages, loaded]);

  function clearChat() {
    if (!window.confirm("Clear chat history?")) return;
  setMessages([welcome]);
}
async function sendMessage() {
  const question = input.trim();

  if (!question || !loaded || loading) return;

  const userMessage: Message = {
    role: "user",
    content: question,
  };

  setMessages((previous) => [...previous, userMessage]);
  setInput("");
  setLoading(true);

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    
body: JSON.stringify({
  question: `Subject: ${subject}\nQuestion: ${question}`,
  history: messages
    .filter(
      (message) =>
        message.role === "user" ||
        message.role === "assistant"
    )
    .filter(
      (message) =>
        !message.content.startsWith("Error:")
    )
    .slice(-12)
    .map((message) => ({
      role: message.role,
      content: message.content,
    })),
}),

    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed.");
    }

    setMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        content: data.answer,
      },
    ]);
  } catch (error) {
    setMessages((previous) => [
      ...previous,
      {
        role: "assistant",
        content:
          error instanceof Error
            ? `Error: ${error.message}`
            : "Something went wrong.",
      },
    ]);
  } finally {
    setLoading(false);
  }
}




  return (
    <section className="space-y-5">
      <div>
        <p className="text-blue-400 text-xs tracking-widest">
          INTELLIGENT LEARNING WORKSPACE
        </p>

        <h1 className="text-3xl font-bold mt-2">
          Study OS AI
        </h1>

        <p className="text-slate-400 mt-2">
          Your personal learning assistant.
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="flex flex-wrap justify-between items-center gap-3 p-4 border-b border-slate-800">
          <div>
            <h2 className="font-semibold">AI Tutor</h2>
            <p className="text-xs text-amber-400">
              AI Connected — Powered by Gemini
            </p>
          </div>

          <div className="flex gap-2">
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="bg-slate-800 rounded-lg p-2 text-sm"
            >
              <option>General</option>
              <option>Mathematics</option>
              <option>Programming</option>
              <option>Artificial Intelligence</option>
              <option>Engineering</option>
            </select>

            <button
              onClick={clearChat}
              className="bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-lg text-sm"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="h-[420px] overflow-y-auto p-5 space-y-4">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${
                message.role === "user"
                  ? "justify-end"
                  : "justify-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-xl p-4 text-sm whitespace-pre-wrap break-words ${
                  message.role === "user"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-800 text-slate-200"
                }`}
              >
                {message.role === "assistant" ? (
  <div className="prose prose-invert prose-sm max-w-none whitespace-normal">
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
    >
      {message.content}
    </ReactMarkdown>
  </div>
) : (
  message.content
)}
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="border-t border-slate-800 p-4 flex gap-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask anything about your studies..."
            className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 outline-none focus:border-blue-500"
          />

          <button
            type="submit"
            disabled={!input.trim() || !loaded}
            className="bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-5 rounded-lg font-medium"
          >
            Send
          </button>
        </form>
      </div>
    </section>
  );
}
