// Puts the chat on your site:
//
//   <script src="https://YOUR-WORKER/embed.js" async></script>
//
// By default a round button opens the chat in a corner. Attributes:
//   data-target="#chat"   show the chat inside this element instead
//   data-room="help"      open this room (from ROOMS or PAGE_ROOMS)
//   data-position="left"  put the button on the left
//   data-theme="light"    light or dark; without it, the visitor's own choice
//   data-lang="ja"        en, zh-TW, zh-CN, ja, ko, th or vi
//   data-color="#0a7"     the button's color
//
// To chat as the person signed in to your site, define this before the
// script; return their login token, or nothing when nobody is signed in:
//
//   window.hibiraChat = { getToken: () => clerk.session?.getToken(), signIn: () => location.assign('/login') };
//
// hibiraChat.open(), .close() and .refresh() (after a sign-in or sign-out)
// are added to that object.

(() => {
  const script = document.currentScript;
  const origin = new URL(script.src).origin;
  const { target, room, position, theme, lang, color } = script.dataset;
  const site = (window.hibiraChat = window.hibiraChat || {});
  const LABELS = { en: 'Open chat', 'zh-TW': '開啟聊天', 'zh-CN': '打开聊天', ja: 'チャットを開く', ko: '채팅 열기', th: 'เปิดแชต', vi: 'Mở chat' };
  let frame;

  const makeFrame = (kind) => {
    const url = new URL('/', origin);
    url.searchParams.set('embed', kind);
    for (const [k, v] of Object.entries({ room, theme, lang })) if (v) url.searchParams.set(k, v);
    const el = document.createElement('iframe');
    el.src = url;
    el.title = 'Chat';
    el.allow = 'clipboard-write';
    el.style.cssText = 'border:0;width:100%;height:100%;display:block;color-scheme:normal';
    return el;
  };
  const tell = (type, data) => frame?.contentWindow?.postMessage({ hibiraChat: type, ...data }, origin);
  const sendToken = async () => {
    let token = '';
    try {
      token = (await site.getToken?.()) || '';
    } catch { /* a guest, then */ }
    tell('token', { token });
  };

  site.open = () => {};
  site.close = () => {};
  site.refresh = sendToken;
  let newMessage = () => {};
  window.addEventListener('message', (e) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== origin) return;
    const type = e.data?.hibiraChat;
    if (type === 'ready') tell('hello', { signIn: Boolean(site.signIn) });
    else if (type === 'token?') sendToken();
    else if (type === 'signin') site.signIn?.();
    else if (type === 'close') site.close();
    else if (type === 'message') newMessage();
  });

  const inline = () => {
    const place = document.querySelector(target);
    if (!place) {
      console.warn(`Hibira chat: no element matches ${target}`);
      return;
    }
    if (!place.clientHeight) place.style.height = '600px';
    frame = makeFrame('inline');
    place.append(frame);
  };

  const bubble = () => {
    const side = position === 'left' ? 'left' : 'right';
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host{all:initial}
      button{position:fixed;${side}:20px;bottom:20px;z-index:2147483000;width:56px;height:56px;border:0;border-radius:50%;cursor:pointer;color:#fff;background:${/^#[0-9a-f]{3,8}$/i.test(color || '') ? color : '#3e63dd'};box-shadow:0 6px 20px rgb(0 0 0/.22);display:grid;place-items:center;transition:transform .15s}
      button:hover{transform:scale(1.05)}
      button:focus-visible{outline:3px solid #fff;box-shadow:0 0 0 5px #111}
      button.new::after{content:"";position:absolute;top:2px;${side}:2px;width:12px;height:12px;border-radius:50%;background:#e5484d;border:2px solid #fff}
      svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
      section{position:fixed;${side}:20px;bottom:88px;z-index:2147483000;width:min(400px,calc(100vw - 40px));height:min(640px,calc(100dvh - 108px));border-radius:16px;overflow:hidden;box-shadow:0 12px 48px rgb(0 0 0/.28);background:#fff}
      section[hidden]{display:none}
      @media (max-width:480px){section{inset:0;width:100%;height:100dvh;border-radius:0}section:not([hidden])~button{display:none}}
      @media (prefers-reduced-motion:reduce){button{transition:none}}`;
    const panel = document.createElement('section');
    panel.hidden = true;
    const button = document.createElement('button');
    button.type = 'button';
    const wanted = lang || navigator.language || 'en';
    const label = LABELS[wanted] || LABELS[/^zh/i.test(wanted) ? (/tw|hk|mo|hant/i.test(wanted) ? 'zh-TW' : 'zh-CN') : wanted.split('-')[0]] || LABELS.en;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-expanded', 'false');
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 20l1.7-4.6A7.5 7.5 0 1 1 20 11.5z"/></svg>';
    // The chat loads on the first click, so it costs your page nothing before.
    site.open = () => {
      if (!frame) {
        frame = makeFrame('bubble');
        panel.append(frame);
      }
      panel.hidden = false;
      button.classList.remove('new');
      button.setAttribute('aria-expanded', 'true');
    };
    site.close = () => {
      panel.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      button.focus();
    };
    newMessage = () => panel.hidden && button.classList.add('new');
    button.addEventListener('click', () => (panel.hidden ? site.open() : site.close()));
    shadow.append(style, panel, button);
    document.body.append(host);
  };

  const begin = target ? inline : bubble;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin);
  else begin();
})();
