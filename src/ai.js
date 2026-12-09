// "Ask AI": chat with an AI model about a translation. The person picks the
// model under "AI model"; settings and API keys stay in this browser only.
//
//  - Mistral AI (default): Mistral's chat API, with the person's own key.
//  - Claude: Anthropic's API through the official SDK, with the person's own key.
//  - ChatGPT: OpenAI's chat API, with the person's own key.
//  - Ollama: a model on this computer (fully private).
import Anthropic from '@anthropic-ai/sdk';
import { siMistralai, siClaude, siOllama } from 'simple-icons';

// OpenAI's logo from Bootstrap Icons (MIT); simple-icons doesn't include it.
const OPENAI_PATH = 'M14.949 6.547a3.94 3.94 0 0 0-.348-3.273 4.11 4.11 0 0 0-4.4-1.934A4.1 4.1 0 0 0 8.423.2 4.15 4.15 0 0 0 6.305.086a4.1 4.1 0 0 0-1.891.948 4.04 4.04 0 0 0-1.158 1.753 4.1 4.1 0 0 0-1.563.679A4 4 0 0 0 .554 4.72a3.99 3.99 0 0 0 .502 4.731 3.94 3.94 0 0 0 .346 3.274 4.11 4.11 0 0 0 4.402 1.933c.382.425.852.764 1.377.995.526.231 1.095.35 1.67.346 1.78.002 3.358-1.132 3.901-2.804a4.1 4.1 0 0 0 1.563-.68 4 4 0 0 0 1.14-1.253 3.99 3.99 0 0 0-.506-4.716m-6.097 8.406a3.05 3.05 0 0 1-1.945-.694l.096-.054 3.23-1.838a.53.53 0 0 0 .265-.455v-4.49l1.366.778q.02.011.025.035v3.722c-.003 1.653-1.361 2.992-3.037 2.996m-6.53-2.75a2.95 2.95 0 0 1-.36-2.01l.095.057L5.29 12.09a.53.53 0 0 0 .527 0l3.949-2.246v1.555a.05.05 0 0 1-.022.041L6.473 13.3c-1.454.826-3.311.335-4.15-1.098m-.85-6.94A3.02 3.02 0 0 1 3.07 3.949v3.785a.51.51 0 0 0 .262.451l3.93 2.237-1.366.779a.05.05 0 0 1-.048 0L2.585 9.342a2.98 2.98 0 0 1-1.113-4.094zm11.216 2.571L8.747 5.576l1.362-.776a.05.05 0 0 1 .048 0l3.265 1.86a3 3 0 0 1 1.173 1.207 2.96 2.96 0 0 1-.27 3.2 3.05 3.05 0 0 1-1.36.997V8.279a.52.52 0 0 0-.276-.445m1.36-2.015-.097-.057-3.226-1.855a.53.53 0 0 0-.53 0L6.249 6.153V4.598a.04.04 0 0 1 .019-.04L9.533 2.7a3.07 3.07 0 0 1 3.257.139c.474.325.843.778 1.066 1.303.223.526.289 1.103.191 1.664zM5.503 8.575 4.139 7.8a.05.05 0 0 1-.026-.037V4.049c0-.57.166-1.127.476-1.607s.752-.864 1.275-1.105a3.08 3.08 0 0 1 3.234.41l-.096.054-3.23 1.838a.53.53 0 0 0-.265.455zm.742-1.577 1.758-1 1.762 1v2l-1.755 1-1.762-1z';

