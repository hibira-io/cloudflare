// Draws every template's architecture diagram, one SVG per language, into
// <template>/docs/architecture[.<lang>].svg.
//
//   node diagrams/build.mjs            all templates
//   node diagrams/build.mjs <template> one template
//
// A diagram is a spec in diagrams/<template>.mjs: boxes, the zones around
// them (whose account they run in), numbered arrows, and the numbered steps
// under the picture. Only words are translated; the layout is shared. The
// colors follow the reader's light or dark mode.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';

export const LANGS = ['en', 'zh-TW', 'zh-CN', 'ja', 'ko', 'th', 'vi'];
const WIDTH = 960;
const FONT = 'system-ui,-apple-system,"Segoe UI","Noto Sans","PingFang TC","Microsoft JhengHei","Hiragino Sans","Apple SD Gothic Neo","Noto Sans Thai",sans-serif';

const here = new URL('.', import.meta.url);
const only = process.argv[2];
const names = readdirSync(here).filter((f) => f.endsWith('.mjs') && f !== 'build.mjs').map((f) => f.slice(0, -4));
if (only && !names.includes(only)) throw new Error(`no diagrams/${only}.mjs`);

for (const name of only ? [only] : names) {
  const { default: spec } = await import(new URL(`${name}.mjs`, here));
  const out = new URL(`../${name}/docs/`, here);
  mkdirSync(out, { recursive: true });
  for (const lang of LANGS) {
    writeFileSync(new URL(lang === 'en' ? 'architecture.svg' : `architecture.${lang}.svg`, out), draw(spec, lang));
  }
}

