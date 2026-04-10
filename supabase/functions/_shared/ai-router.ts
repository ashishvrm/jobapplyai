// Deno-compatible AI Router for Supabase Edge Functions
// Uses npm: prefix for Node packages in Deno runtime

import { GoogleGenerativeAI } from "npm:@google/generative-ai@^0.21.0";
import Groq from "npm:groq-sdk@^0.8.0";

// =============================================================
// GeminiClient (Deno)
// =============================================================

export class GeminiClient {
  private genAI: GoogleGenerativeAI;

  constructor(
    private apiKey: string,
    private model: string,
  ) {
    this.genAI = new GoogleGenerativeAI(apiKey);
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    const model = this.genAI.getGenerativeModel({
      model: this.model,
      ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
    });

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    if (!text) {
      throw new Error("Gemini returned empty response");
    }

    return text;
  }

  async generateJSON<T>(prompt: string, systemPrompt?: string): Promise<T> {
    const jsonSystemPrompt = [
      systemPrompt ?? "",
      "You MUST respond with valid JSON only. No markdown, no code fences, no explanation.",
    ]
      .filter(Boolean)
      .join("\n\n");

    let text = await this.generateText(prompt, jsonSystemPrompt);
    try {
      return JSON.parse(cleanJsonResponse(text)) as T;
    } catch {
      // Retry once
      text = await this.generateText(
        prompt +
          "\n\nIMPORTANT: Your previous response was not valid JSON. Return ONLY valid JSON.",
        jsonSystemPrompt,
      );
      try {
        return JSON.parse(cleanJsonResponse(text)) as T;
      } catch {
        throw new Error(
          `Failed to parse Gemini JSON after retry: ${text.slice(0, 200)}`,
        );
      }
    }
  }
}

// =============================================================
// GroqClient (Deno)
// =============================================================

export class GroqClient {
  private client: Groq;
  private model = "llama-3.1-8b-instant";

  constructor(apiKey: string) {
    this.client = new Groq({ apiKey });
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    const messages: Array<{ role: string; content: string }> = [];
    if (systemPrompt) {
      messages.push({ role: "system", content: systemPrompt });
    }
    messages.push({ role: "user", content: prompt });

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: messages as any,
      temperature: 0.3,
      max_tokens: 4096,
    });

    const text = response.choices[0]?.message?.content;
    if (!text) {
      throw new Error("Groq returned empty response");
    }

    return text;
  }

  async generateJSON<T>(prompt: string, systemPrompt?: string): Promise<T> {
    const jsonSystemPrompt = [
      systemPrompt ?? "",
      "You MUST respond with valid JSON only. No markdown, no code fences, no explanation.",
    ]
      .filter(Boolean)
      .join("\n\n");

    let text = await this.generateText(prompt, jsonSystemPrompt);
    try {
      return JSON.parse(cleanJsonResponse(text)) as T;
    } catch {
      text = await this.generateText(
        prompt +
          "\n\nIMPORTANT: Your previous response was not valid JSON. Return ONLY valid JSON.",
        jsonSystemPrompt,
      );
      try {
        return JSON.parse(cleanJsonResponse(text)) as T;
      } catch {
        throw new Error(
          `Failed to parse Groq JSON after retry: ${text.slice(0, 200)}`,
        );
      }
    }
  }
}

// =============================================================
// AIRouter — Gemini → Groq fallback chain
// =============================================================

export class AIRouter {
  private gemini: GeminiClient;
  private groq: GroqClient;

  constructor(geminiApiKey: string, groqApiKey: string, model: string) {
    this.gemini = new GeminiClient(geminiApiKey, model);
    this.groq = new GroqClient(groqApiKey);
  }

  async generateText(
    prompt: string,
    systemPrompt?: string,
  ): Promise<string> {
    try {
      return await this.gemini.generateText(prompt, systemPrompt);
    } catch (error) {
      if (isQuotaOrRateError(error)) {
        console.warn(
          "[AIRouter] Gemini quota/rate hit, falling back to Groq",
        );
        try {
          return await this.groq.generateText(prompt, systemPrompt);
        } catch (groqError) {
          throw new Error(
            `QUOTA_EXCEEDED: Both Gemini and Groq failed. Gemini: ${errorMessage(error)}. Groq: ${errorMessage(groqError)}`,
          );
        }
      }
      throw error;
    }
  }

  async generateJSON<T>(
    prompt: string,
    systemPrompt?: string,
  ): Promise<T> {
    try {
      return await this.gemini.generateJSON<T>(prompt, systemPrompt);
    } catch (error) {
      if (isQuotaOrRateError(error)) {
        console.warn(
          "[AIRouter] Gemini quota/rate hit, falling back to Groq",
        );
        try {
          return await this.groq.generateJSON<T>(prompt, systemPrompt);
        } catch (groqError) {
          throw new Error(
            `QUOTA_EXCEEDED: Both Gemini and Groq failed. Gemini: ${errorMessage(error)}. Groq: ${errorMessage(groqError)}`,
          );
        }
      }
      throw error;
    }
  }
}

// =============================================================
// Embedding — Gemini text-embedding-004 (768 dimensions)
// =============================================================

export async function getEmbedding(
  text: string,
  apiKey: string,
): Promise<number[]> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "text-embedding-004" });

  const result = await model.embedContent(text);
  const embedding = result.embedding.values;

  if (!embedding || embedding.length !== 768) {
    throw new Error(
      `Expected 768-dim embedding, got ${embedding?.length ?? 0}`,
    );
  }

  return embedding;
}

// =============================================================
// Helpers
// =============================================================

function isQuotaOrRateError(error: unknown): boolean {
  const msg = errorMessage(error).toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("rate limit") ||
    msg.includes("resource exhausted") ||
    msg.includes("too many requests")
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function cleanJsonResponse(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*\n?/, "")
      .replace(/\n?```\s*$/, "");
  }
  return cleaned.trim();
}
