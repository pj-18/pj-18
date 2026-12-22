// Every card on the profile: plain data in, one self-contained SVG string out.
// GitHub shows these through <img>, so: no scripts and no external files. The fonts travel inside each card.
// The un-animated state is always the finished picture; animations only play *towards* it.

import { readFileSync } from 'node:fs';

// The portfolio's typefaces, cut down to basic Latin (licences: fonts/OFL.txt).
const font = (file) => readFileSync(new URL(`fonts/${file}`, import.meta.url));
const face = (family, file, weight) =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${font(file).toString('base64')}) format('woff2')}`;
const ARCHIVO = face('Archivo', 'archivo.woff2', '400 900');
const ARCHIVO_600 = face('Archivo', 'archivo-600.woff2', '600');
const CONDENSED = face('Archivo Condensed', 'archivo-condensed.woff2', '850');
const SERIF = face('Instrument Serif', 'instrument-serif-italic.woff2', '400').replace('{', '{font-style:italic;');
const MONO = face('JetBrains Mono', 'jetbrains-mono.woff2', '100 800'); // variable
/** Letter widths of the semibold cut, in thousandths of the font size. */
const METRICS = JSON.parse(font('archivo-600.json'));

/** Only the fonts a card's text really uses, to keep the files small. */
function facesFor(body, archivo) {
  const used = new Set();
  for (const [tag] of body.matchAll(/<text[^>]*>/g)) {
    if (tag.includes('class="m"')) used.add(MONO);
    else if (tag.includes('class="s"')) used.add(SERIF);
    else if (/class="[^"]*\bc\b/.test(tag)) used.add(CONDENSED);
    else used.add(archivo);
  }
  return [...used].join('\n');
}

const C = {
  ink: '#0d0c0a', panel: '#16140f', hole: '#2a2620', line: '#3a352c',
  paper: '#f3ead8', dim: '#d6ccb6', muted: '#a89f8b',
  amber: '#ffb627', red: '#ff5a3c', green: '#5fdc8f', violet: '#a78bfa', blue: '#8fb8e8',
  buttonInk: '#1b191c',
};
const F = {
  condensed: "'Archivo Condensed','Arial Narrow','Roboto Condensed',Arial,sans-serif",
  display: "'Archivo','Arial Narrow','Roboto Condensed','Helvetica Neue',Arial,sans-serif",
  serif: "'Instrument Serif','Iowan Old Style',Georgia,'Times New Roman',serif",
  mono: "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,'DejaVu Sans Mono',monospace",
};
/** One hue, dark to light: nothing, 1-2, 3-4, 5-9, 10+. */
const HEAT = ['#2a2620', '#5f4414', '#976915', '#d0921b', '#ffb627'];
/** Checked for colour-blind separation on the dark panel. A language keeps its colour whatever its rank. */
const LANG = { TypeScript: '#3f7fe6', Astro: '#e5533a', CSS: '#8f6fe8', JavaScript: '#c98a10', Python: '#2fa565' };
const OTHER = '#7d7566';

export const esc = (value) =>
  String(value ?? '')
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const n1 = (x) => Math.round(x * 10) / 10;
const number = (x) => Number(x).toLocaleString('en-US');
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Greedy word wrap by character count. The last allowed line ends in … if text is left over. */
export function wrap(text, max, lines = 3) {
  const out = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    if (line && `${line} ${word}`.length > max) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  if (out.length <= lines) return out;
  const kept = out.slice(0, lines);
  kept[lines - 1] = `${kept[lines - 1].slice(0, max - 1)}…`;
  return kept;
}

function svg({ w, h, label, css = '', defs = '', body, radius = 14, bg = C.panel, archivo = ARCHIVO }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>
${facesFor(body, archivo)}
text{font-family:${F.display}}
.c{font-family:${F.condensed};font-weight:850}
.m{font-family:${F.mono}}
.s{font-family:${F.serif};font-style:italic}
${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<defs><clipPath id="card"><rect width="${w}" height="${h}" rx="${radius}"/></clipPath>${defs}</defs>
<g clip-path="url(#card)"><rect width="${w}" height="${h}" fill="${bg}"/>
${body}
</g>
</svg>
`;
}

const t = (x, y, size, fill, text, extra = '') =>
  `<text x="${n1(x)}" y="${n1(y)}" font-size="${size}" fill="${fill}" ${extra}>${esc(text)}</text>`;
