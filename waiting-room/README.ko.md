# Cloudflare Worker로 만든 Hibira 대기실

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room)

[Hibira](https://hibira.io) 대기실을 사이트 앞에 두는, 바로 배포할 수 있는 Worker입니다. 내 Cloudflare 계정에서 실행됩니다. 사이트와 코드는 그대로 두고, Worker는 고른 경로에만 놓여 패스가 없는 방문자는 호스팅된 대기 페이지로 보내고 나머지는 원본 서버로 그대로 통과시킵니다.

## 작동 방식

**구성**

![구성도: 사이트 앞의 Worker, 그리고 Hibira에 있는 대기 페이지, 대기열, 포털](docs/architecture.ko.svg)

**요청 흐름**

![요청 흐름: Worker가 사이트 앞에서 패스가 없는 방문자를 Hibira 대기 페이지로 보냅니다](docs/request-flow.ko.svg)

- 방문자가 보호된 페이지(예: `/drop`)를 엽니다. 패스가 없으면 Worker가 호스팅된 대기 페이지로 보내고, 방문자는 거기서 대기 번호를 받고 줄이 줄어드는 것을 봅니다.
- 차례가 되면 서명된 패스를 들고 돌아옵니다. Worker는 앱 시크릿으로 서명을 확인하고(HMAC-SHA256, Worker 안에서 처리하며 Hibira 호출 없음) 패스를 HttpOnly 쿠키에 저장한 뒤 통과시킵니다.
- 대기열, 입장 속도, 일시정지·입장·종료 버튼은 Hibira 포털에 있습니다. 판매 당일 Worker를 다시 배포할 필요가 없습니다.
- 보호 경로 밖의 요청은 바로 원본으로 갑니다. 패스 없는 `POST`는 `403`을 받습니다.

## 배포

1. Hibira 포털에서 [대기실](https://hibira.io/portal/waiting-rooms)(예: `presale`)을 만들고 사이트를 반환 URL에 추가하세요. 첫 대기실을 만들면 키와 시크릿이 나옵니다. 시크릿은 한 번만 표시되니 그때 복사하세요.
2. 위의 **Deploy to Cloudflare**를 누릅니다. Cloudflare가 이 폴더를 GitHub 또는 GitLab 계정의 새 저장소로 복사하고 다음을 묻습니다.

   | 설정 | 입력할 내용 |
   | --- | --- |
   | `HIBIRA_KEY` | 사이트 키([사이트 연결](https://hibira.io/portal/waiting-rooms/site) 페이지) |
   | `HIBIRA_SECRET` | 첫 대기실을 만들 때 받은 시크릿(시크릿으로 저장) |
   | `HIBIRA_ROOM` | 방 이름. 기본값 `presale` |
   | `PROTECT_PATHS` | 패스가 필요한 경로, 쉼표로 구분, `*`는 무엇이든 일치. 기본값 `/drop,/drop/*` |
   | `SKIP_PATHS` | 패스 없이 불러올 수 있는 경로(스타일, 이미지 등) |
   | `ORIGIN` | 경로(3단계)를 쓸 때는 `none` 그대로 둡니다. `workers.dev` 주소로 먼저 시험할 때 설정 |
   | `HIBIRA_LANG` | 대기 페이지 언어(예: `ja`). `none`이면 브라우저를 따릅니다 |
   | `FAIL_OPEN` | `true`면 대기 페이지에 닿을 수 없을 때 방문자를 통과시킵니다 |

   Cloudflare 양식에서:

   - 먼저 GitHub 연결을 요청하면, 연결한 뒤 이 템플릿으로 돌아오지 않을 수 있습니다. 위의 버튼을 다시 누르세요.
   - 비워 둘 수 있는 항목은 없습니다. 쓰지 않는 선택 설정은 `none` 그대로 두세요.
   - 브라우저가 저장된 이메일과 비밀번호를 자동으로 채울 수 있습니다. 지운 다음 내 값을 붙여 넣으세요.

3. Worker를 사이트 앞에 둡니다. Worker의 **Settings → Domains & Routes**에서 내 zone에 `shop.example.com/drop*` 같은 경로를 추가하세요. 그 경로의 요청만 Worker를 거치므로 사이트의 나머지 부분에는 추가 비용이 없습니다.

시크릿 창에서 보호된 페이지를 열면 대기 페이지가 나옵니다. 포털에서 방을 일시정지·입장·종료하며 변화를 확인해 보세요.

### 버튼 없이 배포하기

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/waiting-room
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY and the other vars in wrangler.jsonc, add your route, then:
npx wrangler deploy
```

로컬에서 테스트할 때는 `.dev.vars`에 `HIBIRA_SECRET=...`을 넣고 `npx wrangler dev --var ORIGIN:https://shop.example.com`을 실행하세요.

## 컨트롤 패널

Worker는 내 도메인에서 대기실의 실시간 컨트롤 패널도 제공할 수 있습니다. 인원, 열기·일시 정지·매진, 입장 속도, 지금 입장, 대기 페이지 공지를 다룹니다. 직원은 자신의 hibira.io 계정으로 로그인하므로 관리자 코드를 따로 작성할 필요가 없습니다. 모든 유료 대기실 플랜과 이벤트 패스에 포함되어 있습니다.

1. `ADMIN_PATH`(예: `/hibira-admin`)와 `HIBIRA_APP_ID`(앱 페이지의 앱 ID)를 설정합니다.
2. hibira.io의 대기실 설정에서 Worker의 오리진(예: `https://shop.example.com`)을 패널 임베드 허용 사이트(`embed_origins`)에 추가합니다.
3. Worker를 라우트로 실행한다면 `shop.example.com/hibira-admin*`처럼 패널용 라우트도 추가합니다.
4. `https://shop.example.com/hibira-admin`을 열고 Hibira로 로그인합니다. 처음에는 hibira.io에서 확인을 요청합니다.

들어올 수 있는 사람: 앱 소유자와 hibira.io에서 해당 팀의 멤버입니다. viewer 역할 멤버는 보기만 할 수 있습니다. 팀에서 제외하면 그 사람의 패널은 즉시 끊기고, 모든 변경은 멤버의 이메일과 함께 활동 기록에 남습니다.

| 설정 | 입력할 내용 |
| --- | --- |
| `ADMIN_PATH` | 패널 경로. 예: `/hibira-admin`. `none`이면 꺼집니다 |
| `HIBIRA_APP_ID` | 앱 페이지의 앱 ID |
| `ADMIN_ROLE` | `operator`(기본) 또는 `viewer`. 팀의 viewer는 어느 쪽이든 보기만 가능 |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` | 선택: Hibira 로그인 대신 Cloudflare Access를 사용합니다. 팀 도메인(`acme.cloudflareaccess.com`)과 Access 애플리케이션의 AUD 태그. Access를 통과한 모든 사람은 `ADMIN_ROLE`을 받습니다 |

Cloudflare Access를 쓰면 직원에게 hibira.io 계정이 필요 없습니다. 먼저 패널 경로에 Access 애플리케이션을 설정하세요.

## 알아두면 좋은 점

- **점검과 재개.** 계획된 점검 중에도 Worker는 그대로 두세요. 포털에서 방에 점검 시간을 설정하면 줄은 멈추고 방문자는 자리를 지키며, 대기 페이지에 재개 시간이 표시됩니다. 워밍업을 쓰면 다시 움직일 때 10분의 1 속도로 시작해 점차 전속력으로 올라갑니다. Worker는 바꿀 것이 없습니다.
- **시크릿 교체.** 앱 시크릿을 교체하는 동안 이전 값을 `HIBIRA_PREVIOUS_SECRET`(`npx wrangler secret put HIBIRA_PREVIOUS_SECRET`)에 넣어 두면 교체 전에 서명된 패스도 계속 쓸 수 있습니다. 끝나면 삭제하세요.
- **대기 번호당 주문 하나.** 패스에는 티켓 ID가 들어 있습니다. 원본은 `hibira_wr_<room>` 쿠키를 받으므로 [`verifyPass()`](https://github.com/hibira-io/waiting-room#readme) 또는 `POST /apps/APP_ID/waiting_rooms/ROOM/verify`로 확인하고 같은 티켓 ID의 두 번째 주문을 거절할 수 있습니다.
- **원본은 Cloudflare 뒤에.** 확인은 엣지에서 하므로 원본에 직접 접근할 수 있는 방문자는 건너뛸 수 있습니다. 호스트 이름을 프록시(주황색 구름)로 두고, 가능하면 원본에서 Cloudflare IP만 허용하세요.
- **비용.** Workers 무료 요금제는 하루 10만 요청까지이며, 보호된 경로의 요청만 셉니다. 대기 중인 방문자는 게이트가 어디에 있든 평소처럼 Hibira 대기실 요금제에 포함됩니다.
- **설정 상태 페이지.** `HIBIRA_KEY`와 `HIBIRA_SECRET`을 설정하기 전에는 보호된 경로에 오류 대신, 방문자 언어로 빠진 설정을 알려 주는 페이지가 나옵니다(값은 보여 주지 않습니다).
