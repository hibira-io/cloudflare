export default {
  title: {
    en: 'Architecture: the Worker checks the login token and signs the subscription, and the browser connects to Hibira directly',
    'zh-TW': '架構圖：Worker 檢查登入 token 並幫訂閱簽名，瀏覽器直接連到 Hibira',
    'zh-CN': '架构图：Worker 校验登录 token 并为订阅签名，浏览器直接连接 Hibira',
    ja: '構成図：Worker がログイントークンを確認して購読に署名し、ブラウザは Hibira に直接接続します',
    ko: '구성도: Worker가 로그인 토큰을 확인하고 구독에 서명하며, 브라우저는 Hibira에 직접 연결합니다',
    th: 'แผนภาพสถาปัตยกรรม: Worker ตรวจโทเค็นล็อกอินและเซ็นการสมัครรับช่อง ส่วนเบราว์เซอร์เชื่อมต่อกับ Hibira โดยตรง',
    vi: 'Sơ đồ kiến trúc: Worker kiểm tra token đăng nhập và ký lượt đăng ký kênh, trình duyệt kết nối thẳng đến Hibira',
  },
  height: 440,
  zones: [
    { kind: 'cloudflare', x: 350, y: 96, w: 250, h: 180, label: { en: 'Your Cloudflare account', 'zh-TW': '你的 Cloudflare 帳號', 'zh-CN': '你的 Cloudflare 账号', ja: 'あなたの Cloudflare アカウント', ko: '내 Cloudflare 계정', th: 'บัญชี Cloudflare ของคุณ', vi: 'Tài khoản Cloudflare của bạn' } },
    { kind: 'hibira', x: 696, y: 96, w: 240, h: 180, label: 'Hibira' },
  ],
  boxes: [
    { x: 24, y: 140, w: 220, h: 116, title: { en: 'Your site or app', 'zh-TW': '你的網站或 App', 'zh-CN': '你的网站或 App', ja: 'あなたのサイトやアプリ', ko: '내 사이트나 앱', th: 'เว็บไซต์หรือแอปของคุณ', vi: 'Trang web hoặc ứng dụng' }, sub: 'pusher-js, Laravel Echo' },
    { x: 368, y: 140, w: 214, h: 116, title: 'Worker', sub: { en: 'Checks the token and your channel rules, then signs', 'zh-TW': '檢查 token 和頻道規則，再簽名', 'zh-CN': '校验 token 和频道规则，再签名', ja: 'トークンとチャンネルのルールを確認して署名', ko: '토큰과 채널 규칙을 확인하고 서명', th: 'ตรวจโทเค็นและกฎของช่อง แล้วเซ็น', vi: 'Kiểm tra token và quy tắc kênh, rồi ký' } },
    { x: 714, y: 140, w: 204, h: 116, title: { en: 'Channels', 'zh-TW': '頻道', 'zh-CN': '频道', ja: 'チャンネル', ko: '채널', th: 'ช่อง', vi: 'Kênh' }, sub: 'private-, presence-' },
    { x: 340, y: 340, w: 270, h: 76, title: { en: 'Your login provider', 'zh-TW': '你的登入服務', 'zh-CN': '你的登录服务', ja: 'ログインサービス', ko: '로그인 서비스', th: 'บริการล็อกอินของคุณ', vi: 'Dịch vụ đăng nhập' }, sub: 'Clerk, Auth0, Supabase, Firebase' },
  ],
  arrows: [
    { n: 1, points: [[134, 256], [134, 378], [340, 378]], both: true, badge: [134, 330] },
    { n: 2, points: [[244, 172], [368, 172]], badge: [297, 172] },
    { n: 3, points: [[475, 256], [475, 340]], badge: [475, 306] },
    { n: 4, points: [[368, 226], [244, 226]], badge: [297, 226] },
    { n: 5, points: [[134, 140], [134, 48], [816, 48], [816, 140]], both: true, badge: [475, 48] },
    { n: 6, points: [[582, 198], [714, 198]], dashed: true, badge: [648, 198] },
  ],
  steps: [
    { en: 'People sign in the way they already do, and get a token (JWT).', 'zh-TW': '使用者照原本的方式登入，拿到 token（JWT）。', 'zh-CN': '用户照原来的方式登录，拿到 token（JWT）。', ja: 'ユーザーはいつもどおりログインし、トークン（JWT）を受け取ります。', ko: '사용자는 평소처럼 로그인하고 토큰(JWT)을 받습니다.', th: 'ผู้ใช้ล็อกอินแบบเดิม แล้วได้รับโทเค็น (JWT)', vi: 'Người dùng đăng nhập như bình thường và nhận token (JWT).' },
    { en: 'To join a channel, the browser sends the token and the channel name to the Worker.', 'zh-TW': '要加入頻道時，瀏覽器把 token 和頻道名稱送到 Worker。', 'zh-CN': '要加入频道时，浏览器把 token 和频道名称发给 Worker。', ja: 'チャンネルに参加するとき、ブラウザはトークンとチャンネル名を Worker に送ります。', ko: '채널에 참여할 때 브라우저가 토큰과 채널 이름을 Worker로 보냅니다.', th: 'เมื่อจะเข้าร่วมช่อง เบราว์เซอร์ส่งโทเค็นและชื่อช่องไปที่ Worker', vi: 'Khi vào kênh, trình duyệt gửi token và tên kênh đến Worker.' },
    { en: "The Worker checks the token with the provider's public keys, then your channel rules.", 'zh-TW': 'Worker 用登入服務的公開金鑰檢查 token，再比對你的頻道規則。', 'zh-CN': 'Worker 用登录服务的公钥校验 token，再比对你的频道规则。', ja: 'Worker はログインサービスの公開鍵でトークンを確認し、チャンネルのルールと照らし合わせます。', ko: 'Worker가 로그인 서비스의 공개 키로 토큰을 확인한 뒤 채널 규칙을 확인합니다.', th: 'Worker ตรวจโทเค็นด้วยคีย์สาธารณะของบริการล็อกอิน แล้วตรวจกฎของช่อง', vi: 'Worker kiểm tra token bằng khóa công khai của dịch vụ đăng nhập, rồi đối chiếu quy tắc kênh.' },
    { en: 'It answers with a signature. Your app secret stays in the Worker.', 'zh-TW': '通過後回傳簽名，app secret 一直留在 Worker 裡。', 'zh-CN': '通过后返回签名，app secret 始终留在 Worker 里。', ja: '署名を返します。アプリのシークレットは Worker の中に残ります。', ko: '서명을 돌려줍니다. 앱 시크릿은 Worker 안에 남습니다.', th: 'Worker ตอบกลับด้วยลายเซ็น ซีเคร็ตของแอปอยู่ใน Worker เท่านั้น', vi: 'Worker trả về chữ ký. Secret của ứng dụng luôn nằm trong Worker.' },
    { en: 'The browser joins the channel with that signature. Live events go straight between it and Hibira.', 'zh-TW': '瀏覽器帶著簽名加入頻道，之後即時事件直接在瀏覽器和 Hibira 之間傳送。', 'zh-CN': '浏览器带着签名加入频道，之后实时事件直接在浏览器和 Hibira 之间传送。', ja: 'ブラウザはその署名でチャンネルに参加します。以後のイベントは Hibira と直接やり取りします。', ko: '브라우저가 그 서명으로 채널에 참여합니다. 이후 실시간 이벤트는 Hibira와 직접 주고받습니다.', th: 'เบราว์เซอร์ใช้ลายเซ็นนั้นเข้าร่วมช่อง จากนั้นอีเวนต์สดส่งตรงระหว่างเบราว์เซอร์กับ Hibira', vi: 'Trình duyệt dùng chữ ký đó để vào kênh. Sau đó sự kiện trực tiếp đi thẳng giữa trình duyệt và Hibira.' },
    { en: 'Optional: with PUBLISH set, the Worker also sends messages to a channel for signed-in users.', 'zh-TW': '選用：設定 PUBLISH 後，Worker 也能替登入的使用者把訊息送進頻道。', 'zh-CN': '可选：设置 PUBLISH 后，Worker 也能替已登录的用户把消息发到频道。', ja: '任意：PUBLISH を設定すると、ログイン中のユーザーのメッセージも Worker がチャンネルに送ります。', ko: '선택: PUBLISH를 설정하면 로그인한 사용자의 메시지도 Worker가 채널로 보냅니다.', th: 'ไม่บังคับ: เมื่อตั้งค่า PUBLISH แล้ว Worker จะส่งข้อความของผู้ใช้ที่ล็อกอินเข้าช่องให้ด้วย', vi: 'Tùy chọn: khi đặt PUBLISH, Worker cũng gửi tin nhắn của người đã đăng nhập vào kênh.' },
  ],
};