const mono = (x, y, size, fill, text, extra = '') => t(x, y, size, fill, text, `class="m" ${extra}`);
/** The heavy condensed cut, always at its natural width: stretching it to fit is what makes it ugly. */
const poster = (x, y, size, fill, text, extra = '') => t(x, y, size, fill, text, `class="c" ${extra}`);

const FILM_CSS = `@keyframes film{to{transform:translateX(-24px)}}.film{animation:film 1.6s linear infinite}`;
const film = (w, y) =>
  `<rect y="${y}" width="${w}" height="22" fill="${C.ink}"/><g class="film">${range(Math.ceil(w / 24) + 2)
    .map((i) => `<rect x="${i * 24 + 6}" y="${y + 6}" width="13" height="10" rx="2.5" fill="${C.hole}"/>`)
    .join('')}</g>`;

/* ---------- title card ---------- */

export function titleCard(config, { narrow = false } = {}) {
  const w = narrow ? 400 : 808;
  const h = narrow ? 340 : 300;
  const name = config.name.toUpperCase();
  const nick = `(${config.nickname})`;
  const mid = 'text-anchor="middle"';
  const cx = w / 2;
  const cy = h / 2;
  // Set like the name on the portfolio's hero: JetBrains Mono 600, capitals, widely spaced.
  // One line, or two on phones, at the largest size that leaves a margin. Every letter is 0.6em wide.
  const [first, ...rest] = name.split(' ');
  const lines = narrow && rest.length ? [first, `${rest.join(' ')} `] : [`${name} `];
  const longest = Math.max(...lines.map((line, i) => line.length + (i === lines.length - 1 ? nick.length : 0)));
  const tracking = 0.16;
  const size = n1(Math.min(60, (w - (narrow ? 56 : 88)) / (longest * (0.6 + tracking) - tracking)));
  const title = lines
    .map((line, i) => {
      const last = i === lines.length - 1;
      const y = narrow ? 196 - (lines.length - 1 - i) * 58 : 148;
      // the space after the final letter counts towards the width, so shift by half of it to stay centred
      const x = n1(cx + (size * tracking) / 2);
      return `<text class="m" x="${x}" y="${y}" font-size="${size}" font-weight="600" letter-spacing="${n1(size * tracking)}" fill="${C.paper}" ${mid}>${esc(line)}${last ? `<tspan fill="${C.amber}">${esc(nick)}</tspan>` : ''}</text>`;
    })
    .join('');
  const credits = narrow
    ? t(cx, 241, 23, C.dim, `${config.role}, ${config.tagline.toLowerCase()}`, `class="s" ${mid}`) +
      mono(cx, 274, 11.5, C.muted, config.motto, mid)
    : t(cx, 199, 30, C.dim, `${config.role}, ${config.tagline.toLowerCase()}`, `class="s" ${mid}`) +
      mono(cx, 233, 13, C.muted, config.motto, mid);
  const count = [3, 2, 1]
    .map((d, i) => `<text class="c d d${i}" x="${cx}" y="${cy + 41}" font-size="120" fill="${C.paper}" ${mid}>${d}</text>`)
    .join('');
  return svg({
    w, h, bg: C.ink,
    label: `A feature presentation: ${config.name} (${config.nickname}), ${config.role}`,
    defs: `<radialGradient id="beam" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#5a3f12" stop-opacity=".75"/><stop offset=".55" stop-color="#2a1d0c" stop-opacity=".5"/><stop offset="1" stop-color="${C.ink}" stop-opacity="0"/></radialGradient>`,
    css: `${FILM_CSS}
@keyframes flicker{0%,100%{opacity:1}22%{opacity:.86}25%{opacity:.97}61%{opacity:.9}64%{opacity:1}}
.beam{animation:flicker 4.5s ease-in-out infinite}
@keyframes scratch{0%,100%{transform:translateX(0)}35%{transform:translateX(${n1(w * 0.5)}px)}70%{transform:translateX(${n1(w * 0.2)}px)}}
.scratch{animation:scratch 11s steps(9) infinite}
.d,.leader{opacity:0}
.leader{animation:leader 2.1s linear}
@keyframes leader{0%,94%{opacity:1}100%{opacity:0}}
.d{animation:digit .7s linear}.d1{animation-delay:.7s}.d2{animation-delay:1.4s}
@keyframes digit{0%,96%{opacity:1}100%{opacity:0}}
.hand{animation:hand .7s linear 3;transform-origin:${cx}px ${cy}px}
@keyframes hand{to{transform:rotate(360deg)}}
.show{animation:show .9s ease-out 2s backwards}
@keyframes show{from{opacity:0}}`,
    body: `<rect class="beam" width="${w}" height="${h}" fill="url(#beam)"/>
<rect class="scratch" x="${n1(w * 0.18)}" width="1" height="${h}" fill="${C.paper}" opacity=".07"/>
<g class="show">${mono(cx, 84, narrow ? 12 : 13, C.amber, 'A FEATURE PRESENTATION', `${mid} letter-spacing="3"`)}
${title}
${credits}</g>
<g class="leader"><path d="M0 ${cy}H${w}M${cx} 0V${h}" stroke="${C.line}" stroke-width="1.5"/>
<circle cx="${cx}" cy="${cy}" r="92" fill="none" stroke="${C.dim}" stroke-width="2.5"/><circle cx="${cx}" cy="${cy}" r="78" fill="none" stroke="${C.dim}" stroke-width="1.5"/>
<path class="hand" d="M${cx} ${cy}V${cy - 92}" stroke="${C.amber}" stroke-width="3"/></g>
${count}
${film(w, 0)}${film(w, h - 22)}`,
  });
}

