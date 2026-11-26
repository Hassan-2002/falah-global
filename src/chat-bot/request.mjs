// The one definition of the Gemini request, shared by the Worker, trace.mjs and the evals,
// so what gets tested is what ships.
export const CHAT_MODEL = 'gemini-3.8-flash';

export function buildChatRequest({ prompt, siteContent, messages }) {
  return {
    model: CHAT_MODEL,
    // Gemini calls the assistant's role "model".
    contents: messages.map(({ role, content }) => ({
      role: role === 'assistant' ? 'model' : 'user',
      parts: [{ text: content }],
    })),
    config: {
      // The fixed text comes first in every request, so Gemini can cache it.
      systemInstruction: `${prompt.trim()}\n\n<site_content>\n${siteContent.trim()}\n</site_content>`,
      maxOutputTokens: 2000,
      thinkingConfig: { thinkingLevel: 'LOW' },
    },
  };
}
