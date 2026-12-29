import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const marker = '<!-- vietlott-lab:preview -->';

function github(method, path, body) {
  const args = ['api', '--method', method, 'repos/' + process.env.GITHUB_REPOSITORY + '/' + path];
  if (body) args.push('-f', 'body=' + body);
  const output = execFileSync('gh', args, {encoding:'utf8', maxBuffer:32 * 1024 * 1024});
  return output.trim() ? JSON.parse(output) : null;
}

export async function syncComment(number, sha, api = github) {
  const thread = 'issues/' + number + '/comments';
  const owned = [];
  for (let page = 1; ; page++) {
    const comments = await api('GET', thread + '?per_page=100&page=' + page);
    owned.push(...comments.filter(c => c.user.login === 'github-actions[bot]' && c.body?.startsWith(marker)));
    if (comments.length < 100) break;
  }
  const pr = await api('GET', 'pulls/' + number);
  if (pr.state === 'open') {
    if (!sha || pr.head.sha !== sha) return;
    const body = [marker, '### 🔎 [Xem trước PR #' + number + '](https://vietlott.eplus.dev/pr-preview/pr-' + number + '/)',
      '', 'Đã triển khai commit `' + sha.slice(0, 7) + '`. Bản xem trước sẽ được gỡ khi đóng hoặc merge PR.'].join('\n');
    const current = owned.shift();
    if (!current) await api('POST', thread, body);
    else if (current.body !== body) await api('PATCH', 'issues/comments/' + current.id, body);
  }
  for (const comment of owned) await api('DELETE', 'issues/comments/' + comment.id);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const entries = JSON.parse(await readFile(process.env.PREVIEW_MANIFEST, 'utf8'));
  for (const {number, sha} of entries) {
    try {
      await syncComment(number, sha);
    } catch (error) {
      console.error('::error::Preview comment #' + number + ': ' + error.message);
      process.exitCode = 1;
    }
  }
}
