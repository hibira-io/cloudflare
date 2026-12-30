# AI streaming của Hibira trên Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · **Tiếng Việt**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/ai-streaming)

Backend cho chat AI, chạy trên tài khoản Cloudflare của chính bạn. Trang của bạn dùng `useChat()` của Vercel AI SDK với [`@hibira-io/ai-sdk`](https://github.com/hibira-io/ai-sdk), và Worker này trả lời: gọi mô hình rồi stream câu trả lời qua một kênh [Hibira](https://hibira.io). Vì câu trả lời đi qua kênh thay vì phản hồi HTTP:

- **câu trả lời vẫn chạy tiếp khi đóng tab**, và tải lại trang sẽ hiện tiếp từ chỗ đang viết;
- **mọi tab và thiết bị** trong cùng cuộc chat thấy câu trả lời ngay khi được viết;
- **mất kết nối vẫn bắt kịp** phần bị lỡ từ lịch sử kênh.

Không cần Redis, kho lưu stream hay máy chủ riêng. Mặc định mô hình chạy trên Workers AI nên không cần xin API key; Anthropic và mọi API tương thích OpenAI cũng dùng được.

## Cách hoạt động

**Kiến trúc**

![Sơ đồ kiến trúc: Worker, mỗi cuộc chat một Durable Object lưu hội thoại, mô hình AI và kênh Hibira riêng tư](docs/architecture.vi.svg)

**Luồng yêu cầu**

![Luồng yêu cầu: Durable Object gọi mô hình AI và truyền câu trả lời đến mọi tab qua kênh Hibira](docs/request-flow.vi.svg)

- Trang gửi cuộc hội thoại kèm token đăng nhập của người dùng đến `/api/chat`. Worker kiểm tra token (giống [`channel-auth`](../channel-auth/README.vi.md)) và kiểm tra cuộc chat là của họ: ID chat bắt đầu bằng ID người dùng, ví dụ `user_42-5f1c…`.
- Durable Object của cuộc chat gọi mô hình và gửi câu trả lời đến `private-ai-chat-<ID chat>` trong lúc viết. Yêu cầu trả về ngay.
- Worker cũng là endpoint xác thực cho các kênh này, nên chỉ chủ cuộc chat nghe được.
- Khi câu trả lời xong, Durable Object lưu cuộc hội thoại, và `GET /api/chat/<ID chat>` tải lại.
- Mỗi cuộc chat chỉ trả lời một câu một lúc, mỗi người dùng tối đa 10 câu hỏi mỗi phút.

Các sự kiện của câu trả lời được tính là tin nhắn trong gói Hibira. Xem tiếp sau khi tải lại cần lịch sử kênh, có từ gói Hobby trở lên (bật trong cài đặt ứng dụng).

## Triển khai

1. Trong [cổng Hibira](https://hibira.io/console), mở ứng dụng, sao chép ID, khóa và secret, rồi bật lịch sử kênh trong cài đặt.
2. Nhấn **Deploy to Cloudflare** ở trên và điền:

   | Cài đặt | Nội dung cần điền |
   | --- | --- |
   | `HIBIRA_APP_ID` | ID ứng dụng |
   | `HIBIRA_KEY` | Khóa ứng dụng |
   | `HIBIRA_SECRET` | Secret của ứng dụng (lưu dưới dạng secret) |
   | `JWKS_URL` | Khóa công khai của dịch vụ đăng nhập. Cài đặt cho Clerk, Auth0, Supabase, Firebase và Cloudflare Access xem tại [`channel-auth`](../channel-auth/README.vi.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | Kiểm tra thêm token (không bắt buộc) |
   | `MODEL` | Mặc định `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (Workers AI). `anthropic/<model>` cần secret `ANTHROPIC_API_KEY`, `openai/<model>` cần secret `OPENAI_API_KEY`, và với API tương thích OpenAI khác thì thêm `OPENAI_BASE_URL` |
   | `SYSTEM_PROMPT` | Chỉ dẫn cho trợ lý trước mỗi cuộc chat |
   | `ALLOWED_ORIGINS` | Địa chỉ trang web của bạn, ví dụ `https://shop.example.com` |

   Trên biểu mẫu của Cloudflare:

   - Nếu được yêu cầu kết nối GitHub trước, sau đó bạn có thể không quay lại mẫu này. Hãy bấm lại nút ở trên.
   - Không ô nào được để trống. Với các mục không bắt buộc mà bạn không dùng, giữ nguyên `none`.
   - Trình duyệt có thể tự điền email và mật khẩu đã lưu vào các ô. Hãy xóa đi trước khi dán giá trị của bạn.

3. Trong trang của bạn:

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

   Để mở lại một cuộc chat, gọi `GET ${worker}/api/chat/<ID chat>` với cùng header `Authorization` và dùng kết quả làm `initialMessages`.

`getToken()` trả về token đăng nhập hiện tại; vì pusher-js lấy giá trị đồng bộ nên `currentToken` giữ token mới nhất.

## Triển khai không cần nút

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/ai-streaming
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY, JWKS_URL and MODEL in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` chạy kiểm thử với một mô hình giả lập.

## Nên biết

- **Chi phí.** Workers AI có hạn mức miễn phí mỗi ngày; vượt quá thì Cloudflare tính theo mức dùng. Gói miễn phí của Durable Objects là đủ cho Worker này. Đổi giới hạn mỗi người dùng ở `ratelimits` trong `wrangler.jsonc`.
- **Câu trả lời dài.** Một câu trả lời chạy được tối đa 15 phút. `MAX_OUTPUT_TOKENS` (mặc định 2000) và `MAX_MESSAGES` (mặc định 40, số tin nhắn gửi cho mô hình và được lưu) giới hạn mỗi lần.
- **Khách.** Với demo công khai, `ALLOW_GUESTS=true` cho phép trả lời không cần đăng nhập; trang gửi `user_id` trong body và dùng `guest-<user_id>-…` làm ID chat. Khi đó ai cũng dùng được hạn mức mô hình của bạn, nên hãy giữ giới hạn tốc độ.
- **Dừng.** `stop()` trên trình duyệt chỉ dừng đọc; câu trả lời trên Worker vẫn chạy đến hết và được lưu.
- **Trang trạng thái cài đặt.** Mở địa chỉ của chính Worker trong trình duyệt để xem đã cài đặt xong chưa, còn thiếu mục nào và các địa chỉ cần gọi. Trang hiển thị theo ngôn ngữ của trình duyệt và không bao giờ hiện giá trị của cài đặt.
