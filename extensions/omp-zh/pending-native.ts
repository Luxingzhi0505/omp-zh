import { localizeUsageProps } from './usage.ts';

type Props = Record<string, unknown>;
type NativeNode = { kind?: string; props?: () => unknown; key?: () => string | undefined };
type ResolveNativeNode = (id: string) => readonly NativeNode[] | null | undefined;
type Context = 'approval' | 'console' | 'autocomplete' | 'context' | 'usage';

const roots = new Set<string>();
const obj = (value: unknown): Props | undefined =>
	typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Props : undefined;

function contextFor(props: Props | undefined): Context | undefined {
	if (props?.role === 'omp.overlay.usage') return 'usage';
	if (props?.role === 'omp.approval') return 'approval';
	if (props?.role === 'omp.overlay.console') return 'console';
	if (props?.role === 'omp.autocomplete') return 'autocomplete';
	if (props?.role === 'omp.context') return 'context';
	if (props?.role === 'omp.overlay.report' && Array.isArray(props.head) && obj(props.head[0])?.t === 'Context') return 'context';
}

const approvalButtons: Record<string, Record<string, string>> = {
	deny: { Deny: '拒绝' },
	expand: { Details: '详情', Less: '收起', 'Show all': '显示全部', 'Show less': '收起' },
};
const consoleButtons: Record<string, Record<string, string>> = {
	minimize: { Minimize: '最小化' },
};
const menuLabels: Record<string, string> = {
	'jobs.open': '显示任务详情', 'jobs.cancel': '取消任务',
	'console.show': '显示控制台', 'console.kill': '强制终止',
};
const menuEnglish: Record<string, string> = {
	'jobs.open': 'Show job details', 'jobs.cancel': 'Cancel job',
	'console.show': 'Show console', 'console.kill': 'Force kill',
};

const contextLabels: Record<string, string> = {
	'Context': '上下文', 'System Prompt': '系统提示词', 'Instruction Files': '指令文件',
	'Skills': '技能', 'Built-in Tools': '内置工具', 'Custom Tools': '自定义工具',
	'User / Developer Messages': '用户 / 开发者消息', 'Assistant Messages': '助手消息',
	'Assistant Thinking': '助手思考', 'Tool Calls': '工具调用', 'Tool Output': '工具输出',
	'Auto-Compact Buffer': '自动压缩缓冲区', 'Free Space': '可用空间',
	'Category totals split Used by estimated share; the entries inside may not add up to them.':
		'分类总量按估算比例分配已用量；其中各条目的用量之和可能不等于分类总量。',
	'Close': '关闭', 'Back': '返回',
};
function contextText(text: string): string {
	const exact = contextLabels[text];
	if (exact) return exact;
	return text
		.replace(/^ of (.+) tokens · (.+)$/, ' / $1 token · $2')
		.replace(/^(.+) left before auto-compaction at (.+)$/, '距 $2 自动压缩还剩 $1')
		.replace(/^Past auto-compaction at (.+)$/, '已超过 $1 自动压缩阈值')
		.replace(/^(.+) free$/, '剩余 $1')
		.replace(/^Auto-compaction at (.+) · (.+) tokens$/, '$1 时自动压缩 · $2 token')
		.replace(/^Context usage by category$/, '按分类显示上下文用量')
		.replace(/^(Free space|Autocompact buffer|System Prompt|Instruction Files|Skills|Built-in Tools|Custom Tools|User \/ Developer Messages|Assistant Messages|Assistant Thinking|Tool Calls|Tool Output) · (.+) tokens \((.+)\)$/, (_, label, amount, share) =>
			`${contextLabels[label] ?? (label === 'Free space' ? '可用空间' : '自动压缩缓冲区')} · ${amount} token（${share}）`);
}
function contextSpans(value: unknown): unknown {
	if (!Array.isArray(value)) return value;
	let changed = false;
	const spans = value.map(span => {
		const data = obj(span);
		if (typeof data?.t !== 'string') return span;
		const t = contextText(data.t);
		if (t === data.t) return span;
		changed = true;
		return { ...data, t };
	});
	return changed ? spans : value;
}

