// Rewrites the block between <!--activity:start--> and <!--activity:end--> in README.md
// with recent PUBLIC activity. Run by .github/workflows/activity.yml; no dependencies.
import { readFileSync, writeFileSync } from 'node:fs';

const USER = 'ExecSam';
const MAX = 6;
const headers = { 'User-Agent': 'profile-readme', Accept: 'application/vnd.github+json' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const res = await fetch(`https://api.github.com/users/${USER}/events/public?per_page=100`, { headers });
if (!res.ok) throw new Error(`GitHub API ${res.status}`);
const events = await res.json();

const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'Europe/London' });
const repoLink = (name) => `[${name.split('/')[1]}](https://github.com/${name})`;

const seen = new Set();
const lines = [];
for (const e of events) {
  let key, text;
  const r = e.repo.name;
  if (e.type === 'ReleaseEvent' && e.payload.action === 'published') {
    const rel = e.payload.release;
    key = `rel:${rel.id}`;
    text = `shipped **[${rel.name || rel.tag_name}](${rel.html_url})** of ${repoLink(r)}`;
  } else if (e.type === 'PushEvent') {
    key = `push:${r}:${day(e.created_at)}`;
    const n = e.payload.size ?? e.payload.commits?.length ?? 0;
    text = n ? `pushed ${n} commit${n === 1 ? '' : 's'} to ${repoLink(r)}` : `pushed to ${repoLink(r)}`;
  } else if (e.type === 'CreateEvent' && e.payload.ref_type === 'repository') {
    key = `new:${r}`;
    text = `started a new project: ${repoLink(r)}`;
  } else if (e.type === 'PullRequestEvent' && e.payload.action === 'opened') {
    key = `pr:${e.payload.pull_request.id}`;
    text = `opened a PR on ${repoLink(r)}: ${e.payload.pull_request.title}`;
  } else continue;
  if (seen.has(key) || r === `${USER}/${USER}`) continue;
  seen.add(key);
  lines.push(`- \`${day(e.created_at)}\` &nbsp;${text}`);
  if (lines.length >= MAX) break;
}
if (!lines.length) lines.push('- Quiet week. Probably building something.');

const readme = readFileSync('README.md', 'utf8');
const next = readme.replace(/(<!--activity:start-->)[\s\S]*?(<!--activity:end-->)/, `$1\n${lines.join('\n')}\n$2`);
if (next !== readme) { writeFileSync('README.md', next); console.log('updated'); } else console.log('no change');
