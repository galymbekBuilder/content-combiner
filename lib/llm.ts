import { streamText } from 'ai';
import { google } from '@ai-sdk/google';

const SYSTEM_PROMPT = `You are a social media content writer. Return ONLY valid JSON with no markdown code blocks, no commentary, no extra text.

Format:
{"posts":[{"platform":"telegram","content":"...","image_prompt_en":"..."},{"platform":"linkedin","content":"...","image_prompt_en":"..."},{"platform":"twitter","content":"...","image_prompt_en":"..."}]}

Rules:
- telegram: ≤1000 characters, emoji style, engaging and conversational
- linkedin: ≤700 characters, professional tone, insights-focused
- twitter: ≤270 characters, strong hook + clear CTA
- image_prompt_en: English only, flat illustration style, no text or words in the image, describe scene/concept visually`;

export function generatePosts(content: string): AsyncIterable<string> {
  const result = streamText({
    model: google('gemini-2.5-flash'),
    system: SYSTEM_PROMPT,
    prompt: content,
  });
  return result.textStream;
}
