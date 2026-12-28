export default {
  title: {
    en: 'Architecture: a Worker and your own D1 database with every message, and a Hibira channel that keeps pages live', 'zh-TW': '架構圖：Worker 和你自己的 D1 資料庫（保存所有訊息），加上讓頁面即時更新的 Hibira 頻道', 'zh-CN': '架构图：Worker 和你自己的 D1 数据库（保存所有消息），加上让页面实时更新的 Hibira 频道', ja: '構成図：Worker と全メッセージを保存するあなたの D1 データベース、ページを最新に保つ Hibira のチャンネル', ko: '구성도: Worker와 모든 메시지를 저장하는 내 D1 데이터베이스, 페이지를 실시간으로 유지하는 Hibira 채널', th: 'แผนภาพสถาปัตยกรรม: Worker และฐานข้อมูล D1 ของคุณที่เก็บทุกข้อความ พร้อมช่อง Hibira ที่ทำให้หน้าเว็บอัปเดตสด', vi: 'Sơ đồ kiến trúc: Worker và cơ sở dữ liệu D1 của bạn lưu mọi tin nhắn, cùng kênh Hibira giúp trang cập nhật trực tiếp' },
  height: 524,
  zones: [
    { kind: 'cloudflare', x: 330, y: 64, w: 300, h: 436, label: { en: 'Your Cloudflare account', 'zh-TW': '你的 Cloudflare 帳號', 'zh-CN': '你的 Cloudflare 账号', ja: 'あなたの Cloudflare アカウント', ko: '내 Cloudflare 계정', th: 'บัญชี Cloudflare ของคุณ', vi: 'Tài khoản Cloudflare của bạn' } },
    { kind: 'hibira', x: 700, y: 64, w: 236, h: 302, label: 'Hibira' },
  ],
  boxes: [
    { x: 24, y: 108, w: 220, h: 90, title: { en: 'Your site', 'zh-TW': '你的網站', 'zh-CN': '你的网站', ja: 'あなたのサイト', ko: '내 사이트', th: 'เว็บไซต์ของคุณ', vi: 'Trang web của bạn' }, sub: { en: 'A chat button, or the chat page', 'zh-TW': '聊天按鈕，或整頁聊天室', 'zh-CN': '聊天按钮，或整页聊天室', ja: 'チャットボタン、またはチャットページ', ko: '채팅 버튼 또는 채팅 페이지', th: 'ปุ่มแชต หรือหน้าแชต', vi: 'Nút chat hoặc trang chat' } },
    { x: 24, y: 256, w: 220, h: 92, title: { en: 'Your login provider', 'zh-TW': '你的登入服務', 'zh-CN': '你的登录服务', ja: 'ログインサービス', ko: '로그인 서비스', th: 'บริการล็อกอินของคุณ', vi: 'Dịch vụ đăng nhập' }, sub: { en: 'Optional: members chat as themselves', 'zh-TW': '選用：讓會員用自己的身分聊天', 'zh-CN': '可选：让会员用自己的身份聊天', ja: '任意：会員が本人として参加', ko: '선택: 회원이 본인으로 채팅', th: 'ไม่บังคับ: สมาชิกใช้ชื่อตัวเอง', vi: 'Tùy chọn: thành viên chat bằng tên mình' } },
    { x: 348, y: 108, w: 264, h: 90, title: 'Worker', sub: { en: 'Checks logins, rooms and moderators', 'zh-TW': '檢查登入、聊天室和管理員', 'zh-CN': '校验登录、聊天室和管理员', ja: 'ログイン、ルーム、モデレーターを確認', ko: '로그인, 채팅방, 관리자를 확인', th: 'ตรวจการล็อกอิน ห้อง และผู้ดูแล', vi: 'Kiểm tra đăng nhập, phòng và quản trị' } },
    { x: 348, y: 250, w: 126, h: 98, store: true, title: { en: 'Your D1', 'zh-TW': '你的 D1', 'zh-CN': '你的 D1', ja: 'あなたの D1', ko: '내 D1', th: 'D1 ของคุณ', vi: 'D1 của bạn' }, sub: { en: 'Every message', 'zh-TW': '所有訊息', 'zh-CN': '所有消息', ja: '全メッセージ', ko: '모든 메시지', th: 'ทุกข้อความ', vi: 'Mọi tin nhắn' } },
    { x: 486, y: 250, w: 126, h: 98, title: { en: 'Schedule', 'zh-TW': '定時工作', 'zh-CN': '定时任务', ja: '定期実行', ko: '예약 작업', th: 'งานตามเวลา', vi: 'Tác vụ định kỳ' }, sub: { en: 'Deletes old messages', 'zh-TW': '清掉過期訊息', 'zh-CN': '清理过期消息', ja: '古いメッセージを削除', ko: '오래된 메시지 삭제', th: 'ลบข้อความเก่า', vi: 'Xóa tin nhắn cũ' } },
    { x: 348, y: 384, w: 126, h: 98, title: { en: 'Settings', 'zh-TW': '設定', 'zh-CN': '配置', ja: '設定', ko: '설정', th: 'การตั้งค่า', vi: 'Cài đặt' }, sub: { en: 'Secret, rooms, moderators', 'zh-TW': 'secret、聊天室', 'zh-CN': 'secret、聊天室', ja: 'シークレット、ルーム', ko: '시크릿, 채팅방, 관리자', th: 'ซีเคร็ตและห้อง', vi: 'Secret, phòng, quản trị' } },
    { x: 486, y: 384, w: 126, h: 98, title: { en: 'Rate limit', 'zh-TW': '頻率限制', 'zh-CN': '频率限制', ja: '回数制限', ko: '횟수 제한', th: 'จำกัดอัตรา', vi: 'Giới hạn tần suất' }, sub: { en: 'Per person and per IP', 'zh-TW': '每人和每個 IP', 'zh-CN': '每人和每个 IP', ja: 'ユーザーと IP ごと', ko: '사람별, IP별', th: 'ต่อคนและต่อ IP', vi: 'Theo người và IP' } },
    { x: 718, y: 108, w: 200, h: 90, title: { en: 'Room channel', 'zh-TW': '聊天室頻道', 'zh-CN': '聊天室频道', ja: 'ルームのチャンネル', ko: '채팅방 채널', th: 'ช่องของห้อง', vi: 'Kênh của phòng' }, sub: { en: '“Something is new”, typing, who is online', 'zh-TW': '「有新內容」、正在輸入、誰在線上', 'zh-CN': '“有新内容”、正在输入、谁在线', ja: '「新着あり」、入力中、オンラインの人', ko: '“새 소식 있음”, 입력 중, 접속자', th: '“มีของใหม่” และคนออนไลน์', vi: '“Có tin mới”, đang nhập, ai trực tuyến' } },
    { x: 718, y: 250, w: 200, h: 98, title: 'HTTP API', sub: { en: 'Takes events from your Worker', 'zh-TW': '接收 Worker 送出的事件', 'zh-CN': '接收 Worker 发出的事件', ja: 'Worker からイベントを受け取る', ko: 'Worker가 보낸 이벤트를 받음', th: 'รับอีเวนต์จาก Worker', vi: 'Nhận sự kiện từ Worker' } },
  ],
  links: [
    { points: [[134, 108], [134, 34], [818, 34], [818, 108]], label: 'WebSocket', at: [480, 34] },
    { points: [[244, 135], [348, 135]], label: 'HTTPS', at: [287, 135] },
    { points: [[134, 198], [134, 256]], dashed: true },
    { points: [[348, 175], [287, 175], [287, 302], [244, 302]], dashed: true, label: 'HTTPS', at: [287, 232] },
    { points: [[411, 198], [411, 250]] },
    { points: [[549, 198], [549, 250]] },
    { points: [[480, 198], [480, 366], [411, 366], [411, 384]] },
    { points: [[480, 198], [480, 366], [549, 366], [549, 384]] },
    { points: [[612, 153], [665, 153], [665, 299], [718, 299]], label: 'HTTPS', at: [665, 226] },
    { points: [[818, 198], [818, 250]] },
  ],
};
