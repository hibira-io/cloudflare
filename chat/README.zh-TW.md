# Hibira 聊天室 Cloudflare Worker

[English](README.md) · **繁體中文** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat)

一個做好的聊天室，跑在你自己的 Cloudflare 帳號：可以當成獨立頁面，也可以用一行 HTML 放進任何網站。訊息由 [Hibira](https://hibira.io) 保存並即時送達，你不用管資料庫。

- 訪客取個名字就能聊；網站會員用原本的登入，以自己的身分發言。
- 可以開很多個聊天室：公開的、每個團隊或課程一間，或每個頁面一間。
- 回覆、表情、編輯、刪除、連結、正在輸入和在線名單。
- 管理員可以刪除任何訊息、封鎖搗亂的人。
- 手機和電腦、淺色和深色都能用，介面有 7 種語言。
- 登入的會員可以傳圖片和檔案，每個最大 25 MB。

## 兩個版本怎麼選？

|   | `chat` | [`chat-d1`](../chat-d1/README.zh-TW.md) |
| --- | --- | --- |
| 訊息存在哪裡 | Hibira | 你自己的 D1 資料庫 |
| 保留多久 | 免費版 30 天，付費聊天方案更久 | 你自己決定，每個聊天室可以不同 |
| 圖片和檔案 | 可以 | 不行 |
| 敏感詞過濾、搜尋、推播等 [Chat API](https://hibira.io/chat-api) 功能 | 有 | 可以用自己的資料表來做 |
| 費用怎麼算 | 看每月有多少人發言，500 人內免費 | 你的即時方案，加上 Cloudflare 用量 |
| 適合 | 想要最省事 | 訊息必須留在自己的帳號，或想用 SQL 查詢 |

## 運作方式

**架構**

![架構圖：Worker 放你的設定，Hibira 提供 Chat API、保存訊息和聊天室頻道](docs/architecture.zh-TW.svg)

**請求流程**

![請求流程：Worker 確認發言的人是誰，Hibira 保存訊息並即時送給聊天室裡的每個人](docs/request-flow.zh-TW.svg)

- 訪客是誰、能進哪些聊天室，都由 Worker 判斷。app secret 不會離開 Worker。
- 訪客會拿到 Worker 簽發的通行證。訪客只能取名字，不能指定 ID，所以沒辦法冒充別人發言。
- 聊天頁和程式都是靜態檔案，不算 Worker 請求。

## 部署

1. 到 [Hibira 後台](https://hibira.io/console)打開你的 app（沒有就建一個），複製 ID、key 和 secret。
2. 按上方的 **Deploy to Cloudflare**，填入設定。先填前三項就能開始用。

   | 設定 | 要填什麼 |
   | --- | --- |
   | `HIBIRA_APP_ID` | 你的 app ID |
   | `HIBIRA_KEY` | 你的 app key |
   | `HIBIRA_SECRET` | 你的 app secret（存成 secret） |
   | `CHAT_TITLE` | 顯示在最上面的名稱，例如 `小日子社群` |
   | `ACCENT_COLOR` | 你的品牌色，格式是 `#rrggbb` |
   | `ROOMS` | 聊天室，格式是 `id=名稱`：`general=大廳,help=問問題` |
   | `ALLOW_GUESTS` | `true`：取個名字就能聊；`read`：訪客只能看；`false`：只限會員 |
   | `JWKS_URL` | 選填：登入服務的公開金鑰，讓會員以自己的身分發言。Clerk、Auth0、Supabase、Firebase 和 Cloudflare Access 的網址見 [`channel-auth`](../channel-auth/README.zh-TW.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 選填，額外檢查 token |
   | `MODERATORS` | 選填：使用者 ID，或 `claim:value`，例如 `role:moderator` |
   | `PAGE_ROOMS` | 選填：頁面可以直接指定名稱打開的聊天室，例如 `product-*` |
   | `ALLOWED_ORIGINS` | 可以顯示聊天室的網站，例如 `https://www.example.com`；`*` 代表都可以 |
   | `ALLOW_FILES` | `true`：會員可以傳圖片和檔案 |

   填 Cloudflare 表單時：

   - 如果它要你先連接 GitHub，連好之後不一定會回到這個範本，再按一次上方的按鈕就好。
   - 每個欄位都不能留空。用不到的選填設定，保留 `none` 就行。
   - 瀏覽器可能會自動填入存過的 email 和密碼，貼上你的設定前請先清掉。

3. 複製新 Worker 的網址，例如 `https://hibira-chat.YOUR-SUBDOMAIN.workers.dev`，到 Hibira 後台的 app 設定，加進**允許的來源**。
4. 打開這個網址，後面加上 `/setup`。缺了什麼它會告訴你，也會列出要貼到網站的那一行。網址本身就是聊天室。

## 放到你的網站

把這行貼在 `</body>` 前面。頁面上會出現一個圓形按鈕，點了才會載入聊天室。

```html
<script src="https://hibira-chat.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
```

這一行可以加的屬性：

- `data-target="#chat"`: 直接顯示在這個元素裡，不用按鈕
- `data-room="help"`: 打開指定的聊天室
- `data-position="left"`: `left`：按鈕放左邊
- `data-theme="dark"`: `light` 或 `dark`；不填就跟著訪客的系統
- `data-lang="ja"`: `en`、`zh-TW`、`zh-CN`、`ja`、`ko`、`th` 或 `vi`；不填就用瀏覽器的語言
- `data-color="#0a7a55"`: 按鈕的顏色

想讓會員直接以網站上的身分聊天，先設定 `JWKS_URL`，再把這段放在上面那行之前：

```html
<script>
  window.hibiraChat = {
    getToken: () => clerk.session?.getToken(),
    signIn: () => location.assign('/login'),
  };
</script>
```

`getToken` 回傳登入服務給頁面的 token（訪客就不用回傳）。會員登入或登出後呼叫 `hibiraChat.refresh()`；想用自己的按鈕打開聊天室，就呼叫 `hibiraChat.open()`。

## 依用途設定聊天室

| 你想要 | 這樣設定 |
| --- | --- |
| 社群或活動聊天室 | `ROOMS`：`general=大廳,help=問問題` |
| 每門課一間，只有學員能進 | `ROOMS`：`course-{courses}=課程 {courses}`，`ALLOW_GUESTS`：`false` |
| 每個客戶的團隊各一間 | `ROOMS`：`team-{org_id}=團隊`，`ALLOW_GUESTS`：`false` |
| 每個商品或文章下面的討論 | `PAGE_ROOMS`：`product-*`，頁面上加 `data-room="product-42"` |
| 直播：大家都能看，會員才能發言 | `ALLOW_GUESTS`：`read` |

`{claim}` 會換成登入 token 裡的值。如果是清單，每一項各一間；沒有這個值的人看不到那間聊天室。`PAGE_ROOMS` 的聊天室，只要能用聊天的人都進得去，所以不要拿來放私密內容。

## 管理員

`MODERATORS` 列出的人，在每則訊息上都會看到刪除和封鎖按鈕。封鎖對所有聊天室都有效。訪客清掉瀏覽器資料就會拿到新的通行證，所以如果封鎖一定要有效，請把 `ALLOW_GUESTS` 設成 `read` 或 `false`。停權、禁言、檢舉和敏感詞過濾，在 Hibira 後台該 app 的 Chat API 頁面設定。

## 費用

- **Hibira。** Chat API 每月 500 位發言者以內免費，只看不發言的人不算。即時訊息計入你的即時方案。詳見[價格](https://hibira.io/zh-tw/pricing)。
- **Cloudflare。** Workers 免費方案每天有 10 萬次請求。打開聊天室大約 5 次，送出一則訊息 1 次，開著的頁面每 5 分鐘確認 1 次。新訊息送到大家手上不需要請求。

## 不用按鈕部署

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/chat
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY and ROOMS in wrangler.jsonc, then:
npm run deploy
```

想在自己的電腦試，把 `.dev.vars.example` 複製成 `.dev.vars`，填好後執行 `npm run dev`。`npm test` 會跑測試。

## 改外觀

顏色在 `public/chat.css`，所有文字在 `public/text.js`。不需要建置，改完檔案直接部署。
