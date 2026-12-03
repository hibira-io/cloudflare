# Hibira on Cloudflare

[English](README.md) · **繁體中文** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[Hibira](https://hibira.io) 的 Cloudflare Worker 一鍵部署範本。每個資料夾都能用 **Deploy to Cloudflare** 按鈕部署到你自己的 Cloudflare 帳號：Worker 在網站旁邊的邊緣節點執行，排隊、頻道和設定都留在你的 Hibira 後台。每個範本都能用 Workers 免費方案。

| 範本 | 用途 | 部署 |
| --- | --- | --- |
| [`channel-auth`](channel-auth/README.zh-TW.md) | 私人頻道、presence 頻道和使用者登入的驗證端點，直接用你現有登入服務（Clerk、Auth0、Supabase、Firebase）發的 JWT。適合沒有後端的網站和 App。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth) |
| [`waiting-room`](waiting-room/README.zh-TW.md) | 放在任何經過 Cloudflare 的網站前面的虛擬等候室，不用改程式。使用 [`@hibira-io/waiting-room`](https://github.com/hibira-io/waiting-room)。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room) |

每個資料夾都有自己的 README，說明各項設定，也有不用按鈕的部署方式。

## 開發

每個範本都是獨立的 Worker。在資料夾裡執行 `npm install` 和 `npm test` 就能跑測試（需要 Node 20 以上）。
