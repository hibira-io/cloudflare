// Cloudflare Worker: AI chat answers streamed over Hibira channels.
//
// The browser's useChat() (Vercel AI SDK) with @hibira-io/ai-sdk's
// HibiraChatTransport posts to /api/chat. The Worker checks who is asking,
// then hands the run to the chat's Durable Object, which calls the model and
// publishes the answer to private-ai-chat-<chat id> as it is written. The
// answer keeps going after the tab closes, every tab and device on the chat
// sees it, and a reload picks up where it was. The finished conversation is
// kept in the Durable Object, so GET /api/chat/<id> loads it back.
//
// The same Worker is the auth endpoint for the chat channels: a user may only
// join chats whose id starts with their own user ID.
import { createHash, createHmac } from 'node:crypto';
import { DurableObject } from 'cloudflare:workers';
import { convertToModelMessages, createIdGenerator, streamText } from 'ai';
import { publishUIMessageStream } from '@hibira-io/ai-sdk/server';
import { statusPage } from './page.js';
import { channelSafe, cors, escape, hmac, identify, isOn, json, list, originAllowed, readForm, settings, text } from './auth.js';

const CHAT_ID = /^[A-Za-z0-9_\-=@,.;]{1,140}$/;

export default {
  async fetch(request, vars) {
    const env = settings(vars);
    const config = readConfig(env);
    const headers = cors(request, config);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method === 'GET' && new URL(request.url).pathname === '/') return statusPage(request, setupStatus(env));
    if (!config.ok) return json(500, { error: `set ${config.missing.join(' and ')} on this Worker` }, headers);
    if (!originAllowed(request, config)) return json(403, { error: 'origin not allowed' }, headers);

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');

    if (path.endsWith('/pusher/auth') && request.method === 'POST') {
      const form = await readForm(request);
      const socketId = form.get('socket_id') || '';
      const channel = form.get('channel_name') || '';
      if (!/^\d+\.\d+$/.test(socketId)) return json(400, { error: 'bad socket_id' }, headers);
      const who = await identify(request, form, config);
      if (!who.ok) return json(who.status, { error: who.error }, headers);
      const chatId = channel.startsWith('private-ai-chat-') ? channel.slice('private-ai-chat-'.length) : '';
      if (!ownsChat(who, chatId)) return json(403, { error: 'not your chat' }, headers);
      const signature = await hmac(config.secret, `${socketId}:${channel}`);
      return json(200, { auth: `${config.key}:${signature}` }, headers);
    }

    const chatPath = path.match(/\/api\/chat(?:\/([^/]+))?$/);
    if (chatPath) {
      if (request.method === 'GET' && chatPath[1]) {
        const chatId = decodeURIComponent(chatPath[1]);
        const who = await identify(request, new URLSearchParams(url.search), config);
        if (!who.ok) return json(who.status, { error: who.error }, headers);
        if (!ownsChat(who, chatId)) return json(403, { error: 'not your chat' }, headers);
        const res = await chatRoom(env, chatId).fetch('https://chat/messages');
        return json(200, await res.json(), headers);
      }
      if (request.method === 'POST' && !chatPath[1]) {
        let body;
        try {
          body = await request.json();
        } catch {
          return json(400, { error: 'send JSON' }, headers);
        }
        const fields = new Map([['user_id', String(body.user_id ?? '')], ['name', String(body.name ?? '')], ['token', String(body.token ?? '')]]);
        const who = await identify(request, fields, config);
        if (!who.ok) return json(who.status, { error: who.error }, headers);
        const chatId = String(body.id ?? '');
        if (!ownsChat(who, chatId)) return json(403, { error: 'not your chat' }, headers);
        if (!Array.isArray(body.messages) || body.messages.length === 0) return json(400, { error: 'no messages' }, headers);
        if (env.RUNS) {
          const { success } = await env.RUNS.limit({ key: who.id });
          if (!success) return json(429, { error: 'too many questions, try again in a minute' }, headers);
        }
        const res = await chatRoom(env, chatId).fetch('https://chat/run', {
          method: 'POST',
          body: JSON.stringify({ chatId, runId: body.runId, messages: body.messages.slice(-config.maxMessages) }),
        });
        return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
      }
      return json(405, { error: 'POST /api/chat or GET /api/chat/<id>' }, headers);
    }

    return text(404, 'Hibira AI streaming: POST /api/chat, GET /api/chat/<id>, POST /pusher/auth\n', headers);
  },
};

// One per chat: runs the model and keeps the finished conversation.
export class ChatRoom extends DurableObject {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/messages') {
      return Response.json({ messages: (await this.ctx.storage.get('messages')) ?? [] });
    }
    if (url.pathname !== '/run') return new Response('not found', { status: 404 });

    const { chatId, runId, messages } = await request.json();
    const running = await this.ctx.storage.get('running');
    if (running && running.until > Date.now()) return Response.json({ error: 'an answer is still being written' }, { status: 409 });

    const until = Date.now() + 15 * 60 * 1000;
    await this.ctx.storage.put('running', { runId, until });
    const config = readConfig(this.env);
    const done = this.run({ chatId, runId, messages, config }).finally(() => this.ctx.storage.delete('running'));
    this.ctx.waitUntil(done);
    return Response.json({ runId: runId ?? null }, { status: 202 });
  }

  async run({ chatId, runId, messages, config }) {
    const result = streamText({
      model: await pickModel(this.env),
      system: config.system || undefined,
      messages: await convertToModelMessages(messages),
      maxOutputTokens: config.maxTokens,
    });
    // The answer's id is saved with it and sent in the stream, so a page
    // reloaded just as the answer finishes shows it once, not twice.
    const stream = result.toUIMessageStream({
      originalMessages: messages,
      generateMessageId: createIdGenerator({ prefix: 'msg', size: 16 }),
      onFinish: async ({ messages: finished }) => {
        await this.ctx.storage.put('messages', finished.slice(-config.maxMessages));
      },
    });
    return publishUIMessageStream(hibiraClient(this.env), { chatId, runId, stream });
  }
}

