# Xác thực kênh Hibira trên Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · **Tiếng Việt**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/channel-auth)

Kênh riêng tư và kênh presence của [Hibira](https://hibira.io) cần một endpoint xác thực: một máy chủ nhỏ kiểm tra khách là ai rồi ký lượt đăng ký kênh bằng secret của ứng dụng. Worker này chính là endpoint đó, chạy trên tài khoản Cloudflare của bạn, dành cho trang web và ứng dụng không có backend riêng: trang tĩnh, Jamstack, trang Webflow hoặc Framer, và ứng dụng di động đăng nhập bằng Clerk, Auth0, Supabase hoặc Firebase.

## Cách hoạt động

**Kiến trúc**

![Sơ đồ kiến trúc: một Worker giữ secret của ứng dụng và quy tắc kênh, dịch vụ đăng nhập và các kênh Hibira](docs/architecture.vi.svg)

**Luồng yêu cầu**

![Luồng yêu cầu: Worker kiểm tra token đăng nhập và ký lượt đăng ký kênh, trình duyệt kết nối thẳng đến Hibira](docs/request-flow.vi.svg)

- Trang web giữ nguyên cách đăng nhập. Trình duyệt gửi token của người dùng (JWT do dịch vụ đăng nhập cấp) kèm yêu cầu xác thực.
- Worker kiểm tra token bằng khóa công khai của dịch vụ đăng nhập, rồi kiểm tra kênh theo quy tắc của bạn, ví dụ "người dùng được vào `private-user-<ID của mình>` và mọi kênh `presence-`".
- Nếu hợp lệ, Worker ký bằng secret của ứng dụng và trả về đúng định dạng mà pusher-js, Laravel Echo và các client Pusher khác cần. Secret không rời khỏi Cloudflare và không có dữ liệu nào được lưu.
- Worker cũng ký đăng nhập người dùng (`pusher.signin()`), thứ mà Chat API và sự kiện server-to-user sử dụng.

Kết nối và tin nhắn vẫn được tính vào gói Hibira của bạn như bình thường.

## Triển khai

1. Trong [cổng Hibira](https://hibira.io/console), mở ứng dụng và sao chép khóa và secret.
2. Nhấn **Deploy to Cloudflare** ở trên và điền:

   | Cài đặt | Nội dung cần điền |
   | --- | --- |
   | `HIBIRA_KEY` | Khóa ứng dụng |
   | `HIBIRA_SECRET` | Secret của ứng dụng (lưu dưới dạng secret) |
   | `JWKS_URL` | Khóa công khai của dịch vụ đăng nhập (xem bảng dưới) |
   | `JWT_ISSUER` | `iss` trong token. Không bắt buộc, nên điền |
   | `JWT_AUDIENCE` | `aud` trong token, nếu dịch vụ đăng nhập có đặt |
   | `CHANNELS` | Các kênh người dùng đã đăng nhập được vào. Mặc định `private-user-{id},presence-*` |
   | `USER_INFO` | Các claim mà thành viên khác thấy trong kênh presence. Mặc định `name,picture` |
   | `ALLOWED_ORIGINS` | Địa chỉ trang web của bạn, ví dụ `https://shop.example.com`. `*` cho phép tất cả |
   | `PUBLISH` | Không bắt buộc: các kênh người dùng đã đăng nhập được gửi qua `/publish`, cách viết giống `CHANNELS`. `none` là tắt |
   | `PUBLISH_EVENTS` | Không bắt buộc: tên sự kiện được gửi, ví dụ `message,reaction`. Mặc định `*` |
   | `HIBIRA_APP_ID` | App ID của bạn, chỉ cần khi dùng `PUBLISH` |

   Trên biểu mẫu của Cloudflare:

   - Nếu được yêu cầu kết nối GitHub trước, sau đó bạn có thể không quay lại mẫu này. Hãy bấm lại nút ở trên.
   - Không ô nào được để trống. Với các mục không bắt buộc mà bạn không dùng, giữ nguyên `none`.
   - Trình duyệt có thể tự điền email và mật khẩu đã lưu vào các ô. Hãy xóa đi trước khi dán giá trị của bạn.

3. Trỏ client đến Worker:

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

   `getToken()` trả về token đăng nhập hiện tại, ví dụ `await clerk.session.getToken()` hoặc `access_token` của phiên Supabase. Client không gửi được header có thể gửi qua trường form `token`.

### Dịch vụ đăng nhập

| Dịch vụ | `JWKS_URL` | `JWT_ISSUER` | `JWT_AUDIENCE` |
| --- | --- | --- | --- |
| Clerk | `https://YOUR-FRONTEND-API/.well-known/jwks.json` | `https://YOUR-FRONTEND-API` | |
| Auth0 | `https://YOUR-TENANT.auth0.com/.well-known/jwks.json` | `https://YOUR-TENANT.auth0.com/` | API identifier của bạn |
| Supabase | `https://PROJECT.supabase.co/auth/v1/.well-known/jwks.json` | `https://PROJECT.supabase.co/auth/v1` | `authenticated` |
| Firebase | `https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com` | `https://securetoken.google.com/PROJECT-ID` | `PROJECT-ID` |
| Cloudflare Access | `https://TEAM.cloudflareaccess.com/cdn-cgi/access/certs` | `https://TEAM.cloudflareaccess.com` | Thẻ AUD của ứng dụng |
| Máy chủ của riêng bạn | Địa chỉ JWKS của máy chủ, hoặc đặt secret `JWT_SECRET` cho token HS256 | | |

Chấp nhận token RS256, ES256 và HS256, và bắt buộc có `exp`. Dự án Supabase vẫn dùng JWT secret cũ: để `JWKS_URL` là `none` và chạy `npx wrangler secret put JWT_SECRET`. Supabase lưu tên trong `user_metadata`, nên đặt `USER_INFO` là `name=user_metadata.full_name,avatar_url=user_metadata.avatar_url`.

Với Cloudflare Access, đặt Worker trên một route thuộc hostname được bảo vệ, ví dụ `admin.example.com/pusher/*`. Access tự gửi token trong header `Cf-Access-Jwt-Assertion`, nên client không cần `headersProvider`.

## Quy tắc kênh

`CHANNELS` là danh sách phân tách bằng dấu phẩy. Trong mỗi quy tắc, `{id}` là ID người dùng (claim `sub`, hoặc claim ghi trong `USER_ID_CLAIM`), `{tên bất kỳ}` là claim cùng tên trong token (dùng dấu chấm cho trường lồng nhau), và `*` khớp phần còn lại của tên.

| Quy tắc | Người dùng được vào |
| --- | --- |
| `private-user-{id}` | Chỉ kênh riêng tư của chính họ |
| `presence-*` | Mọi kênh presence |
| `private-org-{org_id}-*` | Kênh riêng tư của tổ chức họ, theo claim `org_id` |
| `presence-room-*,private-user-{id}` | Phòng game và kênh của chính họ |

Ký tự không dùng được trong tên kênh sẽ thành `_`, nên `auth0|abc` của Auth0 vào `private-user-auth0_abc`. Kênh công khai không cần xác thực, và kênh `private-encrypted-` không được ký ở đây.

## Khách

Với game hoặc demo không có đăng nhập, đặt `ALLOW_GUESTS` là `true`. Yêu cầu không có token sẽ nhận ID `guest-<user_id đã gửi>` và tên đã gửi, và vẫn áp dụng quy tắc `CHANNELS`. ID khách luôn bắt đầu bằng `guest-`, nên khách không thể lấy kênh riêng tư của người dùng đã đăng nhập.

## Gửi tin nhắn mà không cần backend

Worker này cho khách truy cập vào kênh riêng tư và kênh presence. Để gửi gì đó vào kênh, có ba cách:

| Cách | Phù hợp với | Ai kiểm tra người gửi |
| --- | --- | --- |
| Sự kiện client | Đang nhập, con trỏ trực tiếp, dấu đã xem, nước đi trong game | Hibira: chỉ trên kênh riêng tư và presence mà Worker này đã ký |
| `/publish` của Worker này | Tin nhắn chat, bình luận, bình chọn, biểu cảm | Worker này: token đăng nhập và quy tắc `PUBLISH` |
| Cơ sở dữ liệu hoặc công cụ không cần code | Trạng thái đơn hàng, dữ liệu mới, gửi biểu mẫu | Công cụ đó, nơi giữ app secret |

![Chat trực tiếp trên một trang tĩnh: tin nhắn đi qua /publish của Worker này, còn "Kai đang nhập…" là sự kiện client.](https://hibira.io/portal/articles/demo-realtime-without-backend-vi.webp)

### Sự kiện client

Bật **Client events** trong cài đặt ứng dụng trên hibira.io. Sau đó trình duyệt đang ở kênh riêng tư hoặc presence có thể gửi sự kiện có tên bắt đầu bằng `client-` tới những người khác trong kênh:

```js
const room = pusher.subscribe('presence-room-1');
room.trigger('client-typing', { name: 'Mei' });
room.bind('client-typing', (data) => showTyping(data.name));
```

Người gửi không nhận lại sự kiện của mình, không ai kiểm tra nội dung, và mỗi kết nối gửi tối đa 10 sự kiện mỗi giây. Hãy dùng cho những thứ lỡ mất cũng không sao và không cần kiểm tra.

### Gửi qua Worker này

Đặt `PUBLISH` là các kênh người dùng đã đăng nhập được gửi tới, `PUBLISH_EVENTS` là tên sự kiện, rồi điền `HIBIRA_APP_ID`. Trang của bạn gửi như sau:

```js
await fetch('https://hibira-channel-auth.YOUR-SUBDOMAIN.workers.dev/publish', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getToken()}` },
  body: JSON.stringify({ channel: 'presence-room-1', event: 'message', data: { text: 'Hello' } }),
});
```

Mọi người trong kênh nhận được `message`, với `data.sender` do Worker điền từ token đăng nhập (`id` và các trường trong `USER_INFO`), nên không ai gửi giả danh người khác được. `data` phải là một đối tượng JSON dưới 10 KB. Thêm `socket_id: pusher.connection.socket_id` để tab của chính người gửi không nhận lại. `PUBLISH` dùng `{id}`, `{claim}` và `*` giống `CHANNELS`, và khi bật `ALLOW_GUESTS` thì khách cũng gửi được với ID bắt đầu bằng `guest-`. Mỗi người dùng gửi được 20 tin mỗi phút; đổi trong `ratelimits` của `wrangler.jsonc`. Mỗi lần gửi là một yêu cầu Worker và một tin nhắn Hibira.

### Gửi từ cơ sở dữ liệu hoặc công cụ không cần code

Khi tin nhắn bắt nguồn từ một thay đổi trong dữ liệu, hãy để nơi thấy thay đổi đó gửi bằng app secret: Edge Function của [Supabase](https://hibira.io/guides/supabase) hoặc Cloud Function của Firebase dùng thư viện server của Pusher, hoặc các node Hibira cho [n8n](https://hibira.io/guides/n8n), [Make](https://hibira.io/guides/make), [Activepieces](https://hibira.io/guides/activepieces) và [Node-RED](https://hibira.io/guides/node-red). Secret ở lại đó và không bao giờ tới trình duyệt.

## Triển khai không cần nút

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/channel-auth
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY, JWKS_URL and the rules in wrangler.jsonc, then:
npx wrangler deploy
```

`npm test` chạy kiểm thử. Để thử trên máy, đặt `HIBIRA_SECRET=...` vào `.dev.vars` rồi chạy `npx wrangler dev`.

## Nên biết

- **Đổi secret.** Sau khi đổi secret của ứng dụng trong cổng, chạy `npx wrangler secret put HIBIRA_SECRET` với giá trị mới.
- **Chi phí.** Gói miễn phí của Workers có 100.000 yêu cầu mỗi ngày. Mỗi lần đăng ký kênh riêng tư hoặc presence là một yêu cầu.
- **Tên miền riêng.** Trong **Settings → Domains & Routes** của Worker, bạn có thể đặt địa chỉ trên tên miền của mình, ví dụ `auth.example.com`.
- **Trang trạng thái cài đặt.** Mở địa chỉ của chính Worker trong trình duyệt để xem đã cài đặt xong chưa, còn thiếu mục nào và các địa chỉ cần gọi. Trang hiển thị theo ngôn ngữ của trình duyệt và không bao giờ hiện giá trị của cài đặt.
