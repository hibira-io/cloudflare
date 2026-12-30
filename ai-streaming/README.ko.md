# Cloudflare Worker로 만든 Hibira AI 스트리밍

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming)

내 Cloudflare 계정에서 실행되는 AI 채팅 백엔드입니다. 페이지는 Vercel AI SDK의 `useChat()`와 [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk)를 쓰고, 이 Worker가 답합니다. 모델을 호출하고 답변을 [Hibira](https://hibira.io) 채널로 스트리밍합니다. 답변이 HTTP 응답이 아니라 채널로 전달되므로:

- **탭을 닫아도 답변은 끝까지 작성**되고, 새로고침하면 진행 중인 지점부터 이어집니다.
- 같은 채팅의 **모든 탭과 기기**에서 작성되는 대로 보입니다.
- **연결이 끊겨도** 채널 기록으로 놓친 부분을 따라잡습니다.

Redis도, 스트림 저장소도, 직접 운영하는 서버도 필요 없습니다. 모델은 기본적으로 Workers AI에서 실행되므로 API 키를 받을 필요가 없고, Anthropic과 OpenAI 호환 API도 쓸 수 있습니다.

## 작동 방식

**구성**

![구성도: Worker, 대화를 보관하는 채팅별 Durable Object, AI 모델, Hibira 비공개 채널](docs/architecture.ko.svg)

**요청 흐름**

![요청 흐름: Durable Object가 AI 모델을 호출하고 Hibira 채널로 모든 탭에 답변을 스트리밍합니다](docs/request-flow.ko.svg)

- 페이지가 대화와 사용자의 로그인 토큰을 `/api/chat`으로 보냅니다. Worker는 토큰을 확인하고([`channel-auth`](../channel-auth/README.ko.md)와 같은 확인) 채팅이 그 사용자의 것인지 확인합니다. 채팅 ID는 사용자 ID로 시작합니다. 예: `user_42-5f1c…`.
- 채팅의 Durable Object가 모델을 호출하고, 답변을 쓰는 대로 `private-ai-chat-<채팅 ID>`에 보냅니다. 요청은 바로 반환됩니다.
- Worker는 이 채널들의 인증 엔드포인트이기도 해서, 채팅 주인만 들을 수 있습니다.
- 답변이 끝나면 Durable Object가 대화를 보관하고, `GET /api/chat/<채팅 ID>`로 다시 불러옵니다.
- 채팅당 한 번에 한 답변, 사용자당 1분에 최대 10개 질문입니다.

답변 이벤트는 Hibira 요금제의 메시지로 집계됩니다. 새로고침 후 이어 보기는 채널 기록이 필요하며 Hobby 이상 요금제에서 제공됩니다(앱 설정에서 켜기).

## 배포

1. [Hibira 포털](https://hibira.io/console)에서 앱을 열고 ID, 키, 시크릿을 복사한 뒤 설정에서 채널 기록을 켭니다.
2. 위의 **Deploy to Cloudflare**를 누르고 다음을 입력합니다.

   | 설정 | 입력할 내용 |
   | --- | --- |
   | `HIBIRA_APP_ID` | 앱 ID |
   | `HIBIRA_KEY` | 앱 키 |
   | `HIBIRA_SECRET` | 앱 시크릿(시크릿으로 저장) |
   | `JWKS_URL` | 로그인 서비스의 공개 키. Clerk, Auth0, Supabase, Firebase, Cloudflare Access 설정은 [`channel-auth`](../channel-auth/README.ko.md) 참고 |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | 토큰 추가 확인(선택) |
   | `MODEL` | 기본값 `@cf/meta/llama-3.3-70b-instruct-fp8-fast`(Workers AI). `anthropic/<model>`은 `ANTHROPIC_API_KEY` 시크릿, `openai/<model>`은 `OPENAI_API_KEY` 시크릿이 필요하고, 다른 OpenAI 호환 API는 `OPENAI_BASE_URL`도 설정 |
   | `SYSTEM_PROMPT` | 채팅마다 어시스턴트에게 먼저 주는 지시 |
   | `ALLOWED_ORIGINS` | 사이트 주소. 예: `https://shop.example.com` |

   Cloudflare 양식에서:

   - 먼저 GitHub 연결을 요청하면, 연결한 뒤 이 템플릿으로 돌아오지 않을 수 있습니다. 위의 버튼을 다시 누르세요.
   - 비워 둘 수 있는 항목은 없습니다. 쓰지 않는 선택 설정은 `none` 그대로 두세요.
   - 브라우저가 저장된 이메일과 비밀번호를 자동으로 채울 수 있습니다. 지운 다음 내 값을 붙여 넣으세요.

3. 페이지에서:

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

   채팅을 다시 열 때는 같은 `Authorization` 헤더로 `GET ${worker}/api/chat/<채팅 ID>`를 호출해 결과를 `initialMessages`로 씁니다.

`getToken()`은 현재 로그인 토큰을 반환합니다. pusher-js는 값을 동기적으로 가져오므로 `currentToken`에 최신 토큰을 보관합니다.

## 버튼 없이 배포하기

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/ai-streaming
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY, JWKS_URL and MODEL in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test`는 대역 모델로 테스트를 실행합니다.

## 알아두면 좋은 점

- **비용.** Workers AI에는 하루 무료 할당량이 있고, 넘으면 Cloudflare가 사용량만큼 청구합니다. 이 Worker는 Durable Objects 무료 요금제로 충분합니다. 사용자별 한도는 `wrangler.jsonc`의 `ratelimits`에서 바꿀 수 있습니다.
- **긴 답변.** 답변 하나는 최대 15분까지 실행됩니다. `MAX_OUTPUT_TOKENS`(기본 2000)와 `MAX_MESSAGES`(기본 40, 모델에 보내고 보관하는 대화 수)로 각 실행을 제한합니다.
- **게스트.** 공개 데모라면 `ALLOW_GUESTS=true`로 로그인 없이 답할 수 있습니다. 페이지는 body에 `user_id`를 보내고 채팅 ID로 `guest-<user_id>-…`를 씁니다. 누구나 모델 할당량을 쓸 수 있으니 속도 제한은 유지하세요.
- **중지.** 브라우저의 `stop()`은 읽기만 멈추고, Worker의 답변은 끝까지 실행되어 보관됩니다.
- **설정 상태 페이지.** 브라우저에서 Worker 자체 주소를 열면 설정이 끝났는지, 어떤 설정이 빠졌는지, 호출할 주소가 무엇인지 볼 수 있습니다. 브라우저 언어로 표시되며 설정 값은 보여 주지 않습니다.
