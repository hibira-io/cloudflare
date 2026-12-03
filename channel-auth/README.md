# Hibira channel auth as a Cloudflare Worker

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth)

Private and presence channels on [Hibira](https://hibira.io) need an auth
endpoint: a small server that checks who the visitor is and signs the
subscription with your app secret. This Worker is that endpoint, on your own
Cloudflare account, for sites and apps that have no backend of their own:
static sites, Jamstack, Webflow or Framer pages, and mobile apps that sign in
with Clerk, Auth0, Supabase or Firebase.

## How it works

- Your site keeps its login. The browser sends the user's token (a JWT from
  your login provider) with the auth request.
- The Worker checks the token against your provider's public keys, then
  checks the channel against your rules, for example "a user may join
  `private-user-<their ID>` and any `presence-` channel".
- It signs the subscription with your app secret and answers in the format
  pusher-js, Laravel Echo and the other Pusher clients expect. The secret
  never leaves Cloudflare and nothing is stored.
- It also signs user sign-in (`pusher.signin()`), which the Chat API and
  server-to-user events use.

Your connections and messages count against your Hibira plan as usual.

## Deploy

1. In the [Hibira portal](https://hibira.io/console), open your app and copy
   its key and secret.
2. Press **Deploy to Cloudflare** above and fill in:

   | Setting | What to enter |
   | --- | --- |
   | `HIBIRA_KEY` | Your app key |
   | `HIBIRA_SECRET` | Your app secret (stored as a secret) |
   | `JWKS_URL` | Your login provider's public keys (table below) |
   | `JWT_ISSUER` | The `iss` your tokens carry. Optional, recommended |
   | `JWT_AUDIENCE` | The `aud` your tokens carry, where your provider sets one |
   | `CHANNELS` | Channels a signed-in user may join. Default `private-user-{id},presence-*` |
   | `USER_INFO` | Token claims other members see in presence channels. Default `name,picture` |
   | `ALLOWED_ORIGINS` | Your site's address, for example `https://shop.example.com`. `*` allows any |

3. Point your client at the Worker:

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

   `getToken()` returns your login's current token, for example
   `await clerk.session.getToken()` or the Supabase session's
   `access_token`. Clients that can't send headers can send it as a
   `token` form field instead.

### Login providers

| Provider | `JWKS_URL` | `JWT_ISSUER` | `JWT_AUDIENCE` |
| --- | --- | --- | --- |
| Clerk | `https://YOUR-FRONTEND-API/.well-known/jwks.json` | `https://YOUR-FRONTEND-API` | |
| Auth0 | `https://YOUR-TENANT.auth0.com/.well-known/jwks.json` | `https://YOUR-TENANT.auth0.com/` | Your API identifier |
| Supabase | `https://PROJECT.supabase.co/auth/v1/.well-known/jwks.json` | `https://PROJECT.supabase.co/auth/v1` | `authenticated` |
| Firebase | `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` | `https://securetoken.google.com/PROJECT-ID` | `PROJECT-ID` |
| Your own server | Its JWKS address, or set the `JWT_SECRET` secret for HS256 tokens | | |

RS256, ES256 and HS256 tokens are accepted, and `exp` is required. Supabase
projects that still use the legacy JWT secret: leave `JWKS_URL` empty and
`npx wrangler secret put JWT_SECRET`. Supabase keeps the name under
`user_metadata`, so set `USER_INFO` to `name=user_metadata.full_name,avatar_url=user_metadata.avatar_url`.

## Channel rules

`CHANNELS` is a comma-separated list. In each rule `{id}` is the user's ID
(the `sub` claim, or the claim named in `USER_ID_CLAIM`), `{anything}` is that
token claim (dots reach nested ones), and `*` matches the rest of the name.

| Rule | Lets a user join |
| --- | --- |
| `private-user-{id}` | Only their own private channel |
| `presence-*` | Any presence channel |
| `private-org-{org_id}-*` | Private channels of their organisation, from an `org_id` claim |
| `presence-room-*,private-user-{id}` | Game rooms and their own channel |

Characters a channel name can't hold become `_`, so Auth0's `auth0|abc` joins
`private-user-auth0_abc`. Public channels need no auth, and
`private-encrypted-` channels are not signed here.

## Guests

For games and demos without a login, set `ALLOW_GUESTS` to `true`. A request
without a token then gets the ID `guest-<user_id it sent>` and the name it
sent, and the same `CHANNELS` rules apply. Guest IDs always start with
`guest-`, so a guest can never take a signed-in user's private channel.

## Without the button

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/channel-auth
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY, JWKS_URL and the rules in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` runs the tests. For local testing, put `HIBIRA_SECRET=...` in
`.dev.vars` and run `npx wrangler dev`.

## Good to know

- **Secret rotation.** After you rotate the app secret in the portal, run
  `npx wrangler secret put HIBIRA_SECRET` with the new one.
- **Cost.** The Workers free plan covers 100,000 requests a day. Each
  subscription to a private or presence channel is one request.
- **Custom domain.** In the Worker's **Settings → Domains & Routes** you can
  give it an address on your own domain, such as `auth.example.com`.

## 中文摘要

私人頻道和 presence 頻道需要一個驗證端點，用 app secret 幫訂閱簽名。這個 Worker 就是那個端點，部署在你自己的 Cloudflare 帳號，適合沒有後端的網站和 App（靜態網站、Jamstack、Webflow、Framer、用 Clerk／Auth0／Supabase／Firebase 登入的手機 App）。按 **Deploy to Cloudflare**，填入 `HIBIRA_KEY`、`HIBIRA_SECRET`、登入服務的 `JWKS_URL`，再用 `CHANNELS` 設定規則（預設：使用者只能加入自己的 `private-user-{id}` 和任何 `presence-` 頻道）。前端在 pusher-js 的 `channelAuthorization` 和 `userAuthentication` 帶上登入 token 即可。Worker 只驗證和簽名，不存任何資料；secret 不會離開 Cloudflare。沒有登入的小遊戲可以開 `ALLOW_GUESTS`。