/* ---------- link buttons ---------- */

// The same marks and colours as the contact pills on the portfolio (src/lib/brands.ts and Logo.astro there).
// Brand paths come from Simple Icons (CC0).
const LOGOS = {
  portfolio: {
    w: 56, h: 36,
    body: '<path fill="#ff4d8d" d="M4 2H52a2 2 0 0 1 2 2V14a4 4 0 0 0 0 8V32a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V22a4 4 0 0 0 0-8V4a2 2 0 0 1 2-2Z"/><g fill="none" stroke="#0d0c0a" stroke-width="4.4"><path d="M11 28.3V7.6M9 9.8H15.5a5.2 5.2 0 0 1 0 10.4H11"/><path d="M29.5 9.8H36V21.5a4.4 4.4 0 0 1-8.8 0V20"/></g><path stroke="#0d0c0a" stroke-width="1.4" stroke-dasharray="2.4 2.2" d="M41 4.6V31.4"/><path fill="#0d0c0a" d="M45.2 13.6 51.4 18l-6.2 4.4Z"/>',
  },
  linkedin: {
    w: 24, h: 24,
    body: '<path fill="#0A66C2" d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>',
  },
  letterboxd: {
    w: 24, h: 24,
    defs: '<linearGradient id="lb" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="0"><stop offset="33.3%" stop-color="#FF8000"/><stop offset="33.3%" stop-color="#00E054"/><stop offset="66.6%" stop-color="#00E054"/><stop offset="66.6%" stop-color="#40BCF4"/></linearGradient>',
    body: '<path fill="url(#lb)" d="M8.224 14.352a4.447 4.447 0 0 1-3.775 2.092C1.992 16.444 0 14.454 0 12s1.992-4.444 4.45-4.444c1.592 0 2.988.836 3.774 2.092-.427.682-.673 1.488-.673 2.352s.246 1.67.673 2.352zM15.101 12c0-.864.247-1.67.674-2.352-.786-1.256-2.183-2.092-3.775-2.092s-2.989.836-3.775 2.092c.427.682.674 1.488.674 2.352s-.247 1.67-.674 2.352c.786 1.256 2.183 2.092 3.775 2.092s2.989-.836 3.775-2.092A4.42 4.42 0 0 1 15.1 12zm4.45-4.444a4.447 4.447 0 0 0-3.775 2.092c.427.682.673 1.488.673 2.352s-.246 1.67-.673 2.352a4.447 4.447 0 0 0 3.775 2.092C22.008 16.444 24 14.454 24 12s-1.992-4.444-4.45-4.444z"/>',
  },
  instagram: {
    w: 24, h: 24,
    defs: '<linearGradient id="ig" gradientUnits="userSpaceOnUse" x1="2" y1="24" x2="22" y2="0"><stop offset="0" stop-color="#FEDA75"/><stop offset=".25" stop-color="#FA7E1E"/><stop offset=".5" stop-color="#D62976"/><stop offset=".75" stop-color="#962FBF"/><stop offset="1" stop-color="#4F5BD5"/></linearGradient>',
    body: '<path fill="url(#ig)" d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/>',
  },
};