function draw(spec, lang) {
  // A plain string is the same in every language; otherwise all 7 are needed.
  const t = (words) => {
    if (typeof words === 'string') return words;
    if (!words[lang]) throw new Error(`missing ${lang}: ${words.en}`);
    return words[lang];
  };
  const parts = [];
  for (const z of spec.zones) {
    parts.push(`<rect class="zone ${z.kind}" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="16"/>`);
    parts.push(textLines([t(z.label)], z.x + 18, z.y + 27, 'zl ' + z.kind, 15));
  }
  for (const b of spec.boxes) parts.push(box(b, t, lang));
  for (const a of spec.arrows) parts.push(arrow(a));
  for (const a of spec.arrows) {
    const [x, y] = a.badge;
    parts.push(`<circle class="badge" cx="${x}" cy="${y}" r="13"/><text class="bn" x="${x}" y="${y + 5}" text-anchor="middle">${a.n}</text>`);
  }

  // Steps in two columns, read down the left one first.
  const half = Math.ceil(spec.steps.length / 2);
  let bottom = 0;
  [spec.steps.slice(0, half), spec.steps.slice(half)].forEach((column, c) => {
    let y = spec.height + 34;
    const x = 24 + c * 464;
    column.forEach((step, i) => {
      const lines = wrap(t(step), 400, 15, lang);
      parts.push(`<circle class="badge" cx="${x + 13}" cy="${y - 5}" r="13"/><text class="bn" x="${x + 13}" y="${y}" text-anchor="middle">${c * half + i + 1}</text>`);
      parts.push(textLines(lines, x + 38, y, 'st', 22));
      y += lines.length * 22 + 14;
    });
    bottom = Math.max(bottom, y);
  });
  const height = bottom - 4;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" role="img" lang="${lang}" aria-labelledby="t">
<title id="t">${esc(t(spec.title))}</title>
<style>
text{font-family:${FONT};fill:#151514}
.bg{fill:#faf9f7;stroke:#e2e0db}.zone{fill:#f1efeb;stroke:#cfccc4;stroke-dasharray:5 5}
.zone.cloudflare{fill:#fff3e8;stroke:#f0a868}.zone.hibira{fill:#fdeeee;stroke:#ee9fa2}
.zl{font-size:14px;font-weight:600;fill:#6f6d66}.zl.cloudflare{fill:#a34f06}.zl.hibira{fill:#c0353a}
.box{fill:#fff;stroke:#cfccc4}.bt{font-size:17px;font-weight:650}.bs{font-size:14px;fill:#6f6d66}
.line{fill:none;stroke:#57554f;stroke-width:2}.dash{stroke-dasharray:6 5}.head{fill:#57554f}
.badge{fill:#d13438}.bn{font-size:14px;font-weight:700;fill:#fff}.st{font-size:15px}
@media (prefers-color-scheme:dark){text{fill:#f3f2ef}
.bg{fill:#151517;stroke:#313135}.zone{fill:#1d1d20;stroke:#4a4a50}
.zone.cloudflare{fill:#2a1e14;stroke:#8a5526}.zone.hibira{fill:#2b1719;stroke:#8c3a3f}
.zl{fill:#a9a79f}.zl.cloudflare{fill:#f6b27a}.zl.hibira{fill:#ff9194}
.box{fill:#26262a;stroke:#4a4a50}.bs{fill:#a9a79f}.line{stroke:#b5b3ab}.head{fill:#b5b3ab}.bn{fill:#fff}}
</style>
<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0 10 5 0 10z"/></marker></defs>
<rect class="bg" x=".5" y=".5" width="${WIDTH - 1}" height="${height - 1}" rx="18"/>
${parts.join('\n')}
</svg>
`;
}

function box(b, t, lang) {
  const title = wrap(t(b.title), b.w - 24, 17, lang);
  const sub = b.sub ? wrap(t(b.sub), b.w - 24, 14, lang) : [];
  const tall = title.length * 22 + (sub.length ? 4 + sub.length * 19 : 0);
  if (tall > b.h - 12) throw new Error(`${lang}: "${title.join(' ')}" does not fit its box`);
  const top = b.y + (b.h - tall) / 2;
  const cx = b.x + b.w / 2;
  return `<rect class="box" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="12"/>`
    + textLines(title, cx, top + 17, 'bt', 22, 'middle')
    + textLines(sub, cx, top + title.length * 22 + 18, 'bs', 19, 'middle');
}

// Points joined by straight lines with rounded corners.
function arrow({ points, dashed, both }) {
  let d = `M${points[0].join(' ')}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [p, c, n] = [points[i - 1], points[i], points[i + 1]];
    d += `L${toward(c, p, 12).join(' ')}Q${c.join(' ')} ${toward(c, n, 12).join(' ')}`;
  }
  d += `L${points.at(-1).join(' ')}`;
  return `<path class="line${dashed ? ' dash' : ''}" d="${d}" marker-end="url(#a)"${both ? ' marker-start="url(#a)"' : ''}/>`;
}

function toward([x, y], [tx, ty], by) {
  const len = Math.hypot(tx - x, ty - y);
  return [x + ((tx - x) / len) * by, y + ((ty - y) / len) * by];
}

function textLines(lines, x, y, cls, step, anchor) {
  const at = anchor ? ` text-anchor="${anchor}"` : '';
  return lines.map((l, i) => `<text class="${cls}" x="${x}" y="${y + i * step}"${at}>${esc(l)}</text>`).join('');
}

// Breaks at spaces, or between words in Chinese, Japanese and Thai (Intl),
// never before closing punctuation or after an opening one.
function wrap(words, max, size, lang) {
  const units = [];
  const spaced = !['zh-TW', 'zh-CN', 'ja', 'th'].includes(lang);
  const segments = spaced
    ? words.match(/\S+\s*/g)
    : Array.from(new Intl.Segmenter(lang, { granularity: 'word' }).segment(words), (s) => s.segment);
  for (const segment of segments) {
    const prev = units.at(-1);
    const glued = prev !== undefined && !/\s$/.test(prev)
      && (/^[\p{Pe}\p{Pf}\p{Po}\p{Pd}\p{M}\s]/u.test(segment) || /[\p{Ps}\p{Pi}/\-_.@]$/u.test(prev));
    if (glued) units[units.length - 1] += segment;
    else units.push(segment);
  }
  const lines = [''];
  for (const u of units) {
    if (lines.at(-1) && measure((lines.at(-1) + u).trimEnd(), size) > max) lines.push('');
    lines[lines.length - 1] += u;
  }
  return lines.map((l) => l.trim());
}

function measure(s, size) {
  let em = 0;
  for (const ch of s) {
    if (/\p{M}/u.test(ch)) continue;
    if (/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch)) em += 1;
    else if (/[A-Zmw@]/.test(ch)) em += 0.72;
    else if (/[ iljt.,:;'|/()]/.test(ch)) em += 0.33;
    else em += 0.58;
  }
  return em * size;
}

function esc(s) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
