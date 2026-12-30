# Hibira AI ストリーミング Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming)

ご自身の Cloudflare アカウントで動く AI チャットのバックエンドです。ページでは Vercel AI SDK の `useChat()` と [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk) を使い、この Worker が答えます。モデルを呼び出し、回答を [Hibira](https://hibira.io) のチャンネルでストリーミングします。回答が HTTP レスポンスではなくチャンネルで届くので：

- **タブを閉じても回答は最後まで書かれ**、再読み込みすると途中から続きを表示します。
- 同じチャットの**すべてのタブと端末**に書かれるそばから届きます。
- **接続が切れても**チャンネル履歴から取り戻せます。

Redis もストリーム用ストレージも自前のサーバーも不要です。モデルは既定で Workers AI で動くので API キーの取得もいりません。Anthropic や OpenAI 互換の API も使えます。

## 仕組み

**構成**

![構成図：Worker、会話を保存するチャットごとの Durable Object、AI モデル、Hibira のプライベートチャンネル](docs/architecture.ja.svg)

**リクエストの流れ**

![リクエストの流れ：Durable Object が AI モデルを呼び出し、Hibira チャンネルで回答をすべてのタブに届けます](docs/request-flow.ja.svg)

- ページは会話とユーザーのログイントークンを `/api/chat` に送ります。Worker はトークンを確認し（[`channel-auth`](../channel-auth/README.ja.md) と同じ確認）、チャットがそのユーザーのものかも確かめます。チャット ID はユーザー ID で始まります（例：`user_42-5f1c…`）。
- チャットの Durable Object がモデルを呼び出し、回答を書きながら `private-ai-chat-<チャット ID>` に送ります。リクエストはすぐに返ります。
- Worker はこれらのチャンネルの認証エンドポイントも兼ねるので、聞けるのはチャットの持ち主だけです。
- 回答が終わると Durable Object が会話を保存し、`GET /api/chat/<チャット ID>` で読み込めます。
- 1 つのチャットで同時に答えるのは 1 問だけ、1 ユーザーあたり 1 分に 10 問までです。

回答のイベントは Hibira プランのメッセージとしてカウントされます。再読み込み後の再開にはチャンネル履歴が必要です（Hobby 以上、アプリの設定でオン）。

## デプロイ

1. [Hibira ポータル](https://hibira.io/console)でアプリを開き、ID・キー・シークレットをコピーし、設定でチャンネル履歴をオンにします。
2. 上の **Deploy to Cloudflare** を押して、次を入力します。

   | 設定 | 入力する内容 |
   | --- | --- |
   | `HIBIRA_APP_ID` | アプリ ID |
   | `HIBIRA_KEY` | アプリのキー |
   | `HIBIRA_SECRET` | アプリのシークレット（シークレットとして保存） |
   | `JWKS_URL` | ログインサービスの公開鍵。Clerk・Auth0・Supabase・Firebase・Cloudflare Access の設定は [`channel-auth`](../channel-auth/README.ja.md) を参照 |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | トークンの追加チェック（任意） |
   | `MODEL` | 既定は `@cf/meta/llama-3.3-70b-instruct-fp8-fast`（Workers AI）。`anthropic/<model>` には `ANTHROPIC_API_KEY` シークレット、`openai/<model>` には `OPENAI_API_KEY` シークレットが必要で、他の OpenAI 互換 API には `OPENAI_BASE_URL` も設定 |
   | `SYSTEM_PROMPT` | 毎回のチャットの前にアシスタントへ伝える指示 |
   | `ALLOWED_ORIGINS` | サイトのアドレス。例：`https://shop.example.com` |

   Cloudflare のフォームでは：

   - 先に GitHub の接続を求められた場合、接続後にこのテンプレートへ戻らないことがあります。上のボタンをもう一度押してください。
   - 空欄のままにできる項目はありません。使わない任意の設定は `none` のままにします。
   - 保存済みのメールアドレスとパスワードをブラウザが自動入力することがあります。消してから自分の値を貼り付けてください。

3. ページでは：

   ```tsx
   import { useChat } from '@ai-sdk/react';
   import Pusher from 'pusher-js';
   import { HibiraChatTransport } from '@hibira-io/ai-sdk';

   const worker = 'https://hibira-ai-streaming.YOUR-SUBDOMAIN.workers.dev';
   const headers = async () => ({ Authorization: `Bearer ${await getToken()}` });

   const pusher = new Pusher('YOUR_APP_KEY', {
     cluster: 'hkg', // required by pusher-js, unused once wsHost is set
     wsHost: 'ws.hibira.io',
     forceTLS: true,
     channelAuthorization: {
       endpoint: `${worker}/pusher/auth`,
       headersProvider: () => ({ Authorization: `Bearer ${currentToken}` }),
     },
   });
   const transport = new HibiraChatTransport({ pusher, api: `${worker}/api/chat`, headers });

   // A chat ID starts with the user's ID.
   const chatId = `${userId}-${crypto.randomUUID()}`;

   export function Chat({ id = chatId, initialMessages }) {
     const { messages, sendMessage, status } = useChat({ id, messages: initialMessages, transport, resume: true });
     // ...
   }
   ```

   チャットを開き直すときは、同じ `Authorization` ヘッダーで `GET ${worker}/api/chat/<チャット ID>` を呼び、結果を `initialMessages` にします。

`getToken()` はログイン中のトークンを返します。pusher-js は同期的に値を取るので、`currentToken` に最新のトークンを保持します。

## ボタンを使わない場合

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/ai-streaming
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY, JWKS_URL and MODEL in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` は代役のモデルでテストを実行します。

## 知っておくと便利なこと

- **費用。** Workers AI には 1 日の無料枠があり、超えると Cloudflare の従量課金になります。この Worker には Durable Objects の無料プランで足ります。ユーザーごとの上限は `wrangler.jsonc` の `ratelimits` で変えられます。
- **長い回答。** 1 回の回答は最長 15 分まで動けます。`MAX_OUTPUT_TOKENS`（既定 2000）と `MAX_MESSAGES`（既定 40、モデルに送って保存する履歴の件数）で各回の長さを抑えます。
- **ゲスト。** 公開デモでは `ALLOW_GUESTS=true` でログインなしに回答できます。ページは body に `user_id` を入れ、チャット ID に `guest-<user_id>-…` を使います。誰でもモデルの枠を使えるので、レート制限は残してください。
- **停止。** ブラウザの `stop()` は読むのを止めるだけで、Worker 上の回答は最後まで動いて保存されます。
- **セットアップ状況のページ。** Worker 自身のアドレスをブラウザで開くと、設定が完了しているか、足りない設定はどれか、呼び出すアドレスがわかります。ブラウザの言語で表示され、設定の値は表示されません。