export function linkButton(link) {
  const w = 144;
  const h = 44;
  const size = 15.5;
  const gap = 9;
  const logo = LOGOS[link.id];
  const scale = logo ? 22 / Math.max(logo.h, 24) : 0;
  const logoW = logo ? logo.w * scale : 0;
  const textW = ([...link.label].reduce((sum, c) => sum + (METRICS.widths[c] ?? 600), 0) * size) / 1000;
  // logo + gap + label are centred as one group, and capitals sit on the middle line
  const x = (w - logoW - (logo ? gap : 0) - textW) / 2;
  const baseline = h / 2 + (METRICS.capHeight * size) / 2000;
  return svg({
    w, h, radius: h / 2, bg: C.paper, archivo: ARCHIVO_600, label: link.label, defs: logo?.defs,
    body: `${logo ? `<g transform="translate(${n1(x)} ${n1(h / 2 - (logo.h * scale) / 2)}) scale(${scale.toFixed(4)})">${logo.body}</g>` : ''}
${t(x + logoW + (logo ? gap : 0), baseline, size, C.buttonInk, link.label, `font-weight="600" textLength="${n1(textW)}" lengthAdjust="spacingAndGlyphs"`)}`,
  });
}

/* ---------- admit-one ticket ---------- */

// A dark pass with a soft blue tear-off stub: moonlight to the title card's warm lamp. The notches and the perforation are real holes, so the page shows through.
export function ticketCard(config, stats, { narrow = false } = {}) {
  const w = narrow ? 400 : 808;
  const h = narrow ? 372 : 200;
  const tear = narrow ? 284 : 624; // where the stub starts: down the card on phones, across it otherwise
  const pad = narrow ? 24 : 32;
  const items = [
    [number(stats.contributions), 'contributions', 'in the last year'],
    [number(stats.pullRequests), 'pull requests', 'opened'],
    [number(stats.repos), 'original repos', 'public, no forks'],
    [String(stats.since), 'first credit', 'joined GitHub'],
  ];
  const size = n1(Math.min(60, 270 / Math.max(...items.map(([value]) => value.length))));
  const colW = narrow ? 188 : 143;
  const figures = items
    .map(([value, label, note], i) => {
      const x = pad + (narrow ? i % 2 : i) * colW;
      const y = narrow ? 106 + Math.floor(i / 2) * 112 : 122;
      return `<g class="in" style="animation-delay:${n1(0.12 * i)}s">${poster(x, y, size, i ? C.paper : C.blue, value)}${mono(x, y + 26, 12.5, C.paper, label, 'font-weight="600"')}${mono(x, y + 44, 11, C.muted, note)}</g>`;
    })
    .join('\n');
  const rules = narrow ? `M${pad} 164H${w - pad}M194 68V150M194 180V262` : `M157 80V166M300 80V166M443 80V166`;
  const updated = `Updated ${stats.printed}`;
  const headY = narrow ? 42 : 44;
  const head = `${mono(pad, headY, 12, C.blue, narrow ? `THE ${config.nickname} SHOW` : `THE ${config.nickname} SHOW, LIVE FROM GITHUB`, 'font-weight="600" letter-spacing="1.2"')}
${mono((narrow ? w : tear) - pad, headY, 11, C.muted, updated, 'text-anchor="end"')}<circle class="live" cx="${n1((narrow ? w : tear) - pad - updated.length * 6.6 - 11)}" cy="${headY - 4}" r="3.5" fill="${C.green}"/>`;

  const bars = (x, y, height, total) => {
    let at = x;
    let out = '';
    for (let i = 0; at < x + total; i++) {
      const thick = [2, 1, 3, 1, 2, 4, 1, 2][(i * 5 + config.login.length) % 8];
      if (at + thick > x + total) break;
      out += `<rect x="${at}" y="${y}" width="${thick}" height="${height}" fill="${C.ink}"/>`;
      at += thick + [2, 3, 2, 1][i % 4];
    }
    return out;
  };
  // the whole card links to the repositories, so the stub says "go"
  const go = (x, y) =>
    `<circle cx="${x}" cy="${y}" r="17" fill="${C.ink}"/><path class="go" d="M${x - 7} ${y}h12m-5-5l5 5-5 5" fill="none" stroke="${C.blue}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  const stub = narrow
    ? `<rect y="${tear}" width="${w}" height="${h - tear}" fill="${C.blue}"/>${poster(pad, 346, 48, C.ink, 'ADMIT ONE')}${bars(236, 313, 33, 92)}${go(359, 329.5)}`
    : `<rect x="${tear}" width="${w - tear}" height="${h}" fill="${C.blue}"/>${poster(650, 74, 56, C.ink, 'ADMIT')}${poster(650, 121, 56, C.ink, 'ONE')}${go(767, 102)}${bars(650, 138, 28, 135)}`;

  const along = narrow ? w : h;
  const dots = Math.floor((along - 48) / 12);
  const holes = [[0, 11], [along, 11], ...range(dots).map((i) => [n1(along / 2 + (i - (dots - 1) / 2) * 12), 2])]
    .map(([at, r]) => `<circle cx="${narrow ? at : tear}" cy="${narrow ? tear : at}" r="${r}"/>`)
    .join('');
  return svg({
    w, h, bg: 'none', radius: 18,
    label: `Admit one. ${number(stats.contributions)} contributions in the last year, ${number(stats.pullRequests)} pull requests, ${number(stats.repos)} original public repos, on GitHub since ${stats.since}`,
    defs: `<mask id="punch"><rect width="${w}" height="${h}" fill="#fff"/><g fill="#000">${holes}</g></mask>
<radialGradient id="glow" cx="0" cy="0" r="1"><stop offset="0" stop-color="#1d3650" stop-opacity=".55"/><stop offset="1" stop-color="#1d3650" stop-opacity="0"/></radialGradient>
<linearGradient id="sh"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
    css: `@keyframes in{from{opacity:0;transform:translateY(10px)}}.in{animation:in .7s ease-out backwards}
@keyframes live{50%{opacity:.3}}.live{animation:live 2s ease-in-out infinite}
@keyframes nudge{50%{transform:translateX(3px)}}.go{animation:nudge 1.8s ease-in-out infinite}
@keyframes shine{0%,60%{transform:translateX(-160px) skewX(-18deg)}100%{transform:translateX(${w + 160}px) skewX(-18deg)}}
.shine{transform:translateX(-160px) skewX(-18deg);animation:shine 7s ease-in-out infinite}`,
    body: `<g mask="url(#punch)"><rect width="${w}" height="${h}" fill="${C.panel}"/><rect width="${w}" height="${h}" fill="url(#glow)"/>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="17" fill="none" stroke="${C.line}" stroke-width="2"/>
${head}
<path d="${rules}" stroke="${C.line}" stroke-width="1"/>
${figures}
${stub}
<rect class="shine" width="90" height="${h}" fill="url(#sh)"/></g>`,
  });
}

