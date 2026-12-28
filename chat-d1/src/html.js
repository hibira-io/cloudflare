// Shared by the Hibira chat templates: the chat page's HTML. Its script and styles are static files (public/), so
// they load without using a Worker request. Which sites may show the page in
// a frame follows ALLOWED_ORIGINS.

export function chatPage(config) {
  const settings = {
    title: config.title,
    key: config.key,
    host: config.host,
  };
  const wsHost = config.host.replace(/^https?:\/\//, '');
  const scheme = config.host.startsWith('http://') ? 'ws' : 'wss';
  const ancestors = config.origins.includes('*') ? '*' : ["'self'", ...config.origins.filter((o) => /^https?:\/\/[^\s;,']+$/.test(o))].join(' ');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
<meta name="robots" content="noindex"><title>${esc(config.title)}</title>
<link rel="icon" href="https://hibira.io/portal/brand/favicon.svg">
<link rel="stylesheet" href="/chat.css">
</head><body style="--accent:${config.accent};--on-accent:${readable(config.accent)}">
<div id="chat"></div>
<script type="application/json" id="settings">${JSON.stringify(settings).replace(/</g, '\\u003c')}</script>
<script src="/vendor/pusher.min.js" defer></script>
<script src="/chat.js" type="module"></script>
</body></html>`;
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-cache',
      'x-robots-tag': 'noindex',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-content-type-options': 'nosniff',
      // Files upload straight to storage (https:), and pictures may come
      // from your login provider or a linked page.
      'content-security-policy': `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self' https: ${scheme}://${wsHost}; form-action 'none'; base-uri 'none'; frame-ancestors ${ancestors}`,
    },
  });
}

// Black or white text, whichever reads better on the accent color.
function readable(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? '#111110' : '#ffffff';
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
