// Fetches public GitHub data and redraws the cards in assets/, which the workflow publishes to the cards branch.
//
//   GITHUB_TOKEN=$(gh auth token) node scripts/build.mjs
//
// If anything is missing or the fetch fails it exits with an error and touches nothing,
// so the profile keeps showing the last good cards.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { drawAll } from './cards.mjs';

const QUERY = `query($login: String!, $guest: URI!) {
  user(login: $login) {
    createdAt
    pullRequests { totalCount }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date weekday contributionCount } }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      nodes {
        name
        pushedAt
        primaryLanguage { name }
        languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } }
      }
    }
  }
  resource(url: $guest) {
    ... on PullRequest { number title state repository { nameWithOwner } }
  }
}`;

export async function fetchData(config, token, request = fetch) {
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const response = await request('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query: QUERY, variables: { login: config.login, guest: config.guest } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`GitHub answered HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(`GitHub: ${errors.map((e) => e.message).join('; ')}`);
  return data;
}

/** GitHub's answer → what the cards need. Throws if a piece is missing. */
export function toStats(config, data, now = new Date()) {
  const user = data?.user;
  const calendar = user?.contributionsCollection?.contributionCalendar;
  const repos = user?.repositories?.nodes;
  if (!calendar?.weeks?.length || !repos?.length || !data.resource?.number) throw new Error('GitHub sent incomplete data');

  const sizes = new Map();
  for (const repo of repos) {
    // this repo only holds the card-drawing script, so it doesn't count as project code
    if (repo.name === config.login) continue;
    for (const { size, node } of repo.languages.edges) sizes.set(node.name, (sizes.get(node.name) ?? 0) + size);
  }
  const languages = [...sizes].map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size);
  if (!languages.length) throw new Error('GitHub sent no languages');

  const projects = {};
  for (const { repo: name } of config.projects) {
    const repo = repos.find((r) => r.name === name);
    if (!repo) throw new Error(`"${name}" in profile.config.json is not one of your public repos`);
    projects[name] = { language: repo.primaryLanguage?.name ?? null, pushedAt: repo.pushedAt };
  }

  return {
    contributions: calendar.totalContributions,
    weeks: calendar.weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, weekday: d.weekday, count: d.contributionCount }))),
    pullRequests: user.pullRequests.totalCount,
    repos: user.repositories.totalCount,
    since: Number(user.createdAt.slice(0, 4)),
    printed: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: config.timeZone }).format(now),
    languages,
    projects,
    guest: { number: data.resource.number, title: data.resource.title, state: data.resource.state, repo: data.resource.repository.nameWithOwner },
  };
}

export async function build({ config, token, out, request, now }) {
  const files = drawAll(config, toStats(config, await fetchData(config, token, request), now));
  await mkdir(out, { recursive: true });
  await Promise.all(Object.entries(files).map(([name, text]) => writeFile(new URL(name, out), text, 'utf8')));
  return Object.keys(files);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = JSON.parse(await readFile(new URL('../profile.config.json', import.meta.url), 'utf8'));
  try {
    const files = await build({ config, token: process.env.GITHUB_TOKEN, out: new URL('../assets/', import.meta.url) });
    console.log(`Drew ${files.length} cards`);
  } catch (error) {
    console.error(`Cards not updated, the last good ones stay: ${error.message}`);
    process.exitCode = 1;
  }
}
