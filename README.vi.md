# Hibira on Cloudflare

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · **Tiếng Việt**

Các mẫu Cloudflare Worker triển khai một cú nhấp cho [Hibira](https://hibira.io). Mỗi thư mục được triển khai vào tài khoản Cloudflare của chính bạn bằng nút **Deploy to Cloudflare**: Worker chạy ở edge ngay cạnh trang web, còn hàng đợi, kênh và cài đặt vẫn nằm trong cổng Hibira. Mọi mẫu đều chạy được trên gói miễn phí của Workers.

| Mẫu | Chức năng | Triển khai |
| --- | --- | --- |
| [`channel-auth`](channel-auth/README.vi.md) | Endpoint xác thực cho kênh riêng tư, kênh presence và đăng nhập người dùng, dùng JWT mà dịch vụ đăng nhập của bạn đã cấp (Clerk, Auth0, Supabase, Firebase). Dành cho trang web và ứng dụng không có backend, và có thể cho người dùng đã đăng nhập gửi tin nhắn. | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth) |
| [`waiting-room`](waiting-room/README.vi.md) | Phòng chờ ảo đặt trước bất kỳ trang web nào đi qua Cloudflare, không cần sửa code. Dùng [`@hibira-io/waiting-room`](https://github.com/hibira-io/waiting-room). | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room) |
| [`ai-streaming`](ai-streaming/README.vi.md) | Stream câu trả lời chat AI từ Workers AI, Anthropic hoặc mô hình tương thích OpenAI qua kênh: vẫn viết tiếp khi đóng tab, đến mọi tab và xem tiếp sau khi tải lại. Dành cho [`useChat()`](https://ai-sdk.dev) với [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk). | [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming) |

Mỗi thư mục có README riêng giải thích cài đặt và cách triển khai không cần nút.

## Phát triển

Mỗi mẫu là một Worker độc lập. Trong thư mục, chạy `npm install` và `npm test` để chạy kiểm thử (Node 20 trở lên).

Chạy `node diagrams/build.mjs` để vẽ lại sơ đồ kiến trúc và luồng yêu cầu của mọi mẫu (`<template>/docs`) từ mô tả trong [`diagrams`](diagrams).
