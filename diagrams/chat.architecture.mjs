export default {
  title: {
    en: 'Architecture: a Worker with your settings, and Hibira with the Chat API, the stored messages and the room channel', 'zh-TW': '架構圖：Worker 放你的設定，Hibira 提供 Chat API、保存訊息和聊天室頻道', 'zh-CN': '架构图：Worker 存放你的配置，Hibira 提供 Chat API、保存消息和聊天室频道', ja: '構成図：設定を持つ Worker と、Chat API・メッセージの保存・ルームのチャンネルを担う Hibira', ko: '구성도: 설정을 가진 Worker, 그리고 Chat API, 메시지 저장, 채팅방 채널을 맡는 Hibira', th: 'แผนภาพสถาปัตยกรรม: Worker เก็บการตั้งค่าของคุณ ส่วน Hibira มี Chat API ที่เก็บข้อความ และช่องของห้อง', vi: 'Sơ đồ kiến trúc: Worker giữ cài đặt của bạn, Hibira có Chat API, nơi lưu tin nhắn và kênh của phòng' },
  height: 462,
  zones: [
    { kind: 'cloudflare', x: 330, y: 64, w: 300, h: 302, label: { en: 'Your Cloudflare account', 'zh-TW': '你的 Cloudflare 帳號', 'zh-CN': '你的 Cloudflare 账号', ja: 'あなたの Cloudflare アカウント', ko: '내 Cloudflare 계정', th: 'บัญชี Cloudflare ของคุณ', vi: 'Tài khoản Cloudflare của bạn' } },
    { kind: 'hibira', x: 700, y: 64, w: 236, h: 374, label: 'Hibira' },
  ],
  boxes: [
    { x: 24, y: 108, w: 220, h: 90, title: { en: 'Your site', 'zh-TW': '你的網站', 'zh-CN': '你的网站', ja: 'あなたのサイト', ko: '내 사이트', th: 'เว็บไซต์ของคุณ', vi: 'Trang web của bạn' }, sub: { en: 'A chat button, or the chat page', 'zh-TW': '聊天按鈕，或整頁聊天室', 'zh-CN': '聊天按钮，或整页聊天室', ja: 'チャットボタン、またはチャットページ', ko: '채팅 버튼 또는 채팅 페이지', th: 'ปุ่มแชต หรือหน้าแชต', vi: 'Nút chat hoặc trang chat' } },
    { x: 24, y: 256, w: 220, h: 92, title: { en: 'Your login provider', 'zh-TW': '你的登入服務', 'zh-CN': '你的登录服务', ja: 'ログインサービス', ko: '로그인 서비스', th: 'บริการล็อกอินของคุณ', vi: 'Dịch vụ đăng nhập' }, sub: { en: 'Optional: members chat as themselves', 'zh-TW': '選用：讓會員用自己的身分聊天', 'zh-CN': '可选：让会员用自己的身份聊天', ja: '任意：会員が本人として参加', ko: '선택: 회원이 본인으로 채팅', th: 'ไม่บังคับ: สมาชิกใช้ชื่อตัวเอง', vi: 'Tùy chọn: thành viên chat bằng tên mình' } },
    { x: 348, y: 108, w: 264, h: 90, title: 'Worker', sub: { en: 'Checks logins, rooms and moderators', 'zh-TW': '檢查登入、聊天室和管理員', 'zh-CN': '校验登录、聊天室和管理员', ja: 'ログイン、ルーム、モデレーターを確認', ko: '로그인, 채팅방, 관리자를 확인', th: 'ตรวจการล็อกอิน ห้อง และผู้ดูแล', vi: 'Kiểm tra đăng nhập, phòng và quản trị' } },
    { x: 348, y: 250, w: 126, h: 98, title: { en: 'Settings', 'zh-TW': '設定', 'zh-CN': '配置', ja: '設定', ko: '설정', th: 'การตั้งค่า', vi: 'Cài đặt' }, sub: { en: 'Secret, rooms, moderators', 'zh-TW': 'secret、聊天室', 'zh-CN': 'secret、聊天室', ja: 'シークレット、ルーム', ko: '시크릿, 채팅방, 관리자', th: 'ซีเคร็ตและห้อง', vi: 'Secret, phòng, quản trị' } },
    { x: 486, y: 250, w: 126, h: 98, title: { en: 'Rate limit', 'zh-TW': '頻率限制', 'zh-CN': '频率限制', ja: '回数制限', ko: '횟수 제한', th: 'จำกัดอัตรา', vi: 'Giới hạn tần suất' }, sub: { en: 'Per person and per IP', 'zh-TW': '每人和每個 IP', 'zh-CN': '每人和每个 IP', ja: 'ユーザーと IP ごと', ko: '사람별, IP별', th: 'ต่อคนและต่อ IP', vi: 'Theo người và IP' } },
    { x: 718, y: 108, w: 200, h: 90, title: { en: 'Room channel', 'zh-TW': '聊天室頻道', 'zh-CN': '聊天室频道', ja: 'ルームのチャンネル', ko: '채팅방 채널', th: 'ช่องของห้อง', vi: 'Kênh của phòng' }, sub: { en: 'Live messages, typing, who is online', 'zh-TW': '新訊息、輸入狀態、在線名單', 'zh-CN': '新消息、输入状态、在线名单', ja: '新着、入力中、在席状況', ko: '실시간 메시지, 입력 중, 접속자', th: 'ข้อความสด และคนออนไลน์', vi: 'Tin trực tiếp, đang nhập, ai trực tuyến' } },
    { x: 718, y: 236, w: 200, h: 56, title: 'Chat API' },
    { x: 718, y: 330, w: 200, h: 90, store: true, title: { en: 'Messages', 'zh-TW': '訊息', 'zh-CN': '消息', ja: 'メッセージ', ko: '메시지', th: 'ข้อความ', vi: 'Tin nhắn' }, sub: { en: 'With pictures and files', 'zh-TW': '包含圖片和檔案', 'zh-CN': '包含图片和文件', ja: '画像とファイルを含む', ko: '사진과 파일 포함', th: 'รวมรูปภาพและไฟล์', vi: 'Gồm hình ảnh và tệp' } },
  ],
  links: [
    { points: [[134, 108], [134, 34], [818, 34], [818, 108]], label: 'WebSocket', at: [480, 34] },
    { points: [[244, 135], [348, 135]], label: 'HTTPS', at: [287, 135] },
    { points: [[134, 198], [134, 256]], dashed: true },
    { points: [[348, 175], [287, 175], [287, 302], [244, 302]], dashed: true, label: 'HTTPS', at: [287, 232] },
    { points: [[411, 198], [411, 250]] },
    { points: [[549, 198], [549, 250]] },
    { points: [[612, 153], [665, 153], [665, 264], [718, 264]], label: 'HTTPS', at: [665, 209] },
    { points: [[818, 198], [818, 236]] },
    { points: [[818, 292], [818, 330]] },
  ],
};
