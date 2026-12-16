type Props = Record<string, unknown>;
const object = (v: unknown): Props | undefined => typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Props : undefined;
const labels: Record<string, string> = {
	'Usage': '用量', 'Overview': '概览', 'Details': '详情', 'Refresh': '刷新', 'Close': '关闭',
	'Updated': '更新于', 'ago': '前', 'Refreshing…': '正在刷新…', 'Tightest quota': '最紧配额',
	'Past year': '过去一年', 'Last 30 days': '过去 30 天', 'Busiest day': '最忙的一天',
	'Quotas': '配额', 'Activity': '活动', 'Less': '少', 'More': '多', ' left': ' 剩余',
	'No quotas reported': '未报告配额', 'Every quota untouched': '所有配额均未使用',
	'History unavailable': '历史记录不可用', 'Loading…': '加载中…', 'No activity yet': '暂无活动',
	'No activity': '无活动', 'Syncing': '正在同步', 'Loading usage history…': '正在加载用量历史…',
	'Usage history unavailable.': '用量历史不可用。', 'No usage yet': '暂无用量',
	'No usage data': '没有用量数据', 'No usage data available.': '没有可用的用量数据。',
	'Nothing used on any quota yet.': '尚未使用任何配额。', 'Untouched': '未使用',
	'Limit': '限额', 'Account': '账号', 'Left': '剩余', 'Resets': '重置', 'Notes': '备注',
	'Exhausted': '已耗尽', 'Under pressure': '额度紧张', 'OK': '正常', 'Unknown': '未知',
	'Session AI Credits': '本次会话 AI 点数', 'Reported this session': '本次会话已报告',
	'request': '请求', 'requests': '请求',
	'Quotas show here once a signed-in provider reports usage, and the calendar fills in as you work.': '登录的服务商报告用量后，配额会显示在这里；使用过程中日历也会逐渐填充。',
	'These providers report no quota windows to track': '这些服务商没有报告可跟踪的配额周期',
	"Each quota shows the mean across a provider's accounts; it resets with the fullest one": '每项配额显示服务商各账号的平均值，重置时间以最满的账号为准',
};
const months: Record<string, string> = { Jan:'1月', Feb:'2月', Mar:'3月', Apr:'4月', May:'5月', Jun:'6月', Jul:'7月', Aug:'8月', Sep:'9月', Oct:'10月', Nov:'11月', Dec:'12月' };
const days: Record<string, string> = { Mon:'周一', Tue:'周二', Wed:'周三', Thu:'周四', Fri:'周五', Sat:'周六', Sun:'周日' };
function text(value: string): string {
	if (labels[value]) return labels[value];
	return value
		.replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/g, m => days[m])
		.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, m => months[m])
		.replace(/\b(\d+(?:\.\d+)?[KMB]?) requests?\b/g, '$1 次请求')
		.replace(/\b(\d+) providers?\b/g, '$1 个服务商')
		.replace(/\b(\d+) accounts?\b/g, '$1 个账号')
		.replace(/\b(\d+) active days? · longest streak (\d+) days?\b/g, '活跃 $1 天 · 最长连续 $2 天')
		.replace(/\b(\d+) (hours?|days?|weeks?)\b/g, (_, n, unit) => `${n} ${unit.startsWith('hour') ? '小时' : unit.startsWith('day') ? '天' : '周'}`)
		.replace(/\bresets in ([\w.]+)\b/g, '$1 后重置')
		.replace(/^No activity in the last (\d+) weeks$/, '过去 $1 周没有活动')
		.replace(/^Usage history unavailable \((.*)\)\.$/, '用量历史不可用（$1）。')
		.replace(/^Refresh failed: (.*)$/, '刷新失败：$1')
		.replace(/^(\d+) resets? banked$/, '已留存 $1 次重置')
		.replace(/^(\d+) saved resets?$/, '已保存 $1 次重置')
		.replace(/^(\d+) usable now$/, '目前可用 $1 次')
		.replace(/^(.+): no usage data$/, '$1：没有用量数据')
		.replace(/^(\d+) more in Details$/, '详情中还有 $1 项');
}
function spans(value: unknown): unknown {
	if (!Array.isArray(value)) return value;
	let changed = false;
	const result = value.map(item => { const p = object(item); if (typeof p?.t !== 'string') return item; const t = text(p.t); if (t === p.t) return item; changed = true; return { ...p, t }; });
	return changed ? result : value;
}
export function localizeUsageProps(props: Props, kind?: string): Props {
	let out: Props | undefined;
	const set = (key: string, value: unknown) => { if (value !== props[key]) (out ??= { ...props })[key] = value; };
	for (const field of ['head', 'text', 'label', 'title', 'aria', 'summary', 'k', 'v']) {
		const value = props[field];
		if (typeof value === 'string' && props.role !== 'omp.usage.provider.name') set(field, text(value));
		else if (Array.isArray(value)) set(field, spans(value));
	}
	if (props.role !== 'omp.usage.provider.name') set('spans', spans(props.spans));
	if (kind === 'chart' && Array.isArray(props.tips)) {
		let changed = false;
		const tips = props.tips.map(row => Array.isArray(row) ? row.map(value => {
			if (typeof value !== 'string') return value;
			const translated = text(value).replace('No activity', '无活动');
			changed ||= translated !== value;
			return translated;
		}) : row);
		if (changed) set('tips', tips);
	}
	for (const field of ['items', 'cols', 'rows']) {
		const values = props[field];
		if (!Array.isArray(values)) continue;
		let changed = false;
		const next = values.map(value => {
			if (typeof value === 'string') { const translated = kind === 'chart' ? ({ M: '一', W: '三', F: '五' }[value] ?? text(value)) : value; changed ||= translated !== value; return translated; }
			const p = object(value); if (!p) return value;
			let entry = localizeUsageProps(p);
			const cells = object(p.cells);
			if (cells) { let updated: Props | undefined; for (const [key, cell] of Object.entries(cells)) { if (key === 'account') continue; const v = spans(cell); if (v !== cell) (updated ??= { ...cells })[key] = v; } if (updated) entry = { ...entry, cells: updated }; }
			changed ||= entry !== value; return entry;
		});
		if (changed) set(field, next);
	}
	return out ?? props;
}