function localizeProps(props: Props, kind: string | undefined, key: string | undefined, context: Context | undefined, button?: string): Props {
	let out: Props | undefined;
	const set = (field: string, value: unknown) => { if (value !== props[field]) (out ??= { ...props })[field] = value; };
	const role = props.role;
	if (context === 'usage') return localizeUsageProps(props, kind);
	if (context === 'context') {
		if (role === 'omp.overlay.report' && Array.isArray(props.head)) {
			let head = contextSpans(props.head) as unknown[];
			const category = obj(head[1]);
			if (typeof category?.t === 'string' && category.t.startsWith(' · ')) {
				const translated = contextLabels[category.t.slice(3)];
				if (translated) {
					head = head.slice();
					head[1] = { ...category, t: ` · ${translated}` };
				}
			}
			set('head', head);
		}
		if (kind === 'item' && Array.isArray(props.label)) set('label', contextSpans(props.label));
		if (role === 'omp.context.used' && Array.isArray(props.spans)) set('spans', contextSpans(props.spans));
		if ((role === 'omp.context.room' || ((kind === 'button' || kind === 'text') && (button === 'close' || button === 'back'))) &&
			typeof props.text === 'string') set('text', contextText(props.text));
		if (kind === 'text' && Array.isArray(props.spans) && props.spans.length === 1) {
			const span = obj(props.spans[0]);
			if (span?.t === 'Category totals split Used by estimated share; the entries inside may not add up to them.')
				set('spans', contextSpans(props.spans));
		}
		if (kind === 'meter') {
			for (const field of ['parts', 'marks']) {
				const values = props[field];
				if (!Array.isArray(values)) continue;
				let changed = false;
				const translated = values.map(value => {
					const entry = obj(value);
					const name = field === 'parts' ? 'label' : 'title';
					if (typeof entry?.[name] !== 'string') return value;
					const text = contextText(entry[name] as string);
					if (text === entry[name]) return value;
					changed = true;
					return { ...entry, [name]: text };
				});
				if (changed) set(field, translated);
			}
			if (typeof props.aria === 'string') set('aria', contextText(props.aria));
		}
	}
	if (kind === 'picker' && props.noun === 'devices' &&
		(props.title === 'Microphone' || props.title === 'Speaker') &&
		props.subtitle === 'A remote viewer takes both microphone and speaker') {
		set('title', props.title === 'Microphone' ? '麦克风' : '扬声器');
		set('subtitle', '远程查看者会同时占用麦克风和扬声器');
		if (props.empty === 'No microphones') set('empty', '没有麦克风');
		if (props.empty === 'No speakers') set('empty', '没有扬声器');
	}
	if (role === 'omp.hook-select.options' && props.empty === 'No matching options') set('empty', '没有匹配的选项');
	if (context === 'autocomplete' && kind === 'list' && props.empty === 'No items') set('empty', '没有项目');
	if (role === 'omp.hud.job') {
		const actions = obj(props.actions);
		if (actions && Array.isArray(actions.menu)) {
			let changed = false;
			const menu = actions.menu.map((entry: unknown) => {
				const item = obj(entry);
				const id = typeof item?.id === 'string' ? item.id.split('=', 1)[0] : '';
				if (!item || !menuLabels[id] || item.label !== menuEnglish[id]) return entry;
				changed = true;
				return { ...item, label: menuLabels[id] };
			});
			if (changed) set('actions', { ...actions, menu });
		}
	}
	if (context === 'approval' && role === 'omp.approval.choice' && key === 'remember' && Array.isArray(props.label)) {
		const label = props.label.map(span => {
			const data = obj(span);
			return data?.t === 'Remember across sessions' ? { ...data, t: '跨会话记住' } : span;
		});
		if (label.some((span, i) => span !== (props.label as unknown[])[i])) set('label', label);
	}
	const labels = context === 'approval' ? approvalButtons : context === 'console' ? consoleButtons : undefined;
	if (labels && button && typeof props.text === 'string' && labels[button]?.[props.text]) set('text', labels[button][props.text]);
	if (context === 'console' && kind === 'text' && Array.isArray(props.spans) &&
		props.spans.length === 1 && obj(props.spans[0])?.t === 'Keys go to the program') {
		set('spans', [{ ...obj(props.spans[0]), t: '按键将发送给程序' }]);
	}
	return out ?? props;
}

