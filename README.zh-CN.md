# Hibira on Cloudflare

[English](README.md) · [繁體中文](README.zh-TW.md) · **简体中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[Hibira](https://hibira.io) 的 Cloudflare Worker 一键部署模板。每个文件夹都能通过 **Deploy to Cloudflare** 按钮部署到你自己的 Cloudflare 账号：Worker 在网站旁边的边缘节点运行，队列、频道和设置都留在你的 Hibira 控制台。每个模板都能用 Workers 免费套餐。

| 模板 | 用途 | 部署 |
| --- | --- | --- |
| [`channel-auth`](channel-auth/README.zh-CN.md) | 私有频道、presence 频道和用户登录的认证端点，直接使用你现有登录服务（Clerk、Auth0、Supabase、Firebase）签发的 JWT。适合没有后端的网站和 App，也能让登录用户发送消息。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth) |
| [`waiting-room`](waiting-room/README.zh-CN.md) | 放在任何经过 Cloudflare 的网站前面的虚拟等候室，无需改代码。使用 [`@hibira-io/waiting-room`](https://github.com/hibira-io/waiting-room)。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room) |
| [`ai-streaming`](ai-streaming/README.zh-CN.md) | 用 Workers AI、Anthropic 或任何 OpenAI 兼容模型回答 AI 聊天，通过频道流式输出：关掉标签页也会生成完、每个标签页都能看到、刷新后可续接。搭配 [`useChat()`](https://ai-sdk.dev) 和 [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk)。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming) |
| [`chat`](chat/README.zh-CN.md) | 聊天室，可以是独立页面，也可以是网站上的一个按钮。访客能聊，会员也能用你原来的登录发言。消息由 Hibira 的 [Chat API](https://hibira.io/chat-api) 保存，可以发送图片和文件。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat) |
| [`chat-d1`](chat-d1/README.zh-CN.md) | 同一个聊天室，但消息存在你自己的 D1 数据库，保留几天由你决定，实时送达由 Hibira 负责。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1) |

每个文件夹都有自己的 README，说明各项配置，也提供不用按钮的部署方式。

## 开发

每个模板都是独立的 Worker。在文件夹里运行 `npm install` 和 `npm test` 即可跑测试（需要 Node 20 及以上）。

`node diagrams/build.mjs` 会根据 [`diagrams`](diagrams) 里的配置，重新绘制每个模板的架构图和请求流程图（`<template>/docs`）。
