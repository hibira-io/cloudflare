# Hibira 等候室 Cloudflare Worker

[English](README.md) · **繁體中文** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room)

一個可以直接部署的 Worker，把 [Hibira](https://hibira.io) 等候室放在你的網站前面，跑在你自己的 Cloudflare 帳號。網站和程式碼都不用動：Worker 只掛在你選的路由上，沒有通行證（pass）的訪客會被帶到託管的排隊頁，其他人直接進到你的原站。

## 運作方式

**架構**

![架構圖：Worker 在你的網站前面，等候頁、排隊和後台都在 Hibira](docs/architecture.zh-TW.svg)

**請求流程**

![請求流程：Worker 擋在網站前面，把沒有 pass 的訪客帶到 Hibira 等候頁](docs/request-flow.zh-TW.svg)

- 訪客打開受保護的頁面，例如 `/drop`。沒有 pass 的話，Worker 會把他帶到託管的等候頁，拿到號碼、看著隊伍前進。
- 輪到他時，他會帶著簽名過的 pass 回來。Worker 用你的 app secret 檢查簽章（HMAC-SHA256，在 Worker 裡完成，不用連回 Hibira），把 pass 存進 HttpOnly cookie，然後放行。
- 排隊、放行速度，以及暫停、放人、關閉的按鈕都在 Hibira 後台。開賣當天完全不用重新部署 Worker。
- 不在保護路徑上的請求直接到原站。沒有 pass 的 `POST` 會得到 `403`。

## 部署

1. 在 Hibira 後台建立一個[等候室](https://hibira.io/portal/waiting-rooms)（例如 `presale`），並把你的網站加進它的返回網址。建立第一個等候室時會拿到 key 和 secret，secret 只顯示一次，請當下複製。
2. 按上方的 **Deploy to Cloudflare**。Cloudflare 會把這個資料夾複製到你 GitHub 或 GitLab 帳號裡的新 repo，並請你填入：

   | 設定 | 要填什麼 |
   | --- | --- |
   | `HIBIRA_KEY` | 你網站的 key，在[串接網站](https://hibira.io/portal/waiting-rooms/site)頁面 |
   | `HIBIRA_SECRET` | 建立第一個等候室時拿到的 secret（存成 secret） |
   | `HIBIRA_ROOM` | 房間名稱，預設 `presale` |
   | `PROTECT_PATHS` | 需要 pass 的路徑，用逗號分隔，`*` 代表任意字元。預設 `/drop,/drop/*` |
   | `SKIP_PATHS` | 不用 pass 也能載入的路徑，例如樣式和圖片 |
   | `ORIGIN` | 用路由（第 3 步）時保留 `none`。想先用 `workers.dev` 網址試用時再填 |
   | `HIBIRA_LANG` | 等候頁的語言，例如 `ja`。`none` 則跟著瀏覽器 |
   | `FAIL_OPEN` | 設成 `true` 時，等候頁連不上就直接放訪客進來 |

   填 Cloudflare 表單時：

   - 如果它要你先連接 GitHub，連好之後不一定會回到這個範本，再按一次上方的按鈕就好。
   - 每個欄位都不能留空。用不到的選填設定，保留 `none` 就行。
   - 瀏覽器可能會自動填入存過的 email 和密碼，貼上你的設定前請先清掉。

3. 把 Worker 放到網站前面：在 Worker 的 **Settings → Domains & Routes** 加上路由，例如在你的 zone 上加 `shop.example.com/drop*`。只有這個路由上的請求會執行 Worker，網站其他部分不會多花錢。

用無痕視窗打開受保護的頁面，就會看到等候頁。在後台暫停、放人或關閉房間，看看畫面怎麼變。

### 不用按鈕部署

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/waiting-room
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY and the other vars in wrangler.jsonc, add your route, then:
npx wrangler deploy
```

本機測試時，把 `HIBIRA_SECRET=...` 放進 `.dev.vars`，再執行 `npx wrangler dev --var ORIGIN:https://shop.example.com`。

## 控制台

Worker 也能在你自己的網域上提供等候室的即時控制台：人數、開放、暫停、售完、放行速度、立即放行和等候頁公告。員工用自己的 hibira.io 帳號登入，你不必寫任何後台程式。所有付費等候室方案和單次活動通行證都包含這個功能。

1. 設定 `ADMIN_PATH`（例如 `/hibira-admin`）和 `HIBIRA_APP_ID`（你的 app ID，在 app 頁面）。
2. 在 hibira.io 的等候室設定裡，把 Worker 的網址（例如 `https://shop.example.com`）加進允許嵌入面板的網站（`embed_origins`）。
3. 如果 Worker 是掛在路由上，也替控制台加一條路由，例如 `shop.example.com/hibira-admin*`。
4. 打開 `https://shop.example.com/hibira-admin`，用 Hibira 帳號登入。第一次登入時 hibira.io 會請你確認。

誰能進來：app 的擁有者和 hibira.io 上這個團隊的成員。角色是 viewer 的成員只能看。把人移出團隊，他的控制台會立刻失效；每次操作都會記在活動紀錄裡，顯示成員的 email。

| 設定 | 要填什麼 |
| --- | --- |
| `ADMIN_PATH` | 控制台的路徑，例如 `/hibira-admin`。`none` 就是關閉 |
| `HIBIRA_APP_ID` | 你的 app ID，在 app 頁面 |
| `ADMIN_ROLE` | `operator`（預設）或 `viewer`。團隊裡的 viewer 不管怎麼設都只能看 |
| `ACCESS_TEAM_DOMAIN`、`ACCESS_AUD` | 選填：改用 Cloudflare Access 代替 Hibira 登入。填你的 team domain（`acme.cloudflareaccess.com`）和 Access 應用程式的 AUD tag。Access 放行的人都拿到 `ADMIN_ROLE` |

用 Cloudflare Access 時，員工不需要 hibira.io 帳號，但要先在控制台的路徑上設好 Access 應用程式。

## 小提醒

- **維護與重新開放。** 計畫性維護時 Worker 不用動：在後台替等候室設定維護時段，隊伍會停住、訪客保留位置，等候頁會顯示恢復時間。搭配暖機，重新開放時先用十分之一的速度放行，再慢慢加到全速。Worker 完全不用改。
- **更換 secret。** 更換 app secret 期間，把舊的設成 `HIBIRA_PREVIOUS_SECRET`（`npx wrangler secret put HIBIRA_PREVIOUS_SECRET`），更換前簽發的 pass 才能繼續使用。換完再刪掉。
- **一個號碼一張訂單。** pass 裡有票號（ticket ID）。原站會收到 `hibira_wr_<room>` cookie，可以用 [`verifyPass()`](https://github.com/hibira-io/waiting-room#readme) 或 `POST /apps/APP_ID/waiting_rooms/ROOM/verify` 檢查，再拒絕同一個票號的第二張訂單。
- **原站要藏在 Cloudflare 後面。** 檢查是在邊緣做的，能直接連到原站的訪客就能繞過。主機名稱要開代理（橘色雲朵），可以的話原站只接受 Cloudflare 的 IP。
- **費用。** Workers 免費方案每天有 10 萬次請求，而且只計算受保護路由上的請求。排隊的訪客照常計入你的 Hibira 等候室方案，不管門口放在哪裡。
- **設定狀態頁。** 還沒設定 `HIBIRA_KEY` 和 `HIBIRA_SECRET` 之前，受保護的路由會依訪客的語言顯示一頁設定狀態，列出缺少的設定（不會顯示值），而不是錯誤訊息。
