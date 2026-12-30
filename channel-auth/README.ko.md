# Cloudflare Worker로 만든 Hibira 채널 인증

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth)

[Hibira](https://hibira.io)의 비공개 채널과 프레즌스 채널에는 인증 엔드포인트가 필요합니다. 방문자가 누구인지 확인하고 앱 시크릿으로 구독에 서명하는 작은 서버입니다. 이 Worker가 바로 그 엔드포인트이며, 내 Cloudflare 계정에서 실행됩니다. 자체 백엔드가 없는 사이트와 앱, 즉 정적 사이트, Jamstack, Webflow나 Framer 페이지, Clerk·Auth0·Supabase·Firebase로 로그인하는 모바일 앱을 위한 것입니다.

## 작동 방식

**구성**

![구성도: 앱 시크릿과 채널 규칙을 가진 Worker, 로그인 서비스, Hibira 채널](docs/architecture.ko.svg)

**요청 흐름**

![요청 흐름: Worker가 로그인 토큰을 확인하고 구독에 서명하며, 브라우저는 Hibira에 직접 연결합니다](docs/request-flow.ko.svg)

- 사이트의 로그인은 그대로 둡니다. 브라우저가 인증 요청과 함께 사용자의 토큰(로그인 서비스가 발급한 JWT)을 보냅니다.
- Worker는 로그인 서비스의 공개 키로 토큰을 확인하고, 규칙으로 채널을 확인합니다. 예: "사용자는 `private-user-<자기 ID>`와 모든 `presence-` 채널에 참여할 수 있다".
- 확인되면 앱 시크릿으로 서명해 pusher-js, Laravel Echo 등 Pusher 클라이언트가 기대하는 형식으로 응답합니다. 시크릿은 Cloudflare 밖으로 나가지 않고, 저장하는 데이터도 없습니다.
- 사용자 로그인(`pusher.signin()`)에도 서명합니다. Chat API와 server-to-user 이벤트에서 사용합니다.

연결과 메시지는 평소처럼 Hibira 요금제에 포함됩니다.

## 배포

1. [Hibira 포털](https://hibira.io/console)에서 앱을 열고 키와 시크릿을 복사합니다.
2. 위의 **Deploy to Cloudflare**를 누르고 다음을 입력합니다.

   | 설정 | 입력할 내용 |
   | --- | --- |
   | `HIBIRA_KEY` | 앱 키 |
   | `HIBIRA_SECRET` | 앱 시크릿(시크릿으로 저장) |
   | `JWKS_URL` | 로그인 서비스의 공개 키(아래 표 참고) |
   | `JWT_ISSUER` | 토큰의 `iss`. 선택이지만 권장 |
   | `JWT_AUDIENCE` | 토큰의 `aud`(로그인 서비스가 설정하는 경우) |
   | `CHANNELS` | 로그인한 사용자가 참여할 수 있는 채널. 기본값 `private-user-{id},presence-*` |
   | `USER_INFO` | 프레즌스 채널에서 다른 멤버에게 보이는 클레임. 기본값 `name,picture` |
   | `ALLOWED_ORIGINS` | 사이트 주소. 예: `https://shop.example.com`. `*`는 모두 허용 |
   | `PUBLISH` | 선택: 로그인한 사용자가 `/publish`로 보낼 수 있는 채널. 규칙은 `CHANNELS`와 같습니다. `none`이면 꺼집니다 |
   | `PUBLISH_EVENTS` | 선택: 보낼 수 있는 이벤트 이름. 예: `message,reaction`. 기본값 `*` |
   | `HIBIRA_APP_ID` | 앱 ID. `PUBLISH`를 쓸 때만 필요합니다 |

   Cloudflare 양식에서:

   - 먼저 GitHub 연결을 요청하면, 연결한 뒤 이 템플릿으로 돌아오지 않을 수 있습니다. 위의 버튼을 다시 누르세요.
   - 비워 둘 수 있는 항목은 없습니다. 쓰지 않는 선택 설정은 `none` 그대로 두세요.
   - 브라우저가 저장된 이메일과 비밀번호를 자동으로 채울 수 있습니다. 지운 다음 내 값을 붙여 넣으세요.

3. 클라이언트가 이 Worker를 가리키도록 설정합니다.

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

   `getToken()`은 현재 로그인 토큰을 반환합니다. 예: `await clerk.session.getToken()` 또는 Supabase 세션의 `access_token`. 헤더를 보낼 수 없는 클라이언트는 `token` 폼 필드로 보낼 수도 있습니다.

### 로그인 서비스

| 서비스 | `JWKS_URL` | `JWT_ISSUER` | `JWT_AUDIENCE` |
| --- | --- | --- | --- |
| Clerk | `https://YOUR-FRONTEND-API/.well-known/jwks.json` | `https://YOUR-FRONTEND-API` | |
| Auth0 | `https://YOUR-TENANT.auth0.com/.well-known/jwks.json` | `https://YOUR-TENANT.auth0.com/` | API identifier |
| Supabase | `https://PROJECT.supabase.co/auth/v1/.well-known/jwks.json` | `https://PROJECT.supabase.co/auth/v1` | `authenticated` |
| Firebase | `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` | `https://securetoken.google.com/PROJECT-ID` | `PROJECT-ID` |
| Cloudflare Access | `https://TEAM.cloudflareaccess.com/cdn-cgi/access/certs` | `https://TEAM.cloudflareaccess.com` | 애플리케이션의 AUD 태그 |
| 직접 운영하는 서버 | 해당 JWKS 주소. HS256 토큰이라면 `JWT_SECRET` 시크릿을 설정 | | |

RS256, ES256, HS256 토큰을 받으며 `exp`는 필수입니다. 기존 JWT 시크릿을 쓰는 Supabase 프로젝트는 `JWKS_URL`을 `none`으로 두고 `npx wrangler secret put JWT_SECRET`을 실행하세요. Supabase는 이름을 `user_metadata` 아래에 두므로 `USER_INFO`를 `name=user_metadata.full_name,avatar_url=user_metadata.avatar_url`로 설정합니다.

Cloudflare Access를 쓴다면 `admin.example.com/pusher/*`처럼 보호된 호스트 이름 아래 경로에 Worker를 두세요. Access가 `Cf-Access-Jwt-Assertion` 헤더로 토큰을 직접 보내므로 클라이언트에 `headersProvider`가 필요 없습니다.

## 채널 규칙

`CHANNELS`는 쉼표로 구분합니다. 각 규칙에서 `{id}`는 사용자 ID(`sub` 클레임 또는 `USER_ID_CLAIM`으로 지정한 클레임), `{임의의 이름}`은 토큰의 같은 이름 클레임(점으로 중첩 필드 접근), `*`는 이름의 나머지 부분입니다.

| 규칙 | 참여할 수 있는 채널 |
| --- | --- |
| `private-user-{id}` | 자신의 비공개 채널만 |
| `presence-*` | 모든 프레즌스 채널 |
| `private-org-{org_id}-*` | `org_id` 클레임에 따른 자기 조직의 비공개 채널 |
| `presence-room-*,private-user-{id}` | 게임 방과 자신의 채널 |

채널 이름에 쓸 수 없는 문자는 `_`로 바뀝니다. 그래서 Auth0의 `auth0|abc`는 `private-user-auth0_abc`에 참여합니다. 공개 채널은 인증이 필요 없고, `private-encrypted-` 채널은 여기서 서명하지 않습니다.

## 게스트

로그인이 없는 게임이나 데모라면 `ALLOW_GUESTS`를 `true`로 설정하세요. 토큰 없는 요청은 `guest-<보낸 user_id>`라는 ID와 보낸 이름을 받고, 같은 `CHANNELS` 규칙이 적용됩니다. 게스트 ID는 항상 `guest-`로 시작하므로 게스트가 로그인한 사용자의 비공개 채널을 가져갈 수 없습니다.

## 백엔드 없이 메시지 보내기

이 Worker로 방문자는 비공개 채널과 프레즌스 채널에 들어올 수 있습니다. 채널로 무언가를 보내는 방법은 세 가지입니다.

| 방법 | 잘 맞는 용도 | 보낸 사람을 확인하는 곳 |
| --- | --- | --- |
| 클라이언트 이벤트 | 입력 중 표시, 실시간 커서, 읽음 표시, 게임 동작 | Hibira: 이 Worker가 서명한 비공개·프레즌스 채널에서만 |
| 이 Worker의 `/publish` | 채팅 메시지, 댓글, 투표, 리액션 | 이 Worker: 로그인 토큰과 `PUBLISH` 규칙 |
| 데이터베이스나 노코드 도구 | 주문 상태, 새 데이터, 폼 제출 | 그 도구. 앱 시크릿은 그쪽에 둡니다 |

![정적 페이지의 실시간 채팅: 메시지는 이 Worker의 /publish로 보내고, "Kai 님이 입력 중…"은 클라이언트 이벤트입니다.](https://hibira.io/portal/articles/demo-realtime-without-backend-ko.webp)

### 클라이언트 이벤트

hibira.io의 앱 설정에서 **클라이언트 이벤트**를 켭니다. 그러면 비공개 또는 프레즌스 채널에 있는 브라우저가 `client-`로 시작하는 이벤트를 같은 채널의 다른 사람에게 보낼 수 있습니다.

```js
const room = pusher.subscribe('presence-room-1');
room.trigger('client-typing', { name: 'Mei' });
room.bind('client-typing', (data) => showTyping(data.name));
```

보낸 사람에게는 돌아오지 않고, 내용은 아무도 확인하지 않으며, 연결 하나당 초당 10개까지 보낼 수 있습니다. 놓쳐도 괜찮고 확인이 필요 없는 것에 쓰세요.

### 이 Worker로 보내기

`PUBLISH`에 로그인한 사용자가 보낼 수 있는 채널을, `PUBLISH_EVENTS`에 이벤트 이름을 넣고 `HIBIRA_APP_ID`를 입력합니다. 페이지에서는 이렇게 보냅니다.

```js
await fetch('https://hibira-channel-auth.YOUR-SUBDOMAIN.workers.dev/publish', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getToken()}` },
  body: JSON.stringify({ channel: 'presence-room-1', event: 'message', data: { text: 'Hello' } }),
});
```

채널의 모든 사람이 `message`를 받습니다. `data.sender`는 Worker가 로그인 토큰에서 채우므로(`id`와 `USER_INFO` 항목) 다른 사람인 척 보낼 수 없습니다. `data`는 10 KB 미만의 JSON 객체여야 합니다. `socket_id: pusher.connection.socket_id`를 넣으면 보낸 사람 자신의 탭에는 오지 않습니다. `PUBLISH`도 `CHANNELS`처럼 `{id}`, `{claim}`, `*`를 쓰고, `ALLOW_GUESTS`를 켜면 게스트도 `guest-`로 시작하는 ID로 보낼 수 있습니다. 사용자마다 1분에 20개까지이며 `wrangler.jsonc`의 `ratelimits`에서 바꿀 수 있습니다. 한 번 보낼 때마다 Worker 요청 1회, Hibira 메시지 1개입니다.

### 데이터베이스나 노코드 도구에서 보내기

데이터가 바뀌어서 생기는 메시지라면, 그 변화를 보는 곳에서 앱 시크릿으로 보내세요. Pusher 서버 라이브러리를 쓰는 [Supabase](https://hibira.io/guides/supabase) Edge Function이나 Firebase Cloud Function, 또는 [n8n](https://hibira.io/guides/n8n), [Make](https://hibira.io/guides/make), [Activepieces](https://hibira.io/guides/activepieces), [Node-RED](https://hibira.io/guides/node-red)의 Hibira 노드가 있습니다. 시크릿은 그곳에 남고 브라우저로 가지 않습니다.

## 버튼 없이 배포하기

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/channel-auth
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY, JWKS_URL and the rules in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test`로 테스트를 실행합니다. 로컬에서 테스트할 때는 `.dev.vars`에 `HIBIRA_SECRET=...`을 넣고 `npx wrangler dev`를 실행하세요.

## 알아두면 좋은 점

- **시크릿 교체.** 포털에서 앱 시크릿을 교체한 뒤 새 값으로 `npx wrangler secret put HIBIRA_SECRET`을 실행하세요.
- **비용.** Workers 무료 요금제는 하루 10만 요청까지입니다. 비공개·프레즌스 채널 구독 한 번이 요청 하나입니다.
- **사용자 도메인.** Worker의 **Settings → Domains & Routes**에서 `auth.example.com`처럼 내 도메인의 주소를 붙일 수 있습니다.
- **설정 상태 페이지.** 브라우저에서 Worker 자체 주소를 열면 설정이 끝났는지, 어떤 설정이 빠졌는지, 호출할 주소가 무엇인지 볼 수 있습니다. 브라우저 언어로 표시되며 설정 값은 보여 주지 않습니다.
