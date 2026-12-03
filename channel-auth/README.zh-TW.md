# Hibira 頻道驗證 Cloudflare Worker

[English](README.md) · **繁體中文** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth)

[Hibira](https://hibira.io) 的私人頻道和 presence 頻道需要一個驗證端點：一個小型伺服器，確認訪客是誰，再用你的 app secret 幫訂閱簽名。這個 Worker 就是那個端點，部署在你自己的 Cloudflare 帳號，適合本身沒有後端的網站和 App：靜態網站、Jamstack、Webflow 或 Framer 頁面，以及用 Clerk、Auth0、Supabase 或 Firebase 登入的手機 App。

## 運作方式

- 網站的登入方式不用改。瀏覽器發驗證請求時，會一起送出使用者的 token（登入服務發的 JWT）。
- Worker 用登入服務的公開金鑰檢查 token，再用你的規則檢查頻道，例如「使用者可以加入 `private-user-<自己的 ID>` 和任何 `presence-` 頻道」。
- 檢查通過後，用 app secret 簽名，回傳 pusher-js、Laravel Echo 和其他 Pusher 用戶端需要的格式。secret 不會離開 Cloudflare，也不會儲存任何資料。
- 它也會幫使用者登入（`pusher.signin()`）簽名，Chat API 和 server-to-user 事件會用到。

連線數和訊息照常計入你的 Hibira 方案。

## 部署

1. 在 [Hibira 後台](https://hibira.io/console)打開你的 app，複製它的 key 和 secret。
2. 按上方的 **Deploy to Cloudflare**，填入：

   | 設定 | 要填什麼 |
   | --- | --- |
   | `HIBIRA_KEY` | 你的 app key |
   | `HIBIRA_SECRET` | 你的 app secret（存成 secret） |
   | `JWKS_URL` | 登入服務的公開金鑰（見下表） |
   | `JWT_ISSUER` | token 帶的 `iss`。可不填，建議填 |
   | `JWT_AUDIENCE` | token 帶的 `aud`，登入服務有設定的話 |
   | `CHANNELS` | 登入使用者可以加入的頻道。預設 `private-user-{id},presence-*` |
   | `USER_INFO` | presence 頻道裡其他成員看得到的 token claim。預設 `name,picture` |
   | `ALLOWED_ORIGINS` | 你的網站網址，例如 `https://shop.example.com`。`*` 代表全部允許 |

3. 讓用戶端指向這個 Worker：

   ```js
   const pusher = new Pusher('YOUR_APP_KEY', {
     cluster: 'hkg', // required by pusher-js, unused once wsHost is set
     wsHost: 'ws.hibira.io',
     forceTLS: true,
     enabledTransports: ['ws', 'wss'],
     channelAuthorization: {
       endpoint: 'https://hibira-channel-auth.YOUR-SUBDOMAIN.workers.dev/pusher/auth',
       headersProvider: () => ({ Authorization: `Bearer ${getToken()}` }),
     },
     userAuthentication: {
       endpoint: 'https://hibira-channel-auth.YOUR-SUBDOMAIN.workers.dev/pusher/user-auth',
       headersProvider: () => ({ Authorization: `Bearer ${getToken()}` }),
     },
   });
   pusher.subscribe(`private-user-${userId}`);
   ```

   `getToken()` 回傳使用者目前的登入 token，例如 `await clerk.session.getToken()` 或 Supabase session 的 `access_token`。不能送 header 的用戶端，也可以改用 `token` 表單欄位傳送。

### 登入服務

| 登入服務 | `JWKS_URL` | `JWT_ISSUER` | `JWT_AUDIENCE` |
| --- | --- | --- | --- |
| Clerk | `https://YOUR-FRONTEND-API/.well-known/jwks.json` | `https://YOUR-FRONTEND-API` | |
| Auth0 | `https://YOUR-TENANT.auth0.com/.well-known/jwks.json` | `https://YOUR-TENANT.auth0.com/` | 你的 API identifier |
| Supabase | `https://PROJECT.supabase.co/auth/v1/.well-known/jwks.json` | `https://PROJECT.supabase.co/auth/v1` | `authenticated` |
| Firebase | `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` | `https://securetoken.google.com/PROJECT-ID` | `PROJECT-ID` |
| Cloudflare Access | `https://TEAM.cloudflareaccess.com/cdn-cgi/access/certs` | `https://TEAM.cloudflareaccess.com` | 應用程式的 AUD 標籤 |
| 你自己的伺服器 | 它的 JWKS 網址，或設定 `JWT_SECRET` secret 改用 HS256 token | | |

接受 RS256、ES256 和 HS256 token，而且 token 必須有 `exp`。還在用舊版 JWT secret 的 Supabase 專案：`JWKS_URL` 留空，改執行 `npx wrangler secret put JWT_SECRET`。Supabase 把名字放在 `user_metadata` 底下，所以 `USER_INFO` 要設成 `name=user_metadata.full_name,avatar_url=user_metadata.avatar_url`。

用 Cloudflare Access 的話，把 Worker 掛在受保護主機名稱底下的路由，例如 `admin.example.com/pusher/*`。Access 會自己在 `Cf-Access-Jwt-Assertion` header 帶上 token，用戶端不用設 `headersProvider`。

## 頻道規則

`CHANNELS` 用逗號分隔。每條規則裡，`{id}` 是使用者 ID（`sub` claim，或 `USER_ID_CLAIM` 指定的 claim），`{任何名稱}` 是 token 裡同名的 claim（用點號取巢狀欄位），`*` 代表名稱的其餘部分。

| 規則 | 使用者可以加入 |
| --- | --- |
| `private-user-{id}` | 只有自己的私人頻道 |
| `presence-*` | 任何 presence 頻道 |
| `private-org-{org_id}-*` | 自己組織的私人頻道，依 `org_id` claim |
| `presence-room-*,private-user-{id}` | 遊戲房間和自己的頻道 |

頻道名稱不能用的字元會變成 `_`，所以 Auth0 的 `auth0|abc` 要加入的是 `private-user-auth0_abc`。公開頻道不需要驗證，`private-encrypted-` 頻道不在這裡簽。

## 訪客

沒有登入的小遊戲或 demo，可以把 `ALLOW_GUESTS` 設成 `true`。沒有 token 的請求會拿到 `guest-<送來的 user_id>` 這個 ID 和送來的名字，一樣套用 `CHANNELS` 規則。訪客 ID 一定以 `guest-` 開頭，所以訪客絕對拿不到登入使用者的私人頻道。

## 不用按鈕部署

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/channel-auth
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY, JWKS_URL and the rules in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` 會執行測試。本機測試時，把 `HIBIRA_SECRET=...` 放進 `.dev.vars`，再執行 `npx wrangler dev`。

## 小提醒

- **更換 secret。** 在後台更換 app secret 後，用新的值執行 `npx wrangler secret put HIBIRA_SECRET`。
- **費用。** Workers 免費方案每天有 10 萬次請求。每次訂閱私人或 presence 頻道算一次請求。
- **自訂網域。** 在 Worker 的 **Settings → Domains & Routes** 可以幫它設定你自己網域下的網址，例如 `auth.example.com`。
