# Hibira 聊天室 Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · **简体中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat)

一个做好的聊天室，跑在你自己的 Cloudflare 账号：可以当成独立页面，也可以用一行 HTML 放进任何网站。消息由 [Hibira](https://hibira.io) 保存并实时送达，你不用管数据库。

- 访客起个名字就能聊；网站会员用原来的登录，以自己的身份发言。
- 可以开很多个聊天室：公开的、每个团队或课程一间，或每个页面一间。
- 回复、表情、编辑、删除、链接、正在输入和在线名单。
- 管理员可以删除任何消息、屏蔽捣乱的人。
- 手机和电脑、浅色和深色都能用，界面有 7 种语言。
- 登录的会员可以发送图片和文件，每个最大 25 MB。

## 两个版本怎么选？

|   | `chat` | [`chat-d1`](../chat-d1/README.zh-CN.md) |
| --- | --- | --- |
| 消息存在哪里 | Hibira | 你自己的 D1 数据库 |
| 保留多久 | 免费版 30 天，付费聊天方案更久 | 你自己决定，每个聊天室可以不同 |
| 图片和文件 | 可以 | 不行 |
| 敏感词过滤、搜索、推送等 [Chat API](https://hibira.io/chat-api) 功能 | 有 | 可以用自己的数据表来做 |
| 费用怎么算 | 看每月有多少人发言，500 人以内免费 | 你的实时方案，加上 Cloudflare 用量 |
| 适合 | 想要最省事 | 消息必须留在自己的账号，或想用 SQL 查询 |

## 工作原理

**架构**

![架构图：Worker 存放你的配置，Hibira 提供 Chat API、保存消息和聊天室频道](docs/architecture.zh-CN.svg)

**请求流程**

![请求流程：Worker 确认发言的人是谁，Hibira 保存消息并实时送给聊天室里的每个人](docs/request-flow.zh-CN.svg)

- 访客是谁、能进哪些聊天室，都由 Worker 判断。app secret 不会离开 Worker。
- 访客会拿到 Worker 签发的通行证。访客只能起名字，不能指定 ID，所以没办法冒充别人发言。
- 聊天页和程序都是静态文件，不算 Worker 请求。

## 部署

1. 到 [Hibira 控制台](https://hibira.io/console)打开你的 app（没有就建一个），复制 ID、key 和 secret。
2. 点上方的 **Deploy to Cloudflare**，填入设置。先填前三项就能开始用。

   | 设置 | 要填什么 |
   | --- | --- |
   | `HIBIRA_APP_ID` | 你的 app ID |
   | `HIBIRA_KEY` | 你的 app key |
   | `HIBIRA_SECRET` | 你的 app secret（存成 secret） |
   | `CHAT_TITLE` | 显示在最上面的名称，例如 `小日子社群` |
   | `ACCENT_COLOR` | 你的品牌色，格式是 `#rrggbb` |
   | `ROOMS` | 聊天室，格式是 `id=名称`：`general=大厅,help=提问` |
   | `ALLOW_GUESTS` | `true`：起个名字就能聊；`read`：访客只能看；`false`：只限会员 |
   | `JWKS_URL` | 可选：登录服务的公钥，让会员以自己的身份发言。Clerk、Auth0、Supabase、Firebase 和 Cloudflare Access 的地址见 [`channel-auth`](../channel-auth/README.zh-CN.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 可选，额外校验 token |
   | `MODERATORS` | 可选：用户 ID，或 `claim:value`，例如 `role:moderator` |
   | `PAGE_ROOMS` | 可选：页面可以直接指定名称打开的聊天室，例如 `product-*` |
   | `ALLOWED_ORIGINS` | 可以显示聊天室的网站，例如 `https://www.example.com`；`*` 代表都可以 |
   | `ALLOW_FILES` | `true`：会员可以发送图片和文件 |

   填写 Cloudflare 表单时：

   - 如果它要你先连接 GitHub，连好之后不一定会回到这个模板，再点一次上方的按钮就行。
   - 每个字段都不能留空。用不到的可选设置，保留 `none` 即可。
   - 浏览器可能会自动填入保存过的邮箱和密码，粘贴你的设置前请先清掉。

3. 复制新 Worker 的网址，例如 `https://hibira-chat.YOUR-SUBDOMAIN.workers.dev`，到 Hibira 控制台的 app 设置，加进**允许的来源**。
4. 打开这个网址，后面加上 `/setup`。缺了什么它会告诉你，也会列出要贴到网站的那一行。网址本身就是聊天室。

## 放到你的网站

把这行贴在 `</body>` 前面。页面上会出现一个圆形按钮，点了才会加载聊天室。

```html
<script src="https://hibira-chat.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
```

这一行可以加的属性：

- `data-target="#chat"`: 直接显示在这个元素里，不用按钮
- `data-room="help"`: 打开指定的聊天室
- `data-position="left"`: `left`：按钮放左边
- `data-theme="dark"`: `light` 或 `dark`；不填就跟随访客的系统
- `data-lang="ja"`: `en`、`zh-TW`、`zh-CN`、`ja`、`ko`、`th` 或 `vi`；不填就用浏览器的语言
- `data-color="#0a7a55"`: 按钮的颜色

想让会员直接以网站上的身份聊天，先设置 `JWKS_URL`，再把这段放在上面那行之前：

```html
<script>
  window.hibiraChat = {
    getToken: () => clerk.session?.getToken(),
    signIn: () => location.assign('/login'),
  };
</script>
```

`getToken` 返回登录服务给页面的 token（访客就不用返回）。会员登录或登出后调用 `hibiraChat.refresh()`；想用自己的按钮打开聊天室，就调用 `hibiraChat.open()`。

## 按用途设置聊天室

| 你想要 | 这样设置 |
| --- | --- |
| 社群或活动聊天室 | `ROOMS`：`general=大厅,help=提问` |
| 每门课一间，只有学员能进 | `ROOMS`：`course-{courses}=课程 {courses}`，`ALLOW_GUESTS`：`false` |
| 每个客户的团队各一间 | `ROOMS`：`team-{org_id}=团队`，`ALLOW_GUESTS`：`false` |
| 每个商品或文章下面的讨论 | `PAGE_ROOMS`：`product-*`，页面上加 `data-room="product-42"` |
| 直播：大家都能看，会员才能发言 | `ALLOW_GUESTS`：`read` |

`{claim}` 会换成登录 token 里的值。如果是列表，每一项各一间；没有这个值的人看不到那间聊天室。`PAGE_ROOMS` 的聊天室，只要能用聊天的人都进得去，所以不要拿来放私密内容。

## 管理员

`MODERATORS` 列出的人，在每条消息上都会看到删除和屏蔽按钮。屏蔽对所有聊天室都有效。访客清掉浏览器数据就会拿到新的通行证，所以如果屏蔽一定要有效，请把 `ALLOW_GUESTS` 设成 `read` 或 `false`。封号、禁言、举报和敏感词过滤，在 Hibira 控制台该 app 的 Chat API 页面设置。

## 费用

- **Hibira。** Chat API 每月 500 位发言者以内免费，只看不发言的人不算。实时消息计入你的实时方案。详见[价格](https://hibira.io/zh-cn/pricing)。
- **Cloudflare。** Workers 免费方案每天有 10 万次请求。打开聊天室大约 5 次，发出一条消息 1 次，打开的页面每 5 分钟确认 1 次。新消息送到大家手上不需要请求。

## 不用按钮部署

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/chat
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY and ROOMS in wrangler.jsonc, then:
npm run deploy
```

想在自己的电脑试，把 `.dev.vars.example` 复制成 `.dev.vars`，填好后执行 `npm run dev`。`npm test` 会跑测试。

## 改外观

颜色在 `public/chat.css`，所有文字在 `public/text.js`。不需要构建，改完文件直接部署。
