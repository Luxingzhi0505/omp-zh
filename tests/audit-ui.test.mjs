import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { parseLocaleUpdate } from '../extensions/omp-zh.ts';
import { checkRevision } from '../scripts/check-locale-revision.mjs';
import { audit } from '../scripts/audit-ui.mjs';

const settings = (id, description) => `register({ id: '${id}', type: 'string', ui: { description: ${description} } });`;
const base = 'pi-coding-agent/src/';
const pickers = `${base}ui/overlays/pickers/`;

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'omp-audit-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (side, file, source) => {
    const path = join(root, side, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  };
  for (const side of ['old', 'new']) {
    put(side, `${base}settings.ts`, '');
    put(side, 'pi-tui/src/index.ts', '');
  }
  const run = (extra = []) => spawnSync(process.execPath, [
    'scripts/audit-ui.mjs', '--old-dir', join(root, 'old'), '--new-dir', join(root, 'new'), '--out', join(root, 'out'), ...extra,
  ], { encoding: 'utf8' });
  return { root, put, run, output: file => readFileSync(join(root, 'out', file), 'utf8') };
}

test('提取改写和新增文案，按已接入路径区分保留项和待接入项', t => {
  const { put, run, output } = fixture(t);
  put('old', `${base}settings.ts`, settings('one', '"Old wording"') + settings('two', '"Only moved"'));
  put('new', `${base}settings.ts`, [
    '', settings('one', '"New wording"'), settings('two', '"Only moved"'),
    settings('three', '`Count ${n} by ${owner}`'), settings('four', '"Show changelog"'),
    settings('five', '`Enabled · npm · v${release} · ${used}/${capacity} features`'),
    `const schema = { ui: { description: "Configuration schema" } };`,
  ].join('\n'));
  put('new', `${base}slash-commands/builtin-example.ts`, `
    const commands = [{ name: "changelog", description: "Show changelog", handler() {} },
      { name: "another", description: "New command documentation", handler() {} }];
    const schema = Type.Object({ label: Type.String({ description: "Tool parameter schema" }) });
  `);
  put('new', `${pickers}random-picker.tsx`, `
    const schema = Type.Object({ label: Type.String({ label: "Tool schema in UI source" }) });
    <picker title="New panel" description="New panel caption" />;
  `);
  put('new', `${pickers}model-hub.tsx`, `<picker title="Models" noun="models" columns={[{ head: "Int" }, { head: "Thinking" }]}
    items={[{ id: "role:slow", label: "SLOW", detail: "Thinking", title: "Model hover" }]}
    level={{ steps:[{ label:"High" }] }}><chart title="Frontier" xLabel="$/M" yLabel="Int" />
    <text key="frontier-head" text="Frontier" role="omp.picker.title" />
    <text aria-hidden="true" message={() => "New banner"} />
    </picker>;`);
  put('new', `${pickers}agents-hub.tsx`, `<picker title="Agents" placeholder="Search agents…" items={[
    { id: "agent:bundled:reviewer", label: "reviewer", detail: "New reviewer description" }
  ]} />;`);
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  const raw = output('gaps.json');
  const { from, to, entries } = JSON.parse(raw);
  assert.deepEqual([from, to], ['fixture-old', 'fixture-new']);
  const fixtureFiles = new Set([
    `${base}settings.ts`, `${base}slash-commands/builtin-example.ts`,
    `${pickers}random-picker.tsx`, `${pickers}model-hub.tsx`, `${pickers}agents-hub.tsx`,
  ]);
  const result = entries.filter(e => e.sources.some(source =>
    fixtureFiles.has(source.slice(0, source.lastIndexOf(':'))),
  )).map(e => `${e.scope}/${e.field}/${e.text}/${e.status}`);
  assert.deepEqual(result.sort(), [
    'agents/detail/New reviewer description/missing', 'agents/label/reviewer/keep',
    'commands/description/New command documentation/missing',
    'models/detail/Thinking/keep', 'models/label/High/keep', 'models/label/SLOW/keep',
    'models/message/New banner/missing', 'models/text/Frontier/keep', 'models/title/Frontier/keep', 'models/title/Model hover/keep',
    'models/xLabel/$/M/keep', 'models/yLabel/Int/keep',
    'settings/description/Count {0} by {1}/needs-hook', 'settings/description/Show changelog/missing',
    'settings/description/New wording/missing', 'unrouted/description/New panel caption/needs-hook',
    'unrouted/title/New panel/needs-hook',
  ].sort());
  assert.deepEqual(entries.find(e => e.text === 'New wording').sources, [`${base}settings.ts:2`]);
  assert.match(output('gaps.md'), /New reviewer description/);
  assert.equal(run().status, 0);
  assert.equal(output('gaps.json'), raw);
});