function buttonId(props: Props | undefined, key: string | undefined, inherited?: string): string | undefined {
	if (props?.role !== 'omp.btn') return inherited;
	const click = obj(props.actions)?.click;
	return typeof click === 'string' ? click : key;
}

function tree(value: unknown, inherited?: Context, inheritedButton?: string, rootId?: string): unknown {
	const node = obj(value);
	if (!node) return value;
	const props = obj(node.p);
	const own = contextFor(props);
	const id = typeof node.id === 'string' ? node.id : rootId;
	if (id && (own || props?.role === 'omp.hook-select.options' || props?.role === 'omp.hud.job' ||
		(node.k === 'picker' && props?.noun === 'devices' &&
			(props.title === 'Microphone' || props.title === 'Speaker') &&
			props.subtitle === 'A remote viewer takes both microphone and speaker'))) roots.add(id);
	const context = own ?? inherited;
	const key = typeof node.id === 'string' ? node.id.slice(node.id.lastIndexOf('/') + 1) : undefined;
	const button = buttonId(props, key, inheritedButton);
	const p = props ? localizeProps(props, typeof node.k === 'string' ? node.k : undefined, key, context, button) : node.p;
	let children = node.c;
	if (Array.isArray(children)) {
		let next: unknown[] | undefined;
		for (let i = 0; i < children.length; i++) {
			const child = tree(children[i], context, button);
			if (child !== children[i]) (next ??= children.slice())[i] = child;
		}
		children = next ?? children;
	}
	return p === node.p && children === node.c ? value : { ...node, p, ...(children !== undefined ? { c: children } : {}) };
}

/** Localize only recognized native UI fields; never mutate host nodes or action payloads. */
export function localizePendingNative(ops: unknown[], resolve: ResolveNativeNode): void {
	for (const op of ops) {
		if (!Array.isArray(op) || typeof op[1] !== 'string') continue;
		const [type, id] = op;
		if (type === 'del') {
			for (const root of roots) if (root === id || root.startsWith(`${id}/`)) roots.delete(root);
			continue;
		}
		if (type !== 'add' && type !== 'set' && type !== 'text' && type !== 'splice') continue;
		if (type !== 'add' && ![...roots].some(root => id === root || id.startsWith(`${root}/`))) continue;
		const path = resolve(id);
		let context: Context | undefined;
		let button: string | undefined;
		for (const node of path ?? []) {
			const props = obj(node.props?.());
			context = contextFor(props) ?? context;
			button = buttonId(props, node.key?.(), button);
		}
		if (type === 'add') {
			op[4] = tree(op[4], context, button, id);
			continue;
		}
		const node = path?.at(-1);
		const current = obj(node?.props?.());
		if (!node || !current) continue;
		if (type === 'set') {
			const delta = obj(op[2]);
			if (!delta) continue;
			const merged = { ...current, ...delta };
			const localized = localizeProps(merged, node.kind, node.key?.(), context, button);
			if (localized !== merged) {
				const next = { ...delta };
				for (const key of Object.keys(delta)) if (localized[key] !== merged[key]) next[key] = localized[key];
				op[2] = next;
			}
		} else if (node.kind === 'text' && typeof current.text === 'string') {
			const localized = localizeProps(current, node.kind, node.key?.(), context, button);
			if (localized.text !== current.text) op.splice(0, op.length, 'text', id, 'replace', localized.text);
		}
	}
}
