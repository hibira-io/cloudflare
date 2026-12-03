# Hibira on Cloudflare

One-click Cloudflare Worker templates for [Hibira](https://hibira.io). Each
folder deploys to your own Cloudflare account with the **Deploy to Cloudflare**
button: the Worker runs at the edge next to your site, and the queue, the
channels and your settings stay in your Hibira portal. Every template works on
the Workers free plan.

| Template | What it does | Deploy |
| --- | --- | --- |
| [`channel-auth`](channel-auth) | The auth endpoint for private and presence channels and user sign-in, using the JWTs your login already issues (Clerk, Auth0, Supabase, Firebase). For sites and apps with no backend. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth) |
| [`waiting-room`](waiting-room) | A virtual waiting room in front of any site behind Cloudflare, with no code changes. Uses [`@hibira-io/waiting-room`](https://github.com/hibira-io/waiting-room). | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room) |

Each folder has its own README with the settings and a way to deploy without
the button.

## Development

Every template is a standalone Worker with no runtime dependencies. In its
folder, `npm test` runs its tests (Node 20 or later).

## 中文摘要

Hibira 的 Cloudflare Worker 一鍵部署範本集。每個資料夾按 **Deploy to Cloudflare** 就能部署到你自己的 Cloudflare 帳號，Worker 在邊緣執行，排隊、頻道和設定都留在 Hibira 後台；全部都能用 Workers 免費方案。目前有：頻道驗證（`channel-auth`，用你現有登入服務的 JWT 簽私人／presence 頻道，適合沒有後端的網站和 App）和等候室。
