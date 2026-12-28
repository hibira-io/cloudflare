export default {
  title: {
    en: 'Architecture: a Worker in front of your site, with the waiting page, the queue and the portal on Hibira',
    'zh-TW': '架構圖：Worker 在你的網站前面，等候頁、排隊和後台都在 Hibira',
    'zh-CN': '架构图：Worker 在你的网站前面，等候页、队列和控制台都在 Hibira',
    ja: '構成図：サイトの手前に Worker、待機ページ・キュー・ポータルは Hibira 側',
    ko: '구성도: 사이트 앞의 Worker, 그리고 Hibira에 있는 대기 페이지, 대기열, 포털',
    th: 'แผนภาพสถาปัตยกรรม: Worker อยู่หน้าเว็บไซต์ของคุณ ส่วนหน้ารอ คิว และพอร์ทัลอยู่ที่ Hibira',
    vi: 'Sơ đồ kiến trúc: Worker đứng trước trang web, còn trang chờ, hàng đợi và cổng quản lý nằm ở Hibira',
  },
  height: 480,
  zones: [
    { kind: 'cloudflare', x: 330, y: 24, w: 300, h: 246, label: { en: 'Your Cloudflare account', 'zh-TW': '你的 Cloudflare 帳號', 'zh-CN': '你的 Cloudflare 账号', ja: 'あなたの Cloudflare アカウント', ko: '내 Cloudflare 계정', th: 'บัญชี Cloudflare ของคุณ', vi: 'Tài khoản Cloudflare của bạn' } },
    { kind: 'hibira', x: 330, y: 300, w: 606, h: 156, label: 'Hibira' },
  ],
  boxes: [
    { x: 24, y: 68, w: 220, h: 90, title: { en: "Visitor's browser", 'zh-TW': '訪客的瀏覽器', 'zh-CN': '访客的浏览器', ja: '訪問者のブラウザ', ko: '방문자의 브라우저', th: 'เบราว์เซอร์ของผู้เข้าชม', vi: 'Trình duyệt của khách' }, sub: { en: 'Keeps the pass in a cookie', 'zh-TW': 'pass 存在 cookie 裡', 'zh-CN': 'pass 存在 cookie 里', ja: 'パスを Cookie に保存', ko: '패스를 쿠키에 보관', th: 'เก็บ pass ไว้ในคุกกี้', vi: 'Giữ pass trong cookie' } },
    { x: 348, y: 68, w: 264, h: 90, title: 'Worker', sub: { en: 'Checks passes. Optional control panel', 'zh-TW': '檢查 pass，也可以加上控制面板', 'zh-CN': '校验 pass，也可以加上控制面板', ja: 'パスを確認。操作パネルも追加可能', ko: '패스 확인, 제어판은 선택', th: 'ตรวจ pass และเพิ่มแผงควบคุมได้', vi: 'Kiểm tra pass, có thể thêm bảng điều khiển' } },
    { x: 348, y: 192, w: 264, h: 60, title: { en: 'Settings', 'zh-TW': '設定', 'zh-CN': '配置', ja: '設定', ko: '설정', th: 'การตั้งค่า', vi: 'Cài đặt' }, sub: { en: 'Secret, protected paths', 'zh-TW': 'secret、受保護的路徑', 'zh-CN': 'secret、受保护的路径', ja: 'シークレット、保護するパス', ko: '시크릿, 보호할 경로', th: 'ซีเคร็ต เส้นทางที่ป้องกัน', vi: 'Secret, đường dẫn bảo vệ' } },
    { x: 714, y: 68, w: 222, h: 90, title: { en: 'Your site', 'zh-TW': '你的網站', 'zh-CN': '你的网站', ja: 'あなたのサイト', ko: '내 사이트', th: 'เว็บไซต์ของคุณ', vi: 'Trang web của bạn' }, sub: { en: 'No code changes', 'zh-TW': '程式碼不用改', 'zh-CN': '代码不用改', ja: 'コードの変更なし', ko: '코드 변경 없음', th: 'ไม่ต้องแก้โค้ด', vi: 'Không cần sửa mã' } },
    { x: 348, y: 344, w: 170, h: 94, title: { en: 'Waiting page', 'zh-TW': '等候頁', 'zh-CN': '等候页', ja: '待機ページ', ko: '대기 페이지', th: 'หน้ารอ', vi: 'Trang chờ' }, sub: { en: 'Shows the queue live', 'zh-TW': '即時顯示隊伍進度', 'zh-CN': '实时显示队伍进度', ja: '列の進みを表示', ko: '대기 상황을 실시간 표시', th: 'แสดงคิวแบบสด', vi: 'Hiện hàng đợi trực tiếp' } },
    { x: 552, y: 344, w: 160, h: 94, store: true, title: { en: 'Queue', 'zh-TW': '排隊資料', 'zh-CN': '队列数据', ja: 'キュー', ko: '대기열', th: 'คิว', vi: 'Hàng đợi' }, sub: { en: 'Numbers and pace', 'zh-TW': '號碼和放行速度', 'zh-CN': '号码和放行速度', ja: '整理番号と入場ペース', ko: '대기 번호와 입장 속도', th: 'หมายเลขและอัตราปล่อย', vi: 'Số thứ tự và tốc độ' } },
    { x: 746, y: 344, w: 172, h: 94, title: { en: 'Portal', 'zh-TW': '後台', 'zh-CN': '控制台', ja: 'ポータル', ko: '포털', th: 'พอร์ทัล', vi: 'Cổng quản lý' }, sub: { en: 'Your team controls the room here', 'zh-TW': '你的團隊在這裡控制等候室', 'zh-CN': '你的团队在这里控制等候室', ja: 'チームが待合室を操作', ko: '팀이 대기실을 관리', th: 'ทีมของคุณควบคุมห้องรอ', vi: 'Đội của bạn điều khiển phòng chờ' } },
  ],
  links: [
    { points: [[244, 113], [348, 113]], label: 'HTTPS', at: [287, 113] },
    { points: [[612, 113], [714, 113]], label: 'HTTPS', at: [672, 113] },
    { points: [[480, 158], [480, 192]] },
    { points: [[134, 158], [134, 391], [348, 391]], label: 'HTTPS', at: [134, 274] },
    { points: [[518, 391], [552, 391]] },
    { points: [[712, 391], [746, 391]] },
  ],
};
