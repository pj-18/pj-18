// Every card on the profile: plain data in, one self-contained SVG string out.
// GitHub shows these through <img>, so: no scripts, no external files, no web fonts.
// The un-animated state is always the finished picture; animations only play *towards* it.

const C = {
  ink: '#0d0c0a', panel: '#16140f', hole: '#2a2620', line: '#3a352c',
  paper: '#f3ead8', dim: '#d6ccb6', muted: '#a89f8b',
  amber: '#ffb627', red: '#ff5a3c', green: '#5fdc8f', violet: '#a78bfa',
  ticket: '#ebe6df', ticketInk: '#1b191c', ticketDim: '#5d564c', ticketRed: '#b0301a',
};
const F = {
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

function svg({ w, h, label, css = '', defs = '', body, radius = 14, bg = C.panel }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>
text{font-family:${F.display}}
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
/** Heavy type squeezed to an exact width, so it looks the same whichever font the visitor has. */
const poster = (x, y, size, fill, text, width, extra = '') =>
  t(x, y, size, fill, text, `font-weight="900" textLength="${n1(width)}" lengthAdjust="spacingAndGlyphs" ${extra}`);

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
  let title;
  if (narrow) {
    const [first, ...rest] = name.split(' ');
    const second = rest.join(' ');
    title = second
      ? poster(32, 142, 78, C.paper, first, 336) + poster(32, 212, 78, C.paper, second, 216) + poster(262, 212, 78, C.amber, nick, 106)
      : poster(32, 142, 78, C.paper, first, 336) + poster(32, 212, 78, C.amber, nick, 106);
  } else {
    title = poster(44, 176, 98, C.paper, name, 566) + poster(630, 176, 98, C.amber, nick, 134);
  }
  const credits = narrow
    ? t(cx, 250, 20, C.dim, `${config.role}, ${config.tagline.toLowerCase()}`, `class="s" ${mid}`) +
      mono(cx, 284, 11.5, C.muted, config.motto, mid)
    : t(cx, 219, 25, C.dim, `${config.role}, ${config.tagline.toLowerCase()}`, `class="s" ${mid}`) +
      mono(cx, 251, 13, C.muted, config.motto, mid);
  const count = [3, 2, 1]
    .map((d, i) => `<text class="d d${i}" x="${cx}" y="${cy + 39}" font-size="110" font-weight="900" fill="${C.paper}" ${mid}>${d}</text>`)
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
<g class="show">${mono(cx, narrow ? 66 : 74, narrow ? 12 : 13, C.amber, 'A FEATURE PRESENTATION', `${mid} letter-spacing="3"`)}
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

const ICONS = {
  portfolio: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v6M8 7.2v.1M12 17v-6M12 13.5c0-3.3 4.5-3.3 4.5 0V17"/>',
  letterboxd: '<circle cx="6.5" cy="12" r="4"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="12" r="4"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><path d="M17 7v.1"/>',
};

export function linkButton(link) {
  const w = 144;
  return svg({
    w, h: 40, radius: 20, label: link.label,
    body: `<rect x="1" y="1" width="${w - 2}" height="38" rx="19" fill="none" stroke="${C.line}" stroke-width="2"/>
<g transform="translate(18 11) scale(.75)" fill="none" stroke="${C.amber}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[link.id] ?? ICONS.portfolio}</g>
${t(46, 25.5, 15, C.paper, link.label, 'font-weight="600"')}`,
  });
}

/* ---------- admit-one ticket ---------- */

export function ticketCard(config, stats, { narrow = false } = {}) {
  const w = narrow ? 400 : 808;
  const h = narrow ? 372 : 216;
  const items = [
    [number(stats.contributions), 'contributions', 'in the last year'],
    [number(stats.pullRequests), 'pull requests', 'opened'],
    [number(stats.repos), 'original repos', 'public, no forks'],
    [String(stats.since), 'first credit', 'joined GitHub'],
  ];
  const stat = ([value, a, b], x, y, i) =>
    `<g class="in" style="animation-delay:${n1(0.15 * i)}s">${t(x, y, 43, C.ticketInk, value, 'font-weight="900"')}${mono(x, y + 22, 12.5, C.ticketInk, a, 'font-weight="700"')}${mono(x, y + 39, 11.5, C.ticketDim, b)}</g>`;
  const bars = (x, y, height, total) => {
    let at = x;
    let out = '';
    for (let i = 0; at < x + total; i++) {
      const thick = [2, 1, 3, 1, 2, 4, 1, 2][(i * 5 + config.login.length) % 8];
      if (at + thick > x + total) break;
      out += `<rect x="${at}" y="${y}" width="${thick}" height="${height}" fill="${C.ticketInk}"/>`;
      at += thick + [2, 3, 2, 1][i % 4];
    }
    return out;
  };
  let shape, body;
  if (narrow) {
    shape = 'M26 16H374a10 10 0 0 1 10 10V254a12 12 0 0 0 0 24V346a10 10 0 0 1-10 10H26a10 10 0 0 1-10-10V278a12 12 0 0 0 0-24V26a10 10 0 0 1 10-10Z';
    body = `${mono(36, 46, 11.5, C.ticketRed, `THE ${config.nickname} SHOW, LIVE FROM GITHUB`, 'font-weight="700" letter-spacing=".5"')}
${items.map((it, i) => stat(it, 36 + (i % 2) * 178, 102 + Math.floor(i / 2) * 96, i)).join('')}
<path d="M34 266H366" stroke="${C.ticketDim}" stroke-width="2" stroke-dasharray="3 6"/>
${poster(36, 322, 40, C.ticketRed, 'ADMIT ONE', 158)}${mono(36, 342, 11, C.ticketDim, `Printed ${stats.printed}`)}${bars(222, 292, 48, 142)}`;
  } else {
    shape = 'M26 16H604a12 12 0 0 0 24 0H782a10 10 0 0 1 10 10V190a10 10 0 0 1-10 10H628a12 12 0 0 0-24 0H26a10 10 0 0 1-10-10V26a10 10 0 0 1 10-10Z';
    body = `${mono(40, 50, 12.5, C.ticketRed, `THE ${config.nickname} SHOW, LIVE FROM GITHUB`, 'font-weight="700" letter-spacing="1"')}
<path d="M40 64H580" stroke="${C.ticketDim}" stroke-width="1" opacity=".5"/>
${items.map((it, i) => stat(it, 40 + i * 139, 122, i)).join('')}
<path d="M616 36V182" stroke="${C.ticketDim}" stroke-width="2" stroke-dasharray="3 6"/>
${poster(644, 74, 44, C.ticketRed, 'ADMIT', 124)}${poster(644, 114, 44, C.ticketRed, 'ONE', 124)}${bars(644, 128, 32, 124)}${mono(644, 178, 10.5, C.ticketDim, `Printed ${stats.printed}`)}`;
  }
  return svg({
    w, h,
    label: `Admit one. ${number(stats.contributions)} contributions in the last year, ${number(stats.pullRequests)} pull requests, ${number(stats.repos)} original public repos, on GitHub since ${stats.since}`,
    defs: `<clipPath id="tk"><path d="${shape}"/></clipPath><linearGradient id="sh"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
    css: `@keyframes in{from{opacity:0;transform:translateY(10px)}}.in{animation:in .7s ease-out backwards}
@keyframes shine{0%,60%{transform:translateX(-160px) skewX(-18deg)}100%{transform:translateX(${w + 160}px) skewX(-18deg)}}
.shine{transform:translateX(-160px) skewX(-18deg);animation:shine 7s ease-in-out infinite}`,
    body: `<path d="${shape}" fill="${C.ticket}"/><g clip-path="url(#tk)"><rect class="shine" width="90" height="${h}" fill="url(#sh)"/></g>
${body}`,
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
${lines.map((line, i) => t(pad, 95 + i * 24, narrow ? 17 : 18, C.dim, line, 'class="s"')).join('')}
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
