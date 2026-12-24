import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../config/env";

/** Treat example/placeholder keys as unconfigured so callers fall back cleanly. */
export function isGeminiConfigured(): boolean {
  const key = env.gemini.apiKey.trim();
  return Boolean(key) && !/^(your[-_]|replace[-_]|placeholder)/i.test(key);
}

export function getGeminiModel() {
  if (!isGeminiConfigured()) {
    return null;
  }
  const genAI = new GoogleGenerativeAI(env.gemini.apiKey);
  return genAI.getGenerativeModel({ model: env.gemini.model });
}
