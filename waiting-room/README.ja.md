# Hibira 待合室 Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md) · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room)

[Hibira](https://hibira.io) の待合室をサイトの前に置く、すぐにデプロイできる Worker です。ご自身の Cloudflare アカウントで動きます。サイトもコードもそのままで、Worker は選んだルートにだけ置かれ、パスを持たない訪問者をホスト型の待機ページへ送り、それ以外の人はそのままオリジンへ通します。

## 仕組み

**構成**

![構成図：サイトの手前に Worker、待機ページ・キュー・ポータルは Hibira 側](docs/architecture.ja.svg)

**リクエストの流れ**

![リクエストの流れ：Worker がサイトの手前に立ち、パスのない訪問者を Hibira の待機ページへ送ります](docs/request-flow.ja.svg)

- 訪問者が保護されたページ（例：`/drop`）を開きます。パスがなければ、Worker はホスト型の待機ページへ送り、訪問者はそこで整理番号を受け取って列の進みを見ます。
- 順番が来ると、署名付きのパスを持って戻ってきます。Worker はアプリのシークレットで署名を確認し（HMAC-SHA256、Worker 内で完結し Hibira への通信なし）、パスを HttpOnly Cookie に保存して通します。
- キュー、入場ペース、一時停止・入場・終了のボタンは Hibira ポータルにあります。販売当日に Worker を再デプロイする必要はありません。
- 保護パス以外のリクエストはそのままオリジンへ。パスのない `POST` には `403` を返します。

## デプロイ

1. Hibira ポータルで[待合室](https://hibira.io/portal/waiting-rooms)（例：`presale`）を作成し、サイトを戻り先 URL に追加します。最初の待合室を作るとキーとシークレットが発行されます。シークレットは一度しか表示されないため、その場でコピーしてください。
2. 上の **Deploy to Cloudflare** を押します。Cloudflare がこのフォルダを GitHub または GitLab アカウントの新しいリポジトリにコピーし、次の入力を求めます。

   | 設定 | 入力する内容 |
   | --- | --- |
   | `HIBIRA_KEY` | サイトのキー（[サイトに接続](https://hibira.io/portal/waiting-rooms/site)のページ） |
   | `HIBIRA_SECRET` | 最初の待合室の作成時に表示されたシークレット（シークレットとして保存） |
   | `HIBIRA_ROOM` | ルーム名。既定は `presale` |
   | `PROTECT_PATHS` | パスが必要なパス。カンマ区切り、`*` は任意に一致。既定は `/drop,/drop/*` |
   | `SKIP_PATHS` | パスなしで読み込めるパス（スタイルや画像など） |
   | `ORIGIN` | ルート（手順 3）で使う場合は `none` のまま。`workers.dev` の URL で試すときに設定 |
   | `HIBIRA_LANG` | 待機ページの言語（例：`ja`）。`none` ならブラウザに合わせます |
   | `FAIL_OPEN` | `true` にすると、待機ページに届かないときは訪問者を通します |

   Cloudflare のフォームでは：

   - 先に GitHub の接続を求められた場合、接続後にこのテンプレートへ戻らないことがあります。上のボタンをもう一度押してください。
   - 空欄のままにできる項目はありません。使わない任意の設定は `none` のままにします。
   - 保存済みのメールアドレスとパスワードをブラウザが自動入力することがあります。消してから自分の値を貼り付けてください。

3. Worker をサイトの前に置きます。Worker の **Settings → Domains & Routes** で、ゾーンに `shop.example.com/drop*` のようなルートを追加します。そのルートのリクエストだけが Worker を通るので、サイトの他の部分に追加費用はかかりません。

シークレットウィンドウで保護されたページを開くと、待機ページが表示されます。ポータルでルームを一時停止・入場・終了して、変化を確かめてください。

### ボタンを使わない場合

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/waiting-room
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY and the other vars in wrangler.jsonc, add your route, then:
npx wrangler deploy
```

ローカルで試すときは `.dev.vars` に `HIBIRA_SECRET=...` を書き、`npx wrangler dev --var ORIGIN:https://shop.example.com` を実行します。

## コントロールパネル

Worker は自分のドメインで待合室のライブ操作パネルも提供できます。人数、オープン・一時停止・完売、入場ペース、今すぐ入場、待機ページのお知らせを操作できます。スタッフは自分の hibira.io アカウントでサインインするので、管理画面のコードを書く必要はありません。有料の待合室プランとイベントパスすべてに含まれています。

1. `ADMIN_PATH`（例：`/hibira-admin`）と `HIBIRA_APP_ID`（アプリページにあるアプリ ID）を設定します。
2. hibira.io の待合室設定で、Worker のオリジン（例：`https://shop.example.com`）をパネルの埋め込み許可サイト（`embed_origins`）に追加します。
3. Worker をルートで動かしている場合は、`shop.example.com/hibira-admin*` のようにパネル用のルートも追加します。
4. `https://shop.example.com/hibira-admin` を開き、Hibira でサインインします。初回は hibira.io で確認を求められます。

入れるのは、アプリの所有者と hibira.io 上のチームメンバーです。viewer ロールのメンバーは閲覧のみ。チームから外すとその人のパネルはすぐに使えなくなり、すべての操作はメンバーのメールアドレスとともにアクティビティログに残ります。

| 設定 | 入力する内容 |
| --- | --- |
| `ADMIN_PATH` | パネルのパス。例：`/hibira-admin`。`none` で無効 |
| `HIBIRA_APP_ID` | アプリページにあるアプリ ID |
| `ADMIN_ROLE` | `operator`（既定）または `viewer`。チームの viewer はどちらでも閲覧のみ |
| `ACCESS_TEAM_DOMAIN`、`ACCESS_AUD` | 任意：Hibira サインインの代わりに Cloudflare Access を使います。チームドメイン（`acme.cloudflareaccess.com`）と Access アプリケーションの AUD タグ。Access が通した人は全員 `ADMIN_ROLE` になります |

Cloudflare Access を使う場合、スタッフに hibira.io アカウントは不要です。先にパネルのパスへ Access アプリケーションを設定してください。

## 知っておくと便利なこと

- **メンテナンスと再開。** 計画メンテナンス中も Worker はそのままで構いません。ポータルでルームにメンテナンス時間を設定すると、列は止まったまま訪問者は順番を保ち、待機ページには再開時刻が表示されます。ウォームアップを使うと、再開時は 10 分の 1 のペースから始めて徐々に全速まで上げます。Worker 側の変更はありません。
- **シークレットの更新。** アプリのシークレットを更新する間は、古い値を `HIBIRA_PREVIOUS_SECRET`（`npx wrangler secret put HIBIRA_PREVIOUS_SECRET`）に入れておくと、更新前に署名されたパスも使えます。終わったら削除してください。
- **整理番号ごとに注文は 1 件。** パスにはチケット ID が入っています。オリジンは `hibira_wr_<room>` Cookie を受け取るので、[`verifyPass()`](https://github.com/hibira-io/waiting-room#readme) や `POST /apps/APP_ID/waiting_rooms/ROOM/verify` で確認し、同じチケット ID の 2 件目の注文を断れます。
- **オリジンは Cloudflare の後ろに。** 確認はエッジで行うため、オリジンに直接アクセスできる訪問者は素通りできます。ホスト名はプロキシ（オレンジの雲）にし、可能ならオリジンでは Cloudflare の IP だけを許可してください。
- **費用。** Workers の無料プランは 1 日 10 万リクエストまでで、数えるのは保護ルートのリクエストだけです。並んでいる訪問者は、ゲートがどこにあっても通常どおり Hibira の待合室プランにカウントされます。
- **セットアップ状況のページ。** `HIBIRA_KEY` と `HIBIRA_SECRET` を設定するまで、保護したルートにはエラーの代わりに、訪問者の言語で足りない設定を示すページが表示されます（値は表示されません）。
