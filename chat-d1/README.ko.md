# Hibira 채팅방 Cloudflare Worker: 메시지는 내 D1에

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1)

완성된 채팅방을 내 Cloudflare 계정에서 운영하세요. 하나의 페이지로 열거나 HTML 한 줄로 사이트에 넣을 수 있습니다. 메시지는 **내 D1 데이터베이스**에 원하는 기간만큼 저장됩니다. 새 메시지, 입력 중, 접속자 같은 실시간 부분은 [Hibira](https://hibira.io)가 맡습니다.

- 손님은 이름만 정하면 되고, 사이트 회원은 기존 로그인 그대로 본인으로 참여합니다.
- 채팅방을 여러 개 둘 수 있습니다. 공개 채팅방, 팀이나 강의별, 페이지별로 나눌 수 있습니다.
- 답장, 반응, 수정, 삭제, 링크, 입력 중 표시와 접속자 목록.
- 관리자는 모든 메시지를 삭제하고 방해하는 사람을 차단할 수 있습니다.
- 휴대폰과 PC, 라이트와 다크, 7개 언어를 지원합니다.

## 어떤 버전을 고를까요?

|   | [`chat`](../chat/README.ko.md) | `chat-d1` |
| --- | --- | --- |
| 메시지 저장 위치 | Hibira | 내 D1 데이터베이스 |
| 보관 기간 | 무료 30일, 유료 채팅 요금제는 더 길게 | 직접 결정, 채팅방마다 다르게 가능 |
| 사진과 파일 | 지원 | 지원 안 함 |
| 금칙어, 검색, 푸시 등 [Chat API](https://hibira.io/chat-api) 기능 | 있음 | 내 테이블로 직접 구현 |
| 비용 기준 | 한 달에 글을 쓴 사람 수, 500명까지 무료 | Realtime 요금제와 Cloudflare 사용량 |
| 이럴 때 선택 | 관리할 것을 최소로 줄이고 싶을 때 | 메시지를 내 계정에 두어야 하거나 SQL로 조회하고 싶을 때 |

## 작동 방식

**구성**

![구성도: Worker와 모든 메시지를 저장하는 내 D1 데이터베이스, 페이지를 실시간으로 유지하는 Hibira 채널](docs/architecture.ko.svg)

**요청 흐름**

![요청 흐름: Worker가 모든 메시지를 내 D1 데이터베이스에 저장하고, Hibira가 열려 있는 페이지에 새 소식을 알립니다](docs/request-flow.ko.svg)

- 방문자가 누구이고 어느 채팅방에 들어갈 수 있는지는 Worker가 판단합니다. app secret은 Worker 밖으로 나가지 않습니다.
- 메시지와 알림을 하나의 트랜잭션으로 저장합니다. 잠시 Hibira에 연결되지 않으면 알림을 조금 뒤에 다시 보내고, 알림을 놓친 페이지도 스스로 따라잡습니다.
- 알림은 새 소식이 있다고만 전합니다. 내용은 Worker와 채팅방 참여자 사이에서만 오갑니다.

## 배포

1. [Hibira 콘솔](https://hibira.io/console)에서 앱을 열고(없으면 만들고) ID, key, secret을 복사합니다.
2. 위의 **Deploy to Cloudflare**를 누르고 설정을 입력합니다. 처음 세 가지만 있으면 시작할 수 있습니다. D1 데이터베이스는 Cloudflare가 만들고, 테이블은 배포 명령이 만듭니다.

   | 설정 | 입력할 내용 |
   | --- | --- |
   | `HIBIRA_APP_ID` | 앱 ID |
   | `HIBIRA_KEY` | 앱 key |
   | `HIBIRA_SECRET` | 앱 secret(secret으로 저장) |
   | `CHAT_TITLE` | 맨 위에 표시할 이름. 예: `Acme 커뮤니티` |
   | `ACCENT_COLOR` | 브랜드 색상(`#rrggbb`) |
   | `ROOMS` | 채팅방을 `id=이름`으로: `general=로비,help=질문` |
   | `RETENTION_DAYS` | 메시지를 보관할 일수. 예: `90`. `none`이면 계속 보관합니다. [메시지 보관 기간](#메시지-보관-기간) 참고 |
   | `ALLOW_GUESTS` | `true`: 이름만 입력하면 누구나 참여. `read`: 손님은 읽기만. `false`: 회원만 |
   | `JWKS_URL` | 선택: 로그인 서비스의 공개 키. 회원이 본인으로 참여합니다. Clerk, Auth0, Supabase, Firebase, Cloudflare Access 주소는 [`channel-auth`](../channel-auth/README.ko.md) 참고 |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 선택: 토큰 추가 확인 |
   | `MODERATORS` | 선택: 사용자 ID 또는 `role:moderator` 같은 `claim:value` |
   | `PAGE_ROOMS` | 선택: 페이지에서 이름으로 여는 채팅방. 예: `product-*` |
   | `ALLOWED_ORIGINS` | 채팅을 표시할 수 있는 사이트. 예: `https://www.example.com`. `*`는 모두 허용 |
   | `PURGE_PER_HOUR` | 한 시간에 삭제할 오래된 메시지의 최대 개수. 무료 요금제는 `500`이 적당 |
   | `LIVE_TEXT` | `true`: 내용을 실시간 알림에 함께 담음. [비용](#비용) 참고 |
   | `PRIVATE_CHATS` | `true`: 일대일 및 그룹 대화 API 사용 |

   Cloudflare 양식에서:

   - 먼저 GitHub 연결을 요청하면, 연결한 뒤 이 템플릿으로 돌아오지 않을 수 있습니다. 위의 버튼을 다시 누르세요.
   - 비워 둘 수 있는 항목은 없습니다. 쓰지 않는 선택 설정은 `none` 그대로 두세요.
   - 브라우저가 저장된 이메일과 비밀번호를 자동으로 채울 수 있습니다. 지운 다음 내 값을 붙여 넣으세요.

3. 새 Worker의 주소(예: `https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev`)를 복사해 Hibira 콘솔의 앱 설정에서 **허용 오리진**에 추가합니다.
4. 그 주소 끝에 `/setup`을 붙여 엽니다. 빠진 설정이 있으면 알려 주고, 사이트에 붙일 한 줄도 보여 줍니다. 주소 자체가 채팅방입니다.

## 사이트에 넣기

`</body>` 앞에 붙여 넣으세요. 둥근 버튼이 나타나고, 누르기 전에는 채팅을 불러오지 않습니다.

```html
<script src="https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
```

이 줄에 쓸 수 있는 속성:

- `data-target="#chat"`: 버튼 대신 이 요소 안에 표시
- `data-room="help"`: 이 채팅방 열기
- `data-position="left"`: `left`: 버튼을 왼쪽에
- `data-theme="dark"`: `light` 또는 `dark`. 생략하면 방문자의 설정을 따름
- `data-lang="ja"`: `en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `th`, `vi`. 생략하면 브라우저 언어
- `data-color="#0a7a55"`: 버튼 색상

사이트에 로그인한 회원 그대로 채팅하게 하려면 `JWKS_URL`을 설정하고 위 줄 앞에 다음을 추가하세요.

```html
<script>
  window.hibiraChat = {
    getToken: () => clerk.session?.getToken(),
    signIn: () => location.assign('/login'),
  };
</script>
```

`getToken`은 로그인 서비스가 페이지에 준 토큰을 반환합니다(손님이면 반환하지 않음). 로그인하거나 로그아웃한 뒤에는 `hibiraChat.refresh()`를 호출하세요. 직접 만든 버튼으로 열려면 `hibiraChat.open()`을 쓰면 됩니다.

## 용도별 채팅방 설정

| 원하는 것 | 설정 |
| --- | --- |
| 커뮤니티나 행사 채팅 | `ROOMS`: `general=로비,help=질문` |
| 강의별 채팅방, 수강생만 | `ROOMS`: `course-{courses}=강의 {courses}`, `ALLOW_GUESTS`: `false` |
| 고객사 팀마다 하나씩 | `ROOMS`: `team-{org_id}=팀`, `ALLOW_GUESTS`: `false` |
| 상품이나 글마다 질문 공간 | `PAGE_ROOMS`: `product-*`, 페이지에 `data-room="product-42"` |
| 라이브 방송: 모두 읽고 회원만 쓰기 | `ALLOW_GUESTS`: `read` |

`{claim}`은 로그인 토큰의 값으로 바뀝니다. 목록이면 항목마다 채팅방이 하나씩 생기고, 값이 없는 사람에게는 보이지 않습니다. `PAGE_ROOMS`의 채팅방은 채팅을 쓸 수 있는 누구나 들어갈 수 있으니 비공개 주제에는 쓰지 마세요.

## 관리자

`MODERATORS`에 적은 사람에게는 모든 메시지에 삭제와 차단 버튼이 보입니다. 차단은 모든 채팅방에 적용됩니다. 손님은 브라우저 데이터를 지우면 새 패스를 받으므로, 차단이 확실해야 한다면 `ALLOW_GUESTS`를 `read`나 `false`로 설정하세요.

## 메시지 보관 기간

`RETENTION_DAYS`는 직접 정하며, Worker 설정에서 언제든 바꿀 수 있습니다.

| `RETENTION_DAYS` | |
| --- | --- |
|   | 계속 보관 |
| `90` | 90일 |
| `90,help=365,product-*=30` | 기본 90일, `help`는 1년, `product-`로 시작하는 채팅방은 30일 |
| `help=30` | `help`는 30일, 나머지는 계속 보관 |

Worker가 한 시간마다 기간이 지난 메시지와 반응을 삭제합니다. 숨기는 것이 아니라 데이터베이스에서 지웁니다. 채팅방에도 보관 기간이 표시됩니다. D1 [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/)로 7일(Workers 유료 요금제는 30일) 안에는 이전 시점으로 복원할 수 있습니다.

## 내 데이터

테이블 설명은 [`migrations/0001_chat.sql`](migrations/0001_chat.sql)에 있습니다. Cloudflare 대시보드에서 보거나 이 폴더에서 실행하세요.

```sh
# 최근 메시지
npx wrangler d1 execute DB --remote --command "SELECT created_at, name, text FROM chat_messages ORDER BY created_at DESC LIMIT 20"
# 전체 데이터 백업
npx wrangler d1 export DB --remote --output chat.sql
# 한 사람이 쓴 내용 지우기
npx wrangler d1 execute DB --remote --command "UPDATE chat_messages SET text = '', name = NULL, metadata = NULL, deleted_at = datetime('now') WHERE sender_id = 'USER_ID'"
```

마지막 명령은 빈 메시지를 남겨 다른 메시지의 순서가 그대로 유지됩니다. 열려 있는 페이지에는 새로고침 후 반영됩니다.

## 일대일 및 그룹 대화

채팅 페이지에는 채팅방만 표시됩니다. 직접 만든 화면에서 비공개 대화를 하려면 `PRIVATE_CHATS`를 `true`로 설정하세요. Worker가 `/api/chat`에서 [채팅 규격](https://github.com/hibira-io/chat-ui/tree/main/spec)의 모든 경로를 제공하며 멤버, 읽음 표시, 안 읽은 수를 지원합니다. [`@hibira-io/chat-ui`](https://github.com/hibira-io/chat-ui)의 `createChatClient`로 바로 쓸 수 있습니다. [가이드](https://hibira.io/ko/guides/chat-own-database)를 참고하세요.

## 비용

- **Hibira.** 무료를 포함한 모든 요금제에서 쓸 수 있습니다. 실시간 알림과 연결 수가 요금제에 포함되며 Chat API 요금제는 필요 없습니다. [요금](https://hibira.io/ko/pricing) 참고.
- **D1.** 메시지 하나가 약 5행을 씁니다. 무료 요금제의 하루 10만 행은 메시지 약 2만 개입니다. 데이터베이스 하나에 500MB까지 저장됩니다.
- **Workers.** 무료 요금제는 하루 10만 요청입니다. 보내는 데 1번, 열려 있는 페이지마다 새 메시지를 읽는 데 1번씩 씁니다. 50명이 500개를 보면 25,000번입니다. 더 붐비는 채팅방이라면 `LIVE_TEXT`를 `true`로 설정하세요. 내용이 Hibira를 거치는 실시간 알림에 담겨 페이지가 Worker에 다시 묻지 않습니다.

## 버튼 없이 배포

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

내 컴퓨터에서 시험하려면 `.dev.vars.example`을 `.dev.vars`로 복사해 채운 뒤 `npm run dev`를 실행하세요. `npm test`는 테스트를 실행합니다.

## 모양 바꾸기

색상은 `public/chat.css`, 모든 문구는 `public/text.js`에 있습니다. 빌드 없이 파일을 고치고 배포하면 됩니다.
