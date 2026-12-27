// Shared by the Hibira Cloudflare templates: the page you see when you open
// the Worker's own address. It says whether the setup is complete and where
// to go next, in the visitor's language. It never shows a setting's value.
// Keep identical copies in every template folder; CI compares them.

const LANGS = ['en', 'zh-TW', 'zh-CN', 'ja', 'ko', 'th', 'vi'];
const README = { en: 'README.md', 'zh-TW': 'README.zh-TW.md', 'zh-CN': 'README.zh-CN.md', ja: 'README.ja.md', ko: 'README.ko.md', th: 'README.th.md', vi: 'README.vi.md' };

const NAMES = {
  'channel-auth': { en: 'Channel auth', 'zh-TW': '頻道驗證', 'zh-CN': '频道验证', ja: 'チャンネル認証', ko: '채널 인증', th: 'การยืนยันสิทธิ์ช่อง', vi: 'Xác thực kênh' },
  'ai-streaming': { en: 'AI streaming', 'zh-TW': 'AI 串流', 'zh-CN': 'AI 流式输出', ja: 'AI ストリーミング', ko: 'AI 스트리밍', th: 'AI สตรีมมิง', vi: 'Truyền phát AI' },
  'waiting-room': { en: 'Waiting room', 'zh-TW': '等候室', 'zh-CN': '等候室', ja: '待合室', ko: '대기실', th: 'ห้องรอคิว', vi: 'Phòng chờ' },
};

const T = {
  en: {
    ready: 'This Worker is running',
    notReady: 'Setup isn’t finished',
    leadReady: 'Your site or app calls the addresses below. Your visitors never see this page.',
    leadNotReady: 'Add the settings marked “Missing” in the Worker’s Settings → Variables and Secrets, then reload this page.',
    settings: 'Settings', endpoints: 'Addresses', set: 'Set', missing: 'Missing', optional: 'Not set (optional)',
    guide: 'Setup guide', console: 'Hibira console', by: 'A Hibira template for Cloudflare Workers',
  },
  'zh-TW': {
    ready: '這個 Worker 正在運作',
    notReady: '設定還沒完成',
    leadReady: '你的網站或 App 會呼叫下面的網址。訪客不會看到這一頁。',
    leadNotReady: '到 Worker 的「Settings → Variables and Secrets」補上標示「缺少」的設定，再重新整理這一頁。',
    settings: '設定', endpoints: '網址', set: '已設定', missing: '缺少', optional: '未設定（選填）',
    guide: '設定說明', console: 'Hibira 主控台', by: 'Hibira 的 Cloudflare Workers 範本',
  },
  'zh-CN': {
    ready: '这个 Worker 正在运行',
    notReady: '设置还没完成',
    leadReady: '你的网站或 App 会调用下面的地址。访客不会看到这一页。',
    leadNotReady: '到 Worker 的“Settings → Variables and Secrets”补上标为“缺少”的设置，再刷新这一页。',
    settings: '设置', endpoints: '地址', set: '已设置', missing: '缺少', optional: '未设置（可选）',
    guide: '设置说明', console: 'Hibira 控制台', by: 'Hibira 的 Cloudflare Workers 模板',
  },
  ja: {
    ready: 'この Worker は動作中です',
    notReady: '設定がまだ終わっていません',
    leadReady: 'サイトやアプリは下のアドレスを呼び出します。訪問者がこのページを見ることはありません。',
    leadNotReady: 'Worker の Settings → Variables and Secrets で「未設定」の項目を追加し、このページを再読み込みしてください。',
    settings: '設定', endpoints: 'アドレス', set: '設定済み', missing: '未設定', optional: '未設定（任意）',
    guide: 'セットアップガイド', console: 'Hibira コンソール', by: 'Cloudflare Workers 用の Hibira テンプレート',
  },
  ko: {
    ready: '이 Worker가 실행 중입니다',
    notReady: '설정이 아직 끝나지 않았습니다',
    leadReady: '사이트나 앱이 아래 주소를 호출합니다. 방문자는 이 페이지를 보지 않습니다.',
    leadNotReady: 'Worker의 Settings → Variables and Secrets에서 “없음”으로 표시된 설정을 추가한 뒤 이 페이지를 새로고침하세요.',
    settings: '설정', endpoints: '주소', set: '설정됨', missing: '없음', optional: '설정 안 함(선택)',
    guide: '설정 가이드', console: 'Hibira 콘솔', by: 'Cloudflare Workers용 Hibira 템플릿',
  },
  th: {
    ready: 'Worker นี้ทำงานอยู่',
    notReady: 'ยังตั้งค่าไม่ครบ',
    leadReady: 'เว็บไซต์หรือแอปของคุณจะเรียกที่อยู่ด้านล่าง ผู้เข้าชมจะไม่เห็นหน้านี้',
    leadNotReady: 'เพิ่มค่าที่ขึ้นว่า “ยังไม่มี” ใน Settings → Variables and Secrets ของ Worker แล้วโหลดหน้านี้ใหม่',
    settings: 'การตั้งค่า', endpoints: 'ที่อยู่', set: 'ตั้งแล้ว', missing: 'ยังไม่มี', optional: 'ไม่ได้ตั้ง (ไม่บังคับ)',
    guide: 'คู่มือการตั้งค่า', console: 'คอนโซล Hibira', by: 'เทมเพลต Hibira สำหรับ Cloudflare Workers',
  },
  vi: {
    ready: 'Worker này đang chạy',
    notReady: 'Chưa cài đặt xong',
    leadReady: 'Trang web hoặc ứng dụng của bạn gọi các địa chỉ bên dưới. Khách truy cập không bao giờ thấy trang này.',
    leadNotReady: 'Thêm các mục ghi “Thiếu” trong Settings → Variables and Secrets của Worker, rồi tải lại trang này.',
    settings: 'Cài đặt', endpoints: 'Địa chỉ', set: 'Đã đặt', missing: 'Thiếu', optional: 'Chưa đặt (không bắt buộc)',
    guide: 'Hướng dẫn cài đặt', console: 'Bảng điều khiển Hibira', by: 'Mẫu Hibira cho Cloudflare Workers',
  },
};

