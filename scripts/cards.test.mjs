import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { build, toStats } from './build.mjs';
import { calendarCard, castCard, drawAll, esc, guestCard, heat, linkButton, ticketCard, titleCard, wrap } from './cards.mjs';

const root = new URL('../', import.meta.url);
const config = JSON.parse(await readFile(new URL('profile.config.json', root), 'utf8'));

function answer({ count = () => 0, title = 'A title', state = 'OPEN' } = {}) {
  const start = Date.UTC(2026, 0, 4); // a Sunday
  const weeks = Array.from({ length: 53 }, (_, w) => ({
    contributionDays: Array.from({ length: w === 52 ? 3 : 7 }, (_, d) => ({
      date: new Date(start + (w * 7 + d) * 864e5).toISOString().slice(0, 10),
      weekday: d,
      contributionCount: count(w, d),
    })),
  }));
  const total = weeks.flatMap((w) => w.contributionDays).reduce((s, d) => s + d.contributionCount, 0);
  const repo = (name, langs) => ({
    name, pushedAt: '2026-12-01T00:00:00Z', primaryLanguage: { name: langs[0][0] },
    languages: { edges: langs.map(([n, size]) => ({ size, node: { name: n } })) },
  });
  return {
    user: {
      createdAt: '2018-03-08T11:05:19Z',
      pullRequests: { totalCount: 23 },
      contributionsCollection: { contributionCalendar: { totalContributions: total, weeks } },
      repositories: {
        totalCount: config.projects.length + 1,
        nodes: [...config.projects.map((p) => repo(p.repo, [['TypeScript', 900], ['CSS', 100]])), repo(config.login, [['Shell', 1e9]])],
      },
    },
    resource: { number: 1, title, state, repository: { nameWithOwner: 'a/b' } },
  };
}

