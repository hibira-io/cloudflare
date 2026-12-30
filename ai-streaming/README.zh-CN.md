# Hibira AI 流式输出 Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · **简体中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming)

AI 聊天的后端，运行在你自己的 Cloudflare 账号。你的页面用 Vercel AI SDK 的 `useChat()` 搭配 [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk)，由这个 Worker 回答：它调用模型，再通过 [Hibira](https://hibira.io) 频道把回答流式发送出去。因为回答走的是频道而不是 HTTP 响应，所以：

- **关掉标签页也会继续生成**，刷新后会从当前进度接着显示；
- 同一个聊天的**每个标签页和设备**都能实时看到；
- **断线后能补回**错过的部分（频道历史）。

不需要 Redis、流存储，也不需要自己的服务器。默认用 Workers AI 运行模型，无需申请 API key；也支持 Anthropic 和任何 OpenAI 兼容的 API。

## 工作原理

**架构**

![架构图：Worker、每个聊天一个 Durable Object（保存对话）、AI 模型，以及 Hibira 私有频道](docs/architecture.zh-CN.svg)

**请求流程**

![请求流程：Durable Object 调用 AI 模型，再通过 Hibira 频道把回答流式传到每个标签页](docs/request-flow.zh-CN.svg)

- 页面把对话和用户的登录 token 一起发到 `/api/chat`。Worker 会校验 token（与 [`channel-auth`](../channel-auth/README.zh-CN.md) 相同的校验），并确认这个聊天属于该用户：聊天 ID 以用户 ID 开头，例如 `user_42-5f1c…`。
- 该聊天的 Durable Object 调用模型，边生成边把回答发布到 `private-ai-chat-<聊天 ID>`。请求会立即返回。
- Worker 同时也是这些频道的认证端点，所以只有聊天的所有者能收到。
- 回答完成后，Durable Object 会保存对话，用 `GET /api/chat/<聊天 ID>` 即可加载回来。
- 每个聊天同一时间只回答一个问题，每个用户每分钟最多 10 个问题。

每次回答的事件计入你 Hibira 套餐的消息数。刷新后续接需要频道历史，Hobby 及以上套餐提供（在 app 设置中开启）。

## 部署

1. 在 [Hibira 控制台](https://hibira.io/console)打开你的 app，复制 ID、key 和 secret，并在设置中开启频道历史。
2. 点击上方的 **Deploy to Cloudflare**，填写：

   | 配置 | 填写内容 |
   | --- | --- |
   | `HIBIRA_APP_ID` | 你的 app ID |
   | `HIBIRA_KEY` | 你的 app key |
   | `HIBIRA_SECRET` | 你的 app secret（保存为 secret） |
   | `JWKS_URL` | 登录服务的公钥。Clerk、Auth0、Supabase、Firebase 和 Cloudflare Access 的配置见 [`channel-auth`](../channel-auth/README.zh-CN.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 可选，额外校验 token |
   | `MODEL` | 默认 `@cf/meta/llama-3.3-70b-instruct-fp8-fast`（Workers AI）。`anthropic/<model>` 需要 `ANTHROPIC_API_KEY` secret；`openai/<model>` 需要 `OPENAI_API_KEY` secret，其他 OpenAI 兼容 API 再加 `OPENAI_BASE_URL` |
   | `SYSTEM_PROMPT` | 每次聊天前给助手的指示 |
   | `ALLOWED_ORIGINS` | 你的网站地址，例如 `https://shop.example.com` |

   填写 Cloudflare 表单时：

   - 如果它要你先连接 GitHub，连好之后不一定会回到这个模板，再点一次上方的按钮就行。
   - 每个字段都不能留空。用不到的可选设置，保留 `none` 即可。
   - 浏览器可能会自动填入保存过的邮箱和密码，粘贴你的设置前请先清掉。

3. 在你的页面中：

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

   要重新打开某个聊天时，带上同样的 `Authorization` header 调用 `GET ${worker}/api/chat/<聊天 ID>`，把结果作为 `initialMessages`。

`getToken()` 返回用户当前的登录 token；pusher-js 是同步取值，所以用 `currentToken` 保存最新的 token。

## 不用按钮部署

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/ai-streaming
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY, JWKS_URL and MODEL in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` 会用替身模型运行测试。

## 注意事项

- **费用。** Workers AI 每天有免费额度，超出后由 Cloudflare 按用量计费。这个 Worker 用 Durable Objects 免费套餐就够了。每个用户的上限可以在 `wrangler.jsonc` 的 `ratelimits` 中调整。
- **长回答。** 一次回答最多可以运行 15 分钟。`MAX_OUTPUT_TOKENS`（默认 2000）和 `MAX_MESSAGES`（默认 40，发给模型并保存的对话条数）限制每次的长度。
- **访客。** 公开 demo 可以设置 `ALLOW_GUESTS=true`，无需登录也能回答；页面要在 body 中发送 `user_id`，聊天 ID 使用 `guest-<user_id>-…`。这样任何人都能用到你的模型额度，请保留频率限制。
- **停止。** 浏览器的 `stop()` 只是停止读取，Worker 上的回答会继续完成并保存。
- **设置状态页。** 用浏览器打开 Worker 自己的地址，就能看到设置是否完成、还缺哪些设置，以及要调用的地址。页面按浏览器语言显示，也不会显示任何设置的值。
