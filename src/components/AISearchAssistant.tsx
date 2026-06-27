import React, { useState, useRef, useEffect } from "react";
import { Search, Loader2, Send, Bot, User, Trash2, ArrowRight } from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: Date;
}

export function AISearchAssistant() {
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome-msg",
      role: "assistant",
      text: "Hello! I am your AI Civic Assistant. Type any question about our incident logs, top locations, categories, or active contributors, and I will search our compact database to provide instant findings.",
      timestamp: new Date()
    }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Quick prompt chips
  const searchChips = [
    "Show all critical hazards",
    "Which location has the most complaints?",
    "Who are the most active contributors?",
    "What is the status of potholes?"
  ];

  const handleSearch = async (textToSend: string) => {
    if (!textToSend.trim() || isLoading) return;

    setError(null);
    const userMessageId = `user-${Date.now()}`;
    const newUserMessage: ChatMessage = {
      id: userMessageId,
      role: "user",
      text: textToSend,
      timestamp: new Date()
    };

    setMessages((prev) => [...prev, newUserMessage]);
    setQuery("");
    setIsLoading(true);

    try {
      console.log(`[AI Search Assistant Client - Request Initiated] Question: "${textToSend}"`);
      const response = await fetch("/api/ai-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: textToSend }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        console.error("[AI Search Assistant Client - Response Error]", response.status, errData);
        if (errData.errorType === "gemini_overload") {
          throw new Error("The AI assistant is experiencing high demand right now — please try again in a moment.");
        } else if (errData.errorType === "json_parse") {
          throw new Error("I had trouble understanding the data — please try rephrasing your question.");
        } else {
          // Log the full unexpected error object and stack trace as requested
          console.error("Unexpected search error object from server:", errData);
          throw new Error(errData.error || "Failed to process natural language search query.");
        }
      }

      const data = await response.json();
      
      console.log("[AI Search Assistant Client - Response Succeeded]");
      console.log(`- User Question: "${textToSend}"`);
      console.log(`- Data summary size sent: ${data.summaryLength || 0} characters`);
      console.log(`- Data summary text sent:\n`, data.summaryText || "");
      console.log(`- Raw response received: "${data.rawAnswer || ""}"`);
      console.log(`- Cleaned response rendered: "${data.answer || ""}"`);

      let cleanedText = data.answer || "";
      if (cleanedText) {
        cleanedText = cleanedText.trim();
        // Strip markdown code fences as requested
        cleanedText = cleanedText.replace(/^```[a-zA-Z]*\s*\n?/, "");
        cleanedText = cleanedText.replace(/\s*\n?```$/, "");
        cleanedText = cleanedText.trim();
      }

      if (!cleanedText) {
        throw new Error("I had trouble understanding the data — please try rephrasing your question.");
      }
      
      const assistantMessageId = `assistant-${Date.now()}`;
      const newAssistantMessage: ChatMessage = {
        id: assistantMessageId,
        role: "assistant",
        text: cleanedText,
        timestamp: new Date()
      };

      setMessages((prev) => [...prev, newAssistantMessage]);
    } catch (err: any) {
      console.error("Search error full trace:", err);
      setError(err.message || "An issue occurred querying the knowledge base. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: "assistant",
        text: "Chat cleared. Ask me anything about the local incident datasets!",
        timestamp: new Date()
      }
    ]);
    setError(null);
  };

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-3xs flex flex-col h-[520px]" id="ai-search-assistant">
      {/* HEADER */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-600 shadow-4xs">
            <Bot size={15} />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-800">Database Search Assistant</h4>
            <span className="text-[9px] text-slate-400 font-mono">Gemini-Powered Natural Language Interface</span>
          </div>
        </div>
        <button
          type="button"
          onClick={clearChat}
          className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          title="Clear Chat History"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {/* CHAT BUBBLES SCROLL AREA */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 min-h-0 bg-slate-50/30">
        {messages.map((msg) => {
          const isAssistant = msg.role === "assistant";
          return (
            <div
              key={msg.id}
              className={`flex gap-2.5 max-w-[85%] ${
                isAssistant ? "mr-auto" : "ml-auto flex-row-reverse"
              }`}
            >
              {/* Avatar Icon */}
              <div
                className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold border shadow-4xs ${
                  isAssistant
                    ? "bg-slate-100 border-slate-200 text-slate-600"
                    : "bg-teal-600 border-teal-700 text-white"
                }`}
              >
                {isAssistant ? <Bot size={12} /> : <User size={12} />}
              </div>

              {/* Bubble Body */}
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-xs shadow-4xs leading-relaxed whitespace-pre-wrap ${
                  isAssistant
                    ? "bg-white border border-slate-100 text-slate-700"
                    : "bg-teal-600 text-white"
                }`}
              >
                {msg.text}
                <div
                  className={`text-[9px] mt-1 text-right block ${
                    isAssistant ? "text-slate-400" : "text-teal-200/80"
                  }`}
                >
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex gap-2.5 max-w-[80%] mr-auto">
            <div className="h-6 w-6 rounded-full bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0 shadow-4xs">
              <Loader2 className="animate-spin text-teal-600" size={12} />
            </div>
            <div className="bg-white border border-slate-100 rounded-2xl px-3.5 py-2.5 text-xs text-slate-500 shadow-4xs flex items-center gap-2">
              <span>Scanning database index...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-150 rounded-xl p-3 text-rose-800 text-[11px] text-center">
            {error}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* CHIPS FOR QUICK QUERIES */}
      <div className="px-4 py-2 bg-slate-50/20 border-t border-slate-100 overflow-x-auto whitespace-nowrap scrollbar-none flex gap-1.5">
        {searchChips.map((chip, idx) => (
          <button
            key={idx}
            type="button"
            disabled={isLoading}
            onClick={() => handleSearch(chip)}
            className="text-[10px] bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-600 px-2.5 py-1 rounded-full shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1 font-medium disabled:opacity-50"
          >
            {chip}
            <ArrowRight size={8} className="text-slate-400" />
          </button>
        ))}
      </div>

      {/* INPUT FORM CONTAINER */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSearch(query);
        }}
        className="p-3 border-t border-slate-100 bg-white flex gap-2 rounded-b-2xl items-center"
      >
        <div className="relative flex-1">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <Search size={14} />
          </div>
          <input
            type="text"
            value={query}
            disabled={isLoading}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type your question (e.g. Which location has duplicates?)..."
            className="w-full text-xs pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:border-teal-500 focus:ring-1 focus:ring-teal-500 disabled:bg-slate-50 disabled:cursor-not-allowed"
          />
        </div>
        <button
          type="submit"
          disabled={isLoading || !query.trim()}
          className="bg-teal-600 hover:bg-teal-500 disabled:bg-slate-100 text-white disabled:text-slate-400 p-2.5 rounded-xl transition-all shadow-md shadow-teal-600/10 active:scale-[0.98] shrink-0 cursor-pointer flex items-center justify-center"
        >
          <Send size={14} />
        </button>
      </form>
    </div>
  );
}
