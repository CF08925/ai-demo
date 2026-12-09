import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { BUSINESS_CONFIG } from "@/config/business";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const rateLimitMap = new Map<string, number>();
const MAX_MESSAGES_PER_IP = 15;

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "unknown";
    const count = rateLimitMap.get(ip) || 0;

    if (count >= MAX_MESSAGES_PER_IP) {
      return NextResponse.json(
        { reply: "Demo limit (15 messages) reached. Contact us for the full version." },
        { status: 429 }
      );
    }

    const { messages } = await req.json();
    rateLimitMap.set(ip, count + 1);

    const contents = messages.map((m: { role: string; text: string }) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text }],
    }));

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config: {
        systemInstruction: BUSINESS_CONFIG.systemPrompt,
        temperature: 0.4,
      },
    });

    return NextResponse.json({ reply: response.text });
  } catch (error) {
    console.error("Chat API Error:", error);
    return NextResponse.json({ reply: "Technical error. Please try again." }, { status: 500 });
  }
}
