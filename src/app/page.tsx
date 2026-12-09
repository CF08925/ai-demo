"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CLIENTS, resolveClientKey, type ClientKey } from "@/config/business";

type Message = { role: "user" | "assistant"; text: string };

export default function Home() {
  return (
    <Suspense fallback={<ChatFallback />}>
      <ClientChat />
    </Suspense>
  );
}

function ClientChat() {
  const clientKey = resolveClientKey(useSearchParams().get("client"));
  // key resets the conversation when switching clinics
  return <Chat key={clientKey} clientKey={clientKey} />;
}

function ChatFallback() {
  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 h-[600px] flex items-center justify-center text-sm text-slate-400">
        Loading assistant...
      </div>
    </main>
  );
}

function Chat({ clientKey }: { clientKey: ClientKey }) {
  const BUSINESS_CONFIG = CLIENTS[clientKey];
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", text: BUSINESS_CONFIG.welcomeMessage },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const updated: Message[] = [...messages, { role: "user", text: input }];
    setMessages(updated);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updated, client: clientKey }),
      });
      const data = await res.json();
      setMessages([...updated, { role: "assistant", text: data.reply }]);
    } catch {
      setMessages([...updated, { role: "assistant", text: "Connection error." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200 flex flex-col h-[600px]">
        <div className="bg-slate-900 text-white p-4">
          <h1 className="font-semibold text-base">{BUSINESS_CONFIG.name}</h1>
          <p className="text-xs text-emerald-400 flex items-center gap-1.5 mt-0.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
            {BUSINESS_CONFIG.assistantName}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-blue-600 text-white rounded-br-none"
                    : "bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-sm"
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
          {loading && <div className="text-xs text-slate-400 italic">Typing...</div>}
        </div>

        <form onSubmit={sendMessage} className="p-3 bg-white border-t border-slate-200 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your question..."
            className="flex-1 text-sm border border-slate-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-blue-500 text-slate-800"
          />
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </main>
  );
}
