import { GoogleGenerativeAI } from '@google/generative-ai';
import Groq from 'groq-sdk';

// =============================================================
// Token Bucket — simple in-memory rate limiter
// =============================================================

class TokenBucket {
  private tokens: number;
  private lastRefill: number;

  constructor(
    private maxTokens: number,
    private refillPerMinute: number
  ) {
    this.tokens = maxTokens;
    this.lastRefill = Date.now();
  }

  consume(): boolean {
    this.refill();
    if (this.tokens > 0) {
      this.tokens--;
      return true;
    }
    return false;
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = (now - this.lastRefill) / 60_000; // minutes
    const newTokens = elapsed * this.refillPerMinute;
    this.tokens = Math.min(this.maxTokens, this.tokens + newTokens);
    this.lastRefill = now;
  }
}

// =============================================================
// Rate limit config per model
// =============================================================

const MODEL_LIMITS: Record<string, number> = {
  'gemini-2.5-flash-lite': 1000,  // 1000 RPD → ~42/hour → ~0.7/min
  'gemini-2.5-flash': 250,        // 250 RPD → ~10/hour → ~0.17/min
  'text-embedding-004': 1500,     // 1500 RPD
};

function getRateLimit(model: string): number {
  return MODEL_LIMITS[model] ?? 1000;
}

// =============================================================
// GeminiClient
// =============================================================

export class GeminiClient {
  private genAI: GoogleGenerativeAI;
  private bucket: TokenBucket;

  constructor(
    private apiKey: string,
    private model: string
  ) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    const rpd = getRateLimit(model);
    // Convert RPD to per-minute rate, bucket size = 1/10th of daily limit
    this.bucket = new TokenBucket(Math.max(10, Math.floor(rpd / 10)), rpd / (24 * 60));
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    if (!this.bucket.consume()) {
      throw new QuotaError(`Gemini rate limit exceeded for model ${this.model}`);
    }

    const model = this.genAI.getGenerativeModel({
      model: this.model,
      ...(systemPrompt ? { systemInstruction: systemPrompt } : {}),
    });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    if (!text) {
      throw new Error('Gemini returned empty response');
    }

    return text;
  }

  async generateJSON<T>(prompt: string, systemPrompt?: string): Promise<T> {
    const jsonSystemPrompt = [
      systemPrompt ?? '',
      'You MUST respond with valid JSON only. No markdown, no code fences, no explanation.',
    ]
      .filter(Boolean)
      .join('\n\n');

    // First attempt
    let text = await this.generateText(prompt, jsonSystemPrompt);
    try {
      return JSON.parse(cleanJsonResponse(text)) as T;
    } catch {
      // Retry once with stronger instruction
      text = await this.generateText(
        prompt + '\n\nIMPORTANT: Your previous response was not valid JSON. Return ONLY valid JSON.',
        jsonSystemPrompt
      );
      try {
        return JSON.parse(cleanJsonResponse(text)) as T;
      } catch {
        throw new Error(`Failed to parse Gemini JSON response after retry: ${text.slice(0, 200)}`);
      }
    }
  }
}

// =============================================================
// GroqClient
// =============================================================

export class GroqClient {
  private client: Groq;
  private model = 'llama-3.1-8b-instant';

  constructor(private apiKey: string) {
    this.client = new Groq({ apiKey });
  }

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    const messages: Groq.Chat.ChatCompletionMessageParam[] = [];

    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages,
      temperature: 0.3,
      max_tokens: 4096,
    });

    const text = response.choices[0]?.message?.content;
    if (!text) {
      throw new Error('Groq returned empty response');
    }

    return text;
  }

  async generateJSON<T>(prompt: string, systemPrompt?: string): Promise<T> {
    const jsonSystemPrompt = [
      systemPrompt ?? '',
      'You MUST respond with valid JSON only. No markdown, no code fences, no explanation.',
    ]
      .filter(Boolean)
      .join('\n\n');

    // First attempt
    let text = await this.generateText(prompt, jsonSystemPrompt);
    try {
      return JSON.parse(cleanJsonResponse(text)) as T;
    } catch {
      // Retry once
      text = await this.generateText(
        prompt + '\n\nIMPORTANT: Your previous response was not valid JSON. Return ONLY valid JSON.',
        jsonSystemPrompt
      );
      try {
        return JSON.parse(cleanJsonResponse(text)) as T;
      } catch {
        throw new Error(`Failed to parse Groq JSON response after retry: ${text.slice(0, 200)}`);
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

  async generateText(prompt: string, systemPrompt?: string): Promise<string> {
    try {
      return await this.gemini.generateText(prompt, systemPrompt);
    } catch (error) {
      if (isQuotaOrRateError(error)) {
        console.warn('[AIRouter] Gemini quota/rate limit hit, falling back to Groq');
        try {
          return await this.groq.generateText(prompt, systemPrompt);
        } catch (groqError) {
          throw new Error(
            `QUOTA_EXCEEDED: Both Gemini and Groq failed. Gemini: ${errorMessage(error)}. Groq: ${errorMessage(groqError)}`
          );
        }
      }
      throw error;
    }
  }

  async generateJSON<T>(prompt: string, systemPrompt?: string): Promise<T> {
    try {
      return await this.gemini.generateJSON<T>(prompt, systemPrompt);
    } catch (error) {
      if (isQuotaOrRateError(error)) {
        console.warn('[AIRouter] Gemini quota/rate limit hit, falling back to Groq');
        try {
          return await this.groq.generateJSON<T>(prompt, systemPrompt);
        } catch (groqError) {
          throw new Error(
            `QUOTA_EXCEEDED: Both Gemini and Groq failed. Gemini: ${errorMessage(error)}. Groq: ${errorMessage(groqError)}`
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

export async function getEmbedding(text: string, apiKey: string): Promise<number[]> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'text-embedding-004' });

  const result = await model.embedContent(text);
  const embedding = result.embedding.values;

  if (!embedding || embedding.length !== 768) {
    throw new Error(
      `Expected 768-dimension embedding, got ${embedding?.length ?? 0}`
    );
  }

  return embedding;
}

// =============================================================
// Helpers
// =============================================================

export class QuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuotaError';
  }
}

function isQuotaOrRateError(error: unknown): boolean {
  if (error instanceof QuotaError) return true;

  const msg = errorMessage(error).toLowerCase();
  return (
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('resource exhausted') ||
    msg.includes('too many requests')
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function cleanJsonResponse(text: string): string {
  let cleaned = text.trim();
  // Remove markdown code fences if present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, '').replace(/\n?```\s*$/, '');
  }
  return cleaned.trim();
}
