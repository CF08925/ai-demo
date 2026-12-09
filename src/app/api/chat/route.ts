import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { getBusinessConfig } from "@/config/business";

const rateLimitMap = new Map<string, number>();
const MAX_MESSAGES_PER_IP = 15;
const isDev = process.env.NODE_ENV !== "production";

let ai: GoogleGenAI | null = null;
function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  ai ??= new GoogleGenAI({ apiKey });
  return ai;
}

type ChatMessage = { role: string; text: string };

export async function POST(req: NextRequest) {
  try {
    const client = getClient();
    if (!client) {
      console.error(
        "Chat API Error: GEMINI_API_KEY is not set. Add it to .env.local (local) or the Vercel project's Environment Variables, then restart/redeploy."
      );
      return NextResponse.json(
        { reply: "Server misconfiguration: GEMINI_API_KEY is missing." },
        { status: 500 }
      );
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    const count = rateLimitMap.get(ip) || 0;

    if (count >= MAX_MESSAGES_PER_IP) {
      return NextResponse.json(
        { reply: "Demo limit (15 messages) reached. Contact us for the full version." },
        { status: 429 }
      );
    }

    const { messages, client: clientKey } = (await req.json()) as {
      messages?: ChatMessage[];
      client?: string;
    };
    const business = getBusinessConfig(clientKey);
    if (!Array.isArray(messages)) {
      return NextResponse.json({ reply: "Invalid request." }, { status: 400 });
    }

    // Gemini requires the conversation to start with a user turn, so drop the
    // leading assistant message(s) such as the UI's welcome message.
    const firstUser = messages.findIndex((m) => m.role === "user");
    if (firstUser === -1) {
      return NextResponse.json({ reply: "Please type a question." }, { status: 400 });
    }

    const contents = messages.slice(firstUser).map((m) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text }],
    }));

    rateLimitMap.set(ip, count + 1);

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents,
      config: {
        systemInstruction: business.systemPrompt,
        temperature: 0.4,
      },
    });

    return NextResponse.json({ reply: response.text ?? "Sorry, I couldn't generate a reply." });
  } catch (error) {
    console.error("Chat API Error:", error);
    const detail = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { reply: isDev ? `Technical error: ${detail}` : "Technical error. Please try again." },
      { status: 500 }
    );
  }
}
