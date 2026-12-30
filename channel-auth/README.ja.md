# Hibira チャンネル認証 Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth)

[Hibira](https://hibira.io) のプライベートチャンネルとプレゼンスチャンネルには認証エンドポイントが必要です。訪問者が誰かを確認し、アプリのシークレットで購読に署名する小さなサーバーです。この Worker がそのエンドポイントで、ご自身の Cloudflare アカウントで動きます。自前のバックエンドがないサイトやアプリ、つまり静的サイト、Jamstack、Webflow や Framer のページ、Clerk・Auth0・Supabase・Firebase でログインするモバイルアプリ向けです。

## 仕組み

**構成**

![構成図：アプリのシークレットとチャンネルのルールを持つ Worker、ログインサービス、Hibira のチャンネル](docs/architecture.ja.svg)

**リクエストの流れ**

![リクエストの流れ：Worker がログイントークンを確認して購読に署名し、ブラウザは Hibira に直接接続します](docs/request-flow.ja.svg)

- サイトのログインはそのままです。ブラウザは認証リクエストと一緒にユーザーのトークン（ログインサービスが発行する JWT）を送ります。
- Worker はログインサービスの公開鍵でトークンを確認し、ルールでチャンネルを確認します。たとえば「ユーザーは `private-user-<自分の ID>` と任意の `presence-` チャンネルに参加できる」といったルールです。
- 確認が通ると、アプリのシークレットで署名し、pusher-js、Laravel Echo などの Pusher クライアントが期待する形式で返します。シークレットは Cloudflare の外に出ず、データも保存しません。
- ユーザーサインイン（`pusher.signin()`）にも署名します。Chat API と server-to-user イベントで使います。

接続数とメッセージはいつもどおり Hibira のプランにカウントされます。

## デプロイ

1. [Hibira ポータル](https://hibira.io/console)でアプリを開き、キーとシークレットをコピーします。
2. 上の **Deploy to Cloudflare** を押して、次を入力します。

   | 設定 | 入力する内容 |
   | --- | --- |
   | `HIBIRA_KEY` | アプリのキー |
   | `HIBIRA_SECRET` | アプリのシークレット（シークレットとして保存） |
   | `JWKS_URL` | ログインサービスの公開鍵（下の表を参照） |
   | `JWT_ISSUER` | トークンの `iss`。任意ですが推奨 |
   | `JWT_AUDIENCE` | トークンの `aud`（ログインサービスが設定する場合） |
   | `CHANNELS` | ログイン中のユーザーが参加できるチャンネル。既定は `private-user-{id},presence-*` |
   | `USER_INFO` | プレゼンスチャンネルで他のメンバーに見えるクレーム。既定は `name,picture` |
   | `ALLOWED_ORIGINS` | サイトのアドレス。例：`https://shop.example.com`。`*` はすべて許可 |
   | `PUBLISH` | 任意：ログインユーザーが `/publish` で送信できるチャンネル。書き方は `CHANNELS` と同じ。`none` ならオフ |
   | `PUBLISH_EVENTS` | 任意：送信できるイベント名。例：`message,reaction`。既定は `*` |
   | `HIBIRA_APP_ID` | アプリ ID。`PUBLISH` を使うときだけ必要 |

   Cloudflare のフォームでは：

   - 先に GitHub の接続を求められた場合、接続後にこのテンプレートへ戻らないことがあります。上のボタンをもう一度押してください。
   - 空欄のままにできる項目はありません。使わない任意の設定は `none` のままにします。
   - 保存済みのメールアドレスとパスワードをブラウザが自動入力することがあります。消してから自分の値を貼り付けてください。

3. クライアントをこの Worker に向けます。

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

   `getToken()` はログイン中のトークンを返します。例：`await clerk.session.getToken()` や Supabase セッションの `access_token`。ヘッダーを送れないクライアントは、`token` フォーム項目で送ることもできます。

### ログインサービス

| サービス | `JWKS_URL` | `JWT_ISSUER` | `JWT_AUDIENCE` |
| --- | --- | --- | --- |
| Clerk | `https://YOUR-FRONTEND-API/.well-known/jwks.json` | `https://YOUR-FRONTEND-API` | |
| Auth0 | `https://YOUR-TENANT.auth0.com/.well-known/jwks.json` | `https://YOUR-TENANT.auth0.com/` | API identifier |
| Supabase | `https://PROJECT.supabase.co/auth/v1/.well-known/jwks.json` | `https://PROJECT.supabase.co/auth/v1` | `authenticated` |
| Firebase | `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` | `https://securetoken.google.com/PROJECT-ID` | `PROJECT-ID` |
| Cloudflare Access | `https://TEAM.cloudflareaccess.com/cdn-cgi/access/certs` | `https://TEAM.cloudflareaccess.com` | アプリケーションの AUD タグ |
| 自前のサーバー | その JWKS のアドレス。HS256 トークンなら `JWT_SECRET` シークレットを設定 | | |

RS256、ES256、HS256 のトークンを受け付け、`exp` は必須です。従来の JWT シークレットを使っている Supabase プロジェクトは、`JWKS_URL` を `none` のままにして `npx wrangler secret put JWT_SECRET` を実行してください。Supabase は名前を `user_metadata` の下に持つので、`USER_INFO` は `name=user_metadata.full_name,avatar_url=user_metadata.avatar_url` にします。

Cloudflare Access を使う場合は、`admin.example.com/pusher/*` のように保護されたホスト名の下のルートに Worker を置きます。Access が `Cf-Access-Jwt-Assertion` ヘッダーでトークンを送るので、クライアントに `headersProvider` は不要です。

## チャンネルのルール

`CHANNELS` はカンマ区切りです。各ルールで `{id}` はユーザー ID（`sub` クレーム、または `USER_ID_CLAIM` で指定したクレーム）、`{任意の名前}` はトークン内の同名クレーム（ドットで入れ子を参照）、`*` は名前の残りに一致します。

| ルール | ユーザーが参加できるもの |
| --- | --- |
| `private-user-{id}` | 自分のプライベートチャンネルだけ |
| `presence-*` | 任意のプレゼンスチャンネル |
| `private-org-{org_id}-*` | `org_id` クレームに基づく自組織のプライベートチャンネル |
| `presence-room-*,private-user-{id}` | ゲームルームと自分のチャンネル |

チャンネル名に使えない文字は `_` になります。たとえば Auth0 の `auth0|abc` は `private-user-auth0_abc` に参加します。公開チャンネルは認証不要で、`private-encrypted-` チャンネルはここでは署名しません。

## ゲスト

ログインのないゲームやデモでは、`ALLOW_GUESTS` を `true` にします。トークンのないリクエストは `guest-<送られた user_id>` という ID と送られた名前を受け取り、同じ `CHANNELS` ルールが適用されます。ゲスト ID は必ず `guest-` で始まるので、ゲストがログインユーザーのプライベートチャンネルを取ることはできません。

## バックエンドなしでメッセージを送る

この Worker で、訪問者はプライベートチャンネルとプレゼンスチャンネルに参加できます。チャンネルに何かを送る方法は 3 つあります。

| 方法 | 向いている用途 | 送信者を確かめるのは |
| --- | --- | --- |
| クライアントイベント | 入力中の表示、ライブカーソル、既読マーク、ゲームの操作 | Hibira：この Worker が署名したプライベート・プレゼンスチャンネルのみ |
| この Worker の `/publish` | チャットのメッセージ、コメント、投票、リアクション | この Worker：ログイントークンと `PUBLISH` のルール |
| データベースやノーコードツール | 注文状況、新しいデータ、フォームの送信 | そのツール。アプリのシークレットはそこに置きます |

![静的ページのライブチャット：メッセージはこの Worker の /publish から送られ、「Kai さんが入力中…」はクライアントイベントです。](https://hibira.io/portal/articles/demo-realtime-without-backend-ja.webp)

### クライアントイベント

hibira.io のアプリ設定で**クライアントイベント**をオンにします。すると、プライベートまたはプレゼンスチャンネルにいるブラウザから、`client-` で始まる名前のイベントを同じチャンネルのほかの人に送れます。

```js
const room = pusher.subscribe('presence-room-1');
room.trigger('client-typing', { name: 'Mei' });
room.bind('client-typing', (data) => showTyping(data.name));
```

送信者自身には届かず、内容は誰もチェックしません。1 接続あたり毎秒 10 件までです。届かなくても困らず、チェックの要らないものに使います。

### この Worker から送信する

`PUBLISH` にログインユーザーが送信できるチャンネル、`PUBLISH_EVENTS` にイベント名を設定し、`HIBIRA_APP_ID` を入力します。ページからはこう送ります。

```js
await fetch('https://hibira-channel-auth.YOUR-SUBDOMAIN.workers.dev/publish', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getToken()}` },
  body: JSON.stringify({ channel: 'presence-room-1', event: 'message', data: { text: 'Hello' } }),
});
```

チャンネルの全員に `message` が届きます。`data.sender` は Worker がログイントークンから入れる（`id` と `USER_INFO` の項目）ので、他人になりすますことはできません。`data` は 10 KB 未満の JSON オブジェクトにしてください。`socket_id: pusher.connection.socket_id` を付けると、送信者自身のタブには届きません。`PUBLISH` は `CHANNELS` と同じく `{id}`、`{claim}`、`*` が使え、`ALLOW_GUESTS` がオンならゲストも `guest-` で始まる ID で送信できます。1 ユーザーあたり 1 分に 20 件までで、`wrangler.jsonc` の `ratelimits` で変えられます。送信 1 回が Worker の 1 リクエストと Hibira の 1 メッセージです。

### データベースやノーコードツールから送る

データの変更がきっかけで送るメッセージは、その変更が見える場所からアプリのシークレットで送ります。Pusher のサーバーライブラリを使った [Supabase](https://hibira.io/guides/supabase) の Edge Function や Firebase の Cloud Function、または [n8n](https://hibira.io/guides/n8n)、[Make](https://hibira.io/guides/make)、[Activepieces](https://hibira.io/guides/activepieces)、[Node-RED](https://hibira.io/guides/node-red) の Hibira ノードです。シークレットはそこに残り、ブラウザには渡りません。

## ボタンを使わない場合

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/channel-auth
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY, JWKS_URL and the rules in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` でテストを実行します。ローカルで試すときは `.dev.vars` に `HIBIRA_SECRET=...` を書き、`npx wrangler dev` を実行します。

## 知っておくと便利なこと

- **シークレットの更新。** ポータルでアプリのシークレットを更新したら、新しい値で `npx wrangler secret put HIBIRA_SECRET` を実行します。
- **費用。** Workers の無料プランは 1 日 10 万リクエストまでです。プライベート・プレゼンスチャンネルの購読 1 回が 1 リクエストです。
- **独自ドメイン。** Worker の **Settings → Domains & Routes** で、`auth.example.com` のようなご自身のドメインのアドレスを付けられます。
- **セットアップ状況のページ。** Worker 自身のアドレスをブラウザで開くと、設定が完了しているか、足りない設定はどれか、呼び出すアドレスがわかります。ブラウザの言語で表示され、設定の値は表示されません。
