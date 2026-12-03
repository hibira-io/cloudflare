# Cloudflare Worker로 만든 Hibira 채널 인증

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth)

[Hibira](https://hibira.io)의 비공개 채널과 프레즌스 채널에는 인증 엔드포인트가 필요합니다. 방문자가 누구인지 확인하고 앱 시크릿으로 구독에 서명하는 작은 서버입니다. 이 Worker가 바로 그 엔드포인트이며, 내 Cloudflare 계정에서 실행됩니다. 자체 백엔드가 없는 사이트와 앱, 즉 정적 사이트, Jamstack, Webflow나 Framer 페이지, Clerk·Auth0·Supabase·Firebase로 로그인하는 모바일 앱을 위한 것입니다.

## 작동 방식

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

RS256, ES256, HS256 토큰을 받으며 `exp`는 필수입니다. 기존 JWT 시크릿을 쓰는 Supabase 프로젝트는 `JWKS_URL`을 비우고 `npx wrangler secret put JWT_SECRET`을 실행하세요. Supabase는 이름을 `user_metadata` 아래에 두므로 `USER_INFO`를 `name=user_metadata.full_name,avatar_url=user_metadata.avatar_url`로 설정합니다.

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