/* ---------- contribution calendar ---------- */

export const heat = (count) => (count <= 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 9 ? 3 : 4);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayMonth = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

export function calendarCard(stats, { narrow = false } = {}) {
  const w = narrow ? 400 : 808;
  const { weeks } = stats;
  const half = Math.ceil(weeks.length / 2);
  const rows = narrow ? [weeks.slice(0, half), weeks.slice(half)] : [weeks];
  const x0 = narrow ? 48 : 64;
  const pitch = (w - x0 - (narrow ? 16 : 28)) / Math.max(1, rows[0].length);
  const cell = pitch - 2.4;
  const top = narrow ? 92 : 68;
  const rowH = 7 * pitch + 34;
  const best = weeks.flat().reduce((a, b) => (b.count > (a?.count ?? 0) ? b : a), null);
  let seen = 0;
  const strips = rows
    .map((row, r) => {
      const y = top + r * rowH + 18;
      let lastLabel = -9;
      let month = null;
      const labels = row
        .map((week, i) => {
          const m = week[0]?.date.slice(5, 7);
          const fresh = m !== month;
          month = m;
          // skip a label that would touch its neighbour or fall off the end
          if (!fresh || i - lastLabel < 3 || i > row.length - 2) return '';
          // the first month is often just a sliver: leave the room to the next one
          if (i === 0 && row.slice(1, 3).some((next) => next[0]?.date.slice(5, 7) !== m)) return '';
          lastLabel = i;
          return mono(x0 + i * pitch, y - 8, 11, C.muted, MONTHS[Number(m) - 1]);
        })
        .join('');
      const days = ['Mon', 'Wed', 'Fri'].map((d, i) => mono(x0 - 8, y + (i * 2 + 1) * pitch + cell - 1.5, 10.5, C.muted, d, 'text-anchor="end"')).join('');
      const cols = row
        .map((week, i) => {
          const cells = week
            .map((d) => `<rect x="${n1(x0 + i * pitch)}" y="${n1(y + d.weekday * pitch)}" width="${n1(cell)}" height="${n1(cell)}" rx="2.5" fill="${HEAT[heat(d.count)]}"/>`)
            .join('');
          const ring = best && week.includes(best)
            ? `<rect class="best" x="${n1(x0 + i * pitch - 1.5)}" y="${n1(y + best.weekday * pitch - 1.5)}" width="${n1(cell + 3)}" height="${n1(cell + 3)}" rx="4" fill="none" stroke="${C.paper}" stroke-width="1.5"/>`
            : '';
          return `<g class="wk" style="animation-delay:${((seen++) * 0.035).toFixed(2)}s">${cells}${ring}</g>`;
        })
        .join('');
      return labels + days + cols;
    })
    .join('\n');
  const foot = top + rows.length * rowH + (narrow ? 8 : 12);
  const h = foot + (narrow ? 58 : 38);
  const caption = best ? `Biggest day: ${best.count} on ${dayMonth(best.date)}` : 'The next reel is loading';
  const legendX = narrow ? x0 : w - 28 - 156;
  const legendY = narrow ? foot + 20 : foot;
  const key = `${mono(legendX, legendY, 11, C.muted, 'Less')}${HEAT.map((c, i) => `<rect x="${legendX + 36 + i * 16}" y="${legendY - 10}" width="12" height="12" rx="2.5" fill="${c}"/>`).join('')}${mono(legendX + 122, legendY, 11, C.muted, 'More')}`;
  const total = `${number(stats.contributions)} contributions in the last year`;
  return svg({
    w, h,
    label: `The year in frames: ${total}. ${caption}`,
    css: `${FILM_CSS}
@keyframes on{from{opacity:0}}.wk{animation:on .5s ease-out backwards}
@keyframes pulse{50%{opacity:.25}}.best{animation:pulse 2.4s ease-in-out infinite}`,
    body: `${film(w, 0)}
${t(narrow ? 16 : 28, 54, 21, C.paper, 'The year in frames', 'font-weight="800"')}
${narrow ? mono(16, 74, 12, C.muted, total) : mono(w - 28, 53, 12.5, C.muted, total, 'text-anchor="end"')}
${strips}
${mono(x0, foot, 12, C.dim, caption)}${key}
${film(w, h - 22)}`,
  });
}

