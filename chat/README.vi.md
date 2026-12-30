# Phòng chat Hibira cho Cloudflare Workers

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · **Tiếng Việt**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/chat)

Một phòng chat hoàn chỉnh trong tài khoản Cloudflare của bạn: mở như một trang riêng, hoặc đặt vào trang web bất kỳ bằng một dòng HTML. [Hibira](https://hibira.io) lưu tin nhắn và chuyển trực tiếp, nên bạn không phải quản lý cơ sở dữ liệu.

- Khách chỉ cần chọn tên; thành viên trang web chat bằng chính tài khoản đang đăng nhập.
- Nhiều phòng: phòng chung, mỗi nhóm hoặc khóa học một phòng, hay mỗi trang một phòng.
- Trả lời, cảm xúc, sửa, xóa, liên kết, đang nhập và danh sách trực tuyến.
- Quản trị viên xóa được mọi tin nhắn và chặn người quấy rối.
- Dùng tốt trên điện thoại và máy tính, sáng và tối, với 7 ngôn ngữ.
- Người đã đăng nhập gửi được ảnh và tệp, mỗi tệp tối đa 25 MB.

## Chọn phiên bản nào?

|   | `chat` | [`chat-d1`](../chat-d1/README.vi.md) |
| --- | --- | --- |
| Tin nhắn lưu ở đâu | Hibira | Cơ sở dữ liệu D1 của bạn |
| Lưu bao lâu | 30 ngày ở gói miễn phí, lâu hơn ở gói chat trả phí | Bạn tự chọn, có thể khác nhau theo phòng |
| Ảnh và tệp | Có | Không |
| Lọc từ, tìm kiếm, thông báo đẩy và các tính năng khác của [Chat API](https://hibira.io/chat-api) | Có | Tự làm trên các bảng của bạn |
| Chi phí tính theo | Số người viết mỗi tháng, miễn phí 500 người | Gói Realtime và mức dùng Cloudflare của bạn |
| Nên chọn khi | Bạn muốn ít việc phải lo nhất | Tin nhắn phải nằm trong tài khoản của bạn, hoặc bạn muốn truy vấn bằng SQL |

## Cách hoạt động

**Kiến trúc**

![Sơ đồ kiến trúc: Worker giữ cài đặt của bạn, Hibira có Chat API, nơi lưu tin nhắn và kênh của phòng](docs/architecture.vi.svg)

**Luồng yêu cầu**

![Luồng yêu cầu: Worker kiểm tra người viết, Hibira lưu tin nhắn và chuyển trực tiếp đến mọi người trong phòng](docs/request-flow.vi.svg)

- Worker quyết định khách là ai và được vào phòng nào. App secret không bao giờ rời khỏi Worker.
- Khách nhận thẻ do Worker ký. Họ chọn tên chứ không chọn được ID, nên không thể mạo danh người khác.
- Trang chat và mã của nó là tệp tĩnh, không tính là yêu cầu Worker.

## Triển khai

1. Trong [bảng điều khiển Hibira](https://hibira.io/console), mở ứng dụng của bạn (hoặc tạo mới) và sao chép ID, key và secret.
2. Bấm **Deploy to Cloudflare** ở trên và điền các mục cài đặt. Chỉ cần ba mục đầu là bắt đầu được.

   | Cài đặt | Cần điền |
   | --- | --- |
   | `HIBIRA_APP_ID` | App ID của bạn |
   | `HIBIRA_KEY` | App key của bạn |
   | `HIBIRA_SECRET` | App secret của bạn (lưu dạng secret) |
   | `CHAT_TITLE` | Tên ở đầu trang, ví dụ `Cộng đồng Acme` |
   | `ACCENT_COLOR` | Màu thương hiệu dạng `#rrggbb` |
   | `ROOMS` | Các phòng, dạng `id=Tên`: `general=Sảnh,help=Hỏi đáp` |
   | `ALLOW_GUESTS` | `true`: ai nhập tên cũng chat được. `read`: khách chỉ đọc. `false`: chỉ thành viên |
   | `JWKS_URL` | Không bắt buộc: khóa công khai của dịch vụ đăng nhập, để thành viên chat bằng chính mình. Địa chỉ cho Clerk, Auth0, Supabase, Firebase và Cloudflare Access có trong [`channel-auth`](../channel-auth/README.vi.md) |
   | `JWT_ISSUER`, `JWT_AUDIENCE` | Không bắt buộc: kiểm tra thêm token |
   | `MODERATORS` | Không bắt buộc: ID người dùng, hoặc `claim:value` như `role:moderator` |
   | `PAGE_ROOMS` | Không bắt buộc: phòng mà trang có thể mở theo tên, ví dụ `product-*` |
   | `ALLOWED_ORIGINS` | Trang web được hiển thị chat, ví dụ `https://www.example.com`. `*` cho phép tất cả |
   | `ALLOW_FILES` | `true`: thành viên gửi được ảnh và tệp |

   Trên biểu mẫu của Cloudflare:

   - Nếu được yêu cầu kết nối GitHub trước, sau đó bạn có thể không quay lại mẫu này. Hãy bấm lại nút ở trên.
   - Không ô nào được để trống. Với các mục không bắt buộc mà bạn không dùng, giữ nguyên `none`.
   - Trình duyệt có thể tự điền email và mật khẩu đã lưu vào các ô. Hãy xóa đi trước khi dán giá trị của bạn.

3. Sao chép địa chỉ Worker mới, ví dụ `https://hibira-chat.YOUR-SUBDOMAIN.workers.dev`, rồi thêm vào **Origin được phép** trong cài đặt ứng dụng trên bảng điều khiển Hibira.
4. Mở địa chỉ đó với `/setup` ở cuối. Trang cho biết còn thiếu gì và hiện dòng mã để dán vào trang web. Bản thân địa chỉ chính là phòng chat.

## Đặt vào trang web

Dán trước `</body>`. Một nút tròn sẽ mở chat, và không tải thêm gì cho đến khi có người bấm.

```html
<script src="https://hibira-chat.YOUR-SUBDOMAIN.workers.dev/embed.js" async></script>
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

Người có trong `MODERATORS` thấy nút xóa và chặn ở mọi tin nhắn. Lệnh chặn áp dụng cho tất cả các phòng. Khách xóa dữ liệu trình duyệt sẽ nhận thẻ mới, nên nếu cần chặn chắc chắn, hãy đặt `ALLOW_GUESTS` là `read` hoặc `false`. Cấm, tắt tiếng, báo cáo và lọc từ nằm ở trang Chat API của ứng dụng trong bảng điều khiển Hibira.

## Chi phí

- **Hibira.** Chat API miễn phí cho 500 người viết mỗi tháng. Người chỉ đọc không tính. Tin trực tiếp tính vào gói Realtime. Xem [bảng giá](https://hibira.io/vi/pricing).
- **Cloudflare.** Gói miễn phí của Workers có 100.000 yêu cầu mỗi ngày. Mở chat tốn khoảng 5 yêu cầu, gửi một tin nhắn tốn một, và trang đang mở kiểm tra lại mỗi 5 phút. Tin mới đến với mọi người mà không tốn yêu cầu nào.

## Triển khai không dùng nút

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/chat
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_APP_ID, HIBIRA_KEY and ROOMS in wrangler.jsonc, then:
npm run deploy
```

Để thử trên máy, chép `.dev.vars.example` thành `.dev.vars`, điền vào rồi chạy `npm run dev`. `npm test` chạy các bài kiểm tra.

## Đổi giao diện

Màu nằm trong `public/chat.css`, mọi câu chữ trong `public/text.js`. Không có bước build: sửa tệp rồi triển khai.