function update(translations, revision = 1) {
  return JSON.stringify({ schema: 1, revision, translations: {
    commands: {}, settings: {}, models: {}, agents: {}, 'agent-activity': {}, ...translations,
  } });
}

test('词表只接受有界静态词条；修订比较忽略键序和空白', () => {
  const first = update({ commands: { 'New\ncommand': '新\n命令', Close: '关闭' } });
  const reordered = update({ commands: { Close: '关闭', 'New\ncommand': '新\n命令' } });
  assert.equal(parseLocaleUpdate(first)?.translations.commands['New\ncommand'], '新\n命令');
  assert.equal(checkRevision(reordered, first).revision, 1);
  assert.throws(() => checkRevision(update({ commands: { Close: '退出' } }), first), /revision/);
  assert.equal(checkRevision(update({}, 2), first).revision, 2);
  assert.throws(() => checkRevision(first, update({}, 4)), /revision/);
  for (const bad of [
    '', 'null', first.slice(0, -1), `"${'a'.repeat(512 * 1024)}"`, update({ foreign: {} }),
    update({ settings: [] }), update({ settings: { ' ': '空' } }), update({ settings: { Title: ' ' } }),
    update({ settings: { ['__proto__']: '危险' } }), update({ settings: { Title: 'constructor' } }),
    update({ settings: { 'Bad\tLabel': '不允许' } }), update({ settings: { Bad: '孤立\uD800' } }),
    update({ settings: { 'Found ${n}': '找到' } }), update({ settings: { Found: '找到{0}' } }),
    update({ settings: { '/Found .+/i': '找到' } }),
    update({ settings: { Found: ['找到'] } }), update({ settings: { Found: null } }),
    update({}, 0), update({}, Number.MAX_SAFE_INTEGER + 1),
  ]) assert.equal(parseLocaleUpdate(bad), undefined, bad.slice(0, 50));
});

test('推进基线后仍跟踪旧缺口，只清理同分区命中和保留项', async t => {
  const { root, put } = fixture(t);
  const old = `${base}settings.ts`;
  for (const side of ['old', 'new']) {
    put(side, old, settings('one', '"Older translation"') + settings('two', '"Old pending"'));
  }
  put('catalog', 'updates.json', update({ settings: { 'Older translation': '旧译文' }, commands: { 'Old pending': '待办' } }));
  put('catalog', 'pending-gaps.json', JSON.stringify([
    ...['Older translation', 'Old pending'].map(text => ({ scope: 'settings', field: 'description', text, sources: [`${old}:99`], status: 'missing' })),
    { scope: 'models', field: 'label', text: 'High', sources: [`${pickers}model-hub.tsx:21`], status: 'keep' },
  ]));
  const opts = { from: 'fixture-old', to: 'fixture-new', oldDir: join(root, 'old'), newDir: join(root, 'new') };
  const dir = join(root, 'catalog');
  const data = await audit(opts, dir);
  assert.deepEqual(data.entries, [{ scope: 'settings', field: 'description', text: 'Old pending',
    sources: [`${old}:1`, `${old}:99`], status: 'missing' }]);
  put('catalog', 'updates.json', '{');
  await assert.rejects(audit(opts, dir), /updates\.json/);
});

test('语法或参数错误不会生成空缺口报告', t => {
  const { put, run } = fixture(t);
  assert.equal(run(['--from', '19.4.10']).status, 1);
  put('new', `${base}settings.ts`, 'const broken = ;');
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /settings\.ts:1/);
});