/* ---------- languages ---------- */

const percent = (share) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);

export function castCard(languages, { narrow = false } = {}) {
  const w = narrow ? 400 : 808;
  const pad = narrow ? 16 : 28;
  const total = languages.reduce((sum, l) => sum + l.size, 0);
  const top = languages.slice(0, 5);
  const rest = total - top.reduce((sum, l) => sum + l.size, 0);
  const spare = Object.values(LANG).filter((c) => !top.some((l) => LANG[l.name] === c));
  const cast = top.map((l) => ({ ...l, color: LANG[l.name] ?? spare.shift() }));
  if (rest > 0) cast.push({ name: 'Other', size: rest, color: OTHER });

  const barW = w - pad * 2;
  const free = barW - 2 * Math.max(0, cast.length - 1);
  let x = pad;
  const bar = cast
    .map((l) => {
      const width = (l.size / total) * free;
      const piece = `<rect x="${n1(x)}" y="80" width="${n1(Math.max(width, 1.5))}" height="20" rx="${n1(Math.min(4, width / 2))}" fill="${l.color}"/>`;
      x += width + 2;
      return piece;
    })
    .join('');
  const cols = narrow ? 1 : 3;
  const colW = (barW - (cols - 1) * 32) / cols;
  const credits = cast
    .map((l, i) => {
      const cx = pad + (i % cols) * (colW + 32);
      const cy = 130 + Math.floor(i / cols) * 28;
      const from = cx + 20 + l.name.length * 8.6 + 8;
      const to = cx + colW - 42;
      return `<g class="in" style="animation-delay:${n1(0.6 + i * 0.12)}s"><circle cx="${n1(cx + 6)}" cy="${cy - 5}" r="5" fill="${l.color}"/>${mono(cx + 20, cy, 14, C.paper, l.name)}${to > from ? `<path d="M${n1(from)} ${cy - 3}H${n1(to)}" stroke="${C.muted}" stroke-width="1.5" stroke-dasharray="1.5 6" opacity=".6"/>` : ''}${mono(cx + colW, cy, 14, C.dim, percent(l.size / total), 'text-anchor="end"')}</g>`;
    })
    .join('');
  const h = 130 + (Math.ceil(cast.length / cols) - 1) * 28 + 24;
  return svg({
    w, h,
    label: `The cast, by share of code: ${cast.map((l) => `${l.name} ${percent(l.size / total)}`).join(', ')}`,
    defs: `<clipPath id="bar"><rect class="grow" x="${pad}" y="80" width="${barW}" height="20"/></clipPath>`,
    css: `@keyframes grow{from{transform:scaleX(0)}}.grow{transform-origin:${pad}px 0;animation:grow 1.3s cubic-bezier(.16,1,.3,1) backwards}
@keyframes in{from{opacity:0}}.in{animation:in .6s ease-out backwards}`,
    body: `${t(pad, 42, 21, C.paper, 'The cast', 'font-weight="800"')}
${mono(pad, 63, 12, C.muted, narrow ? 'Share of code in my public repos' : 'Languages by share of code in my public repos')}
<g clip-path="url(#bar)">${bar}</g>
${credits}`,
  });
}

