/**
 * AI assistants that send visitors to the store. One list for the ingest
 * classifier (lib/analytics/text.ts) and the dashboard labels; the same hosts
 * are in public.is_ai_source() (migration 0033) — change both together.
 */
const AI_ASSISTANTS: ReadonlyArray<{ host: string; name: string }> = [
  { host: "chatgpt.com", name: "ChatGPT" },
  { host: "openai.com", name: "ChatGPT" },
  { host: "perplexity.ai", name: "Perplexity" },
  { host: "claude.ai", name: "Claude" },
  { host: "gemini.google.com", name: "Gemini" },
  { host: "bard.google.com", name: "Gemini" },
  { host: "copilot.microsoft.com", name: "Copilot" },
  { host: "deepseek.com", name: "DeepSeek" },
  { host: "grok.com", name: "Grok" },
  { host: "x.ai", name: "Grok" },
  { host: "meta.ai", name: "Meta AI" },
  { host: "mistral.ai", name: "Mistral" },
  { host: "you.com", name: "You.com" },
  { host: "poe.com", name: "Poe" },
];

/** "www.perplexity.ai" → "Perplexity"; null when it isn't an AI assistant. */
export function aiAssistantName(source: string | null | undefined): string | null {
  const s = (source ?? "").trim().toLowerCase();
  if (!s) return null;
  return AI_ASSISTANTS.find((a) => s === a.host || s.endsWith(`.${a.host}`))?.name ?? null;
}
