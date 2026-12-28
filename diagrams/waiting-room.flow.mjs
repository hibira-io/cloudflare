export default {
  title: {
    en: 'Request flow: the Worker sits in front of your site and sends visitors without a pass to the Hibira waiting page',
    'zh-TW': '請求流程：Worker 擋在網站前面，把沒有 pass 的訪客帶到 Hibira 等候頁',
    'zh-CN': '请求流程：Worker 位于网站前面，把没有 pass 的访客带到 Hibira 等候页',
    ja: 'リクエストの流れ：Worker がサイトの手前に立ち、パスのない訪問者を Hibira の待機ページへ送ります',
    ko: '요청 흐름: Worker가 사이트 앞에서 패스가 없는 방문자를 Hibira 대기 페이지로 보냅니다',
    th: 'ลำดับคำขอ: Worker อยู่หน้าเว็บไซต์ของคุณ และส่งผู้เข้าชมที่ไม่มี pass ไปหน้ารอของ Hibira',
    vi: 'Luồng yêu cầu: Worker đứng trước trang web và đưa khách chưa có pass đến trang chờ của Hibira',
  },
  height: 450,
  zones: [
    { kind: 'cloudflare', x: 284, y: 24, w: 416, h: 196, label: { en: 'Your Cloudflare account', 'zh-TW': '你的 Cloudflare 帳號', 'zh-CN': '你的 Cloudflare 账号', ja: 'あなたの Cloudflare アカウント', ko: '내 Cloudflare 계정', th: 'บัญชี Cloudflare ของคุณ', vi: 'Tài khoản Cloudflare của bạn' } },
    { kind: 'hibira', x: 492, y: 278, w: 444, h: 148, label: 'Hibira' },
  ],
  boxes: [
    { x: 24, y: 68, w: 200, h: 90, title: { en: 'Visitor', 'zh-TW': '訪客', 'zh-CN': '访客', ja: '訪問者', ko: '방문자', th: 'ผู้เข้าชม', vi: 'Khách' }, sub: { en: 'Opens /drop', 'zh-TW': '打開 /drop', 'zh-CN': '打开 /drop', ja: '/drop を開く', ko: '/drop 열기', th: 'เปิด /drop', vi: 'Mở /drop' } },
    { x: 302, y: 68, w: 176, h: 90, title: 'Worker Route', sub: 'example.com/drop*' },
    { x: 518, y: 68, w: 164, h: 90, title: 'Worker', sub: { en: 'Checks the pass', 'zh-TW': '檢查 pass', 'zh-CN': '校验 pass', ja: 'パスを確認', ko: '패스를 확인', th: 'ตรวจ pass', vi: 'Kiểm tra pass' } },
    { x: 756, y: 68, w: 180, h: 90, title: { en: 'Your site', 'zh-TW': '你的網站', 'zh-CN': '你的网站', ja: 'あなたのサイト', ko: '내 사이트', th: 'เว็บไซต์ของคุณ', vi: 'Trang web của bạn' }, sub: { en: 'No code changes', 'zh-TW': '程式碼不用改', 'zh-CN': '代码不用改', ja: 'コードの変更なし', ko: '코드 변경 없음', th: 'ไม่ต้องแก้โค้ด', vi: 'Không cần sửa mã' } },
    { x: 510, y: 320, w: 180, h: 88, title: { en: 'Waiting page', 'zh-TW': '等候頁', 'zh-CN': '等候页', ja: '待機ページ', ko: '대기 페이지', th: 'หน้ารอ', vi: 'Trang chờ' }, sub: { en: 'Queue number and live progress', 'zh-TW': '號碼和即時進度', 'zh-CN': '排队号码和实时进度', ja: '整理番号と列の進み', ko: '대기 번호와 실시간 진행 상황', th: 'หมายเลขคิวและความคืบหน้าสด', vi: 'Số thứ tự và tiến độ trực tiếp' } },
    { x: 756, y: 320, w: 162, h: 88, title: { en: 'Room settings', 'zh-TW': '等候室設定', 'zh-CN': '等候室设置', ja: '待合室の設定', ko: '대기실 설정', th: 'การตั้งค่าห้องรอ', vi: 'Cài đặt phòng' }, sub: { en: 'Pace, pause, admit', 'zh-TW': '速度、暫停、放人', 'zh-CN': '放行速度、暂停、放行', ja: '入場ペース、一時停止、入場', ko: '입장 속도, 일시정지, 입장', th: 'อัตราปล่อย หยุดชั่วคราว ปล่อยเข้า', vi: 'Tốc độ, tạm dừng, cho vào' } },
  ],
  links: [
    { points: [[478, 113], [518, 113]], head: true },
    { points: [[390, 158], [390, 196], [846, 196], [846, 158]], head: true, label: { en: 'Other pages', 'zh-TW': '其他頁面', 'zh-CN': '其他页面', ja: 'ほかのページ', ko: '다른 페이지', th: 'หน้าอื่น ๆ', vi: 'Trang khác' }, at: [773, 196] },
  ],
  arrows: [
    { n: 1, points: [[224, 113], [302, 113]], badge: [252, 113] },
    { n: 2, points: [[600, 158], [600, 320]], badge: [600, 248] },
    { n: 3, points: [[510, 364], [124, 364], [124, 158]], badge: [124, 260] },
    { n: 4, points: [[682, 113], [756, 113]], badge: [716, 113] },
    { n: 5, points: [[756, 364], [690, 364]], badge: [726, 364] },
  ],
  steps: [
    { en: 'A visitor opens a page on your Worker Route, so the Worker runs. Other pages go straight to your site.', 'zh-TW': '訪客打開 Worker Route 上的頁面，會先經過 Worker。其他頁面直接到你的網站。', 'zh-CN': '访客打开 Worker Route 上的页面，会先经过 Worker。其他页面直接到你的网站。', ja: '訪問者が Worker Route のページを開くと、まず Worker を通ります。ほかのページは直接サイトへ進みます。', ko: '방문자가 Worker Route에 있는 페이지를 열면 먼저 Worker를 거칩니다. 다른 페이지는 바로 사이트로 갑니다.', th: 'ผู้เข้าชมเปิดหน้าที่อยู่บน Worker Route จะผ่าน Worker ก่อน หน้าอื่น ๆ ไปที่เว็บไซต์โดยตรง', vi: 'Khách mở trang nằm trên Worker Route thì đi qua Worker trước. Các trang khác đi thẳng đến trang web.' },
    { en: 'With no pass, the Worker sends them to the waiting page to get a queue number.', 'zh-TW': '沒有 pass 的話，Worker 把他帶到等候頁領號碼。', 'zh-CN': '没有 pass 时，Worker 把访客带到等候页领取号码。', ja: 'パスがなければ、Worker が待機ページへ送り、整理番号を受け取ってもらいます。', ko: '패스가 없으면 Worker가 대기 페이지로 보내 대기 번호를 받게 합니다.', th: 'ถ้าไม่มี pass Worker จะส่งไปหน้ารอเพื่อรับหมายเลขคิว', vi: 'Nếu chưa có pass, Worker đưa họ đến trang chờ để nhận số thứ tự.' },
    { en: 'When it is their turn, they come back with a signed pass.', 'zh-TW': '輪到他時，他會帶著簽名過的 pass 回來。', 'zh-CN': '轮到时，访客会带着签名的 pass 回来。', ja: '順番が来ると、署名付きのパスを持って戻ってきます。', ko: '차례가 되면 서명된 패스를 들고 돌아옵니다.', th: 'เมื่อถึงคิว ผู้เข้าชมจะกลับมาพร้อม pass ที่เซ็นแล้ว', vi: 'Khi đến lượt, họ quay lại với pass đã ký.' },
    { en: 'The Worker checks the signature itself, with no call to Hibira, and lets them in.', 'zh-TW': 'Worker 自己檢查簽章，不用連回 Hibira，通過就放行到你的網站。', 'zh-CN': 'Worker 自行校验签名，无需请求 Hibira，通过后放行到你的网站。', ja: 'Worker が Hibira に問い合わせず自分で署名を確認し、サイトへ通します。', ko: 'Worker가 Hibira를 호출하지 않고 직접 서명을 확인한 뒤 들여보냅니다.', th: 'Worker ตรวจลายเซ็นเองโดยไม่ต้องเรียก Hibira แล้วปล่อยเข้าเว็บไซต์', vi: 'Worker tự kiểm tra chữ ký, không gọi Hibira, rồi cho khách vào trang web.' },
    { en: 'You set the pace, pause or admit people in the Hibira portal, with no redeploy.', 'zh-TW': '放行速度、暫停和放人都在 Hibira 後台操作，不用重新部署。', 'zh-CN': '放行速度、暂停和放行都在 Hibira 控制台操作，无需重新部署。', ja: '入場ペース、一時停止、入場は Hibira ポータルで操作でき、再デプロイは不要です。', ko: '입장 속도, 일시정지, 입장은 Hibira 포털에서 조정하며 다시 배포할 필요가 없습니다.', th: 'ปรับอัตราปล่อย หยุดชั่วคราว หรือปล่อยเข้าได้ในพอร์ทัล Hibira โดยไม่ต้องดีพลอยใหม่', vi: 'Bạn chỉnh tốc độ, tạm dừng hoặc cho vào trong cổng Hibira, không cần triển khai lại.' },
  ],
};
