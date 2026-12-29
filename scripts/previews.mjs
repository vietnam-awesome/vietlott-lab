import {execFileSync} from 'node:child_process';
import {appendFile, readFile, readdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

export function eligible(pr, repo, run) {
  return pr.state === 'open' && pr.head.repo?.full_name === repo &&
    run.head_repository?.full_name === repo && run.head_sha === pr.head.sha &&
    run.head_branch === pr.head.ref && run.event === 'pull_request' &&
    run.conclusion === 'success' && run.pull_requests.some(p => p.number === pr.number);
}

export async function markPreview(dir) {
  const files = await readdir(dir, {recursive: true, withFileTypes: true});
  for (const entry of files) {
    if (!entry.isFile() || !entry.name.endsWith('.html')) continue;
    const path = join(entry.parentPath, entry.name);
    const html = await readFile(path, 'utf8');
    await writeFile(path, html.replace(/<head>/i, '<head><meta name="robots" content="noindex,nofollow">'));
  }
}

async function publish() {
  const deployed = [];
  const repo = process.env.GITHUB_REPOSITORY;
  const api = path => JSON.parse(execFileSync('gh', ['api', 'repos/' + repo + '/' + path],
    {encoding:'utf8', maxBuffer: 32 * 1024 * 1024}));
  for (let page = 1; ; page++) {
    const pulls = api('pulls?state=open&per_page=100&page=' + page);
    for (const pr of pulls) {
      if (pr.head.repo?.full_name !== repo) continue;
      const runs = api('actions/workflows/research.yml/runs?event=pull_request&head_sha=' + pr.head.sha);
      const run = runs.workflow_runs.find(r => eligible(pr, repo, r));
      if (!run) continue;
      const {artifacts} = api('actions/runs/' + run.id + '/artifacts');
      const name = 'vietlott-lab-web-pr-' + pr.number;
      if (!artifacts.some(a => a.name === name && !a.expired)) continue;
      const dir = 'dist/pr-preview/pr-' + pr.number;
      // Only consume the static build. Never run a PR's scripts in this workflow.
      execFileSync('gh', ['run','download',String(run.id),'--repo',repo,'--name',name,'--dir',dir]);
      await markPreview(dir);
      deployed.push({number: pr.number, sha: pr.head.sha});
      await appendFile(process.env.GITHUB_STEP_SUMMARY,
        '[Preview #' + pr.number + '](https://vietlott.eplus.dev/' + dir.slice(5) + '/)\n\n');
    }
    if (pulls.length < 100) break;
  }
  await writeFile(process.env.PREVIEW_MANIFEST, JSON.stringify(deployed));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await publish();