/* ---------- project posters ---------- */

// Each drawing lives in a 96 x 96 box.
const ART = {
  bracket: {
    css: `@keyframes draw{0%{stroke-dashoffset:150}45%,100%{stroke-dashoffset:0}}.win{stroke-dasharray:150;animation:draw 5s ease-in-out infinite}`,
    body: `<path d="M8 12h22v24H8M30 24h24M8 60h22v24H8M30 72h24M54 24v48M54 48h26" fill="none" stroke="${C.line}" stroke-width="3"/>
<path class="win" d="M8 36h22V24h24v24h26" fill="none" stroke="${C.amber}" stroke-width="3"/>
${[12, 36, 60, 84].map((y) => `<circle cx="8" cy="${y}" r="4.5" fill="${y === 36 ? C.amber : C.muted}"/>`).join('')}<circle cx="84" cy="48" r="7" fill="${C.amber}"/>`,
  },
  seats: {
    css: `@keyframes free{0%,35%{fill:#4a4338}45%,90%{fill:${C.green}}}.f0,.f1,.f2{animation:free 4.5s ease-in-out infinite}.f1{animation-delay:.5s}.f2{animation-delay:1.2s}`,
    body: `<path d="M10 14Q48 4 86 14" fill="none" stroke="${C.dim}" stroke-width="3" stroke-linecap="round"/>${range(24)
      .map((i) => {
        const free = [9, 10, 20].indexOf(i);
        return `<rect ${free >= 0 ? `class="f${free}"` : ''} x="${5 + (i % 6) * 15}" y="${30 + Math.floor(i / 6) * 16}" width="11" height="11" rx="3" fill="${free >= 0 ? C.green : '#4a4338'}"/>`;
      })
      .join('')}`,
  },
  wheel: {
    css: `@keyframes spin{0%{transform:rotate(0)}70%,100%{transform:rotate(1125deg)}}.spin{transform-origin:48px 50px;animation:spin 6s cubic-bezier(.15,.75,.2,1) infinite}`,
    body: `<g class="spin">${range(8)
      .map((i) => {
        const p = (k) => `${n1(48 + 40 * Math.cos((k * Math.PI) / 4))} ${n1(50 + 40 * Math.sin((k * Math.PI) / 4))}`;
        return `<path d="M48 50L${p(i)}A40 40 0 0 1 ${p(i + 1)}Z" fill="${[C.amber, '#4a4338', C.red, '#2f2a22'][i % 4]}" stroke="${C.panel}" stroke-width="2"/>`;
      })
      .join('')}</g><circle cx="48" cy="50" r="8" fill="${C.paper}"/><path d="M40 2h16l-8 14Z" fill="${C.paper}"/>`,
  },
  reel: {
    css: `@keyframes roll{to{transform:rotate(360deg)}}.roll{transform-origin:48px 48px;animation:roll 9s linear infinite}`,
    body: `<path d="M48 88H96" stroke="${C.violet}" stroke-width="4"/><g class="roll"><circle cx="48" cy="48" r="40" fill="${C.violet}"/>${range(5)
      .map((i) => `<circle cx="${n1(48 + 23 * Math.cos((i * 2 * Math.PI) / 5))}" cy="${n1(48 + 23 * Math.sin((i * 2 * Math.PI) / 5))}" r="9" fill="${C.panel}"/>`)
      .join('')}<circle cx="48" cy="48" r="4" fill="${C.panel}"/></g>`,
  },
};

