import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../config/env";

export function getGeminiModel() {
  if (!env.gemini.apiKey) {
    return null;
  }
  const genAI = new GoogleGenerativeAI(env.gemini.apiKey);
  return genAI.getGenerativeModel({ model: env.gemini.model });
}
