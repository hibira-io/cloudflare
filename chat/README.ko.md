# Hibira 채팅방 Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat)

완성된 채팅방을 내 Cloudflare 계정에서 운영하세요. 하나의 페이지로 열거나 HTML 한 줄로 사이트에 넣을 수 있습니다. 메시지 저장과 실시간 전달은 [Hibira](https://hibira.io)가 맡으므로 데이터베이스를 관리할 필요가 없습니다.

- 손님은 이름만 정하면 되고, 사이트 회원은 기존 로그인 그대로 본인으로 참여합니다.
- 채팅방을 여러 개 둘 수 있습니다. 공개 채팅방, 팀이나 강의별, 페이지별로 나눌 수 있습니다.
- 답장, 반응, 수정, 삭제, 링크, 입력 중 표시와 접속자 목록.
- 관리자는 모든 메시지를 삭제하고 방해하는 사람을 차단할 수 있습니다.
- 휴대폰과 PC, 라이트와 다크, 7개 언어를 지원합니다.
- 로그인한 사람은 25MB까지 사진과 파일을 보낼 수 있습니다.

## 어떤 버전을 고를까요?

|   | `chat` | [`chat-d1`](../chat-d1/README.ko.md) |
| --- | --- | --- |
| 메시지 저장 위치 | Hibira | 내 D1 데이터베이스 |
| 보관 기간 | 무료 30일, 유료 채팅 요금제는 더 길게 | 직접 결정, 채팅방마다 다르게 가능 |
| 사진과 파일 | 지원 | 지원 안 함 |
| 금칙어, 검색, 푸시 등 [Chat API](https://hibira.io/chat-api) 기능 | 있음 | 내 테이블로 직접 구현 |
| 비용 기준 | 한 달에 글을 쓴 사람 수, 500명까지 무료 | Realtime 요금제와 Cloudflare 사용량 |
| 이럴 때 선택 | 관리할 것을 최소로 줄이고 싶을 때 | 메시지를 내 계정에 두어야 하거나 SQL로 조회하고 싶을 때 |

## 작동 방식

**구성**

![구성도: 설정을 가진 Worker, 그리고 Chat API, 메시지 저장, 채팅방 채널을 맡는 Hibira](docs/architecture.ko.svg)

**요청 흐름**

![요청 흐름: Worker가 글쓴이를 확인하고, Hibira가 메시지를 저장해 채팅방의 모든 사람에게 실시간으로 전달합니다](docs/request-flow.ko.svg)

- 방문자가 누구이고 어느 채팅방에 들어갈 수 있는지는 Worker가 판단합니다. app secret은 Worker 밖으로 나가지 않습니다.
- 손님은 Worker가 서명한 패스를 받습니다. 이름만 정할 수 있고 ID는 고를 수 없어 다른 사람을 사칭할 수 없습니다.
- 채팅 페이지와 스크립트는 정적 파일이라 Worker 요청으로 계산되지 않습니다.

## 배포

1. [Hibira 콘솔](https://hibira.io/console)에서 앱을 열고(없으면 만들고) ID, key, secret을 복사합니다.
2. 위의 **Deploy to Cloudflare**를 누르고 설정을 입력합니다. 처음 세 가지만 있으면 시작할 수 있습니다.

   | 설정 | 입력할 내용 |
   | --- | --- |
   | `HIBIRA_APP_ID` | 앱 ID |
   | `HIBIRA_KEY` | 앱 key |
   | `HIBIRA_SECRET` | 앱 secret(secret으로 저장) |
   | `CHAT_TITLE` | 맨 위에 표시할 이름. 예: `Acme 커뮤니티` |
   | `ACCENT_COLOR` | 브랜드 색상(`#rrggbb`) |
   | `ROOMS` | 채팅방을 `id=이름`으로: `general=로비,help=질문` |
   | `ALLOW_GUESTS` | `true`: 이름만 입력하면 누구나 참여. `read`: 손님은 읽기만. `false`: 회원만 |
   | `JWKS_URL` | 선택: 로그인 서비스의 공개 키. 회원이 본인으로 참여합니다. Clerk, Auth0, Supabase, Firebase, Cloudflare Access 주소는 [`channel-auth`](../channel-auth/README.ko.md) 참고 |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 선택: 토큰 추가 확인 |
   | `MODERATORS` | 선택: 사용자 ID 또는 `role:moderator` 같은 `claim:value` |
   | `PAGE_ROOMS` | 선택: 페이지에서 이름으로 여는 채팅방. 예: `product-*` |
   | `ALLOWED_ORIGINS` | 채팅을 표시할 수 있는 사이트. 예: `https://www.example.com`. `*`는 모두 허용 |
   | `ALLOW_FILES` | `true`: 회원이 사진과 파일을 보낼 수 있음 |

   Cloudflare 양식에서:

   - 먼저 GitHub 연결을 요청하면, 연결한 뒤 이 템플릿으로 돌아오지 않을 수 있습니다. 위의 버튼을 다시 누르세요.
   - 비워 둘 수 있는 항목은 없습니다. 쓰지 않는 선택 설정은 `none` 그대로 두세요.
   - 브라우저가 저장된 이메일과 비밀번호를 자동으로 채울 수 있습니다. 지운 다음 내 값을 붙여 넣으세요.

3. 새 Worker의 주소(예: `https://hibira-chat.YOUR-SUBDOMAIN.workers.dev`)를 복사해 Hibira 콘솔의 앱 설정에서 **허용 오리진**에 추가합니다.
4. 그 주소 끝에 `/setup`을 붙여 엽니다. 빠진 설정이 있으면 알려 주고, 사이트에 붙일 한 줄도 보여 줍니다. 주소 자체가 채팅방입니다.

## 사이트에 넣기

`</body>` 앞에 붙여 넣으세요. 둥근 버튼이 나타나고, 누르기 전에는 채팅을 불러오지 않습니다.

```html
<script src="https://hibira-chat.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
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

`MODERATORS`에 적은 사람에게는 모든 메시지에 삭제와 차단 버튼이 보입니다. 차단은 모든 채팅방에 적용됩니다. 손님은 브라우저 데이터를 지우면 새 패스를 받으므로, 차단이 확실해야 한다면 `ALLOW_GUESTS`를 `read`나 `false`로 설정하세요. 이용 정지, 채팅 금지, 신고, 금칙어는 Hibira 콘솔의 앱 Chat API 페이지에서 설정합니다.

## 비용

- **Hibira.** Chat API는 한 달에 글을 쓰는 사람 500명까지 무료입니다. 읽기만 하는 사람은 세지 않습니다. 실시간 메시지는 Realtime 요금제에 포함됩니다. [요금](https://hibira.io/ko/pricing) 참고.
- **Cloudflare.** Workers 무료 요금제는 하루 10만 요청입니다. 채팅을 여는 데 약 5번, 메시지 하나를 보내는 데 1번, 열린 페이지가 5분마다 확인하는 데 1번 씁니다. 새 메시지가 모두에게 전달될 때는 요청이 필요 없습니다.

## 버튼 없이 배포

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/chat
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY and ROOMS in wrangler.jsonc, then:
npm run deploy
```

내 컴퓨터에서 시험하려면 `.dev.vars.example`을 `.dev.vars`로 복사해 채운 뒤 `npm run dev`를 실행하세요. `npm test`는 테스트를 실행합니다.

## 모양 바꾸기

색상은 `public/chat.css`, 모든 문구는 `public/text.js`에 있습니다. 빌드 없이 파일을 고치고 배포하면 됩니다.
