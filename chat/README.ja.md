# Hibira チャットルーム（Cloudflare Workers）

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat)

すぐに使えるチャットルームを、自分の Cloudflare アカウントで動かせます。1 ページとして開くことも、HTML 1 行でサイトに置くこともできます。メッセージの保存とリアルタイム配信は [Hibira](https://hibira.io) が受け持つので、データベースの運用は不要です。

- ゲストは名前を入れるだけ。サイトの会員は、いつものログインのまま本人として参加できます。
- ルームはいくつでも。公開ルーム、チームや講座ごと、ページごとに分けられます。
- 返信、リアクション、編集、削除、リンク、入力中とオンラインの表示。
- モデレーターはどのメッセージも削除でき、迷惑な人をブロックできます。
- スマートフォンと PC、ライトとダーク、7 言語に対応。
- ログインした人は、25 MB までの画像やファイルを送れます。

## どちらを選ぶ？

|   | `chat` | [`chat-d1`](../chat-d1/README.ja.md) |
| --- | --- | --- |
| メッセージの保存先 | Hibira | 自分の D1 データベース |
| 保存期間 | 無料プランは 30 日、有料のチャットプランはより長く | 自分で決める。ルームごとにも設定可能 |
| 画像とファイル | 対応 | 非対応 |
| NG ワード、検索、プッシュ通知などの [Chat API](https://hibira.io/chat-api) の機能 | あり | 自分のテーブルを使って作成 |
| 料金の決まり方 | 月に書き込んだ人数。500 人まで無料 | Realtime プランと Cloudflare の利用量 |
| 向いている場合 | 運用の手間を減らしたい | メッセージを自分のアカウントに置きたい、SQL で調べたい |

## 仕組み

**構成**

![構成図：設定を持つ Worker と、Chat API・メッセージの保存・ルームのチャンネルを担う Hibira](docs/architecture.ja.svg)

**リクエストの流れ**

![リクエストの流れ：Worker が書き込む人を確認し、Hibira がメッセージを保存してルームの全員にすぐ届けます](docs/request-flow.ja.svg)

- 訪問者が誰で、どのルームに入れるかは Worker が判断します。app secret が Worker の外に出ることはありません。
- ゲストには Worker が署名したパスを渡します。選べるのは名前だけで ID は選べないため、他人になりすませません。
- チャットページとスクリプトは静的ファイルなので、Worker のリクエスト数に入りません。

## デプロイ

1. [Hibira コンソール](https://hibira.io/console)でアプリを開き（なければ作成し）、ID、key、secret をコピーします。
2. 上の **Deploy to Cloudflare** を押して設定を入力します。最初の 3 つだけで始められます。

   | 設定 | 入力する内容 |
   | --- | --- |
   | `HIBIRA_APP_ID` | アプリ ID |
   | `HIBIRA_KEY` | アプリの key |
   | `HIBIRA_SECRET` | アプリの secret（secret として保存） |
   | `CHAT_TITLE` | 上に表示する名前。例：`Acme コミュニティ` |
   | `ACCENT_COLOR` | ブランドカラー（`#rrggbb`） |
   | `ROOMS` | ルームを `id=名前` で指定：`general=ロビー,help=質問` |
   | `ALLOW_GUESTS` | `true`：名前を入れれば誰でも参加。`read`：ゲストは閲覧のみ。`false`：会員のみ |
   | `JWKS_URL` | 任意：ログインサービスの公開鍵。会員が本人として参加できます。Clerk、Auth0、Supabase、Firebase、Cloudflare Access のアドレスは [`channel-auth`](../channel-auth/README.ja.md) を参照 |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 任意：トークンの追加チェック |
   | `MODERATORS` | 任意：ユーザー ID、または `role:moderator` のような `claim:value` |
   | `PAGE_ROOMS` | 任意：ページから名前で開けるルーム。例：`product-*` |
   | `ALLOWED_ORIGINS` | チャットを表示できるサイト。例：`https://www.example.com`。`*` はすべて許可 |
   | `ALLOW_FILES` | `true`：会員が画像やファイルを送れます |

   Cloudflare のフォームでは：

   - 先に GitHub の接続を求められた場合、接続後にこのテンプレートへ戻らないことがあります。上のボタンをもう一度押してください。
   - 空欄のままにできる項目はありません。使わない任意の設定は `none` のままにします。
   - 保存済みのメールアドレスとパスワードをブラウザが自動入力することがあります。消してから自分の値を貼り付けてください。

3. 新しい Worker のアドレス（例：`https://hibira-chat.YOUR-SUBDOMAIN.workers.dev`）をコピーし、Hibira コンソールのアプリ設定にある**許可するオリジン**に追加します。
4. そのアドレスの末尾に `/setup` を付けて開きます。足りない設定と、サイトに貼る 1 行が表示されます。アドレスそのものがチャットです。

## サイトに置く

`</body>` の前に貼り付けます。丸いボタンが表示され、押すまでチャットは読み込まれません。

```html
<script src="https://hibira-chat.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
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

`MODERATORS` に指定した人には、各メッセージに削除とブロックのボタンが表示されます。ブロックは全ルームで有効です。ゲストはブラウザのデータを消すと新しいパスを受け取れるため、ブロックを確実にしたい場合は `ALLOW_GUESTS` を `read` か `false` にしてください。利用停止、ミュート、通報、NG ワードは、Hibira コンソールのアプリの Chat API ページで設定できます。

## 費用

- **Hibira。** Chat API は、月に書き込む人が 500 人まで無料です。読むだけの人は数えません。リアルタイムのメッセージは Realtime プランに含まれます。[料金](https://hibira.io/ja/pricing)を参照。
- **Cloudflare。** Workers 無料プランは 1 日 10 万リクエストまでです。チャットを開くのに約 5 回、1 件の送信に 1 回、開いているページの確認に 5 分ごとに 1 回使います。新着が全員に届くのにリクエストは不要です。

## ボタンを使わずにデプロイ

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/chat
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY and ROOMS in wrangler.jsonc, then:
npm run deploy
```

手元で試すには、`.dev.vars.example` を `.dev.vars` にコピーして入力し、`npm run dev` を実行します。`npm test` でテストが動きます。

## 見た目を変える

色は `public/chat.css`、文言はすべて `public/text.js` にあります。ビルドは不要で、ファイルを変えてデプロイするだけです。
