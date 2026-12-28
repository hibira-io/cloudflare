# Hibira on Cloudflare

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[Hibira](https://hibira.io) 向けの、ワンクリックでデプロイできる Cloudflare Worker テンプレート集です。各フォルダは **Deploy to Cloudflare** ボタンでご自身の Cloudflare アカウントにデプロイできます。Worker はサイトのすぐそばのエッジで動き、キュー、チャンネル、設定は Hibira ポータルに残ります。どのテンプレートも Workers の無料プランで動きます。

| テンプレート | 内容 | デプロイ |
| --- | --- | --- |
| [`channel-auth`](channel-auth/README.ja.md) | プライベート・プレゼンスチャンネルとユーザーサインインの認証エンドポイント。既存のログインサービス（Clerk、Auth0、Supabase、Firebase）が発行する JWT をそのまま使います。バックエンドのないサイトやアプリ向けで、ログインユーザーからのメッセージ送信にも使えます。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth) |
| [`waiting-room`](waiting-room/README.ja.md) | Cloudflare を通るどのサイトの前にも置ける仮想待合室。コードの変更は不要です。[`@hibira-io/waiting-room`](https://github.com/hibira-io/waiting-room) を使っています。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room) |
| [`ai-streaming`](ai-streaming/README.ja.md) | Workers AI、Anthropic、OpenAI 互換モデルの回答をチャンネルでストリーミング。タブを閉じても最後まで書かれ、すべてのタブに届き、再読み込み後も続きから表示します。[`useChat()`](https://ai-sdk.dev) と [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk) 向け。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming) |
| [`chat`](chat/README.ja.md) | チャットルーム。1 ページとしても、サイトのボタンとしても使えます。ゲストも、いつものログインの会員も参加できます。メッセージは Hibira の [Chat API](https://hibira.io/chat-api) が保存し、画像やファイルも送れます。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat) |
| [`chat-d1`](chat-d1/README.ja.md) | 同じチャットルームで、メッセージは自分の D1 データベースに、好きな日数だけ保存します。リアルタイム配信は Hibira が担当します。 | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1) |

各フォルダに設定の説明とボタンを使わないデプロイ方法を載せた README があります。

## 開発

各テンプレートは独立した Worker です。フォルダ内で `npm install` と `npm test` を実行するとテストが走ります（Node 20 以上）。

`node diagrams/build.mjs` を実行すると、[`diagrams`](diagrams) の定義から各テンプレートの構成図とリクエストの流れの図（`<template>/docs`）を描き直します。
