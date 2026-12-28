export default {
  title: {
    en: 'Architecture: the Worker checks who is writing, Hibira stores the message and delivers it live to everyone in the room',
    'zh-TW': '架構圖：Worker 確認發言的人是誰，Hibira 保存訊息並即時送給聊天室裡的每個人',
    'zh-CN': '架构图：Worker 确认发言的人是谁，Hibira 保存消息并实时送给聊天室里的每个人',
    ja: '構成図：Worker が書き込む人を確認し、Hibira がメッセージを保存してルームの全員にすぐ届けます',
    ko: '구성도: Worker가 글쓴이를 확인하고, Hibira가 메시지를 저장해 채팅방의 모든 사람에게 실시간으로 전달합니다',
    th: 'แผนภาพสถาปัตยกรรม: Worker ตรวจว่าใครเป็นคนเขียน แล้ว Hibira เก็บข้อความและส่งให้ทุกคนในห้องแบบสด',
    vi: 'Sơ đồ kiến trúc: Worker kiểm tra người viết, Hibira lưu tin nhắn và chuyển trực tiếp đến mọi người trong phòng',
  },
  height: 450,
  zones: [
    { kind: 'cloudflare', x: 350, y: 96, w: 250, h: 160, label: { en: 'Your Cloudflare account', 'zh-TW': '你的 Cloudflare 帳號', 'zh-CN': '你的 Cloudflare 账号', ja: 'あなたの Cloudflare アカウント', ko: '내 Cloudflare 계정', th: 'บัญชี Cloudflare ของคุณ', vi: 'Tài khoản Cloudflare của bạn' } },
    { kind: 'hibira', x: 696, y: 96, w: 240, h: 330, label: 'Hibira' },
  ],
  boxes: [
    { x: 24, y: 140, w: 220, h: 98, title: { en: 'Your site', 'zh-TW': '你的網站', 'zh-CN': '你的网站', ja: 'あなたのサイト', ko: '내 사이트', th: 'เว็บไซต์ของคุณ', vi: 'Trang web của bạn' }, sub: { en: 'A chat button, or the chat page', 'zh-TW': '聊天按鈕，或整頁聊天室', 'zh-CN': '聊天按钮，或整页聊天室', ja: 'チャットボタン、またはチャットページ', ko: '채팅 버튼 또는 채팅 페이지', th: 'ปุ่มแชต หรือหน้าแชต', vi: 'Nút chat hoặc trang chat' } },
    { x: 368, y: 140, w: 214, h: 98, title: 'Worker', sub: { en: 'Checks logins, rooms and moderators', 'zh-TW': '檢查登入、聊天室和管理員', 'zh-CN': '校验登录、聊天室和管理员', ja: 'ログイン、ルーム、モデレーターを確認', ko: '로그인, 채팅방, 관리자를 확인', th: 'ตรวจการล็อกอิน ห้อง และผู้ดูแล', vi: 'Kiểm tra đăng nhập, phòng và quản trị' } },
    { x: 714, y: 140, w: 204, h: 98, title: 'Chat API', sub: { en: 'Stores the messages and files', 'zh-TW': '保存訊息和檔案', 'zh-CN': '保存消息和文件', ja: 'メッセージとファイルを保存', ko: '메시지와 파일을 저장', th: 'เก็บข้อความและไฟล์', vi: 'Lưu tin nhắn và tệp' } },
    { x: 714, y: 310, w: 204, h: 98, title: { en: 'Room channel', 'zh-TW': '聊天室頻道', 'zh-CN': '聊天室频道', ja: 'ルームのチャンネル', ko: '채팅방 채널', th: 'ช่องของห้อง', vi: 'Kênh của phòng' }, sub: { en: 'Live messages, typing, who is online', 'zh-TW': '新訊息、輸入狀態、在線名單', 'zh-CN': '新消息、输入状态、在线名单', ja: '新着、入力中、在席状況', ko: '실시간 메시지, 입력 중, 접속자', th: 'ข้อความสด และคนออนไลน์', vi: 'Tin trực tiếp, đang nhập, ai trực tuyến' } },
  ],
  arrows: [
    { n: 1, points: [[244, 189], [368, 189]], badge: [297, 189] },
    { n: 2, points: [[582, 189], [714, 189]], badge: [648, 189] },
    { n: 3, points: [[816, 238], [816, 310]], badge: [816, 274] },
    { n: 4, points: [[714, 359], [134, 359], [134, 238]], badge: [475, 359] },
  ],
  steps: [
    { en: 'A visitor writes. Members send their login token, guests a pass signed by the Worker.', 'zh-TW': '訪客送出訊息。會員附上登入 token，訪客用 Worker 簽發的通行證。', 'zh-CN': '访客发出消息。会员附上登录 token，访客用 Worker 签发的通行证。', ja: '訪問者が書き込みます。会員はログイントークン、ゲストは Worker が署名したパスを使います。', ko: '방문자가 글을 씁니다. 회원은 로그인 토큰을, 손님은 Worker가 서명한 패스를 보냅니다.', th: 'ผู้เข้าชมเขียนข้อความ สมาชิกส่งโทเค็นล็อกอิน ผู้เยี่ยมชมใช้บัตรผ่านที่ Worker เซ็น', vi: 'Khách viết tin. Thành viên gửi token đăng nhập, khách vãng lai dùng thẻ do Worker ký.' },
    { en: 'The Worker checks who it is and the room, then signs the call to the Chat API.', 'zh-TW': 'Worker 確認身分和聊天室，再簽名呼叫 Chat API。', 'zh-CN': 'Worker 确认身份和聊天室，再签名调用 Chat API。', ja: 'Worker が本人とルームを確認し、署名して Chat API を呼び出します。', ko: 'Worker가 누구인지와 채팅방을 확인한 뒤 서명해 Chat API를 호출합니다.', th: 'Worker ตรวจตัวตนและห้อง แล้วเซ็นคำขอไปที่ Chat API', vi: 'Worker kiểm tra danh tính và phòng, rồi ký lời gọi đến Chat API.' },
    { en: 'Hibira stores the message and puts it on the room’s channel.', 'zh-TW': 'Hibira 保存訊息，並發到聊天室的頻道。', 'zh-CN': 'Hibira 保存消息，并发到聊天室的频道。', ja: 'Hibira がメッセージを保存し、ルームのチャンネルに流します。', ko: 'Hibira가 메시지를 저장하고 채팅방 채널로 보냅니다.', th: 'Hibira เก็บข้อความและส่งเข้าช่องของห้อง', vi: 'Hibira lưu tin nhắn và đưa vào kênh của phòng.' },
    { en: 'Everyone in the room sees it at once, without another request to your Worker.', 'zh-TW': '聊天室裡的人馬上看到，不會再多打一次你的 Worker。', 'zh-CN': '聊天室里的人马上看到，不会再多请求一次你的 Worker。', ja: 'ルームの全員にすぐ表示されます。Worker への追加リクエストはありません。', ko: '채팅방의 모두가 바로 봅니다. Worker에 추가 요청은 없습니다.', th: 'ทุกคนในห้องเห็นทันที โดยไม่ต้องเรียก Worker ของคุณอีก', vi: 'Mọi người trong phòng thấy ngay, không cần thêm yêu cầu nào đến Worker.' },
  ],
};
