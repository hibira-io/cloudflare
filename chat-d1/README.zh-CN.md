# Hibira 聊天室 Cloudflare Worker：消息存在你自己的 D1

[English](README.md) · [繁體中文](README.zh-TW.md) · **简体中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1)

一个做好的聊天室，跑在你自己的 Cloudflare 账号：可以当成独立页面，也可以用一行 HTML 放进任何网站。消息存在**你自己的 D1 数据库**，保留多久由你决定。实时的部分交给 [Hibira](https://hibira.io)：新消息、谁正在输入、谁在线。

- 访客起个名字就能聊；网站会员用原来的登录，以自己的身份发言。
- 可以开很多个聊天室：公开的、每个团队或课程一间，或每个页面一间。
- 回复、表情、编辑、删除、链接、正在输入和在线名单。
- 管理员可以删除任何消息、屏蔽捣乱的人。
- 手机和电脑、浅色和深色都能用，界面有 7 种语言。

## 两个版本怎么选？

|   | [`chat`](../chat/README.zh-CN.md) | `chat-d1` |
| --- | --- | --- |
| 消息存在哪里 | Hibira | 你自己的 D1 数据库 |
| 保留多久 | 免费版 30 天，付费聊天方案更久 | 你自己决定，每个聊天室可以不同 |
| 图片和文件 | 可以 | 不行 |
| 敏感词过滤、搜索、推送等 [Chat API](https://hibira.io/chat-api) 功能 | 有 | 可以用自己的数据表来做 |
| 费用怎么算 | 看每月有多少人发言，500 人以内免费 | 你的实时方案，加上 Cloudflare 用量 |
| 适合 | 想要最省事 | 消息必须留在自己的账号，或想用 SQL 查询 |

## 工作原理

**架构**

![架构图：Worker 和你自己的 D1 数据库（保存所有消息），加上让页面实时更新的 Hibira 频道](docs/architecture.zh-CN.svg)

**请求流程**

![请求流程：Worker 把每条消息存进你自己的 D1 数据库，Hibira 负责通知打开的页面有新内容](docs/request-flow.zh-CN.svg)

- 访客是谁、能进哪些聊天室，都由 Worker 判断。app secret 不会离开 Worker。
- 消息和它的通知在同一个事务里存好。万一暂时连不上 Hibira，通知会晚一点补发；漏掉通知的页面也会自己补上消息。
- 通知只说“有新内容”。消息文字只在你的 Worker 和聊天室里的人之间传送。

## 部署

1. 到 [Hibira 控制台](https://hibira.io/console)打开你的 app（没有就建一个），复制 ID、key 和 secret。
2. 点上方的 **Deploy to Cloudflare**，填入设置。先填前三项就能开始用。Cloudflare 会帮你创建 D1 数据库，部署命令会创建数据表。

   | 设置 | 要填什么 |
   | --- | --- |
   | `HIBIRA_APP_ID` | 你的 app ID |
   | `HIBIRA_KEY` | 你的 app key |
   | `HIBIRA_SECRET` | 你的 app secret（存成 secret） |
   | `CHAT_TITLE` | 显示在最上面的名称，例如 `小日子社群` |
   | `ACCENT_COLOR` | 你的品牌色，格式是 `#rrggbb` |
   | `ROOMS` | 聊天室，格式是 `id=名称`：`general=大厅,help=提问` |
   | `RETENTION_DAYS` | 消息保留几天，例如 `90`；`none` 就一直保留。详见[消息保留多久](#消息保留多久) |
   | `ALLOW_GUESTS` | `true`：起个名字就能聊；`read`：访客只能看；`false`：只限会员 |
   | `JWKS_URL` | 可选：登录服务的公钥，让会员以自己的身份发言。Clerk、Auth0、Supabase、Firebase 和 Cloudflare Access 的地址见 [`channel-auth`](../channel-auth/README.zh-CN.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 可选，额外校验 token |
   | `MODERATORS` | 可选：用户 ID，或 `claim:value`，例如 `role:moderator` |
   | `PAGE_ROOMS` | 可选：页面可以直接指定名称打开的聊天室，例如 `product-*` |
   | `ALLOWED_ORIGINS` | 可以显示聊天室的网站，例如 `https://www.example.com`；`*` 代表都可以 |
   | `PURGE_PER_HOUR` | 每小时最多删除几条旧消息，免费方案用 `500` 就好 |
   | `LIVE_TEXT` | `true`：消息文字直接放进实时通知，详见[费用](#费用) |
   | `PRIVATE_CHATS` | `true`：开启一对一和群组对话的 API |

   填写 Cloudflare 表单时：

   - 如果它要你先连接 GitHub，连好之后不一定会回到这个模板，再点一次上方的按钮就行。
   - 每个字段都不能留空。用不到的可选设置，保留 `none` 即可。
   - 浏览器可能会自动填入保存过的邮箱和密码，粘贴你的设置前请先清掉。

3. 复制新 Worker 的网址，例如 `https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev`，到 Hibira 控制台的 app 设置，加进**允许的来源**。
4. 打开这个网址，后面加上 `/setup`。缺了什么它会告诉你，也会列出要贴到网站的那一行。网址本身就是聊天室。

## 放到你的网站

把这行贴在 `</body>` 前面。页面上会出现一个圆形按钮，点了才会加载聊天室。

```html
<script src="https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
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

`MODERATORS` 列出的人，在每条消息上都会看到删除和屏蔽按钮。屏蔽对所有聊天室都有效。访客清掉浏览器数据就会拿到新的通行证，所以如果屏蔽一定要有效，请把 `ALLOW_GUESTS` 设成 `read` 或 `false`。

## 消息保留多久

`RETENTION_DAYS` 由你决定，之后随时可以在 Worker 的设置里改：

| `RETENTION_DAYS` | |
| --- | --- |
|   | 一直保留 |
| `90` | 90 天 |
| `90,help=365,product-*=30` | 一般 90 天，`help` 一年，`product-` 开头的 30 天 |
| `help=30` | `help` 30 天，其他一直保留 |

Worker 每小时会删掉超过天数的消息和表情。是真的从数据库删除，不是藏起来；聊天室里也会告诉大家消息保留几天。D1 的 [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) 在 7 天内（Workers 付费方案 30 天）仍可以把数据库还原到之前的时间点。

## 你的数据

数据表的说明在 [`migrations/0001_chat.sql`](migrations/0001_chat.sql)。可以在 Cloudflare 控制台直接看，也可以在这个文件夹执行：

```sh
# 最新的消息
npx wrangler d1 execute DB --remote --command "SELECT created_at, name, text FROM chat_messages ORDER BY created_at DESC LIMIT 20"
# 备份全部数据
npx wrangler d1 export DB --remote --output chat.sql
# 清除某个人写过的内容
npx wrangler d1 execute DB --remote --command "UPDATE chat_messages SET text = '', name = NULL, metadata = NULL, deleted_at = datetime('now') WHERE sender_id = 'USER_ID'"
```

最后一个命令会留下空白的消息，其他消息的顺序才不会乱。打开的页面刷新后就会更新。

## 一对一和群组对话

聊天页显示的是聊天室。如果要在自己的界面做私人对话，把 `PRIVATE_CHATS` 设成 `true`，Worker 就会在 `/api/chat` 提供[聊天规范](https://github.com/hibira-io/chat-ui/tree/main/spec)的全部路由，包括成员、已读和未读数。[`@hibira-io/chat-ui`](https://github.com/hibira-io/chat-ui) 的 `createChatClient` 可以直接使用，做法见[指南](https://hibira.io/zh-cn/guides/chat-own-database)。

## 费用

- **Hibira。** 任何方案都能用，包括免费方案。实时通知和连接数计入方案，不用另外买 Chat API 方案。详见[价格](https://hibira.io/zh-cn/pricing)。
- **D1。** 一条消息大约写入 5 行，免费方案每天 10 万行，大约是 2 万条消息。每个数据库可以放 500 MB。
- **Workers。** 免费方案每天有 10 万次请求。发出一条消息 1 次，每个打开的页面读新消息也各 1 次：50 个人看 500 条消息就是 25,000 次。聊天室更热闹的话，把 `LIVE_TEXT` 设成 `true`，文字会跟着实时通知经过 Hibira 送达，页面就不用再问 Worker。

## 不用按钮部署

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/chat-d1
npm install
npx wrangler d1 create hibira-chat
# put the ID it prints into database_id in wrangler.jsonc
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY and ROOMS in wrangler.jsonc, then:
npm run deploy
```

想在自己的电脑试，把 `.dev.vars.example` 复制成 `.dev.vars`，填好后执行 `npm run dev`。`npm test` 会跑测试。

## 改外观

颜色在 `public/chat.css`，所有文字在 `public/text.js`。不需要构建，改完文件直接部署。