const pathIcon = (d) => `<svg class="src-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
const fallbackIcon = (letter) => `<svg class="src-logo" viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="16.6" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-weight="700" font-size="13" fill="currentColor">${letter}</text></svg>`;
const logo = (si, letter) => (si ? pathIcon(si.path) : fallbackIcon(letter));

export const AI_MODELS = [
  {
    id: 'mistral', name: 'Mistral AI', logo: logo(siMistralai, 'M'), privacy: 'EU company',
    note: 'Mistral’s own models, from a French company. Needs an API key from console.mistral.ai (there is a free plan). Mistral sees what you send to it.',
    fields: [
      { key: 'apiKey', label: 'API key', placeholder: 'Paste your Mistral API key', secret: true },
      { key: 'model', label: 'Model', default: 'mistral-large-latest', placeholder: 'mistral-large-latest', listModels: true },
    ],
  },
  {
    id: 'claude', name: 'Claude', logo: logo(siClaude, 'C'), privacy: 'Not private',
    note: 'Anthropic’s Claude. Needs an API key from console.anthropic.com (paid per use). Anthropic sees what you send to it.',
    fields: [
      { key: 'apiKey', label: 'API key', placeholder: 'Paste your Anthropic API key', secret: true },
      {
        key: 'model', label: 'Model', default: 'claude-opus-5-5',
        options: [
          ['claude-opus-5-5', 'Claude Opus 5.5 (most capable)'],
          ['claude-sonnet-5-5', 'Claude Sonnet 5.5 (faster, cheaper)'],
          ['claude-haiku-5-5', 'Claude Haiku 5.5 (fastest, cheapest)'],
        ],
      },
    ],
  },
  {
    id: 'chatgpt', name: 'ChatGPT', logo: `<svg class="src-logo" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="${OPENAI_PATH}"/></svg>`, privacy: 'Not private',
    note: 'OpenAI’s models. Needs an API key from platform.openai.com (paid per use). OpenAI sees what you send to it.',
    fields: [
      { key: 'apiKey', label: 'API key', placeholder: 'Paste your OpenAI API key', secret: true },
      { key: 'model', label: 'Model', default: 'gpt-5-mini', placeholder: 'gpt-5-mini', listModels: true },
    ],
  },
  {
    id: 'ollama', name: 'Ollama (self-hosted)', logo: logo(siOllama, 'O'), privacy: 'Fully private',
    note: 'An AI model on your own computer or server with the free Ollama app. Nothing leaves your own devices.',
    fields: [
      { key: 'url', label: 'Ollama address', default: 'http://localhost:11434', placeholder: 'http://localhost:11434' },
      { key: 'model', label: 'Model', default: 'qwen2.5:7b', placeholder: 'qwen2.5:7b', listModels: true },
    ],
  },
];
const DEFAULT_MODEL = 'mistral'; // until the person picks their own default
const byId = (id) => AI_MODELS.find((m) => m.id === id);

/* ---------------- Settings (this browser only) ----------------
 * Like the translation providers: tapping a model uses it for this visit;
 * "Make default" uses it every time the page opens. */
const STORE_KEY = 'tr.ai';
const SESSION_KEY = 'tr.ai.inUse';
function readStore() {
  try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch { return {}; }
}
function writeStore(s) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}
export function getAiSettings() {
  const s = readStore();
  const defaultId = byId(s.defaultId) ? s.defaultId : DEFAULT_MODEL;
  let inUse = null;
  try { inUse = sessionStorage.getItem(SESSION_KEY); } catch { /* blocked */ }
  const id = byId(inUse) ? inUse : defaultId;
  const fields = {};
  for (const m of AI_MODELS) for (const f of m.fields) fields[m.id + '.' + f.key] = (s.fields || {})[m.id + '.' + f.key] ?? f.default ?? '';
  return { id, defaultId, fields };
}
export function useAiModel(id) {
  try { sessionStorage.setItem(SESSION_KEY, id); } catch { /* blocked */ }
}
export function setDefaultAi(id) {
  const s = readStore();
  s.defaultId = id;
  writeStore(s);
  useAiModel(id);
}
export function setAiField(modelId, key, value) {
  const s = readStore();
  s.fields = { ...(s.fields || {}), [modelId + '.' + key]: value };
  writeStore(s);
}
export const isDefaultAi = (id) => getAiSettings().defaultId === id;

/** What the chat panel shows: the model's name and its chosen variant. */
export function currentAiLabel() {
  const { id, fields } = getAiSettings();
  const m = byId(id);
  const model = fields[id + '.model'];
  const opt = m.fields.find((f) => f.key === 'model')?.options?.find((o) => o[0] === model);
  return { name: m.name, model: opt ? opt[1].replace(/ \(.*\)$/, '') : model };
}

/** Whether the chosen model can be used (has an API key, where one is needed). */
export function aiReady() {
  const { id, fields } = getAiSettings();
  return id === 'ollama' || !!fields[id + '.apiKey'];
}

/* ---------------- Errors ---------------- */
export class AiError extends Error {}
const trimSlash = (u) => String(u || '').trim().replace(/\/+$/, '');

async function failed(res, who) {
  let detail = '';
  try {
    const body = await res.json();
    detail = body?.error?.message || body?.message || body?.detail || (typeof body?.error === 'string' ? body.error : '');
  } catch { /* not JSON */ }
  if (res.status === 401 || res.status === 403) return new AiError(`${who} didn’t accept the API key. Check it under AI model.`);
  if (res.status === 404) return new AiError(`${who} doesn’t know this model${detail ? ': ' + detail : ''}. Pick another model under AI model.`);
  if (res.status === 429) return new AiError(`${who} says you’ve sent too many requests or your credit has run out. Try again later.`);
  return new AiError(`${who} answered with an error (${res.status})${detail ? ': ' + detail : ''}.`);
}

/* ---------------- Streaming helpers ---------------- */
// Server-sent events from an OpenAI-style chat API (ChatGPT, Mistral).
async function readSse(res, onText, signal) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  for (;;) {
    if (signal?.aborted) { reader.cancel().catch(() => {}); break; }
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return full;
      try {
        const piece = JSON.parse(data)?.choices?.[0]?.delta?.content;
        if (typeof piece === 'string' && piece) { full += piece; onText(piece); }
      } catch { /* partial or keep-alive line */ }
    }
  }
  return full;
}

// Newline-delimited JSON from Ollama.
async function readNdjson(res, onText, signal) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  for (;;) {
    if (signal?.aborted) { reader.cancel().catch(() => {}); break; }
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      try {
        const obj = JSON.parse(line);
        if (obj.error) throw new AiError('Ollama: ' + obj.error);
        const piece = obj.message?.content;
        if (piece) { full += piece; onText(piece); }
      } catch (err) { if (err instanceof AiError) throw err; }
    }
  }
  return full;
}

/* ---------------- The models ---------------- */
async function openAiStyle(url, who, key, model, system, messages, onText, signal) {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({ model, stream: true, messages: [{ role: 'system', content: system }, ...messages] }),
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    // OpenAI's error answers can't be read by a web page, so a wrong key looks like a network problem.
    throw new AiError(who === 'OpenAI'
      ? 'Couldn’t get an answer from OpenAI. Check your internet connection and your API key under AI model.'
      : `Couldn’t reach ${who}. Check your internet connection.`);
  }
  if (!res.ok) throw await failed(res, who);
  return readSse(res, onText, signal);
}

async function claude(key, model, system, messages, onText, signal) {
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
  // Server-side fallback: if a safety check declines, the API retries on another model by itself.
  // Claude Haiku 5.5 has no server-side fallback.
  const fallback = model === 'claude-haiku-5-5' ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' };
  try {
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 16000,
      system,
      messages,
      output_config: { effort: 'medium' },
      ...fallback,
    }, { signal });
    stream.on('text', (delta) => onText(delta));
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') throw new AiError('Claude declined to answer this. Try asking in another way.');
    return message.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  } catch (err) {
    if (err instanceof AiError || err.name === 'AbortError' || signal?.aborted) throw err;
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) throw new AiError('Anthropic didn’t accept the API key. Check it under AI model.');
    if (err instanceof Anthropic.NotFoundError) throw new AiError('Anthropic doesn’t know this model. Pick another one under AI model.');
    if (err instanceof Anthropic.RateLimitError) throw new AiError('Anthropic says you’ve sent too many requests. Try again in a moment.');
    if (err instanceof Anthropic.APIConnectionError) throw new AiError('Couldn’t reach Anthropic. Check your internet connection.');
    if (err instanceof Anthropic.APIError) throw new AiError(`Anthropic answered with an error${err.status ? ' (' + err.status + ')' : ''}: ${err.message}`);
    throw new AiError('Something went wrong talking to Claude.');
  }
}

/**
 * Why Ollama couldn't be reached. A browser can't tell "server off" from
 * "server refuses this website", so ask once more without reading the answer
 * (no-cors): if that gets through, the server is up and only blocks this site.
 */
async function ollamaUnreachable(base) {
  const url = trimSlash(base);
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    await fetch(url + '/api/tags', { mode: 'no-cors', signal: ctrl.signal });
    clearTimeout(timer);
    const err = new AiError('Your Ollama server is running, but it doesn’t allow this website yet.');
    err.ollamaBlocked = { url, origin: location.origin };
    return err;
  } catch {
    return new AiError('Couldn’t reach Ollama. Check the address and that Ollama is running.');
  }
}

async function ollama(base, model, system, messages, onText, signal) {
  let res;
  try {
    res = await fetch(trimSlash(base) + '/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, stream: true, messages: [{ role: 'system', content: system }, ...messages] }),
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw await ollamaUnreachable(base);
  }
  if (!res.ok) throw await failed(res, 'Ollama');
  return readNdjson(res, onText, signal);
}

/**
 * Send the conversation to the chosen model. `messages` is
 * [{ role: 'user' | 'assistant', content: string }, ...]; text arrives
 * piece by piece through onText. Resolves with the whole answer.
 */
export async function chat({ system, messages, onText, signal }) {
  const { id, fields } = getAiSettings();
  const key = (fields[id + '.apiKey'] || '').trim();
  const model = (fields[id + '.model'] || '').trim() || byId(id).fields.find((f) => f.key === 'model').default;
  if (id !== 'ollama' && !key) throw new AiError(`Add your ${byId(id).name} API key under AI model first.`);
  if (id === 'mistral') return openAiStyle('https://api.mistral.ai/v1/chat/completions', 'Mistral AI', key, model, system, messages, onText, signal);
  if (id === 'chatgpt') return openAiStyle('https://api.openai.com/v1/chat/completions', 'OpenAI', key, model, system, messages, onText, signal);
  if (id === 'claude') return claude(key, model, system, messages, onText, signal);
  return ollama(fields['ollama.url'], model, system, messages, onText, signal);
}

/** The models a service offers, for the model picker (Mistral, ChatGPT, Ollama). */
export async function listModels(id) {
  const { fields } = getAiSettings();
  const key = (fields[id + '.apiKey'] || '').trim();
  let res;
  try {
    if (id === 'ollama') res = await fetch(trimSlash(fields['ollama.url']) + '/api/tags');
    else {
      if (!key) throw new AiError('Add the API key first.');
      const url = id === 'mistral' ? 'https://api.mistral.ai/v1/models' : 'https://api.openai.com/v1/models';
      res = await fetch(url, { headers: { Authorization: 'Bearer ' + key } });
    }
  } catch (err) {
    if (err instanceof AiError) throw err;
    if (id === 'ollama') throw await ollamaUnreachable(fields['ollama.url']);
    throw new AiError('Couldn’t reach the service.');
  }
  if (!res.ok) throw await failed(res, byId(id).name);
  const body = await res.json();
  const names = id === 'ollama' ? (body.models || []).map((m) => m.name) : (body.data || []).map((m) => m.id);
  // Only chat models where that can be told from the name.
  const chatOnly = id === 'chatgpt' ? names.filter((n) => /^(gpt|o\d|chatgpt)/.test(n) && !/(audio|realtime|tts|transcribe|image|search|embedding)/.test(n)) : names;
  return [...new Set(chatOnly)].sort();
}

/** Checks the connection and the key without using credit: lists the service's models. */
export async function testAi(id) {
  if (id !== 'claude') return listModels(id);
  const { fields } = getAiSettings();
  const key = (fields['claude.apiKey'] || '').trim();
  if (!key) throw new AiError('Add the API key first.');
  try {
    const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
    const page = await client.models.list({ limit: 20 });
    return page.data.map((m) => m.id);
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) throw new AiError('Anthropic didn’t accept the API key.');
    if (err instanceof Anthropic.APIConnectionError) throw new AiError('Couldn’t reach Anthropic. Check your internet connection.');
    if (err instanceof Anthropic.APIError) throw new AiError(`Anthropic answered with an error${err.status ? ' (' + err.status + ')' : ''}.`);
    throw new AiError('Couldn’t reach Anthropic.');
  }
}

/* ---------------- What the AI is told ---------------- */
export function systemPrompt({ sourceText, sourceLang, targetLang, translation, provider }) {
  return [
    'You help someone with a translation in Fairtaler Translate, a translator app.',
    'A machine translator translated the text below. Machine translators often miss context, tone and double meanings, so the person may ask you to explain the translation, check it, give alternatives, or explain words and grammar.',
    'Answer in the language the person writes to you in. Keep answers short and practical unless they ask for more. If the machine translation is wrong or unnatural, say so and give a better one.',
    'When you write Japanese, add the reading in hiragana for words with kanji, and romaji when it helps a learner.',
    '',
    `Original text (${sourceLang}):`,
    sourceText || '(empty)',
    '',
    `Machine translation into ${targetLang}${provider ? ' (by ' + provider + ')' : ''}:`,
    translation || '(no translation yet)',
  ].join('\n');
}
