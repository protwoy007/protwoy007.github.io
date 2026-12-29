import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;
const GITHUB_USER = process.env.GITHUB_USER || 'protwoy007';
const CACHE_TTL_MS = 10 * 60 * 1000;

let ghCache = { data: null, fetchedAt: 0 };

async function fetchGitHubSnapshot() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'protwoy007-portfolio',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const [profileRes, reposRes] = await Promise.all([
    fetch(`https://api.github.com/users/${encodeURIComponent(GITHUB_USER)}`, { headers }),
    fetch(`https://api.github.com/users/${encodeURIComponent(GITHUB_USER)}/repos?per_page=100&sort=pushed`, { headers }),
  ]);

  if (!profileRes.ok || !reposRes.ok) {
    throw new Error(`GitHub API returned ${profileRes.status}/${reposRes.status}`);
  }

  const profile = await profileRes.json();
  const reposRaw = await reposRes.json();
  const repos = Array.isArray(reposRaw) ? reposRaw : [];

  const langCounts = {};
  let totalStars = 0;
  let totalForks = 0;
  for (const r of repos) {
    totalStars += Number(r.stargazers_count || 0);
    totalForks += Number(r.forks_count || 0);
    if (r.language) {
      langCounts[r.language] = (langCounts[r.language] || 0) + 1;
    }
  }

  const languages = Object.entries(langCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count }));

  const compactRepos = repos.map((r) => ({
    name: r.name,
    description: r.description || '',
    language: r.language || '',
    url: r.html_url,
    homepage: r.homepage || '',
    hasPages: Boolean(r.has_pages),
    stars: Number(r.stargazers_count || 0),
    forks: Number(r.forks_count || 0),
    size: Number(r.size || 0),
    fork: Boolean(r.fork),
    pushedAt: r.pushed_at || '',
    updatedAt: r.updated_at || '',
  }));

  return {
    user: {
      login: profile.login,
      name: profile.name || profile.login,
      url: profile.html_url,
      avatarUrl: profile.avatar_url,
      publicRepos: Number(profile.public_repos || repos.length),
      followers: Number(profile.followers || 0),
      following: Number(profile.following || 0),
      totalStars,
      totalForks,
      joinedAt: profile.created_at || '',
    },
    languages,
    repos: compactRepos,
    fetchedAt: new Date().toISOString(),
  };
}

app.get('/api/github', async (_req, res) => {
  const now = Date.now();
  if (ghCache.data && now - ghCache.fetchedAt < CACHE_TTL_MS) {
    return res.json({ ...ghCache.data, cached: true });
  }
  try {
    const fresh = await fetchGitHubSnapshot();
    ghCache = { data: fresh, fetchedAt: now };
    return res.json({ ...fresh, cached: false });
  } catch (err) {
    if (ghCache.data) {
      return res.json({ ...ghCache.data, cached: true, stale: true });
    }
    return res.status(503).json({
      error: 'Unable to reach GitHub right now.',
      detail: err instanceof Error ? err.message : 'Unknown error',
    });
  }
});

app.get(['/', '/index.html'], (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/data.js', (_req, res) => {
  res.type('application/javascript');
  res.sendFile(path.join(__dirname, 'data.js'));
});

app.use('/images', express.static(path.join(__dirname, 'images'), { dotfiles: 'ignore' }));

app.use((_req, res) => {
  res.status(404).send('Not found');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
