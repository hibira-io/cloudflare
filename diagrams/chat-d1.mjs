export default {
  title: {
    en: 'Architecture: the Worker stores every message in your own D1 database, and Hibira tells open pages that something is new',
    'zh-TW': '架構圖：Worker 把每則訊息存進你自己的 D1 資料庫，Hibira 負責通知開著的頁面有新內容',
    'zh-CN': '架构图：Worker 把每条消息存进你自己的 D1 数据库，Hibira 负责通知打开的页面有新内容',
    ja: '構成図：Worker がすべてのメッセージをあなたの D1 データベースに保存し、Hibira が開いているページに新着を知らせます',
    ko: '구성도: Worker가 모든 메시지를 내 D1 데이터베이스에 저장하고, Hibira가 열려 있는 페이지에 새 소식을 알립니다',
    th: 'แผนภาพสถาปัตยกรรม: Worker เก็บทุกข้อความในฐานข้อมูล D1 ของคุณเอง และ Hibira แจ้งหน้าที่เปิดอยู่ว่ามีของใหม่',
    vi: 'Sơ đồ kiến trúc: Worker lưu mọi tin nhắn vào cơ sở dữ liệu D1 của bạn, Hibira báo cho các trang đang mở biết có tin mới',
  },
  height: 450,
  zones: [
    { kind: 'cloudflare', x: 350, y: 96, w: 250, h: 330, label: { en: 'Your Cloudflare account', 'zh-TW': '你的 Cloudflare 帳號', 'zh-CN': '你的 Cloudflare 账号', ja: 'あなたの Cloudflare アカウント', ko: '내 Cloudflare 계정', th: 'บัญชี Cloudflare ของคุณ', vi: 'Tài khoản Cloudflare của bạn' } },
    { kind: 'hibira', x: 696, y: 96, w: 240, h: 160, label: 'Hibira' },
  ],
  boxes: [
    { x: 24, y: 140, w: 220, h: 98, title: { en: 'Your site', 'zh-TW': '你的網站', 'zh-CN': '你的网站', ja: 'あなたのサイト', ko: '내 사이트', th: 'เว็บไซต์ของคุณ', vi: 'Trang web của bạn' }, sub: { en: 'A chat button, or the chat page', 'zh-TW': '聊天按鈕，或整頁聊天室', 'zh-CN': '聊天按钮，或整页聊天室', ja: 'チャットボタン、またはチャットページ', ko: '채팅 버튼 또는 채팅 페이지', th: 'ปุ่มแชต หรือหน้าแชต', vi: 'Nút chat hoặc trang chat' } },
    { x: 368, y: 140, w: 214, h: 98, title: 'Worker', sub: { en: 'Checks logins, rooms and moderators', 'zh-TW': '檢查登入、聊天室和管理員', 'zh-CN': '校验登录、聊天室和管理员', ja: 'ログイン、ルーム、モデレーターを確認', ko: '로그인, 채팅방, 관리자를 확인', th: 'ตรวจการล็อกอิน ห้อง และผู้ดูแล', vi: 'Kiểm tra đăng nhập, phòng và quản trị' } },
    { x: 368, y: 310, w: 214, h: 98, title: { en: 'Your D1 database', 'zh-TW': '你的 D1 資料庫', 'zh-CN': '你的 D1 数据库', ja: 'あなたの D1 データベース', ko: '내 D1 데이터베이스', th: 'ฐานข้อมูล D1 ของคุณ', vi: 'D1 của bạn' }, sub: { en: 'Every message, kept as long as you choose', 'zh-TW': '所有訊息，保留多久由你決定', 'zh-CN': '所有消息，保留多久由你决定', ja: '全メッセージ。期間は自由に設定', ko: '모든 메시지, 보관 기간은 직접 선택', th: 'ทุกข้อความ เก็บกี่วันก็ได้', vi: 'Mọi tin nhắn, lưu bao lâu tùy bạn' } },
    { x: 714, y: 140, w: 204, h: 98, title: { en: 'Room channel', 'zh-TW': '聊天室頻道', 'zh-CN': '聊天室频道', ja: 'ルームのチャンネル', ko: '채팅방 채널', th: 'ช่องของห้อง', vi: 'Kênh của phòng' }, sub: { en: '“Something is new”, typing, who is online', 'zh-TW': '「有新內容」、正在輸入、誰在線上', 'zh-CN': '“有新内容”、正在输入、谁在线', ja: '「新着あり」、入力中、オンラインの人', ko: '“새 소식 있음”, 입력 중, 접속자', th: '“มีของใหม่” และคนออนไลน์', vi: '“Có tin mới”, đang nhập, ai trực tuyến' } },
  ],
  arrows: [
    { n: 1, points: [[244, 170], [368, 170]], badge: [297, 170] },
    { n: 2, points: [[475, 238], [475, 310]], both: true, badge: [475, 274] },
    { n: 3, points: [[582, 189], [714, 189]], badge: [648, 189] },
    { n: 4, points: [[816, 140], [816, 48], [134, 48], [134, 140]], badge: [475, 48] },
    { n: 5, points: [[368, 214], [244, 214]], badge: [297, 214] },
  ],
  steps: [
    { en: 'A visitor writes. Members send their login token, guests a pass signed by the Worker.', 'zh-TW': '訪客送出訊息。會員附上登入 token，訪客用 Worker 簽發的通行證。', 'zh-CN': '访客发出消息。会员附上登录 token，访客用 Worker 签发的通行证。', ja: '訪問者が書き込みます。会員はログイントークン、ゲストは Worker が署名したパスを使います。', ko: '방문자가 글을 씁니다. 회원은 로그인 토큰을, 손님은 Worker가 서명한 패스를 보냅니다.', th: 'ผู้เข้าชมเขียนข้อความ สมาชิกส่งโทเค็นล็อกอิน ผู้เยี่ยมชมใช้บัตรผ่านที่ Worker เซ็น', vi: 'Khách viết tin. Thành viên gửi token đăng nhập, khách vãng lai dùng thẻ do Worker ký.' },
    { en: 'The Worker stores it in your D1, and deletes old messages after the days you set.', 'zh-TW': 'Worker 把訊息存進你的 D1，超過你設定的天數就刪掉。', 'zh-CN': 'Worker 把消息存进你的 D1，超过你设置的天数就删掉。', ja: 'Worker がメッセージを D1 に保存し、設定した日数を過ぎたものを削除します。', ko: 'Worker가 메시지를 D1에 저장하고, 설정한 일수가 지난 메시지는 삭제합니다.', th: 'Worker เก็บลง D1 ของคุณ และลบข้อความเก่าเมื่อเกินจำนวนวันที่คุณตั้ง', vi: 'Worker lưu vào D1 của bạn và xóa tin cũ sau số ngày bạn đặt.' },
    { en: 'It tells the room’s channel that something is new. The text is not in there.', 'zh-TW': '再通知聊天室的頻道「有新內容」，裡面不含訊息文字。', 'zh-CN': '再通知聊天室的频道“有新内容”，里面不含消息文字。', ja: 'ルームのチャンネルに「新着あり」とだけ伝えます。本文は含みません。', ko: '채팅방 채널에 새 소식이 있다고만 알립니다. 내용은 들어 있지 않습니다.', th: 'แจ้งช่องของห้องว่ามีของใหม่ โดยไม่มีเนื้อหาข้อความ', vi: 'Worker báo cho kênh của phòng biết có tin mới, không kèm nội dung.' },
    { en: 'Hibira passes that on to every open page at once.', 'zh-TW': 'Hibira 馬上通知每個開著的頁面。', 'zh-CN': 'Hibira 马上通知每个打开的页面。', ja: 'Hibira が、開いているすべてのページにすぐ伝えます。', ko: 'Hibira가 열려 있는 모든 페이지에 바로 전달합니다.', th: 'Hibira ส่งต่อให้ทุกหน้าที่เปิดอยู่ทันที', vi: 'Hibira chuyển ngay tín hiệu đó đến mọi trang đang mở.' },
    { en: 'Each page reads the new message from your Worker.', 'zh-TW': '每個頁面再向你的 Worker 讀取新訊息。', 'zh-CN': '每个页面再向你的 Worker 读取新消息。', ja: '各ページが Worker から新着を読み込みます。', ko: '각 페이지가 새 메시지를 Worker에서 읽어 옵니다.', th: 'แต่ละหน้าอ่านข้อความใหม่จาก Worker ของคุณ', vi: 'Mỗi trang đọc tin nhắn mới từ Worker của bạn.' },
  ],
};
