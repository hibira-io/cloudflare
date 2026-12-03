# Hibira 频道认证 Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · **简体中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth)

[Hibira](https://hibira.io) 的私有频道和 presence 频道需要一个认证端点：一个小型服务器，确认访客身份，再用你的 app secret 为订阅签名。这个 Worker 就是这个端点，部署在你自己的 Cloudflare 账号，适合本身没有后端的网站和 App：静态网站、Jamstack、Webflow 或 Framer 页面，以及用 Clerk、Auth0、Supabase 或 Firebase 登录的移动 App。

## 工作原理

- 网站的登录方式不用改。浏览器发起认证请求时，会一并带上用户的 token（登录服务签发的 JWT）。
- Worker 用登录服务的公钥校验 token，再按你的规则检查频道，例如“用户可以加入 `private-user-<自己的 ID>` 和任意 `presence-` 频道”。
- 校验通过后，用 app secret 签名，返回 pusher-js、Laravel Echo 和其他 Pusher 客户端所需的格式。secret 不会离开 Cloudflare，也不保存任何数据。
- 它也会为用户登录（`pusher.signin()`）签名，Chat API 和 server-to-user 事件会用到。

连接数和消息照常计入你的 Hibira 套餐。

## 部署

1. 在 [Hibira 控制台](https://hibira.io/console)打开你的 app，复制它的 key 和 secret。
2. 点击上方的 **Deploy to Cloudflare**，填写：

   | 配置 | 填写内容 |
   | --- | --- |
   | `HIBIRA_KEY` | 你的 app key |
   | `HIBIRA_SECRET` | 你的 app secret（保存为 secret） |
   | `JWKS_URL` | 登录服务的公钥（见下表） |
   | `JWT_ISSUER` | token 中的 `iss`。可选，建议填写 |
   | `JWT_AUDIENCE` | token 中的 `aud`，如果登录服务有设置 |
   | `CHANNELS` | 已登录用户可以加入的频道。默认 `private-user-{id},presence-*` |
   | `USER_INFO` | presence 频道中其他成员能看到的 token claim。默认 `name,picture` |
   | `ALLOWED_ORIGINS` | 你的网站地址，例如 `https://shop.example.com`。`*` 表示全部允许 |

3. 让客户端指向这个 Worker：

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

   `getToken()` 返回用户当前的登录 token，例如 `await clerk.session.getToken()` 或 Supabase session 的 `access_token`。无法发送 header 的客户端，也可以用 `token` 表单字段传递。

### 登录服务

| 登录服务 | `JWKS_URL` | `JWT_ISSUER` | `JWT_AUDIENCE` |
| --- | --- | --- | --- |
| Clerk | `https://YOUR-FRONTEND-API/.well-known/jwks.json` | `https://YOUR-FRONTEND-API` | |
| Auth0 | `https://YOUR-TENANT.auth0.com/.well-known/jwks.json` | `https://YOUR-TENANT.auth0.com/` | 你的 API identifier |
| Supabase | `https://PROJECT.supabase.co/auth/v1/.well-known/jwks.json` | `https://PROJECT.supabase.co/auth/v1` | `authenticated` |
| Firebase | `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` | `https://securetoken.google.com/PROJECT-ID` | `PROJECT-ID` |
| Cloudflare Access | `https://TEAM.cloudflareaccess.com/cdn-cgi/access/certs` | `https://TEAM.cloudflareaccess.com` | 应用的 AUD 标签 |
| 你自己的服务器 | 它的 JWKS 地址，或设置 `JWT_SECRET` secret 使用 HS256 token | | |

支持 RS256、ES256 和 HS256 token，且 token 必须带 `exp`。仍在使用旧版 JWT secret 的 Supabase 项目：`JWKS_URL` 留空，改为运行 `npx wrangler secret put JWT_SECRET`。Supabase 把名字放在 `user_metadata` 下，所以 `USER_INFO` 要设为 `name=user_metadata.full_name,avatar_url=user_metadata.avatar_url`。

使用 Cloudflare Access 时，把 Worker 挂在受保护主机名下的路由上，例如 `admin.example.com/pusher/*`。Access 会自动在 `Cf-Access-Jwt-Assertion` header 中带上 token，客户端无需设置 `headersProvider`。

## 频道规则

`CHANNELS` 用逗号分隔。每条规则中，`{id}` 是用户 ID（`sub` claim，或 `USER_ID_CLAIM` 指定的 claim），`{任意名称}` 是 token 中同名的 claim（用点号访问嵌套字段），`*` 匹配名称的其余部分。

| 规则 | 用户可以加入 |
| --- | --- |
| `private-user-{id}` | 只有自己的私有频道 |
| `presence-*` | 任意 presence 频道 |
| `private-org-{org_id}-*` | 自己组织的私有频道，依据 `org_id` claim |
| `presence-room-*,private-user-{id}` | 游戏房间和自己的频道 |

频道名不允许的字符会变成 `_`，所以 Auth0 的 `auth0|abc` 要加入的是 `private-user-auth0_abc`。公开频道无需认证，`private-encrypted-` 频道不在这里签名。

## 访客

没有登录的小游戏或 demo，可以把 `ALLOW_GUESTS` 设为 `true`。没有 token 的请求会得到 `guest-<发送的 user_id>` 这个 ID 和发送的名字，同样适用 `CHANNELS` 规则。访客 ID 一定以 `guest-` 开头，所以访客无法拿到已登录用户的私有频道。

## 不用按钮部署

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/channel-auth
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY, JWKS_URL and the rules in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` 运行测试。本地测试时，把 `HIBIRA_SECRET=...` 写进 `.dev.vars`，再运行 `npx wrangler dev`。

## 注意事项

- **轮换 secret。** 在控制台轮换 app secret 后，用新值运行 `npx wrangler secret put HIBIRA_SECRET`。
- **费用。** Workers 免费套餐每天包含 10 万次请求。每次订阅私有或 presence 频道算一次请求。
- **自定义域名。** 在 Worker 的 **Settings → Domains & Routes** 可以为它设置你自己域名下的地址，例如 `auth.example.com`。