export function projectCard(project, repo) {
  const w = 402;
  const h = 212;
  const art = ART[project.art] ?? ART.reel;
  const size = Math.min(29, Math.floor(262 / (project.repo.length * 0.56)));
  const when = `${MONTHS[Number(repo.pushedAt.slice(5, 7)) - 1]} ${repo.pushedAt.slice(0, 4)}`;
  return svg({
    w, h,
    label: `${project.repo}: ${project.blurb} ${project.cta}`,
    css: `${art.css}
@keyframes nudge{50%{transform:translateX(4px)}}.go{animation:nudge 1.8s ease-in-out infinite}`,
    body: `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="13" fill="none" stroke="${C.line}" stroke-width="2"/>
<g transform="translate(286 20)">${art.body}</g>
${mono(22, 38, 12, C.amber, project.genre)}
${t(22, 70, size, C.paper, project.repo, 'font-weight="800"')}
${wrap(project.blurb, 32).map((line, i) => t(22, 97 + i * 20, 15, C.dim, line)).join('')}
<path d="M22 166H${w - 22}" stroke="${C.line}" stroke-width="1"/>
<circle cx="28" cy="187" r="5" fill="${LANG[repo.language] ?? OTHER}"/>${mono(40, 191, 12, C.muted, `${repo.language ?? 'Code'}, ${when}`)}
<g class="go">${t(w - 40, 191.5, 14, C.amber, project.cta, 'font-weight="700" text-anchor="end"')}<path d="M${w - 34} 187h11m-4.5-4.5l4.5 4.5-4.5 4.5" fill="none" stroke="${C.amber}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`,
  });
}

/* ---------- guest appearance ---------- */

const STATE = {
  OPEN: ['Open, in review', C.green],
  MERGED: ['Merged', C.violet],
  CLOSED: ['Closed', C.muted],
};

export function guestCard(pr, { narrow = false } = {}) {
  const w = narrow ? 400 : 808;
  const pad = narrow ? 16 : 28;
  const [status, color] = STATE[pr.state] ?? [pr.state, C.muted];
  const lines = wrap(pr.title, narrow ? 38 : 74, 2);
  const h = 96 + lines.length * 24 + (narrow ? 36 : 0);
  const pillW = 34 + status.length * 7.7;
  const pillX = narrow ? pad : w - pad - pillW;
  const pillY = narrow ? h - 42 : 22;
  return svg({
    w, h,
    label: `Guest appearance: pull request ${pr.number} to ${pr.repo}, "${pr.title}". Status: ${status}`,
    css: `@keyframes dot{50%{opacity:.3}}.dot{animation:dot 2s ease-in-out infinite}`,
    body: `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="13" fill="none" stroke="${C.line}" stroke-width="2"/>
${t(pad, 42, 21, C.paper, 'Guest appearance', 'font-weight="800"')}
${mono(pad, 65, 12.5, C.muted, `${pr.repo} #${pr.number}`)}
${lines.map((line, i) => t(pad, 96 + i * 24, narrow ? 20 : 21, C.dim, line, 'class="s"')).join('')}
<rect x="${n1(pillX)}" y="${pillY}" width="${n1(pillW)}" height="26" rx="13" fill="${C.ink}" stroke="${C.line}"/>
<circle ${pr.state === 'OPEN' ? 'class="dot"' : ''} cx="${n1(pillX + 14)}" cy="${pillY + 13}" r="4.5" fill="${color}"/>${mono(pillX + 25, pillY + 17, 12, C.paper, status)}`,
  });
}

/* ---------- the whole programme ---------- */

/** Every file the profile needs, as { 'title.svg': '<svg…' }. Nothing is written until all of them drew. */
export function drawAll(config, stats) {
  const files = {};
  for (const narrow of [false, true]) {
    const end = narrow ? '-narrow.svg' : '.svg';
    files[`title${end}`] = titleCard(config, { narrow });
    files[`ticket${end}`] = ticketCard(config, stats, { narrow });
    files[`calendar${end}`] = calendarCard(stats, { narrow });
    files[`cast${end}`] = castCard(stats.languages, { narrow });
    files[`guest${end}`] = guestCard(stats.guest, { narrow });
  }
  for (const link of config.links) files[`link-${link.id}.svg`] = linkButton(link);
  for (const project of config.projects) files[`project-${project.repo}.svg`] = projectCard(project, stats.projects[project.repo]);
  return files;
}