const MARK = '<svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="16" cy="16" r="2.6" fill="currentColor" stroke="none"/><path d="M16 22a6 6 0 0 1 0-12"/><path d="M16 26a10 10 0 0 1 0-20"/><path d="M16 30.2a14.2 14.2 0 0 1 0-28.4"/><path d="M19.86 11.4a6 6 0 0 1 0 9.2"/><path d="M22.43 8.34a10 10 0 0 1 0 15.32"/><path d="M25.13 5.12a14.2 14.2 0 0 1 0 21.76"/></svg>';

// settings: [{ name, set, required }]; endpoints: ['POST /pusher/auth', ...]
export function statusPage(request, { template, settings, endpoints = [], status }) {
  const lang = pickLang(request.headers.get('Accept-Language') || '');
  const t = T[lang];
  const ready = settings.every((s) => s.set || !s.required);
  const origin = new URL(request.url).origin;
  const name = NAMES[template]?.[lang] || template;
  const rows = settings.map((s) => {
    const state = s.set ? 'set' : s.required ? 'missing' : 'optional';
    return `<tr><td><code>${esc(s.name)}</code></td><td><span class="pill ${state}">${esc(t[state])}</span></td></tr>`;
  }).join('');
  const urls = endpoints.map((e) => {
    const [method, path] = e.split(' ');
    return `<li><span class="method">${esc(method)}</span><code>${esc(origin + path)}</code></li>`;
  }).join('');
  const guide = `https://github.com/hibira-io/cloudflare/blob/main/${template}/${README[lang]}`;
  const html = `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(name)} · Hibira</title>
<link rel="icon" href="https://hibira.io/portal/brand/favicon.svg">
<style>
:root{--page:#faf9f7;--surface:#fff;--ink:#111110;--muted:#6f6d66;--border:#e7e5e0;--accent:#e5484d;--accent-ink:#fff;--soft:#fdecec;--ok:#1f7a4d;--ok-soft:#e5f4ea}
@media (prefers-color-scheme:dark){:root{--page:#0f0f10;--surface:#1b1b1e;--ink:#f4f3f1;--muted:#9b9991;--border:#2b2b2f;--accent:#ff6369;--accent-ink:#1a0b0c;--soft:#33181a;--ok:#5fd396;--ok-soft:#14281d}}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--ink);font:16px/1.6 Inter,system-ui,-apple-system,'Segoe UI','Noto Sans TC','Noto Sans SC','Noto Sans JP','Noto Sans KR','Noto Sans Thai',sans-serif}
main{max-width:640px;margin:0 auto;padding:40px 16px 56px}
header{display:flex;align-items:center;gap:10px;color:var(--accent);margin-bottom:32px}
header b{color:var(--ink);font-size:1.15rem;letter-spacing:-.01em}header span{color:var(--muted);font-weight:500}
.card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:24px;margin-bottom:16px}
h1{font-size:1.5rem;line-height:1.25;margin:0 0 8px;display:flex;align-items:center;gap:10px}
.dot{width:10px;height:10px;border-radius:50%;background:var(--ok);flex:none}.dot.no{background:var(--accent)}
p{margin:0;color:var(--muted)}h2{font-size:.8rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 12px}
table{width:100%;border-collapse:collapse}td{padding:8px 0;border-top:1px solid var(--border)}tr:first-child td{border-top:0}td:last-child{text-align:right}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.82rem;overflow-wrap:anywhere}
.pill{font-size:.8rem;font-weight:600;padding:2px 10px;border-radius:999px;white-space:nowrap}
.pill.set{background:var(--ok-soft);color:var(--ok)}.pill.missing{background:var(--soft);color:var(--accent)}.pill.optional{color:var(--muted);border:1px solid var(--border)}
ul{list-style:none;margin:0;padding:0}li{display:flex;gap:10px;align-items:baseline;padding:6px 0}
.method{font-size:.75rem;font-weight:700;color:var(--accent);min-width:40px}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
a.btn{display:inline-block;text-decoration:none;font-weight:600;padding:10px 16px;border-radius:10px;border:1px solid var(--border);color:var(--ink);background:var(--surface)}
a.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
footer{margin-top:24px;font-size:.85rem;color:var(--muted)}footer a{color:inherit}
</style></head><body><main>
<header>${MARK}<b>Hibira</b><span>${esc(name)}</span></header>
<section class="card"><h1><i class="dot${ready ? '' : ' no'}"></i>${esc(ready ? t.ready : t.notReady)}</h1><p>${esc(ready ? t.leadReady : t.leadNotReady)}</p>
<div class="actions"><a class="btn primary" href="${guide}">${esc(t.guide)}</a><a class="btn" href="https://hibira.io/portal/waiting-rooms">${esc(t.console)}</a></div></section>
${urls ? `<section class="card"><h2>${esc(t.endpoints)}</h2><ul>${urls}</ul></section>` : ''}
<section class="card"><h2>${esc(t.settings)}</h2><table>${rows}</table></section>
<footer><a href="https://hibira.io">${esc(t.by)}</a></footer>
</main></body></html>`;
  return new Response(html, {
    status: status ?? (ready ? 200 : 500),
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
}

export function pickLang(header) {
  for (const part of header.split(',')) {
    const tag = part.split(';')[0].trim().toLowerCase();
    if (!tag) continue;
    if (tag.startsWith('zh')) return /tw|hk|mo|hant/.test(tag) ? 'zh-TW' : 'zh-CN';
    const base = tag.split('-')[0];
    const hit = LANGS.find((l) => l === base);
    if (hit) return hit;
  }
  return 'en';
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
