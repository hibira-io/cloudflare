# Hibira チャットルーム（Cloudflare Workers + 自分の D1）

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1)

すぐに使えるチャットルームを、自分の Cloudflare アカウントで動かせます。1 ページとして開くことも、HTML 1 行でサイトに置くこともできます。メッセージは**自分の D1 データベース**に、好きな期間だけ保存できます。新着、入力中、オンライン表示などのリアルタイム部分は [Hibira](https://hibira.io) が担当します。

- ゲストは名前を入れるだけ。サイトの会員は、いつものログインのまま本人として参加できます。
- ルームはいくつでも。公開ルーム、チームや講座ごと、ページごとに分けられます。
- 返信、リアクション、編集、削除、リンク、入力中とオンラインの表示。
- モデレーターはどのメッセージも削除でき、迷惑な人をブロックできます。
- スマートフォンと PC、ライトとダーク、7 言語に対応。

## どちらを選ぶ？

|   | [`chat`](../chat/README.ja.md) | `chat-d1` |
| --- | --- | --- |
| メッセージの保存先 | Hibira | 自分の D1 データベース |
| 保存期間 | 無料プランは 30 日、有料のチャットプランはより長く | 自分で決める。ルームごとにも設定可能 |
| 画像とファイル | 対応 | 非対応 |
| NG ワード、検索、プッシュ通知などの [Chat API](https://hibira.io/chat-api) の機能 | あり | 自分のテーブルを使って作成 |
| 料金の決まり方 | 月に書き込んだ人数。500 人まで無料 | Realtime プランと Cloudflare の利用量 |
| 向いている場合 | 運用の手間を減らしたい | メッセージを自分のアカウントに置きたい、SQL で調べたい |

## 仕組み

**構成**

![構成図：Worker と全メッセージを保存するあなたの D1 データベース、ページを最新に保つ Hibira のチャンネル](docs/architecture.ja.svg)

**リクエストの流れ**

![リクエストの流れ：Worker がすべてのメッセージをあなたの D1 データベースに保存し、Hibira が開いているページに新着を知らせます](docs/request-flow.ja.svg)

- 訪問者が誰で、どのルームに入れるかは Worker が判断します。app secret が Worker の外に出ることはありません。
- メッセージとその通知は 1 つのトランザクションで保存します。一時的に Hibira につながらないときは少し後に送り直し、通知を逃したページも自動で追いつきます。
- 通知で伝えるのは「新着あり」だけです。本文は Worker とルームの参加者の間だけでやり取りします。

## デプロイ

1. [Hibira コンソール](https://hibira.io/console)でアプリを開き（なければ作成し）、ID、key、secret をコピーします。
2. 上の **Deploy to Cloudflare** を押して設定を入力します。最初の 3 つだけで始められます。D1 データベースは Cloudflare が作成し、テーブルはデプロイ時に作られます。

   | 設定 | 入力する内容 |
   | --- | --- |
   | `HIBIRA_APP_ID` | アプリ ID |
   | `HIBIRA_KEY` | アプリの key |
   | `HIBIRA_SECRET` | アプリの secret（secret として保存） |
   | `CHAT_TITLE` | 上に表示する名前。例：`Acme コミュニティ` |
   | `ACCENT_COLOR` | ブランドカラー（`#rrggbb`） |
   | `ROOMS` | ルームを `id=名前` で指定：`general=ロビー,help=質問` |
   | `RETENTION_DAYS` | メッセージを保存する日数。例：`90`。`none` なら消えません。[メッセージの保存期間](#メッセージの保存期間)を参照 |
   | `ALLOW_GUESTS` | `true`：名前を入れれば誰でも参加。`read`：ゲストは閲覧のみ。`false`：会員のみ |
   | `JWKS_URL` | 任意：ログインサービスの公開鍵。会員が本人として参加できます。Clerk、Auth0、Supabase、Firebase、Cloudflare Access のアドレスは [`channel-auth`](../channel-auth/README.ja.md) を参照 |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 任意：トークンの追加チェック |
   | `MODERATORS` | 任意：ユーザー ID、または `role:moderator` のような `claim:value` |
   | `PAGE_ROOMS` | 任意：ページから名前で開けるルーム。例：`product-*` |
   | `ALLOWED_ORIGINS` | チャットを表示できるサイト。例：`https://www.example.com`。`*` はすべて許可 |
   | `PURGE_PER_HOUR` | 1 時間に削除する古いメッセージの上限。無料プランなら `500` |
   | `LIVE_TEXT` | `true`：本文をリアルタイム通知に含めます。[費用](#費用)を参照 |
   | `PRIVATE_CHATS` | `true`：1 対 1 とグループ会話の API を有効にします |

   Cloudflare のフォームでは：

   - 先に GitHub の接続を求められた場合、接続後にこのテンプレートへ戻らないことがあります。上のボタンをもう一度押してください。
   - 空欄のままにできる項目はありません。使わない任意の設定は `none` のままにします。
   - 保存済みのメールアドレスとパスワードをブラウザが自動入力することがあります。消してから自分の値を貼り付けてください。

3. 新しい Worker のアドレス（例：`https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev`）をコピーし、Hibira コンソールのアプリ設定にある**許可するオリジン**に追加します。
4. そのアドレスの末尾に `/setup` を付けて開きます。足りない設定と、サイトに貼る 1 行が表示されます。アドレスそのものがチャットです。

## サイトに置く

`</body>` の前に貼り付けます。丸いボタンが表示され、押すまでチャットは読み込まれません。

```html
<script src="https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
```

この行に付けられる属性：

- `data-target="#chat"`: ボタンの代わりに、この要素の中に表示
- `data-room="help"`: このルームを開く
- `data-position="left"`: `left` でボタンを左に
- `data-theme="dark"`: `light` または `dark`。省略すると訪問者の設定に従う
- `data-lang="ja"`: `en`、`zh-TW`、`zh-CN`、`ja`、`ko`、`th`、`vi`。省略するとブラウザの言語
- `data-color="#0a7a55"`: ボタンの色

サイトにログイン中の会員として参加してもらうには、`JWKS_URL` を設定し、上の行の前に次を追加します。

```html
<script>
  window.hibiraChat = {
    getToken: () => clerk.session?.getToken(),
    signIn: () => location.assign('/login'),
  };
</script>
```

`getToken` はログインサービスがページに渡すトークンを返します（ゲストなら何も返しません）。ログインやログアウトの後は `hibiraChat.refresh()` を呼びます。自分のボタンから開くには `hibiraChat.open()` を使います。

## 用途別のルーム設定

| やりたいこと | 設定 |
| --- | --- |
| コミュニティやイベントのチャット | `ROOMS`：`general=ロビー,help=質問` |
| 講座ごとのルーム（受講者のみ） | `ROOMS`：`course-{courses}=講座 {courses}`、`ALLOW_GUESTS`：`false` |
| 顧客のチームごとのルーム | `ROOMS`：`team-{org_id}=チーム`、`ALLOW_GUESTS`：`false` |
| 商品や記事ごとの質問コーナー | `PAGE_ROOMS`：`product-*`、ページに `data-room="product-42"` |
| ライブ配信：全員が閲覧、会員が書き込み | `ALLOW_GUESTS`：`read` |

`{claim}` はログイントークンの値に置き換わります。リストなら項目ごとに 1 ルームになり、その値がない人にはルームが表示されません。`PAGE_ROOMS` のルームはチャットを使える人なら誰でも入れるので、非公開の話題には使わないでください。

## モデレーター

`MODERATORS` に指定した人には、各メッセージに削除とブロックのボタンが表示されます。ブロックは全ルームで有効です。ゲストはブラウザのデータを消すと新しいパスを受け取れるため、ブロックを確実にしたい場合は `ALLOW_GUESTS` を `read` か `false` にしてください。

## メッセージの保存期間

`RETENTION_DAYS` は自由に決められ、Worker の設定からいつでも変更できます。

| `RETENTION_DAYS` | |
| --- | --- |
|   | 消さない |
| `90` | 90 日 |
| `90,help=365,product-*=30` | 通常 90 日、`help` は 1 年、`product-` で始まるルームは 30 日 |
| `help=30` | `help` は 30 日、ほかは消さない |

Worker が 1 時間ごとに、期間を過ぎたメッセージとリアクションを削除します。非表示ではなく、データベースから消えます。保存日数はチャットにも表示されます。D1 の [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) では、7 日間（Workers 有料プランは 30 日間）は以前の時点に復元できます。

## データの扱い

テーブルの説明は [`migrations/0001_chat.sql`](migrations/0001_chat.sql) にあります。Cloudflare のダッシュボードで見るか、このフォルダで次を実行します。

```sh
# 最新のメッセージ
npx wrangler d1 execute DB --remote --command "SELECT created_at, name, text FROM chat_messages ORDER BY created_at DESC LIMIT 20"
# 全データのバックアップ
npx wrangler d1 export DB --remote --output chat.sql
# ある人が書いた内容を消去
npx wrangler d1 execute DB --remote --command "UPDATE chat_messages SET text = '', name = NULL, metadata = NULL, deleted_at = datetime('now') WHERE sender_id = 'USER_ID'"
```

最後のコマンドは空のメッセージを残すので、ほかのメッセージの順番は変わりません。開いているページには再読み込み後に反映されます。

## 1 対 1 とグループ会話

チャットページに表示されるのはルームです。自分の画面で非公開の会話を作るには `PRIVATE_CHATS` を `true` にします。[チャット仕様](https://github.com/hibira-io/chat-ui/tree/main/spec)のすべてのルートが `/api/chat` で使え、メンバー、既読、未読数にも対応します。[`@hibira-io/chat-ui`](https://github.com/hibira-io/chat-ui) の `createChatClient` からそのまま利用できます。詳しくは[ガイド](https://hibira.io/ja/guides/chat-own-database)へ。

## 費用

- **Hibira。** 無料プランを含むどのプランでも使えます。通知と接続数がプランに含まれ、Chat API のプランは不要です。[料金](https://hibira.io/ja/pricing)を参照。
- **D1。** 1 件につき約 5 行を書き込みます。無料プランの 1 日 10 万行は約 2 万件に相当します。データベースの容量は 500 MB です。
- **Workers。** 無料プランは 1 日 10 万リクエストまでです。送信に 1 回、開いている各ページの読み込みにも 1 回ずつ使います。50 人が 500 件を読むと 25,000 回です。もっとにぎやかなルームでは `LIVE_TEXT` を `true` にすると、本文が Hibira 経由の通知に含まれ、ページから Worker への読み込みが不要になります。

## ボタンを使わずにデプロイ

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

手元で試すには、`.dev.vars.example` を `.dev.vars` にコピーして入力し、`npm run dev` を実行します。`npm test` でテストが動きます。

## 見た目を変える

色は `public/chat.css`、文言はすべて `public/text.js` にあります。ビルドは不要で、ファイルを変えてデプロイするだけです。
