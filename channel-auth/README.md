# Hibira channel auth as a Cloudflare Worker

**English** · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth)

Private and presence channels on [Hibira](https://hibira.io) need an auth
endpoint: a small server that checks who the visitor is and signs the
subscription with your app secret. This Worker is that endpoint, on your own
Cloudflare account, for sites and apps that have no backend of their own:
static sites, Jamstack, Webflow or Framer pages, and mobile apps that sign in
with Clerk, Auth0, Supabase or Firebase.

## How it works

**Architecture**

![Architecture: one Worker with your app secret and channel rules, your login provider, and Hibira channels](docs/architecture.svg)

**Request flow**

![Request flow: the Worker checks the login token and signs the subscription, and the browser connects to Hibira directly](docs/request-flow.svg)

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
   | `PUBLISH` | Optional: channels a signed-in user may send to through `/publish`, same rules as `CHANNELS`. `none` keeps it off |
   | `PUBLISH_EVENTS` | Optional: event names they may send, for example `message,reaction`. Default `*` |
   | `HIBIRA_APP_ID` | Your app ID, needed only with `PUBLISH` |

   On Cloudflare's form:

   - If it asks you to connect GitHub first, it may not return to this template afterwards. Press the button above again.
   - No field can be left blank. Keep `none` in the optional settings you don't use.
   - Your browser may put a saved email and password into the fields. Clear them before you paste your own values.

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
| Cloudflare Access | `https://TEAM.cloudflareaccess.com/cdn-cgi/access/certs` | `https://TEAM.cloudflareaccess.com` | Your application's AUD tag |
| Your own server | Its JWKS address, or set the `JWT_SECRET` secret for HS256 tokens | | |

RS256, ES256 and HS256 tokens are accepted, and `exp` is required. Supabase
projects that still use the legacy JWT secret: leave `JWKS_URL` as `none` and
`npx wrangler secret put JWT_SECRET`. Supabase keeps the name under
`user_metadata`, so set `USER_INFO` to `name=user_metadata.full_name,avatar_url=user_metadata.avatar_url`.

With Cloudflare Access, put the Worker on a route under the protected hostname, such as `admin.example.com/pusher/*`. Access sends the token in the `Cf-Access-Jwt-Assertion` header itself, so the client needs no `headersProvider`.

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

## Sending messages without a backend

The Worker lets your visitors join private and presence channels. To send something to a channel, pick one of three ways:

| Way | Good for | What checks the sender |
| --- | --- | --- |
| Client events | Typing indicators, live cursors, "seen" marks, game moves | Hibira: only on private and presence channels this Worker signed |
| This Worker's `/publish` | Chat messages, comments, votes, reactions | This Worker: the login token and your `PUBLISH` rules |
| Your database or a no-code tool | Order status, new rows, form entries | The tool, which keeps your app secret |

![A live chat on a static page: messages go through this Worker's /publish, and "Kai is typing…" is a client event.](https://hibira.io/portal/articles/demo-realtime-without-backend-en.webp)

### Client events

Turn on **Client events** in your app's settings at hibira.io. A browser on a private or presence channel can then send an event whose name starts with `client-` to everyone else on that channel:

```js
const room = pusher.subscribe('presence-room-1');
room.trigger('client-typing', { name: 'Mei' });
room.bind('client-typing', (data) => showTyping(data.name));
```

The sender doesn't get its own event back, nothing checks what it says, and each connection can send up to 10 a second. Use them for things that are fine to miss and need no checking.

### Publish through this Worker

Set `PUBLISH` to the channels signed-in users may send to, `PUBLISH_EVENTS` to the event names, and `HIBIRA_APP_ID`. Your page then sends:

```js
await fetch('https://hibira-channel-auth.YOUR-SUBDOMAIN.workers.dev/publish', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getToken()}` },
  body: JSON.stringify({ channel: 'presence-room-1', event: 'message', data: { text: 'Hello' } }),
});
```

Everyone on the channel receives `message`, with `data.sender` filled in from the login token (`id` and the `USER_INFO` claims), so nobody can send as someone else. `data` must be a JSON object under 10 KB. Add `socket_id: pusher.connection.socket_id` to leave the sender's own tab out. `PUBLISH` uses the same `{id}`, `{claim}` and `*` as `CHANNELS`, and with `ALLOW_GUESTS` guests can send too, as `guest-` IDs. Each user may send 20 messages a minute; change that under `ratelimits` in `wrangler.jsonc`. Every send is one Worker request and one Hibira message.

### From your database or a no-code tool

When the message starts with a change in your data, let the place that sees the change send it with your app secret: a [Supabase](https://hibira.io/guides/supabase) Edge Function or a Firebase Cloud Function with a Pusher server library, or the Hibira nodes for [n8n](https://hibira.io/guides/n8n), [Make](https://hibira.io/guides/make), [Activepieces](https://hibira.io/guides/activepieces) and [Node-RED](https://hibira.io/guides/node-red). The secret stays there and never reaches the browser.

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
- **Setup page.** Open the Worker's own address in a browser to see whether the setup is complete, which settings are missing and the addresses to call. It shows in your browser's language and never shows a setting's value.
