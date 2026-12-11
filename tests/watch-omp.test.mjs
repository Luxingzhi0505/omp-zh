import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { publishReport, selectVersion } from '../scripts/watch-omp.mjs';

test('默认查询官方 latest，旧版跳过，手动版本不能使用预发布或标志', () => {
  const lookup = () => '"19.10.0"';
  assert.equal(selectVersion('19.9.9', '', lookup), '19.10.0');
  assert.equal(selectVersion('19.10.0', '', lookup), undefined);
  assert.equal(selectVersion('19.10.1', '19.9.9', () => assert.fail('不应查询 npm')), undefined);
  assert.throws(() => selectVersion('19.4.11', '19.4.12-rc.0', lookup), /stable/);
  assert.throws(() => selectVersion('19.4.11', '', () => 'null'), /stable/);
});

function reportFixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'omp-watch-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'catalog'));
  const report = { from: '19.4.11', to: '19.4.12', entries: [{
    scope: 'settings', field: 'label', text: 'New preference', sources: ['settings.ts:10'], status: 'missing',
  }] };
  const out = join(root, 'out');
  mkdirSync(out);
  writeFileSync(join(out, 'gaps.json'), JSON.stringify(report));
  writeFileSync(join(out, 'gaps.md'), 'Report fixture');
  return { root, out };
}

test('新版本只提交报告和基线，PR 权限不足时保留产物并明确失败', t => {
  const { root, out } = reportFixture(t);
  const staged = [];
  const branches = [];
  assert.throws(() => publishReport(root, out, 'main', (cmd, args) => {
    const [operation] = args;
    if (cmd === 'git' && operation === 'ls-remote') return '';
    if (cmd === 'git' && operation === 'add') staged.push(...args.slice(2));
    if (cmd === 'git' && operation === 'push') branches.push(args.at(-1));
    if (cmd === 'gh' && args[1] === 'list') return '[]';
    if (cmd === 'gh' && args[1] === 'create') throw new Error('HTTP 403');
    return '';
  }), /允许 GitHub Actions 创建 PR.*403/);
  assert.deepEqual(staged, ['catalog/audited-omp-version.txt', 'catalog/gaps.json', 'catalog/gaps.md']);
  assert.deepEqual(branches, ['HEAD:refs/heads/omp-ui/19.4.12']);
  assert.equal(readFileSync(join(root, 'catalog/audited-omp-version.txt'), 'utf8'), '19.4.12\n');
  assert.equal(readFileSync(join(out, 'gaps.md'), 'utf8'), 'Report fixture');
});

test('已有分支时只刷新 PR 摘要，保留人工提交和 PR 备注', t => {
  const { root, out } = reportFixture(t);
  let body;
  publishReport(root, out, 'main', (cmd, args) => {
    if (cmd === 'git') {
      assert.equal(args[0], 'ls-remote', '既有分支不得被修改');
      return 'abc refs/heads/omp-ui/19.4.12';
    }
    if (args[1] === 'list') return JSON.stringify([{ number: 42,
      body: '审阅中的备注\n\n<!-- omp-ui-audit:start -->\nOld report\n<!-- omp-ui-audit:end -->' }]);
    assert.deepEqual(args.slice(0, 3), ['pr', 'edit', '42']);
    body = readFileSync(args.at(-1), 'utf8');
    return '';
  });
  assert.match(body, /审阅中的备注/);
  assert.match(body, /New preference/);
  assert.doesNotMatch(body, /Old report/);
});
