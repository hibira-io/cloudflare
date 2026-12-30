# Hibira AI streaming as a Cloudflare Worker

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming)

The backend for an AI chat, on your own Cloudflare account. Your page uses
the Vercel AI SDK's `useChat()` with
[`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk), and this Worker
answers: it calls the model and streams the answer over a
[Hibira](https://hibira.io) channel. Because the answer travels over the
channel instead of the HTTP response:

- **it keeps going after the tab closes**, and a reload picks up the answer
  where it is;
- **every tab and device** on the chat sees it as it is written;
- **a dropped connection catches up** from channel history.

No Redis, no stream store and no server of your own. The model runs on
Workers AI by default, so there is no API key to get; Anthropic and any
OpenAI-compatible API work too.

## How it works

**Architecture**

![Architecture: a Worker, one Durable Object per chat with the conversation, an AI model, and a private Hibira channel](docs/architecture.svg)

**Request flow**

![Request flow: a Durable Object calls the AI model and streams the answer to every tab over a Hibira channel](docs/request-flow.svg)

- The page posts the conversation to `/api/chat` with the user's login token.
  The Worker checks the token (the same check as
  [`channel-auth`](../channel-auth)) and that the chat is theirs: a chat ID
  starts with the user's ID, such as `user_42-5f1c…`.
- The chat's Durable Object calls the model and publishes the answer to
  `private-ai-chat-<chat id>` as it is written. The request returns at once.
- The Worker is also the auth endpoint for those channels, so only the chat's
  owner can listen.
- When the answer is finished, the Durable Object keeps the conversation, and
  `GET /api/chat/<chat id>` loads it back.
- One answer at a time per chat, and at most 10 questions a minute per user.

Each answer's events count as messages on your Hibira plan. Resuming after a
reload needs channel history, on Hobby plans and up (turn it on in the app's
settings).

## Deploy

1. In the [Hibira portal](https://hibira.io/console), open your app, copy its
   ID, key and secret, and turn on channel history in its settings.
2. Press **Deploy to Cloudflare** above and fill in:

   | Setting | What to enter |
   | --- | --- |
   | `HIBIRA_APP_ID` | Your app ID |
   | `HIBIRA_KEY` | Your app key |
   | `HIBIRA_SECRET` | Your app secret (stored as a secret) |
   | `JWKS_URL` | Your login provider's public keys. See [`channel-auth`](../channel-auth#login-providers) for Clerk, Auth0, Supabase, Firebase and Cloudflare Access |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | Optional checks on the token |
   | `MODEL` | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` by default (Workers AI). `anthropic/<model>` needs the `ANTHROPIC_API_KEY` secret, `openai/<model>` the `OPENAI_API_KEY` secret and, for other OpenAI-compatible APIs, `OPENAI_BASE_URL` |
   | `SYSTEM_PROMPT` | What the assistant is told before every chat |
   | `ALLOWED_ORIGINS` | Your site's address, for example `https://shop.example.com` |

   On Cloudflare's form:

   - If it asks you to connect GitHub first, it may not return to this template afterwards. Press the button above again.
   - No field can be left blank. Keep `none` in the optional settings you don't use.
   - Your browser may put a saved email and password into the fields. Clear them before you paste your own values.

3. In your page:

   ```tsx
   import { useChat } from '@ai-sdk/react';
   import Pusher from 'pusher-js';
   import { HibiraChatTransport } from '@hibira-io/ai-sdk';

   const worker = 'https://hibira-ai-streaming.YOUR-SUBDOMAIN.workers.dev';
   const headers = async () => ({ Authorization: `Bearer ${await getToken()}` });

   const pusher = new Pusher('YOUR_APP_KEY', {
     cluster: 'hkg', // required by pusher-js, unused once wsHost is set
     wsHost: 'ws.hibira.io',
     forceTLS: true,
     channelAuthorization: {
       endpoint: `${worker}/pusher/auth`,
       headersProvider: () => ({ Authorization: `Bearer ${currentToken}` }),
     },
   });
   const transport = new HibiraChatTransport({ pusher, api: `${worker}/api/chat`, headers });

   // A chat ID starts with the user's ID.
   const chatId = `${userId}-${crypto.randomUUID()}`;

   export function Chat({ id = chatId, initialMessages }) {
     const { messages, sendMessage, status } = useChat({ id, messages: initialMessages, transport, resume: true });
     // ...
   }
   ```

   To reopen a chat, load `initialMessages` from
   `GET ${worker}/api/chat/<chat id>` with the same `Authorization` header.

`getToken()` returns your login's current token, and `currentToken` keeps its
latest value for pusher-js, which asks synchronously.

## Without the button

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/ai-streaming
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY, JWKS_URL and MODEL in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` runs the tests against a stand-in model.

## Good to know

- **Cost.** Workers AI includes a free daily allocation; past it, Cloudflare
  bills per use. Durable Objects on the free plan are
  enough for this Worker. Change the per-user limit in `ratelimits` in
  `wrangler.jsonc`.
- **Long answers.** An answer may run for up to 15 minutes. `MAX_OUTPUT_TOKENS`
  (default 2000) and `MAX_MESSAGES` (default 40, the history sent to the model
  and kept) bound each run.
- **Guests.** For a public demo, `ALLOW_GUESTS=true` answers without a login;
  the page then sends `user_id` in the body and uses `guest-<user_id>-…` as the
  chat ID. Anyone can then use your model allocation, so keep the rate limit.
- **Stopping.** `stop()` in the browser stops reading; the answer on the
  Worker runs to the end and is kept.
- **Setup page.** Open the Worker's own address in a browser to see whether the setup is complete, which settings are missing and the addresses to call. It shows in your browser's language and never shows a setting's value.
