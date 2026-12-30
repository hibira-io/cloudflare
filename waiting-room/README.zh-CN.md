# Hibira 等候室 Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · **简体中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room)

一个可以直接部署的 Worker，把 [Hibira](https://hibira.io) 等候室放在你的网站前面，运行在你自己的 Cloudflare 账号。网站和代码都不用改：Worker 只挂在你选定的路由上，没有通行证（pass）的访客会被带到托管的排队页，其他人直接访问你的源站。

## 工作原理

**架构**

![架构图：Worker 在你的网站前面，等候页、队列和控制台都在 Hibira](docs/architecture.zh-CN.svg)

**请求流程**

![请求流程：Worker 位于网站前面，把没有 pass 的访客带到 Hibira 等候页](docs/request-flow.zh-CN.svg)

- 访客打开受保护的页面，例如 `/drop`。没有 pass 时，Worker 会把他带到托管的等候页，领取排队号码并查看队伍进度。
- 轮到他时，他会带着签名的 pass 回来。Worker 用你的 app secret 校验签名（HMAC-SHA256，在 Worker 内完成，无需请求 Hibira），把 pass 存入 HttpOnly cookie，然后放行。
- 排队、放行速度，以及暂停、放行、关闭的按钮都在 Hibira 控制台。开售当天无需重新部署 Worker。
- 不在保护路径上的请求直接到源站。没有 pass 的 `POST` 会得到 `403`。

## 部署

1. 在 Hibira 后台创建一个[等候室](https://hibira.io/portal/waiting-rooms)（例如 `presale`），并把你的网站加入它的返回地址。创建第一个等候室时会得到 key 和 secret，secret 只显示一次，请当时复制。
2. 点击上方的 **Deploy to Cloudflare**。Cloudflare 会把这个文件夹复制到你 GitHub 或 GitLab 账号下的新仓库，并要求填写：

   | 配置 | 填写内容 |
   | --- | --- |
   | `HIBIRA_KEY` | 你网站的 key，在[接入网站](https://hibira.io/portal/waiting-rooms/site)页面 |
   | `HIBIRA_SECRET` | 创建第一个等候室时得到的 secret（保存为 secret） |
   | `HIBIRA_ROOM` | 房间名称，默认 `presale` |
   | `PROTECT_PATHS` | 需要 pass 的路径，逗号分隔，`*` 匹配任意字符。默认 `/drop,/drop/*` |
   | `SKIP_PATHS` | 无需 pass 即可加载的路径，例如样式和图片 |
   | `ORIGIN` | 使用路由（第 3 步）时保留 `none`。想先用 `workers.dev` 地址试用时再填写 |
   | `HIBIRA_LANG` | 等候页的语言，例如 `ja`。`none` 则跟随浏览器 |
   | `FAIL_OPEN` | 设为 `true` 时，等候页无法访问就直接放行访客 |

   填写 Cloudflare 表单时：

   - 如果它要你先连接 GitHub，连好之后不一定会回到这个模板，再点一次上方的按钮就行。
   - 每个字段都不能留空。用不到的可选设置，保留 `none` 即可。
   - 浏览器可能会自动填入保存过的邮箱和密码，粘贴你的设置前请先清掉。

3. 把 Worker 放到网站前面：在 Worker 的 **Settings → Domains & Routes** 添加路由，例如在你的 zone 上添加 `shop.example.com/drop*`。只有该路由上的请求会运行 Worker，网站其他部分不会产生额外费用。

用无痕窗口打开受保护的页面，就会看到等候页。在控制台暂停、放行或关闭房间，看看页面如何变化。

### 不用按钮部署

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/waiting-room
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY and the other vars in wrangler.jsonc, add your route, then:
npx wrangler deploy
```

本地测试时，把 `HIBIRA_SECRET=...` 写进 `.dev.vars`，再运行 `npx wrangler dev --var ORIGIN:https://shop.example.com`。

## 控制台

Worker 也能在你自己的域名上提供等候室的实时控制台：人数、开放、暂停、售罄、放行速度、立即放行和等候页公告。员工用自己的 hibira.io 账号登录，你不用写任何后台代码。所有付费等候室方案和单次活动通行证都包含这个功能。

1. 设置 `ADMIN_PATH`（例如 `/hibira-admin`）和 `HIBIRA_APP_ID`（你的 app ID，在 app 页面）。
2. 在 hibira.io 的等候室设置里，把 Worker 的地址（例如 `https://shop.example.com`）加入允许嵌入面板的网站（`embed_origins`）。
3. 如果 Worker 挂在路由上，也为控制台加一条路由，例如 `shop.example.com/hibira-admin*`。
4. 打开 `https://shop.example.com/hibira-admin`，用 Hibira 账号登录。第一次登录时 hibira.io 会请你确认。

谁能进来：app 的所有者和 hibira.io 上这个团队的成员。角色为 viewer 的成员只能查看。把人移出团队，他的控制台会立即失效；每次操作都会记录在活动日志里，显示成员的邮箱。

| 设置 | 填什么 |
| --- | --- |
| `ADMIN_PATH` | 控制台的路径，例如 `/hibira-admin`。`none` 即关闭 |
| `HIBIRA_APP_ID` | 你的 app ID，在 app 页面 |
| `ADMIN_ROLE` | `operator`（默认）或 `viewer`。团队中的 viewer 无论如何都只能查看 |
| `ACCESS_TEAM_DOMAIN`、`ACCESS_AUD` | 可选：改用 Cloudflare Access 代替 Hibira 登录。填你的 team domain（`acme.cloudflareaccess.com`）和 Access 应用的 AUD tag。Access 放行的人都获得 `ADMIN_ROLE` |

使用 Cloudflare Access 时，员工不需要 hibira.io 账号，但要先在控制台路径上配置 Access 应用。

## 注意事项

- **维护与重新开放。** 计划内维护时 Worker 无需改动：在控制台为等候室设置维护时段，队伍会暂停、访客保留位置，等候页会显示恢复时间。配合预热，重新开放时先以十分之一的速度放行，再逐步提升到全速。Worker 完全不用改。
- **轮换 secret。** 轮换 app secret 期间，把旧值设为 `HIBIRA_PREVIOUS_SECRET`（`npx wrangler secret put HIBIRA_PREVIOUS_SECRET`），轮换前签发的 pass 才能继续使用。完成后再删除。
- **一个号码一笔订单。** pass 中带有票号（ticket ID）。源站会收到 `hibira_wr_<room>` cookie，可以用 [`verifyPass()`](https://github.com/hibira-io/waiting-room#readme) 或 `POST /apps/APP_ID/waiting_rooms/ROOM/verify` 校验，再拒绝同一票号的第二笔订单。
- **源站要放在 Cloudflare 后面。** 校验在边缘进行，能直接访问源站的访客就能绕过。主机名要开启代理（橙色云朵），可以的话源站只接受 Cloudflare 的 IP。
- **费用。** Workers 免费套餐每天包含 10 万次请求，且只计算受保护路由上的请求。排队的访客照常计入你的 Hibira 等候室套餐，与门口放在哪里无关。
- **设置状态页。** 在设置 `HIBIRA_KEY` 和 `HIBIRA_SECRET` 之前，受保护的路由会按访客的语言显示设置状态页，列出缺少的设置（不会显示值），而不是报错。
