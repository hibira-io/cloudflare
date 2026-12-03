# Phòng chờ Hibira trên Cloudflare Worker

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [ไทย](README.th.md) · **Tiếng Việt**

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/hibira-io/cloudflare/tree/main/waiting-room)

Một Worker sẵn sàng triển khai, đặt phòng chờ [Hibira](https://hibira.io) trước trang web của bạn, trên tài khoản Cloudflare của chính bạn. Trang web và code giữ nguyên: Worker chỉ nằm trên các route bạn chọn, đưa khách không có pass đến trang xếp hàng được lưu trữ sẵn, còn những người khác đi thẳng vào máy chủ gốc.

## Cách hoạt động

- Khách mở một trang được bảo vệ, ví dụ `/drop`. Không có pass, Worker đưa họ đến trang chờ được lưu trữ sẵn, nơi họ nhận số thứ tự và xem hàng đợi di chuyển.
- Khi đến lượt, họ quay lại với pass đã ký. Worker kiểm tra chữ ký bằng secret của ứng dụng (HMAC-SHA256, ngay trong Worker, không gọi Hibira), lưu pass vào cookie HttpOnly và cho vào.
- Hàng đợi, tốc độ cho vào và các nút tạm dừng, cho vào, đóng nằm trong cổng Hibira. Ngày mở bán không cần triển khai lại Worker.
- Yêu cầu ngoài các đường dẫn được bảo vệ đi thẳng đến máy chủ gốc. `POST` không có pass nhận `403`.

## Triển khai

1. Trong [cổng Hibira](https://hibira.io/console), mở ứng dụng và tạo phòng chờ (ví dụ `presale`). Thêm trang web của bạn vào danh sách URL trả về.
2. Nhấn **Deploy to Cloudflare** ở trên. Cloudflare sao chép thư mục này vào một kho mã mới trong tài khoản GitHub hoặc GitLab của bạn và hỏi:

   | Cài đặt | Nội dung cần điền |
   | --- | --- |
   | `HIBIRA_KEY` | Khóa ứng dụng, trên trang ứng dụng |
   | `HIBIRA_SECRET` | Secret của ứng dụng, trên cùng trang (lưu dưới dạng secret) |
   | `HIBIRA_ROOM` | Tên phòng, mặc định `presale` |
   | `PROTECT_PATHS` | Các đường dẫn cần pass, phân tách bằng dấu phẩy, `*` khớp mọi thứ. Mặc định `/drop,/drop/*` |
   | `SKIP_PATHS` | Các đường dẫn tải được không cần pass, như style và hình ảnh |
   | `ORIGIN` | Để trống khi dùng route (bước 3). Điền khi muốn thử Worker trên URL `workers.dev` |
   | `HIBIRA_LANG` | Ngôn ngữ trang chờ, ví dụ `ja`. Để trống thì theo trình duyệt |
   | `FAIL_OPEN` | `true` cho khách vào nếu không truy cập được trang chờ |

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

## Nên biết

- **Bảo trì và mở lại.** Cứ để Worker nguyên trong lúc bảo trì theo kế hoạch: đặt khung giờ bảo trì cho phòng trong cổng, hàng đợi sẽ đứng yên, khách giữ nguyên chỗ và trang chờ hiển thị thời điểm mở lại. Chế độ làm nóng bắt đầu hàng đợi ở một phần mười tốc độ khi mở lại rồi tăng dần đến tốc độ đầy đủ. Worker không cần thay đổi gì.
- **Đổi secret.** Trong lúc đổi secret của ứng dụng, đặt giá trị cũ vào `HIBIRA_PREVIOUS_SECRET` (`npx wrangler secret put HIBIRA_PREVIOUS_SECRET`) để các pass ký trước khi đổi vẫn dùng được. Xóa đi sau khi xong.
- **Mỗi số thứ tự một đơn hàng.** Pass có ticket ID. Máy chủ gốc nhận cookie `hibira_wr_<room>` và có thể kiểm tra bằng [`verifyPass()`](https://github.com/hibira-io/waiting-room#readme) hoặc `POST /apps/APP_ID/waiting_rooms/ROOM/verify`, rồi từ chối đơn hàng thứ hai cùng ticket ID.
- **Giữ máy chủ gốc sau Cloudflare.** Việc kiểm tra diễn ra ở edge, nên khách truy cập thẳng máy chủ gốc sẽ bỏ qua được. Bật proxy cho hostname (đám mây cam) và nếu được, chỉ cho phép IP của Cloudflare ở máy chủ gốc.
- **Chi phí.** Gói miễn phí của Workers có 100.000 yêu cầu mỗi ngày, và chỉ tính yêu cầu trên route được bảo vệ. Khách đang xếp hàng vẫn được tính vào gói phòng chờ Hibira như bình thường, dù cổng đặt ở đâu.
- **Trang trạng thái cài đặt.** Cho tới khi đặt `HIBIRA_KEY` và `HIBIRA_SECRET`, các route được bảo vệ hiện một trang trạng thái theo ngôn ngữ của khách thay vì báo lỗi, liệt kê các mục còn thiếu (không hiện giá trị).
