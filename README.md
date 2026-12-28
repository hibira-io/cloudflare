# Hibira on Cloudflare

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

One-click Cloudflare Worker templates for [Hibira](https://hibira.io). Each
folder deploys to your own Cloudflare account with the **Deploy to Cloudflare**
button: the Worker runs at the edge next to your site, and the queue, the
channels and your settings stay in your Hibira portal. Every template works on
the Workers free plan.

| Template | What it does | Deploy |
| --- | --- | --- |
| [`channel-auth`](channel-auth) | The auth endpoint for private and presence channels and user sign-in, using the JWTs your login already issues (Clerk, Auth0, Supabase, Firebase, Cloudflare Access). For sites and apps with no backend; it can also let signed-in users send messages. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth) |
| [`waiting-room`](waiting-room) | A virtual waiting room in front of any site behind Cloudflare, with no code changes. Uses [`@hibira-io/waiting-room`](https://github.com/hibira-io/waiting-room). | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room) |
| [`ai-streaming`](ai-streaming) | AI chat answers streamed over a channel from Workers AI, Anthropic or any OpenAI-compatible model: they keep going after the tab closes, reach every tab and resume after a reload. For [`useChat()`](https://ai-sdk.dev) with [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk). | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming) |
| [`chat`](chat/README.md) | A chat room as a page or a button on your site, for guests and for members with your own login. Messages are stored by Hibira's [Chat API](https://hibira.io/chat-api), with pictures and files. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat) |
| [`chat-d1`](chat-d1/README.md) | The same chat room with the messages in your own D1 database, kept as many days as you choose. Hibira makes it live. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1) |

Each folder has its own README with the settings and a way to deploy without
the button.

## Development

Every template is a standalone Worker. In its folder, `npm install` and
`npm test` run its tests (Node 20 or later).

`node diagrams/build.mjs` redraws every template's architecture and
request flow diagrams (`<template>/docs`) from the specs in [`diagrams`](diagrams).
