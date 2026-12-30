# Phòng chat Hibira cho Cloudflare Workers, với cơ sở dữ liệu D1 của bạn

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · **Tiếng Việt**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat-d1)

Một phòng chat hoàn chỉnh trong tài khoản Cloudflare của bạn: mở như một trang riêng, hoặc đặt vào trang web bất kỳ bằng một dòng HTML. Tin nhắn nằm trong **cơ sở dữ liệu D1 của chính bạn**, lưu bao lâu tùy bạn. Phần trực tiếp do [Hibira](https://hibira.io) lo: tin mới, ai đang nhập và ai đang trực tuyến.

- Khách chỉ cần chọn tên; thành viên trang web chat bằng chính tài khoản đang đăng nhập.
- Nhiều phòng: phòng chung, mỗi nhóm hoặc khóa học một phòng, hay mỗi trang một phòng.
- Trả lời, cảm xúc, sửa, xóa, liên kết, đang nhập và danh sách trực tuyến.
- Quản trị viên xóa được mọi tin nhắn và chặn người quấy rối.
- Dùng tốt trên điện thoại và máy tính, sáng và tối, với 7 ngôn ngữ.

## Chọn phiên bản nào?

|   | [`chat`](../chat/README.vi.md) | `chat-d1` |
| --- | --- | --- |
| Tin nhắn lưu ở đâu | Hibira | Cơ sở dữ liệu D1 của bạn |
| Lưu bao lâu | 30 ngày ở gói miễn phí, lâu hơn ở gói chat trả phí | Bạn tự chọn, có thể khác nhau theo phòng |
| Ảnh và tệp | Có | Không |
| Lọc từ, tìm kiếm, thông báo đẩy và các tính năng khác của [Chat API](https://hibira.io/chat-api) | Có | Tự làm trên các bảng của bạn |
| Chi phí tính theo | Số người viết mỗi tháng, miễn phí 500 người | Gói Realtime và mức dùng Cloudflare của bạn |
| Nên chọn khi | Bạn muốn ít việc phải lo nhất | Tin nhắn phải nằm trong tài khoản của bạn, hoặc bạn muốn truy vấn bằng SQL |

## Cách hoạt động

**Kiến trúc**

![Sơ đồ kiến trúc: Worker và cơ sở dữ liệu D1 của bạn lưu mọi tin nhắn, cùng kênh Hibira giúp trang cập nhật trực tiếp](docs/architecture.vi.svg)

**Luồng yêu cầu**

![Luồng yêu cầu: Worker lưu mọi tin nhắn vào cơ sở dữ liệu D1 của bạn, Hibira báo cho các trang đang mở biết có tin mới](docs/request-flow.vi.svg)

- Worker quyết định khách là ai và được vào phòng nào. App secret không bao giờ rời khỏi Worker.
- Tin nhắn và thông báo về nó được lưu trong cùng một giao dịch. Nếu tạm thời không kết nối được Hibira, thông báo sẽ được gửi lại sau, và trang nào lỡ thông báo cũng tự cập nhật.
- Thông báo chỉ nói rằng có tin mới. Nội dung chỉ đi giữa Worker của bạn và những người trong phòng.

## Triển khai

1. Trong [bảng điều khiển Hibira](https://hibira.io/console), mở ứng dụng của bạn (hoặc tạo mới) và sao chép ID, key và secret.
2. Bấm **Deploy to Cloudflare** ở trên và điền các mục cài đặt. Chỉ cần ba mục đầu là bắt đầu được. Cloudflare tạo cơ sở dữ liệu D1, còn lệnh triển khai tạo các bảng.

   | Cài đặt | Cần điền |
   | --- | --- |
   | `HIBIRA_APP_ID` | App ID của bạn |
   | `HIBIRA_KEY` | App key của bạn |
   | `HIBIRA_SECRET` | App secret của bạn (lưu dạng secret) |
   | `CHAT_TITLE` | Tên ở đầu trang, ví dụ `Cộng đồng Acme` |
   | `ACCENT_COLOR` | Màu thương hiệu dạng `#rrggbb` |
   | `ROOMS` | Các phòng, dạng `id=Tên`: `general=Sảnh,help=Hỏi đáp` |
   | `RETENTION_DAYS` | Lưu tin nhắn bao nhiêu ngày, ví dụ `90`. `none`: lưu mãi. Xem [Lưu tin nhắn bao lâu](#lưu-tin-nhắn-bao-lâu) |
   | `ALLOW_GUESTS` | `true`: ai nhập tên cũng chat được. `read`: khách chỉ đọc. `false`: chỉ thành viên |
   | `JWKS_URL` | Không bắt buộc: khóa công khai của dịch vụ đăng nhập, để thành viên chat bằng chính mình. Địa chỉ cho Clerk, Auth0, Supabase, Firebase và Cloudflare Access có trong [`channel-auth`](../channel-auth/README.vi.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | Không bắt buộc: kiểm tra thêm token |
   | `MODERATORS` | Không bắt buộc: ID người dùng, hoặc `claim:value` như `role:moderator` |
   | `PAGE_ROOMS` | Không bắt buộc: phòng mà trang có thể mở theo tên, ví dụ `product-*` |
   | `ALLOWED_ORIGINS` | Trang web được hiển thị chat, ví dụ `https://www.example.com`. `*` cho phép tất cả |
   | `PURGE_PER_HOUR` | Số tin cũ tối đa bị xóa mỗi giờ; `500` hợp với gói miễn phí |
   | `LIVE_TEXT` | `true`: đưa nội dung vào sự kiện trực tiếp. Xem [Chi phí](#chi-phí) |
   | `PRIVATE_CHATS` | `true`: bật API cho trò chuyện riêng và nhóm |

   Trên biểu mẫu của Cloudflare:

   - Nếu được yêu cầu kết nối GitHub trước, sau đó bạn có thể không quay lại mẫu này. Hãy bấm lại nút ở trên.
   - Không ô nào được để trống. Với các mục không bắt buộc mà bạn không dùng, giữ nguyên `none`.
   - Trình duyệt có thể tự điền email và mật khẩu đã lưu vào các ô. Hãy xóa đi trước khi dán giá trị của bạn.

3. Sao chép địa chỉ Worker mới, ví dụ `https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev`, rồi thêm vào **Origin được phép** trong cài đặt ứng dụng trên bảng điều khiển Hibira.
4. Mở địa chỉ đó với `/setup` ở cuối. Trang cho biết còn thiếu gì và hiện dòng mã để dán vào trang web. Bản thân địa chỉ chính là phòng chat.

## Đặt vào trang web

Dán trước `</body>`. Một nút tròn sẽ mở chat, và không tải thêm gì cho đến khi có người bấm.

```html
<script src="https://hibira-chat-d1.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
```

Các thuộc tính dùng được trên dòng này:

- `data-target="#chat"`: Hiển thị chat trong phần tử này thay vì sau nút
- `data-room="help"`: Mở phòng này
- `data-position="left"`: `left`: chuyển nút sang trái
- `data-theme="dark"`: `light` hoặc `dark`; nếu bỏ trống thì theo thiết lập của khách
- `data-lang="ja"`: `en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `th` hoặc `vi`; nếu bỏ trống thì theo ngôn ngữ trình duyệt
- `data-color="#0a7a55"`: Màu của nút

Để thành viên chat bằng chính tài khoản đang đăng nhập trên trang của bạn, hãy đặt `JWKS_URL` và thêm đoạn này trước dòng ở trên:

```html
<script>
  window.hibiraChat = {
    getToken: () => clerk.session?.getToken(),
    signIn: () => location.assign('/login'),
  };
</script>
```

`getToken` trả về token đăng nhập mà dịch vụ của bạn cấp cho trang (không trả về gì nếu là khách). Gọi `hibiraChat.refresh()` sau khi đăng nhập hoặc đăng xuất, và `hibiraChat.open()` để mở chat từ nút của riêng bạn.

## Phòng theo nhu cầu

| Bạn muốn | Cài đặt |
| --- | --- |
| Chat cho cộng đồng hoặc sự kiện | `ROOMS`: `general=Sảnh,help=Hỏi đáp` |
| Mỗi khóa học một phòng, chỉ học viên | `ROOMS`: `course-{courses}=Khóa {courses}`, `ALLOW_GUESTS`: `false` |
| Mỗi nhóm khách hàng một phòng | `ROOMS`: `team-{org_id}=Nhóm`, `ALLOW_GUESTS`: `false` |
| Hỏi đáp dưới từng sản phẩm hoặc bài viết | `PAGE_ROOMS`: `product-*`, và `data-room="product-42"` trên trang |
| Phát trực tiếp: ai cũng đọc, thành viên viết | `ALLOW_GUESTS`: `read` |

`{claim}` lấy giá trị từ token đăng nhập. Nếu là danh sách thì mỗi mục có một phòng, và ai không có giá trị đó sẽ không thấy phòng. Phòng từ `PAGE_ROOMS` mở cho mọi người dùng được chat, nên đừng dùng cho chuyện riêng tư.

## Quản trị viên

Người có trong `MODERATORS` thấy nút xóa và chặn ở mọi tin nhắn. Lệnh chặn áp dụng cho tất cả các phòng. Khách xóa dữ liệu trình duyệt sẽ nhận thẻ mới, nên nếu cần chặn chắc chắn, hãy đặt `ALLOW_GUESTS` là `read` hoặc `false`.

## Lưu tin nhắn bao lâu

`RETENTION_DAYS` do bạn chọn, và có thể đổi bất cứ lúc nào trong cài đặt của Worker:

| `RETENTION_DAYS` | |
| --- | --- |
|   | Lưu mãi |
| `90` | 90 ngày |
| `90,help=365,product-*=30` | 90 ngày, riêng `help` một năm, mọi phòng `product-` 30 ngày |
| `help=30` | `help` 30 ngày, các phòng khác lưu mãi |

Mỗi giờ Worker xóa những tin nhắn cũ hơn cùng cảm xúc của chúng. Tin bị xóa hẳn khỏi cơ sở dữ liệu chứ không chỉ ẩn đi, và phòng chat cho mọi người biết tin được lưu bao lâu. [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) của D1 vẫn khôi phục được cơ sở dữ liệu về thời điểm trước đó trong 7 ngày (30 ngày với Workers Paid).

## Dữ liệu của bạn

Các bảng được mô tả trong [`migrations/0001_chat.sql`](migrations/0001_chat.sql). Xem trong bảng điều khiển Cloudflare, hoặc chạy từ thư mục này:

```sh
# tin nhắn mới nhất
npx wrangler d1 execute DB --remote --command "SELECT created_at, name, text FROM chat_messages ORDER BY created_at DESC LIMIT 20"
# sao lưu toàn bộ
npx wrangler d1 export DB --remote --output chat.sql
# xóa những gì một người đã viết
npx wrangler d1 execute DB --remote --command "UPDATE chat_messages SET text = '', name = NULL, metadata = NULL, deleted_at = datetime('now') WHERE sender_id = 'USER_ID'"
```

Lệnh cuối giữ lại tin nhắn trống để thứ tự các tin khác không đổi. Trang đang mở sẽ cập nhật sau khi tải lại.

## Trò chuyện riêng và nhóm

Trang chat chỉ hiển thị các phòng. Để có trò chuyện riêng trong giao diện của bạn, đặt `PRIVATE_CHATS` là `true`: Worker sẽ phục vụ mọi đường dẫn của [đặc tả chat](https://github.com/hibira-io/chat-ui/tree/main/spec) tại `/api/chat`, gồm thành viên, đã đọc và số tin chưa đọc. `createChatClient` của [`@hibira-io/chat-ui`](https://github.com/hibira-io/chat-ui) dùng được ngay; xem [hướng dẫn](https://hibira.io/vi/guides/chat-own-database).

## Chi phí

- **Hibira.** Gói nào cũng dùng được, kể cả miễn phí. Sự kiện trực tiếp và kết nối tính vào gói; không cần mua gói Chat API. Xem [bảng giá](https://hibira.io/vi/pricing).
- **D1.** Mỗi tin nhắn ghi khoảng 5 hàng, nên 100.000 hàng mỗi ngày của gói miễn phí tương đương khoảng 20.000 tin nhắn. Mỗi cơ sở dữ liệu chứa 500 MB.
- **Workers.** Gói miễn phí có 100.000 yêu cầu mỗi ngày. Gửi tốn một yêu cầu, và mỗi trang đang mở tốn một yêu cầu để đọc tin mới: 50 người xem 500 tin là 25.000. Với phòng đông hơn, đặt `LIVE_TEXT` là `true`. Khi đó nội dung đi cùng sự kiện trực tiếp qua Hibira và các trang không cần hỏi Worker nữa.

## Triển khai không dùng nút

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

Để thử trên máy, chép `.dev.vars.example` thành `.dev.vars`, điền vào rồi chạy `npm run dev`. `npm test` chạy các bài kiểm tra.

## Đổi giao diện

Màu nằm trong `public/chat.css`, mọi câu chữ trong `public/text.js`. Không có bước build: sửa tệp rồi triển khai.
