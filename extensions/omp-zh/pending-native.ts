type Props = Record<string, unknown>;
type NativeNode = { kind?: string; props?: () => unknown; key?: () => string | undefined };
type ResolveNativeNode = (id: string) => readonly NativeNode[] | null | undefined;
type Context = 'approval' | 'console' | 'autocomplete';

const roots = new Set<string>();
const obj = (value: unknown): Props | undefined =>
	typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Props : undefined;

function contextFor(props: Props | undefined): Context | undefined {
	if (props?.role === 'omp.approval') return 'approval';
	if (props?.role === 'omp.overlay.console') return 'console';
	if (props?.role === 'omp.autocomplete') return 'autocomplete';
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

function localizeProps(props: Props, kind: string | undefined, key: string | undefined, context: Context | undefined, button?: string): Props {
	let out: Props | undefined;
	const set = (field: string, value: unknown) => { if (value !== props[field]) (out ??= { ...props })[field] = value; };
	const role = props.role;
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