function setupStatus(env) {
  const login = Boolean(env.JWT_SECRET) || isOn(env.ALLOW_GUESTS);
  const model = typeof env.MODEL === 'string' ? env.MODEL : '';
  return {
    template: 'ai-streaming',
    settings: [
      { name: 'HIBIRA_APP_ID', set: Boolean(env.HIBIRA_APP_ID), required: true },
      { name: 'HIBIRA_KEY', set: Boolean(env.HIBIRA_KEY), required: true },
      { name: 'HIBIRA_SECRET', set: Boolean(env.HIBIRA_SECRET), required: true },
      { name: 'JWKS_URL', set: Boolean(env.JWKS_URL), required: !login },
      { name: 'ALLOW_GUESTS', set: isOn(env.ALLOW_GUESTS), required: false },
      ...(model.startsWith('anthropic/') ? [{ name: 'ANTHROPIC_API_KEY', set: Boolean(env.ANTHROPIC_API_KEY), required: true }] : []),
      ...(model.startsWith('openai/') ? [{ name: 'OPENAI_API_KEY', set: Boolean(env.OPENAI_API_KEY), required: true }] : []),
      ...(!model || model.startsWith('@cf/') ? [{ name: 'AI', set: Boolean(env.AI), required: true }] : []),
    ],
    endpoints: ['POST /api/chat', 'GET /api/chat/<id>', 'POST /pusher/auth'],
  };
}

export function readConfig(env) {
  const missing = ['HIBIRA_APP_ID', 'HIBIRA_KEY', 'HIBIRA_SECRET'].filter((k) => !env[k]);
  const guests = isOn(env.ALLOW_GUESTS);
  if (!env.JWKS_URL && !env.JWT_SECRET && !guests) missing.push('JWKS_URL or JWT_SECRET (or ALLOW_GUESTS)');
  return {
    ok: missing.length === 0,
    missing,
    key: env.HIBIRA_KEY,
    secret: env.HIBIRA_SECRET,
    jwksUrl: env.JWKS_URL || '',
    jwtSecret: env.JWT_SECRET || '',
    issuer: env.JWT_ISSUER || '',
    audience: env.JWT_AUDIENCE || '',
    idClaim: env.USER_ID_CLAIM || 'sub',
    infoClaims: [],
    guests,
    origins: list(env.ALLOWED_ORIGINS ?? '*'),
    system: env.SYSTEM_PROMPT || '',
    maxMessages: Number(env.MAX_MESSAGES) || 40,
    maxTokens: Number(env.MAX_OUTPUT_TOKENS) || 2000,
  };
}

// A chat belongs to the user whose ID starts it: <user id>-<anything>.
export function ownsChat(who, chatId) {
  if (!CHAT_ID.test(chatId)) return false;
  return new RegExp(`^${escape(channelSafe(who.id))}-.+`).test(chatId);
}

export async function pickModel(env) {
  const name = env.MODEL || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
  if (typeof name !== 'string') return name;
  if (name.startsWith('@cf/')) {
    if (!env.AI) throw new Error('MODEL is a Workers AI model, but the AI binding is missing');
    const { createWorkersAI } = await import('workers-ai-provider');
    return createWorkersAI({ binding: env.AI })(name);
  }
  if (name.startsWith('anthropic/')) {
    const { createAnthropic } = await import('@ai-sdk/anthropic');
    return createAnthropic({ apiKey: env.ANTHROPIC_API_KEY })(name.slice('anthropic/'.length));
  }
  if (name.startsWith('openai/')) {
    const { createOpenAI } = await import('@ai-sdk/openai');
    return createOpenAI({ apiKey: env.OPENAI_API_KEY, baseURL: env.OPENAI_BASE_URL || undefined })(name.slice('openai/'.length));
  }
  throw new Error(`MODEL ${name}: use @cf/..., anthropic/... or openai/...`);
}

// The one call publishUIMessageStream needs: trigger(channel, event, data),
// signed like the Pusher HTTP API.
export function hibiraClient(env) {
  const host = env.HIBIRA_HOST || 'ws.hibira.io';
  return {
    async trigger(channel, event, data) {
      const path = `/apps/${env.HIBIRA_APP_ID}/events`;
      const body = JSON.stringify({ name: event, channels: [channel], data: typeof data === 'string' ? data : JSON.stringify(data) });
      const params = {
        auth_key: env.HIBIRA_KEY,
        auth_timestamp: String(Math.floor(Date.now() / 1000)),
        auth_version: '1.0',
        body_md5: createHash('md5').update(body).digest('hex'),
      };
      const query = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
      const signature = createHmac('sha256', env.HIBIRA_SECRET).update(`POST\n${path}\n${query}`).digest('hex');
      const res = await fetch(`https://${host}${path}?${query}&auth_signature=${signature}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      });
      if (!res.ok) throw new Error(`Hibira ${res.status}: ${await res.text()}`);
    },
  };
}

function chatRoom(env, chatId) {
  return env.CHAT.get(env.CHAT.idFromName(chatId));
}
