# Hibira AI 串流 Cloudflare Worker

[English](README.md) · **繁體中文** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming)

AI 聊天的後端，跑在你自己的 Cloudflare 帳號。你的頁面用 Vercel AI SDK 的 `useChat()` 搭配 [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk)，由這個 Worker 回答：它呼叫模型，再透過 [Hibira](https://hibira.io) 頻道把回答串流出去。因為回答走的是頻道而不是 HTTP 回應，所以：

- **分頁關掉也會繼續寫完**，重新整理後會從目前的進度接著顯示；
- 同一個聊天的**每個分頁和裝置**都會即時看到；
- **連線斷掉也能補回**漏掉的部分（頻道歷史）。

不需要 Redis、串流儲存，也不需要自己的伺服器。預設用 Workers AI 跑模型，不用申請 API key；也支援 Anthropic 和任何 OpenAI 相容的 API。

## 運作方式

**架構**

![架構圖：Worker、每個聊天一個 Durable Object（保存對話）、AI 模型，以及 Hibira 私人頻道](docs/architecture.zh-TW.svg)

**請求流程**

![請求流程：Durable Object 呼叫 AI 模型，再透過 Hibira 頻道把回答串流到每個分頁](docs/request-flow.zh-TW.svg)

- 頁面把對話和使用者的登入 token 一起送到 `/api/chat`。Worker 會檢查 token（跟 [`channel-auth`](../channel-auth/README.zh-TW.md) 一樣的檢查），也確認這個聊天是他的：聊天 ID 以使用者 ID 開頭，例如 `user_42-5f1c…`。
- 這個聊天的 Durable Object 呼叫模型，邊寫邊把回答發到 `private-ai-chat-<聊天 ID>`。請求會立刻回應。
- Worker 同時也是這些頻道的驗證端點，所以只有聊天的主人收得到。
- 回答寫完後，Durable Object 會保存對話，用 `GET /api/chat/<聊天 ID>` 就能載回來。
- 每個聊天一次只回答一題，每位使用者每分鐘最多 10 題。

每次回答的事件會計入你 Hibira 方案的訊息數。重新整理後接續需要頻道歷史，Hobby 以上方案提供（在 app 設定裡開啟）。

## 部署

1. 在 [Hibira 後台](https://hibira.io/console)打開你的 app，複製 ID、key 和 secret，並在設定裡開啟頻道歷史。
2. 按上方的 **Deploy to Cloudflare**，填入：

   | 設定 | 要填什麼 |
   | --- | --- |
   | `HIBIRA_APP_ID` | 你的 app ID |
   | `HIBIRA_KEY` | 你的 app key |
   | `HIBIRA_SECRET` | 你的 app secret（存成 secret） |
   | `JWKS_URL` | 登入服務的公開金鑰。Clerk、Auth0、Supabase、Firebase 和 Cloudflare Access 的設定見 [`channel-auth`](../channel-auth/README.zh-TW.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 選填，額外檢查 token |
   | `MODEL` | 預設 `@cf/meta/llama-3.3-70b-instruct-fp8-fast`（Workers AI）。`anthropic/<model>` 需要 `ANTHROPIC_API_KEY` secret；`openai/<model>` 需要 `OPENAI_API_KEY` secret，其他 OpenAI 相容 API 再加 `OPENAI_BASE_URL` |
   | `SYSTEM_PROMPT` | 每次聊天前給助理的指示 |
   | `ALLOWED_ORIGINS` | 你的網站網址，例如 `https://shop.example.com` |

   填 Cloudflare 表單時：

   - 如果它要你先連接 GitHub，連好之後不一定會回到這個範本，再按一次上方的按鈕就好。
   - 每個欄位都不能留空。用不到的選填設定，保留 `none` 就行。
   - 瀏覽器可能會自動填入存過的 email 和密碼，貼上你的設定前請先清掉。

3. 在你的頁面：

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

   要重新打開某個聊天時，帶同樣的 `Authorization` header 呼叫 `GET ${worker}/api/chat/<聊天 ID>`，把結果當成 `initialMessages`。

`getToken()` 回傳使用者目前的登入 token；pusher-js 是同步取值，所以用 `currentToken` 保存最新的 token。

## 不用按鈕部署

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/ai-streaming
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY, JWKS_URL and MODEL in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` 會用替身模型跑測試。

## 小提醒

- **費用。** Workers AI 每天有免費額度，超過後由 Cloudflare 依用量計費。這個 Worker 用 Durable Objects 免費方案就夠了。每位使用者的上限可以在 `wrangler.jsonc` 的 `ratelimits` 調整。
- **長回答。** 一次回答最多可以跑 15 分鐘。`MAX_OUTPUT_TOKENS`（預設 2000）和 `MAX_MESSAGES`（預設 40，送給模型並保存的對話筆數）限制每次的長度。
- **訪客。** 公開 demo 可以設 `ALLOW_GUESTS=true`，不用登入也能回答；頁面要在 body 送 `user_id`，聊天 ID 用 `guest-<user_id>-…`。這樣任何人都能用到你的模型額度，記得保留頻率限制。
- **停止。** 瀏覽器的 `stop()` 只是停止讀取，Worker 上的回答會跑完並保存。
- **設定狀態頁。** 用瀏覽器打開 Worker 自己的網址，就能看到設定是否完成、還缺哪些設定，以及要呼叫的網址。頁面會依瀏覽器語言顯示，也不會顯示任何設定的值。
