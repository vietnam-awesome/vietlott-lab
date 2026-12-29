import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {eligible, markPreview} from '../scripts/previews.mjs';

test('only the current passing build of an open internal PR is eligible', () => {
  const repo = 'org/lab';
  const head = {repo:{full_name:repo}, sha:'abc', ref:'demo'};
  const pr = {state:'open', number:5, head};
  const run = {head_repository:head.repo, head_sha:'abc', head_branch:'demo',
    event:'pull_request', conclusion:'success', pull_requests:[{number:5}]};
  assert.ok(eligible(pr,repo,run));
  for (const change of [{state:'closed'}, {number:6}, {head:{...head,repo:null}}])
    assert.ok(!eligible({...pr,...change},repo,run));
  for (const change of [{head_sha:'old'}, {head_repository:{full_name:'fork/lab'}}, {conclusion:'failure'}])
    assert.ok(!eligible(pr,repo,{...run,...change}));
});

test('preview pages opt out of indexing and preserve relative base', async t => {
  const dir = await mkdtemp(join(tmpdir(),'preview-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  await mkdir(join(dir,'nested'));
  const file = join(dir,'nested/index.html');
  await writeFile(file,'<head><base href="../../"></head>');
  await markPreview(dir);
  const html = await readFile(file,'utf8');
  assert.ok(html.includes('noindex,nofollow'));
  assert.ok(html.includes('<base href="../../">'));
});
