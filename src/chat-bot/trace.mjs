// Lets you inspect one chatbot request by hand with curl.
//   node src/chat-bot/trace.mjs request "what does falah does" [--stream]
//   node src/chat-bot/trace.mjs show        (non-streamed responses only)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildChatRequest } from './request.mjs';

const file = (path) => new URL(path, import.meta.url);
const read = (path) => readFileSync(file(path), 'utf8');
const [mode, ...rest] = process.argv.slice(2);

if (mode === 'request') {
  const stream = rest.includes('--stream');
  const message = rest.filter((arg) => arg !== '--stream').join(' ').trim();
  if (!message) throw new Error('Give the visitor message in quotes.');

  const { model, contents, config } = buildChatRequest({
    prompt: read('prompt.txt'),
    siteContent: read('site-content.txt'),
    messages: [{ role: 'user', content: message }],
  });
  // The REST API arranges these fields differently from the SDK.
  const request = {
    systemInstruction: { parts: [{ text: config.systemInstruction }] },
    contents,
    generationConfig: {
      maxOutputTokens: config.maxOutputTokens,
      // The trace also shows a summary of the reasoning, which the live bot leaves out.
      thinkingConfig: { ...config.thinkingConfig, includeThoughts: true },
    },
  };

  mkdirSync(file('.trace/'), { recursive: true });
  writeFileSync(file('.trace/request.json'), JSON.stringify(request, null, 2));
  console.log(`Wrote request.json for: "${message}"`);
  const method = stream ? 'streamGenerateContent?alt=sse' : 'generateContent';
  console.log(`\nSend it from src/chat-bot/.trace with GEMINI_API_KEY set (Git Bash):
curl -sS -N -D headers.txt -o response.json \\
  -H "x-goog-api-key: $GEMINI_API_KEY" -H "content-type: application/json" \\
  -d @request.json "https://generativelanguage.googleapis.com/v1/models/${model}:${method}"`);
} else if (mode === 'show') {
  const headers = read('.trace/headers.txt');
  const response = JSON.parse(read('.trace/response.json'));
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const text = (thought) => parts.filter((part) => Boolean(part.thought) === thought).map((part) => part.text ?? '').join('');

  console.log(`HTTP status:  ${headers.split('\n')[0].trim()}`);
  if (response.error) {
    console.log(`Error:        ${response.error.status}: ${response.error.message}`);
  } else {
    console.log(`Response ID:  ${response.responseId ?? '(none)'}`);
    console.log(`Served by:    ${response.modelVersion}`);
    console.log(`Stop reason:  ${response.candidates?.[0]?.finishReason ?? response.promptFeedback?.blockReason}`);
    console.log(`Tokens:       ${JSON.stringify(response.usageMetadata)}`);
    console.log(`\nThinking summary:\n${text(true) || '(none returned)'}`);
    console.log(`\nReply the visitor sees:\n${text(false)}`);
  }
} else {
  throw new Error('Use: request "message" [--stream], or: show');
}
