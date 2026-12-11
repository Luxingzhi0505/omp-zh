import { execFileSync, execSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { markdown } from './audit-ui.mjs';

const baselinePath = 'catalog/audited-omp-version.txt';
const versionPattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const start = '<!-- omp-ui-audit:start -->';
const end = '<!-- omp-ui-audit:end -->';

export function selectVersion(baseline, requested, lookup) {
  const target = requested || JSON.parse(lookup());
  if (typeof target !== 'string' || !versionPattern.test(target) || !versionPattern.test(baseline)) {
    throw new Error('Expected a stable X.Y.Z npm version');
  }
  const before = baseline.split('.').map(BigInt);
  const after = target.split('.').map(BigInt);
  for (let i = 0; i < before.length; i++) {
    if (after[i] !== before[i]) return after[i] > before[i] ? target : undefined;
  }
}

export function publishReport(root, out, base, run) {
  const report = JSON.parse(readFileSync(join(out, 'gaps.json'), 'utf8'));
  if (!selectVersion(report.from, report.to)) throw new Error('Audit report does not advance the baseline');
  const branch = `omp-ui/${report.to}`;
  const ref = `refs/heads/${branch}`;
  if (!run('git', ['ls-remote', '--heads', 'origin', ref]).trim()) {
    run('git', ['switch', '-c', branch]);
    writeFileSync(join(root, baselinePath), `${report.to}\n`);
    const paths = [baselinePath];
    for (const file of ['gaps.json', 'gaps.md']) {
      const path = `catalog/${file}`;
      copyFileSync(join(out, file), join(root, path));
      paths.push(path);
    }
    run('git', ['add', '--', ...paths]);
    run('git', ['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com',
      'commit', '-m', `Audit omp ${report.to}`]);
    run('git', ['push', 'origin', `HEAD:${ref}`]);
  }
  const [pr] = JSON.parse(run('gh', ['pr', 'list', '--base', base, '--head', branch, '--state', 'open', '--json', 'number,body']));
  // GitHub caps the PR body. Full JSON and Markdown are uploaded separately.
  const summary = markdown(report, 20);
  const block = [start, summary.length <= 32_000 ? summary : markdown(report, 0),
    '人工审译后再合并：见 README「跟进 omp 新版本」。', end].join('\n');
  const previous = pr?.body?.trim() ?? '';
  const first = previous.indexOf(start);
  const last = previous.indexOf(end, first + start.length);
  const body = first >= 0 && last >= 0
    ? previous.slice(0, first) + block + previous.slice(last + end.length)
    : [previous, block].filter(Boolean).join('\n\n');
  const bodyFile = join(out, 'pr-body.md');
  writeFileSync(bodyFile, body);
  if (pr) {
    run('gh', ['pr', 'edit', String(pr.number), '--body-file', bodyFile]);
  } else {
    try {
      run('gh', ['pr', 'create', '--base', base, '--head', branch, '--title', `审译 omp ${report.to} 界面文案`, '--body-file', bodyFile]);
    } catch (error) {
      throw new Error(`创建报告 PR 失败：请确认仓库允许 GitHub Actions 创建 PR。${error.message}`, { cause: error });
    }
  }
}

if (import.meta.main) {
  const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const [action, arg, extra] = process.argv.slice(2);
    const root = process.cwd();
    if (action === 'version') {
      const baseline = readFileSync(baselinePath, 'utf8').trim();
      const version = selectVersion(baseline, arg, () => execSync(
        'npm view @oh-my-pi/pi-coding-agent@latest version --json --registry https://registry.npmjs.org',
        { encoding: 'utf8', timeout: 30_000 },
      ));
      if (version) console.log(version);
    } else if (action === 'publish' && arg && extra) {
      publishReport(root, resolve(arg), extra, run);
    } else {
      throw new Error('Usage: watch-omp.mjs version [X.Y.Z] | publish REPORT_DIR DEFAULT_BRANCH');
    }
  } catch (error) {
    console.error(`watch-omp: ${error.message}`);
    process.exitCode = 1;
  }
}
