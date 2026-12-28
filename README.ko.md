# Hibira on Cloudflare

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [ไทย](README.th.md) · [Tiếng Việt](README.vi.md)

[Hibira](https://hibira.io)용 원클릭 Cloudflare Worker 템플릿 모음입니다. 각 폴더는 **Deploy to Cloudflare** 버튼으로 내 Cloudflare 계정에 배포됩니다. Worker는 사이트 바로 옆 엣지에서 실행되고, 대기열·채널·설정은 Hibira 포털에 그대로 남습니다. 모든 템플릿은 Workers 무료 요금제에서 작동합니다.

| 템플릿 | 하는 일 | 배포 |
| --- | --- | --- |
| [`channel-auth`](channel-auth/README.ko.md) | 비공개·프레즌스 채널과 사용자 로그인용 인증 엔드포인트. 이미 쓰고 있는 로그인 서비스(Clerk, Auth0, Supabase, Firebase)가 발급한 JWT를 그대로 사용합니다. 백엔드가 없는 사이트와 앱을 위한 것이며, 로그인한 사용자가 메시지를 보내게 할 수도 있습니다. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth) |
| [`waiting-room`](waiting-room/README.ko.md) | Cloudflare를 거치는 어떤 사이트 앞에도 둘 수 있는 가상 대기실. 코드 변경이 필요 없습니다. [`@hibira-io/waiting-room`](https://github.com/hibira-io/waiting-room)을 사용합니다. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room) |
| [`ai-streaming`](ai-streaming/README.ko.md) | Workers AI, Anthropic 또는 OpenAI 호환 모델의 AI 채팅 답변을 채널로 스트리밍합니다. 탭을 닫아도 끝까지 작성되고, 모든 탭에 전달되며, 새로고침 후 이어집니다. [`useChat()`](https://ai-sdk.dev)와 [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk)용. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming) |
| [`chat`](chat/README.ko.md) | 채팅방. 하나의 페이지로도, 사이트의 버튼으로도 쓸 수 있습니다. 손님도, 기존 로그인의 회원도 참여합니다. 메시지는 Hibira의 [Chat API](https://hibira.io/chat-api)가 저장하며 사진과 파일도 보낼 수 있습니다. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat) |
| [`chat-d1`](chat-d1/README.ko.md) | 같은 채팅방이지만 메시지를 내 D1 데이터베이스에 원하는 일수만큼 보관합니다. 실시간 전달은 Hibira가 맡습니다. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1) |

각 폴더에는 설정 설명과 버튼 없이 배포하는 방법이 담긴 README가 있습니다.

## 개발

각 템플릿은 독립된 Worker입니다. 폴더에서 `npm install`과 `npm test`를 실행하면 테스트가 돌아갑니다(Node 20 이상).

`node diagrams/build.mjs`를 실행하면 [`diagrams`](diagrams)의 정의로 각 템플릿의 구성도와 요청 흐름도(`<template>/docs`)를 다시 그립니다.
