export default {
  title: {
    en: 'Architecture: a Durable Object calls the AI model and streams the answer to every tab over a Hibira channel',
    'zh-TW': '架構圖：Durable Object 呼叫 AI 模型，再透過 Hibira 頻道把回答串流到每個分頁',
    'zh-CN': '架构图：Durable Object 调用 AI 模型，再通过 Hibira 频道把回答流式传到每个标签页',
    ja: '構成図：Durable Object が AI モデルを呼び出し、Hibira チャンネルで回答をすべてのタブに届けます',
    ko: '구성도: Durable Object가 AI 모델을 호출하고 Hibira 채널로 모든 탭에 답변을 스트리밍합니다',
    th: 'แผนภาพสถาปัตยกรรม: Durable Object เรียกโมเดล AI แล้วสตรีมคำตอบไปทุกแท็บผ่านช่องของ Hibira',
    vi: 'Sơ đồ kiến trúc: Durable Object gọi mô hình AI và truyền câu trả lời đến mọi tab qua kênh Hibira',
  },
  height: 450,
  zones: [
    { kind: 'cloudflare', x: 350, y: 96, w: 250, h: 330, label: { en: 'Your Cloudflare account', 'zh-TW': '你的 Cloudflare 帳號', 'zh-CN': '你的 Cloudflare 账号', ja: 'あなたの Cloudflare アカウント', ko: '내 Cloudflare 계정', th: 'บัญชี Cloudflare ของคุณ', vi: 'Tài khoản Cloudflare của bạn' } },
    { kind: 'hibira', x: 696, y: 96, w: 240, h: 160, label: 'Hibira' },
  ],
  boxes: [
    { x: 24, y: 140, w: 220, h: 98, title: { en: 'Your page', 'zh-TW': '你的頁面', 'zh-CN': '你的页面', ja: 'あなたのページ', ko: '내 페이지', th: 'หน้าเว็บของคุณ', vi: 'Trang của bạn' }, sub: 'useChat() + @hibira-io/ai-sdk' },
    { x: 368, y: 140, w: 214, h: 98, title: 'Worker', sub: { en: 'Checks the login and who owns the chat', 'zh-TW': '檢查登入和聊天是誰的', 'zh-CN': '校验登录和聊天归属', ja: 'ログインとチャットの持ち主を確認', ko: '로그인과 채팅 주인을 확인', th: 'ตรวจการล็อกอินและเจ้าของแชต', vi: 'Kiểm tra đăng nhập và chủ cuộc chat' } },
    { x: 368, y: 310, w: 214, h: 98, title: 'Durable Object', sub: { en: 'One per chat: runs the model, keeps the conversation', 'zh-TW': '每個聊天一個：呼叫模型、保存對話', 'zh-CN': '每个聊天一个：调用模型、保存对话', ja: 'チャットごとに 1 つ：モデルを呼び、会話を保存', ko: '채팅마다 하나: 모델 호출, 대화 보관', th: 'แชตละหนึ่งตัว: เรียกโมเดลและเก็บบทสนทนา', vi: 'Mỗi cuộc chat một cái: gọi mô hình, lưu hội thoại' } },
    { x: 714, y: 140, w: 204, h: 98, title: { en: 'Private channel', 'zh-TW': '私人頻道', 'zh-CN': '私有频道', ja: 'プライベートチャンネル', ko: '비공개 채널', th: 'ช่องส่วนตัว', vi: 'Kênh riêng tư' }, sub: { en: 'With channel history', 'zh-TW': '搭配頻道歷史', 'zh-CN': '配合频道历史', ja: 'チャンネル履歴つき', ko: '채널 기록 포함', th: 'พร้อมประวัติของช่อง', vi: 'Kèm lịch sử kênh' } },
    { x: 696, y: 328, w: 240, h: 98, title: { en: 'AI model', 'zh-TW': 'AI 模型', 'zh-CN': 'AI 模型', ja: 'AI モデル', ko: 'AI 모델', th: 'โมเดล AI', vi: 'Mô hình AI' }, sub: { en: 'Workers AI, Anthropic or OpenAI-compatible', 'zh-TW': 'Workers AI、Anthropic 或 OpenAI 相容 API', 'zh-CN': 'Workers AI、Anthropic 或 OpenAI 兼容 API', ja: 'Workers AI、Anthropic、OpenAI 互換 API', ko: 'Workers AI, Anthropic, OpenAI 호환 API', th: 'Workers AI, Anthropic หรือ API ที่เข้ากันได้กับ OpenAI', vi: 'Workers AI, Anthropic hoặc API tương thích OpenAI' } },
  ],
  arrows: [
    { n: 1, points: [[244, 170], [368, 170]], badge: [297, 170] },
    { n: 2, points: [[475, 238], [475, 310]], badge: [475, 270] },
    { n: 3, points: [[582, 382], [696, 382]], both: true, badge: [648, 382] },
    { n: 4, points: [[582, 336], [648, 336], [648, 190], [714, 190]], badge: [648, 290] },
    { n: 5, points: [[816, 140], [816, 48], [134, 48], [134, 140]], badge: [475, 48] },
    { n: 6, points: [[368, 214], [244, 214]], badge: [297, 214] },
  ],
  steps: [
    { en: 'The page sends the question with the login token.', 'zh-TW': '頁面把問題和登入 token 一起送出。', 'zh-CN': '页面把问题和登录 token 一起发出。', ja: 'ページが質問をログイントークンと一緒に送ります。', ko: '페이지가 질문을 로그인 토큰과 함께 보냅니다.', th: 'หน้าเว็บส่งคำถามพร้อมโทเค็นล็อกอิน', vi: 'Trang gửi câu hỏi kèm token đăng nhập.' },
    { en: "The Worker checks both and hands the question to that chat's Durable Object.", 'zh-TW': 'Worker 檢查通過後，把問題交給這個聊天的 Durable Object。', 'zh-CN': 'Worker 校验通过后，把问题交给这个聊天的 Durable Object。', ja: 'Worker が確認し、そのチャットの Durable Object に質問を渡します。', ko: 'Worker가 확인한 뒤 해당 채팅의 Durable Object에 질문을 넘깁니다.', th: 'Worker ตรวจแล้วส่งต่อให้ Durable Object ของแชตนั้น', vi: 'Worker kiểm tra rồi chuyển câu hỏi cho Durable Object của cuộc chat đó.' },
    { en: 'The Durable Object calls the AI model you chose.', 'zh-TW': 'Durable Object 呼叫你選的 AI 模型。', 'zh-CN': 'Durable Object 调用你选择的 AI 模型。', ja: 'Durable Object が、選んだ AI モデルを呼び出します。', ko: 'Durable Object가 선택한 AI 모델을 호출합니다.', th: 'Durable Object เรียกโมเดล AI ที่คุณเลือก', vi: 'Durable Object gọi mô hình AI bạn đã chọn.' },
    { en: 'It publishes the answer to the chat\'s channel while it is being written.', 'zh-TW': '回答一邊產生，一邊發到這個聊天的頻道。', 'zh-CN': '回答一边生成，一边发布到这个聊天的频道。', ja: '回答を書きながら、チャットのチャンネルに送ります。', ko: '답변을 쓰는 대로 채팅의 채널에 보냅니다.', th: 'ส่งคำตอบไปที่ช่องของแชตทันทีระหว่างที่กำลังเขียน', vi: 'Câu trả lời được gửi vào kênh của cuộc chat ngay trong lúc viết.' },
    { en: 'Every open tab and device shows it live. Close the tab and the answer still finishes.', 'zh-TW': '每個開著的分頁和裝置都即時看到。分頁關掉，回答也會寫完。', 'zh-CN': '每个打开的标签页和设备都能实时看到。关掉标签页，回答也会写完。', ja: '開いているすべてのタブと端末にすぐ表示されます。タブを閉じても回答は最後まで続きます。', ko: '열려 있는 모든 탭과 기기에 실시간으로 보입니다. 탭을 닫아도 답변은 끝까지 작성됩니다.', th: 'ทุกแท็บและอุปกรณ์ที่เปิดอยู่เห็นสด ๆ ปิดแท็บแล้วคำตอบก็ยังเขียนจนจบ', vi: 'Mọi tab và thiết bị đang mở đều thấy trực tiếp. Đóng tab thì câu trả lời vẫn viết xong.' },
    { en: 'The finished conversation is kept, and the page can load it back.', 'zh-TW': '寫完的對話會保存下來，頁面隨時可以載回來。', 'zh-CN': '完成的对话会保存下来，页面随时可以加载回来。', ja: '終わった会話は保存され、ページから読み込めます。', ko: '끝난 대화는 보관되며 페이지에서 다시 불러올 수 있습니다.', th: 'บทสนทนาที่เสร็จแล้วจะถูกเก็บไว้ และหน้าเว็บโหลดกลับมาได้', vi: 'Cuộc hội thoại đã xong được lưu lại và trang có thể tải lại.' },
  ],
};
