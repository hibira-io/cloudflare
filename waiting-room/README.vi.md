# Phòng chờ Hibira trên Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · **Tiếng Việt**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room)

Một Worker sẵn sàng triển khai, đặt phòng chờ [Hibira](https://hibira.io) trước trang web của bạn, trên tài khoản Cloudflare của chính bạn. Trang web và code giữ nguyên: Worker chỉ nằm trên các route bạn chọn, đưa khách không có pass đến trang xếp hàng được lưu trữ sẵn, còn những người khác đi thẳng vào máy chủ gốc.

## Cách hoạt động

**Kiến trúc**

![Sơ đồ kiến trúc: Worker đứng trước trang web, còn trang chờ, hàng đợi và cổng quản lý nằm ở Hibira](docs/architecture.vi.svg)

**Luồng yêu cầu**

![Luồng yêu cầu: Worker đứng trước trang web và đưa khách chưa có pass đến trang chờ của Hibira](docs/request-flow.vi.svg)

- Khách mở một trang được bảo vệ, ví dụ `/drop`. Không có pass, Worker đưa họ đến trang chờ được lưu trữ sẵn, nơi họ nhận số thứ tự và xem hàng đợi di chuyển.
- Khi đến lượt, họ quay lại với pass đã ký. Worker kiểm tra chữ ký bằng secret của ứng dụng (HMAC-SHA256, ngay trong Worker, không gọi Hibira), lưu pass vào cookie HttpOnly và cho vào.
- Hàng đợi, tốc độ cho vào và các nút tạm dừng, cho vào, đóng nằm trong cổng Hibira. Ngày mở bán không cần triển khai lại Worker.
- Yêu cầu ngoài các đường dẫn được bảo vệ đi thẳng đến máy chủ gốc. `POST` không có pass nhận `403`.

## Triển khai

1. Tạo một [phòng chờ](https://hibira.io/portal/waiting-rooms) trong cổng Hibira (ví dụ `presale`) và thêm trang web của bạn vào danh sách URL trả về. Phòng đầu tiên sẽ cho bạn khóa và secret. Secret chỉ hiện một lần, hãy sao chép ngay.
2. Nhấn **Deploy to Cloudflare** ở trên. Cloudflare sao chép thư mục này vào một kho mã mới trong tài khoản GitHub hoặc GitLab của bạn và hỏi:

   | Cài đặt | Nội dung cần điền |
   | --- | --- |
   | `HIBIRA_KEY` | Khóa của trang web, ở trang [Kết nối trang web](https://hibira.io/portal/waiting-rooms/site) |
   | `HIBIRA_SECRET` | Secret bạn nhận khi tạo phòng đầu tiên (lưu dưới dạng secret) |
   | `HIBIRA_ROOM` | Tên phòng, mặc định `presale` |
   | `PROTECT_PATHS` | Các đường dẫn cần pass, phân tách bằng dấu phẩy, `*` khớp mọi thứ. Mặc định `/drop,/drop/*` |
   | `SKIP_PATHS` | Các đường dẫn tải được không cần pass, như style và hình ảnh |
   | `ORIGIN` | Giữ `none` khi dùng route (bước 3). Điền khi muốn thử Worker trên URL `workers.dev` |
   | `HIBIRA_LANG` | Ngôn ngữ trang chờ, ví dụ `ja`. `none` thì theo trình duyệt |
   | `FAIL_OPEN` | `true` cho khách vào nếu không truy cập được trang chờ |

   Trên biểu mẫu của Cloudflare:

   - Nếu được yêu cầu kết nối GitHub trước, sau đó bạn có thể không quay lại mẫu này. Hãy bấm lại nút ở trên.
   - Không ô nào được để trống. Với các mục không bắt buộc mà bạn không dùng, giữ nguyên `none`.
   - Trình duyệt có thể tự điền email và mật khẩu đã lưu vào các ô. Hãy xóa đi trước khi dán giá trị của bạn.

3. Đặt Worker trước trang web: trong **Settings → Domains & Routes** của Worker, thêm route như `shop.example.com/drop*` trên zone của bạn. Chỉ yêu cầu trên route đó chạy Worker, nên phần còn lại của trang web không tốn thêm chi phí.

Mở trang được bảo vệ trong cửa sổ ẩn danh: bạn sẽ vào trang chờ. Tạm dừng, cho vào hoặc đóng phòng từ cổng và xem thay đổi.

### Triển khai không cần nút

```sh
git clone --depth 1 https://github.com/hibira-io/cloudflare.git
cd cloudflare/waiting-room
npm install
npx wrangler secret put HIBIRA_SECRET
# set HIBIRA_KEY and the other vars in wrangler.jsonc, add your route, then:
npx wrangler deploy
```

Để thử trên máy, đặt `HIBIRA_SECRET=...` vào `.dev.vars` rồi chạy `npx wrangler dev --var ORIGIN:https://shop.example.com`.

## Bảng điều khiển

Worker cũng có thể phục vụ bảng điều khiển trực tiếp của phòng chờ ngay trên tên miền của bạn: số người, mở, tạm dừng, hết vé, tốc độ cho vào, cho vào ngay và thông báo trên trang chờ. Nhân viên đăng nhập bằng tài khoản hibira.io của chính họ, nên bạn không phải viết mã quản trị nào. Mọi gói phòng chờ trả phí và vé sự kiện đều có tính năng này.

1. Đặt `ADMIN_PATH` (ví dụ `/hibira-admin`) và `HIBIRA_APP_ID` (app ID của bạn, trên trang ứng dụng).
2. Trong cài đặt phòng chờ tại hibira.io, thêm origin của Worker (ví dụ `https://shop.example.com`) vào danh sách trang được nhúng bảng (`embed_origins`).
3. Nếu Worker chạy trên route, hãy thêm cả route cho bảng, ví dụ `shop.example.com/hibira-admin*`.
4. Mở `https://shop.example.com/hibira-admin` và đăng nhập bằng Hibira. Lần đầu, hibira.io sẽ yêu cầu bạn xác nhận.

Ai vào được: chủ sở hữu ứng dụng và các thành viên trong nhóm của ứng dụng trên hibira.io. Thành viên có vai trò viewer chỉ được xem. Khi bạn gỡ ai đó khỏi nhóm, bảng của họ dừng ngay, và mọi thay đổi đều nằm trong nhật ký hoạt động kèm email của thành viên.

| Cài đặt | Cần nhập |
| --- | --- |
| `ADMIN_PATH` | Đường dẫn của bảng, ví dụ `/hibira-admin`. `none` là tắt |
| `HIBIRA_APP_ID` | App ID của bạn, trên trang ứng dụng |
| `ADMIN_ROLE` | `operator` (mặc định) hoặc `viewer`. Thành viên nhóm là viewer thì luôn chỉ được xem |
| `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` | Tùy chọn: dùng Cloudflare Access thay cho đăng nhập Hibira. Team domain của bạn (`acme.cloudflareaccess.com`) và AUD tag của ứng dụng Access. Ai được Access cho qua đều nhận `ADMIN_ROLE` |

Với Cloudflare Access, nhân viên không cần tài khoản hibira.io, nhưng hãy đặt ứng dụng Access lên đường dẫn của bảng trước.

## Nên biết

- **Bảo trì và mở lại.** Cứ để Worker nguyên trong lúc bảo trì theo kế hoạch: đặt khung giờ bảo trì cho phòng trong cổng, hàng đợi sẽ đứng yên, khách giữ nguyên chỗ và trang chờ hiển thị thời điểm mở lại. Chế độ làm nóng bắt đầu hàng đợi ở một phần mười tốc độ khi mở lại rồi tăng dần đến tốc độ đầy đủ. Worker không cần thay đổi gì.
- **Đổi secret.** Trong lúc đổi secret của ứng dụng, đặt giá trị cũ vào `HIBIRA_PREVIOUS_SECRET` (`npx wrangler secret put HIBIRA_PREVIOUS_SECRET`) để các pass ký trước khi đổi vẫn dùng được. Xóa đi sau khi xong.
- **Mỗi số thứ tự một đơn hàng.** Pass có ticket ID. Máy chủ gốc nhận cookie `hibira_wr_<room>` và có thể kiểm tra bằng [`verifyPass()`](https://github.com/hibira-io/waiting-room#readme) hoặc `POST /apps/APP_ID/waiting_rooms/ROOM/verify`, rồi từ chối đơn hàng thứ hai cùng ticket ID.
- **Giữ máy chủ gốc sau Cloudflare.** Việc kiểm tra diễn ra ở edge, nên khách truy cập thẳng máy chủ gốc sẽ bỏ qua được. Bật proxy cho hostname (đám mây cam) và nếu được, chỉ cho phép IP của Cloudflare ở máy chủ gốc.
- **Chi phí.** Gói miễn phí của Workers có 100.000 yêu cầu mỗi ngày, và chỉ tính yêu cầu trên route được bảo vệ. Khách đang xếp hàng vẫn được tính vào gói phòng chờ Hibira như bình thường, dù cổng đặt ở đâu.
- **Trang trạng thái cài đặt.** Cho tới khi đặt `HIBIRA_KEY` và `HIBIRA_SECRET`, các route được bảo vệ hiện một trang trạng thái theo ngôn ngữ của khách thay vì báo lỗi, liệt kê các mục còn thiếu (không hiện giá trị).
