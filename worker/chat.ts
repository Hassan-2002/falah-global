import { ApiError, GoogleGenAI, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import { buildChatRequest } from '../src/chat-bot/request.mjs';
import prompt from '../src/chat-bot/prompt.txt';
import siteContent from '../src/chat-bot/site-content.txt';
import { json } from './http';

export interface ChatEnv {
  /** Set with `wrangler secret put GEMINI_API_KEY`, or in .env locally. */
  GEMINI_API_KEY?: string;
  CHAT_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

// The browser sends the conversation, so none of it can be trusted. These limits
// also cap what one request can cost. The widget enforces the same conversation length.
const MAX_MESSAGES = 19; // 10 visitor messages and the 9 replies between them
const MAX_USER_CHARS = 1000;
const MAX_ASSISTANT_CHARS = 8000;
const MAX_BODY_BYTES = 256_000;

const UNAVAILABLE = 'The assistant is unavailable just now. Please email contact@falah-global.com.';
const BUSY = 'The assistant is busy just now. Please try again in a moment.';
const REFUSED = 'I can’t help with that here. The team can be reached through the [contact form](/contact).';
const CUT_SHORT = '\n\nThis reply was cut short. Please ask for the part you need.';

type ChatEvent =
  | { type: 'text'; text: string }
  | { type: 'replace'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

type ChatMessage = { role: 'user' | 'assistant'; content: string };

function parseMessages(body: unknown): ChatMessage[] | null {
  const messages = (body as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) return null;

  const parsed: ChatMessage[] = [];
  for (const [index, message] of messages.entries()) {
    const { role, content } = (message ?? {}) as { role?: unknown; content?: unknown };
    // Turns must alternate, starting and ending with the visitor.
    if (role !== (index % 2 === 0 ? 'user' : 'assistant') || typeof content !== 'string') return null;
    const text = content.trim();
    if (!text || text.length > (role === 'user' ? MAX_USER_CHARS : MAX_ASSISTANT_CHARS)) return null;
    parsed.push({ role, content: text });
  }
  return parsed.length % 2 === 1 ? parsed : null;
}

function failureMessage(error: unknown) {
  if (error instanceof ApiError) {
    console.error('Chat API error', error.status);
    return error.status === 429 || error.status >= 500 ? BUSY : UNAVAILABLE;
  }
  const name = error instanceof Error ? error.name : 'unknown';
  console.error('Chat failed', name);
  // fetch throws a TypeError when it can't connect, and an AbortError or TimeoutError on timeout.
  return ['TypeError', 'AbortError', 'TimeoutError'].includes(name) ? BUSY : UNAVAILABLE;
}

// Finish reasons that mean Gemini withheld the answer on policy grounds.
const BLOCKED_REASONS = new Set(['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII']);

export async function handleChat(request: Request, env: ChatEnv): Promise<Response> {
  const limit = await env.CHAT_LIMIT?.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' });
  if (limit && !limit.success) {
    return json(429, { ok: false, message: 'Too many messages. Please wait a minute and try again.' });
  }
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return json(413, { ok: false, message: 'That conversation is too long.' });
  }

  let messages: ChatMessage[] | null = null;
  try {
    messages = parseMessages(await request.json());
  } catch {
    // Malformed JSON is handled the same way as an invalid conversation below.
  }
  if (!messages) {
    return json(400, { ok: false, message: 'We could not read that message. Please start a new chat.' });
  }
  if (!env.GEMINI_API_KEY) {
    console.error('Chat skipped: GEMINI_API_KEY is missing');
    return json(503, { ok: false, message: UNAVAILABLE });
  }

  // Two attempts means one retry.
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { timeout: 45_000, retryOptions: { attempts: 2 } } });
  const chatRequest = buildChatRequest({ prompt, siteContent, messages }) as GenerateContentParameters;
  const abort = new AbortController();

  const encoder = new TextEncoder();
  let visitorLeft = false;

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatEvent) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      try {
        const stream = await ai.models.generateContentStream({
          ...chatRequest,
          config: { ...chatRequest.config, abortSignal: abort.signal },
        });
        let stop: string | undefined;
        let last: GenerateContentResponse | undefined;
        for await (const chunk of stream) {
          last = chunk;
          if (chunk.text) send({ type: 'text', text: chunk.text });
          stop = chunk.candidates?.[0]?.finishReason ?? chunk.promptFeedback?.blockReason ?? stop;
        }
        // Logs cost and outcome only, never what the visitor wrote.
        console.log(JSON.stringify({ chat: 'done', model: last?.modelVersion, stop, usage: last?.usageMetadata }));

        if (last?.promptFeedback?.blockReason || (stop && BLOCKED_REASONS.has(stop))) {
          send({ type: 'replace', text: REFUSED });
        } else if (stop === 'MAX_TOKENS') {
          send({ type: 'text', text: CUT_SHORT });
        } else if (stop !== 'STOP') {
          // No finish reason, or an unexpected one, means the reply can't be trusted as complete.
          throw new Error('Incomplete reply');
        }
        send({ type: 'done' });
      } catch (error) {
        if (visitorLeft) return;
        send({ type: 'error', message: failureMessage(error) });
      }
      if (!visitorLeft) controller.close();
    },
    cancel() {
      // The visitor closed the page, so stop generating and stop paying for it.
      visitorLeft = true;
      abort.abort();
    },
  });

  return new Response(body, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