/** Throws unless every tag is closed in order and no stray < or & is left. */
function assertWellFormed(xml, name) {
  const stack = [];
  const text = xml.replace(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g, (_, close, tag, attrs, self) => {
    const names = [...attrs.matchAll(/([\w:-]+)="/g)].map((m) => m[1]);
    assert.equal(new Set(names).size, names.length, `${name}: repeated attribute on <${tag}>: ${names}`);
    if (close) assert.equal(stack.pop(), tag, `${name}: </${tag}> closes the wrong tag`);
    else if (!self) stack.push(tag);
    return '';
  });
  assert.deepEqual(stack, [], `${name}: unclosed tags`);
  assert.ok(!text.includes('<'), `${name}: stray <`);
  assert.ok(!/&(?!(amp|lt|gt|quot|#39);)/.test(xml), `${name}: stray &`);
  // the embedded font is random-looking letters, which can spell NaN by chance
  const drawn = xml.replace(/base64,[A-Za-z0-9+/=]+/g, '');
  assert.ok(!/NaN|undefined|Infinity|\[object/.test(drawn), `${name}: a value is missing`);
}

test('every card is well-formed and self-contained', () => {
  const files = drawAll(config, toStats(config, answer({ count: (w, d) => (w * d) % 13 })));
  assert.equal(Object.keys(files).length, 10 + config.links.length + config.projects.length);
  for (const [name, xml] of Object.entries(files)) {
    assertWellFormed(xml, name);
    assert.ok(!/<script|<image|<foreignObject|@import|url\((?!#|data:font\/woff2;base64,)/i.test(xml), `${name}: loads something from outside`);
    assert.match(xml, /prefers-reduced-motion/);
  }
});

test('text from GitHub is escaped', () => {
  assert.equal(esc(`<a b="c">&'\u0000`), '&lt;a b=&quot;c&quot;&gt;&amp;&#39;');
  const xml = guestCard({ number: 1, title: '</text><script>x</script> & "y"', state: 'OPEN', repo: 'a/b' });
  assertWellFormed(xml, 'guest');
  assert.ok(!xml.includes('<script'));
});

test('a year with no contributions still draws', () => {
  const stats = toStats(config, answer());
  for (const narrow of [false, true]) {
    const xml = calendarCard(stats, { narrow });
    assertWellFormed(xml, 'calendar');
    assert.ok(!xml.includes('Biggest day'));
  }
});

test('the calendar shows every day and names the biggest one', () => {
  const stats = toStats(config, answer({ count: (w, d) => (w === 10 && d === 2 ? 14 : 1) }));
  for (const narrow of [false, true]) {
    const xml = calendarCard(stats, { narrow });
    assert.equal(xml.match(/rx="2\.5" fill="#(2a2620|5f4414|976915|d0921b|ffb627)"\/>/g).filter((r) => r).length >= 52 * 7 + 3, true);
    assert.match(xml, /Biggest day: 14 on 17 Mar/);
  }
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9, 10, 99].map(heat), [0, 1, 1, 2, 2, 3, 3, 4, 4]);
});

test('languages: this repo is left out, small ones fold into Other', () => {
  const { languages } = toStats(config, answer());
  assert.deepEqual(languages.map((l) => l.name), ['TypeScript', 'CSS']);
  const xml = castCard(['TypeScript', 'Go', 'Rust', 'CSS', 'Python', 'Perl', 'Zig'].map((name, i) => ({ name, size: 700 - i * 100 })));
  assertWellFormed(xml, 'cast');
  assert.match(xml, />Other</);
  assert.ok(!xml.includes('Perl'));
});

test('the pull request is labelled with its real state', () => {
  for (const [state, words] of [['OPEN', 'Open, in review'], ['MERGED', 'Merged'], ['CLOSED', 'Closed']]) {
    assert.ok(guestCard({ number: 1, title: 'x', state, repo: 'a/b' }).includes(`>${words}<`));
  }
});

test('the title is never stretched, and a long name still fits', () => {
  for (const narrow of [false, true]) {
    const size = (name) => {
      const xml = titleCard({ ...config, name }, { narrow });
      assertWellFormed(xml, 'title');
      assert.ok(!xml.includes('textLength'), 'the title is stretched to fit');
      return Number(xml.match(/<text class="m" [^>]*font-size="([\d.]+)" font-weight="600"/)[1]);
    };
    assert.ok(size(config.name) >= 44);
    assert.ok(size(`${config.name} the Second`) < size(config.name));
  }
});

test('every card carries the fonts its text is set in', () => {
  const files = drawAll(config, toStats(config, answer({ count: () => 1 })));
  for (const [name, xml] of Object.entries(files)) {
    const has = (family, weight) => new RegExp(`font-family:'${family}';font-weight:${weight};`).test(xml);
    if (/class="c[ "]/.test(xml)) assert.ok(has('Archivo Condensed', 850), `${name}: condensed`);
    if (xml.includes('class="s"')) assert.ok(has('Instrument Serif', 400), `${name}: serif`);
    if (xml.includes('class="m"')) assert.ok(has('JetBrains Mono', '100 800'), `${name}: mono`);
  }
});

test('the ticket shrinks its numbers to fit the columns', () => {
  for (const narrow of [false, true]) {
    const size = (contributions) => {
      const xml = ticketCard(config, { contributions, pullRequests: 23, repos: 8, since: 2018, printed: '1 Jan 2026' }, { narrow });
      assertWellFormed(xml, 'ticket');
      assert.ok(xml.includes(`>${contributions.toLocaleString('en-US')}<`));
      return Number(xml.match(/class="in"[^>]*><text[^>]*font-size="([\d.]+)"/)[1]);
    };
    assert.equal(size(87), 60);
    assert.ok(size(12345) * 6 <= 270 + 1);
  }
});

test('link buttons carry a real logo, with logo and label centred together', () => {
  for (const link of config.links) {
    const xml = linkButton(link);
    const width = Number(xml.match(/width="(\d+)"/)[1]);
    const left = Number(xml.match(/<g transform="translate\(([\d.]+)/)[1]);
    const [, x, length] = xml.match(/<text x="([\d.]+)".*textLength="([\d.]+)"/).map(Number);
    assert.ok(left >= 12, `${link.id}: too wide for its button`);
    assert.ok(Math.abs(left - (width - x - length)) <= 0.3, `${link.id}: off centre`);
  }
});

test('long text wraps and is cut with an ellipsis', () => {
  assert.deepEqual(wrap('one two three', 7), ['one two', 'three']);
  assert.match(wrap('aaaa bbbb cccc dddd', 5, 2)[1], /…$/);
});

test('a failed or incomplete fetch leaves the old cards alone', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'cards-'));
  const out = pathToFileURL(`${dir}/`);
  try {
    await writeFile(new URL('title.svg', out), 'last good copy');
    const reply = (body, ok = true) => async () => ({ ok, status: ok ? 200 : 502, json: async () => body });
    const missing = answer();
    missing.user.repositories.nodes.shift();
    const bad = [
      reply({}, false),
      reply({ data: answer(), errors: [{ message: 'nope' }] }),
      reply({ data: { user: null } }),
      reply({ data: missing }),
      async () => { throw new Error('offline'); },
    ];
    for (const request of bad) await assert.rejects(build({ config, token: 't', out, request }));
    await assert.rejects(build({ config, token: '', out, request: reply({ data: answer() }) }), /GITHUB_TOKEN/);
    assert.deepEqual(await readdir(dir), ['title.svg']);
    assert.equal(await readFile(new URL('title.svg', out), 'utf8'), 'last good copy');
    await build({ config, token: 't', out, request: reply({ data: answer() }) });
    assert.notEqual(await readFile(new URL('title.svg', out), 'utf8'), 'last good copy');
  } finally {
    await rm(dir, { recursive: true });
  }
});

test('the README uses the same cards and links as profile.config.json', async () => {
  const readme = await readFile(new URL('README.md', root), 'utf8');
  const used = new Set([...readme.matchAll(/(?:src|srcset)="([^"]+)"/g)].map((m) => m[1]));
  const published = `https://raw.githubusercontent.com/${config.login}/${config.login}/cards/`;
  assert.deepEqual([...used].sort(), Object.keys(drawAll(config, toStats(config, answer()))).map((name) => published + name).sort());
  for (const url of [config.url, config.guest, ...config.links.map((l) => l.url), ...config.projects.map((p) => p.url)]) {
    assert.ok(readme.includes(`href="${url}"`), `README has no link to ${url}`);
  }
  for (const [img] of readme.matchAll(/<img[^>]*>/g)) assert.match(img, /alt="[^"]+"/);
});
