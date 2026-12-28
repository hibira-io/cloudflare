# Hibira on Cloudflare

[English](README.md) · **繁體中文** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[Hibira](https://hibira.io) 的 Cloudflare Worker 一鍵部署範本。每個資料夾都能用 **Deploy to Cloudflare** 按鈕部署到你自己的 Cloudflare 帳號：Worker 在網站旁邊的邊緣節點執行，排隊、頻道和設定都留在你的 Hibira 後台。每個範本都能用 Workers 免費方案。

| 範本 | 用途 | 部署 |
| --- | --- | --- |
| [`channel-auth`](channel-auth/README.zh-TW.md) | 私人頻道、presence 頻道和使用者登入的驗證端點，直接用你現有登入服務（Clerk、Auth0、Supabase、Firebase）發的 JWT。適合沒有後端的網站和 App，也能讓登入的使用者發送訊息。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth) |
| [`waiting-room`](waiting-room/README.zh-TW.md) | 放在任何經過 Cloudflare 的網站前面的虛擬等候室，不用改程式。使用 [`@hibira-io/waiting-room`](https://github.com/hibira-io/waiting-room)。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room) |
| [`ai-streaming`](ai-streaming/README.zh-TW.md) | 用 Workers AI、Anthropic 或任何 OpenAI 相容模型回答 AI 聊天，透過頻道串流：分頁關掉也會寫完、每個分頁都看得到、重新整理能接續。搭配 [`useChat()`](https://ai-sdk.dev) 和 [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk)。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming) |
| [`chat`](chat/README.zh-TW.md) | 聊天室，可以是獨立頁面，也可以是網站上的一顆按鈕。訪客能聊，會員也能用你原本的登入發言。訊息由 Hibira 的 [Chat API](https://hibira.io/chat-api) 保存，可以傳圖片和檔案。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat) |
| [`chat-d1`](chat-d1/README.zh-TW.md) | 同一個聊天室，但訊息存在你自己的 D1 資料庫，保留幾天由你決定，即時送達由 Hibira 負責。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1) |

每個資料夾都有自己的 README，說明各項設定，也有不用按鈕的部署方式。

## 開發

每個範本都是獨立的 Worker。在資料夾裡執行 `npm install` 和 `npm test` 就能跑測試（需要 Node 20 以上）。

`node diagrams/build.mjs` 會依 [`diagrams`](diagrams) 裡的設定，重畫每個範本的架構圖和請求流程圖（`<template>/docs`）。
