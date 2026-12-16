import assert from 'node:assert/strict';
import { localizePendingNative } from '../extensions/omp-zh/pending-native.ts';

const usage = { id: 'usage', k: 'overlay', p: { role: 'omp.overlay.usage', head: 'Usage' }, c: [
  { id: 'usage/tabs', k: 'tabs', p: { items: [{ id: 'overview', label: 'Overview' }, { id: 'detail', label: 'Details' }] } },
  { id: 'usage/name', k: 'text', p: { role: 'omp.usage.provider.name', spans: [{ t: 'OpenAI Codex' }] } },
  { id: 'usage/stats', k: 'text', p: { spans: [{ t: '4 active days · longest streak 3 days' }] } },
  { id: 'usage/window', k: 'text', p: { spans: [{ t: '5 hours' }, { t: ' left' }] } },
  { id: 'usage/requests', k: 'text', p: { spans: [{ t: '1.4K requests' }] } },
  { id: 'usage/reset', k: 'text', p: { spans: [{ t: 'resets in 1h45m' }] } },
] };
const usageFrame = [['add', 'usage', 'root', null, usage]];
localizePendingNative(usageFrame, () => undefined);
const translatedUsage = usageFrame[0][4];
assert.equal(translatedUsage.p.head, '用量');
assert.deepEqual(translatedUsage.c[0].p.items, [{ id: 'overview', label: '概览' }, { id: 'detail', label: '详情' }]);
assert.deepEqual(translatedUsage.c[1], usage.c[1]);
assert.equal(translatedUsage.c[2].p.spans[0].t, '活跃 4 天 · 最长连续 3 天');
assert.equal(translatedUsage.c[3].p.spans[0].t, '5 小时');
assert.equal(translatedUsage.c[3].p.spans[1].t, ' 剩余');
assert.equal(translatedUsage.c[4].p.spans[0].t, '1.4K 次请求');
assert.equal(translatedUsage.c[5].p.spans[0].t, '1h45m 后重置');
const usageDelta = [['set', 'usage/window', { spans: [{ t: '7 days' }] }]];
localizePendingNative(usageDelta, () => [{ kind: 'overlay', props: () => usage.p }, { kind: 'text', props: () => usage.c[3].p }]);
assert.equal(usageDelta[0][2].spans[0].t, '7 天');

const approval = { id: 'approval', k: 'col', p: { role: 'omp.approval' }, c: [
  { id: 'approval/actions', k: 'row', p: { role: 'omp.actions' }, c: [
    { id: 'approval/actions/deny', k: 'button', p: { role: 'omp.btn', text: 'Deny', title: 'Deny this call  esc', actions: { click: 'deny' }, keys: ['esc'] } },
    { id: 'approval/actions/expand', k: 'button', p: { role: 'omp.btn', text: 'Details', actions: { click: 'expand' } } },
  ] },
  { id: 'approval/choices/remember', k: 'item', p: { role: 'omp.approval.choice', label: [{ t: '☐ ', s: 'dim' }, { t: 'Remember across sessions' }] } },
  { id: 'approval/details', k: 'text', p: { text: 'Deny', spans: [{ t: 'Remember across sessions' }] } },
] };
const ops = [['add', 'approval', 'root', null, approval]];
localizePendingNative(ops, () => undefined);
const result = ops[0][4];
assert.equal(result.c[0].c[0].p.text, '拒绝');
assert.equal(result.c[0].c[0].p.title, 'Deny this call  esc');
assert.deepEqual(result.c[0].c[0].p.actions, { click: 'deny' });
assert.deepEqual(result.c[0].c[0].p.keys, ['esc']);
assert.equal(result.c[0].c[1].p.text, '详情');
assert.equal(result.c[1].p.label[1].t, '跨会话记住');
assert.deepEqual(result.c[2], approval.c[2]);
const path = [{ kind: 'col', props: () => approval.p }, { kind: 'row', props: () => ({ role: 'omp.actions' }) }, { kind: 'button', key: () => 'expand', props: () => ({ role: 'omp.btn', actions: { click: 'expand' }, text: 'Less' }) }];
const delta = [['set', 'approval/actions/expand', { text: 'Less' }]];
localizePendingNative(delta, () => path);
assert.equal(delta[0][2].text, '收起');
const chat = [['set', 'chat/message', { text: 'Deny' }]];
localizePendingNative(chat, () => [{ kind: 'text', props: () => ({ text: 'Deny' }) }]);
assert.equal(chat[0][2].text, 'Deny');

const device = { k: 'picker', id: 'device', p: { title: 'Microphone', noun: 'devices', empty: 'No microphones', subtitle: 'A remote viewer takes both microphone and speaker', items: [{ id: 'Deny', label: 'No microphones' }], selected: 'Deny' } };
const popup = { k: 'overlay', id: 'popup', p: { role: 'omp.autocomplete' }, c: [{ k: 'list', id: 'popup/list', p: { empty: 'No items' } }] };
const hook = { k: 'list', id: 'hook', p: { role: 'omp.hook-select.options', empty: 'No matching options' } };
const jobs = { k: 'row', id: 'jobs', p: { role: 'omp.hud.job', actions: { click: 'jobs.open=secret', menu: [{ id: 'jobs.open=secret', label: 'Show job details' }, { id: 'jobs.cancel=secret', label: 'Cancel job', danger: true }] }, aria: 'Cancel job' } };
const frame = [['add', 'root', 'layer', null, { k: 'col', c: [device, popup, hook, jobs] }]];
localizePendingNative(frame, () => undefined);
const [d, p, h, j] = frame[0][4].c;
assert.equal(d.p.title, '麦克风');
assert.equal(d.p.empty, '没有麦克风');
assert.equal(d.p.subtitle, '远程查看者会同时占用麦克风和扬声器');
assert.deepEqual(d.p.items, device.p.items);
assert.equal(d.p.selected, 'Deny');
assert.equal(p.c[0].p.empty, '没有项目');
assert.equal(h.p.empty, '没有匹配的选项');
assert.equal(j.p.actions.menu[0].label, '显示任务详情');
assert.equal(j.p.actions.menu[1].label, '取消任务');
assert.equal(j.p.actions.menu[1].id, 'jobs.cancel=secret');
assert.equal(j.p.aria, 'Cancel job');
const jobDelta = [['set', 'jobs', { actions: { click: 'console.show=abc', menu: [
  { id: 'console.show=abc', label: 'Show console' },
  { id: 'console.kill=abc', label: 'Force kill', danger: true },
] } }]];
localizePendingNative(jobDelta, () => [{ kind: 'row', props: () => jobs.p }]);
assert.deepEqual(jobDelta[0][2].actions.menu, [
  { id: 'console.show=abc', label: '显示控制台' },
  { id: 'console.kill=abc', label: '强制终止', danger: true },
]);
const deviceDelta = [['set', 'device', { empty: 'No speakers' }]];
localizePendingNative(deviceDelta, () => [{ kind: 'picker', props: () => device.p }]);
assert.equal(deviceDelta[0][2].empty, '没有扬声器');
const arbitrary = [['add', 'other', 'root', null, { k: 'picker', p: {
  title: 'Microphone', noun: 'devices', subtitle: 'User content', empty: 'No microphones',
} }]];
localizePendingNative(arbitrary, () => undefined);
assert.equal(arbitrary[0][4].p.empty, 'No microphones');
