import { pathToFileURL } from "node:url";
import { resolve, join } from "node:path";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync, writeFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";

const home = mkdtempSync(join(tmpdir(), "omp-zh-test-"));
process.env.HOME = home;
process.env.USERPROFILE = home;
process.env.OMP_ZH_AUTO_UPDATE = "0";
mkdirSync(join(home, ".omp", "agent", "extensions"), { recursive: true });

const extPath = resolve("extensions/omp-zh.ts");
const { default: factory, localizeNativePanels } = await import(pathToFileURL(extPath).href);
assert.equal(typeof factory, "function", "default export is a factory");

const handlers = {};
let registered = null;
const pi = {
	on: (event, handler) => {
		handlers[event] = handler;
	},
	registerCommand: (name, options) => {
		registered = { name, options };
	},
};
factory(pi);
assert.ok(handlers.session_start, "subscribes to session_start");
assert.equal(registered.name, "omp-zh", "registers /omp-zh");

let capturedFactory = null;
await handlers.session_start({}, {
	ui: {
		addAutocompleteProvider: (f) => {
			capturedFactory = f;
		},
	},
});
assert.ok(capturedFactory, "installs autocomplete provider");

class MockProvider {
	constructor() {
		this.tag = "provider";
	}
	async getSuggestions() {
		assert.equal(this.tag, "provider", "receiver preserved");
		return {
			prefix: "/",
			items: [
				{
					value: "plan",
					label: "plan",
					description: "Plan: off",
					nativeDetail: "Toggle plan mode (agent plans before executing)",
					state: "off",
				},
				{
					value: "vibe",
					label: "vibe",
					description: "Vibe: blocked by plan mode",
					nativeDetail:
						"Toggle vibe mode (direct persistent fast/good worker sessions; read-only toolset)",
					state: "blocked by plan mode",
				},
				{
					value: "loop",
					label: "loop",
					description: "Loop: on (5 iterations)",
					nativeDetail:
						"Toggle loop mode. While enabled, the next prompt you send re-submits after every yield.",
					state: "on (5 iterations)",
				},
				{
					value: "compact",
					label: "compact",
					description: "Manually compact the session context",
				},
				{
					value: "annotate",
					label: "annotate",
					description:
						"Annotate a diff or text from a file, prompt, latest reply, or session (bundled)",
				},
				{ value: "unknown", label: "unknown", description: "Some unknown string" },
				"not-an-object",
			],
		};
	}
	applyCompletion() {
		assert.equal(this.tag, "provider", "receiver preserved for applyCompletion");
		return { lines: ["x"], cursorLine: 0, cursorCol: 1 };
	}
	trySyncSlashCompletion() {
		assert.equal(this.tag, "provider", "receiver preserved for sync path");
		return {
			prefix: "/",
			items: [{ value: "todo", label: "todo", description: "View or modify the agent's todo list" }],
		};
	}
	getInlineHint() {
		return "arguments";
	}
}

const wrapped = capturedFactory(new MockProvider());
assert.notEqual(wrapped, null, "wrapper returned");
const result = await wrapped.getSuggestions(["/"], 0, 1);
const [plan, vibe, loop, compact, annotate, unknown, raw] = result.items;

assert.equal(plan.value, "plan", "value untouched");
assert.equal(plan.description, "计划：关", "dynamic description");
assert.equal(plan.nativeDetail, "切换计划模式（先规划后执行）", "nativeDetail");
assert.equal(plan.state, "关", "state");
assert.equal(vibe.nativeDetail, "切换氛围模式（持久高速执行会话，只读工具集）", "vibe detail");
assert.equal(vibe.state, "被计划模式阻止", "vibe state");
assert.equal(loop.nativeDetail, "切换循环模式（每轮自动重发提示词，可限次数 / 时长或按命令结果判断）", "loop detail");
assert.equal(loop.state, "开（5 次迭代）", "loop state");
assert.equal(compact.description, "手动压缩会话上下文", "static description");
assert.equal(annotate.description, "审阅 diff 或文本并附加备注（内置）", "bundled source suffix");
assert.equal(unknown.description, "Some unknown string", "miss falls back to English");
assert.equal(raw, "not-an-object", "non-object passes through");

const modeItems = [
	{ value: "on", label: "on", description: "Enable this mode" },
	{ value: "off", label: "off", description: "Disable this mode" },
	{ value: "clear", label: "clear", description: "Leave the current preset for the configured role models" },
];
const modesProvider = capturedFactory({
	getSuggestions: () => ({ items: modeItems }),
	applyCompletion: () => undefined,
});
assert.deepEqual(modesProvider.getSuggestions().items, [
	{ value: "on", label: "on", description: "启用此模式" },
	{ value: "off", label: "off", description: "禁用此模式" },
	{ value: "clear", label: "clear", description: "退出当前预设，使用配置的角色模型" },
]);

const reloadProvider = capturedFactory({
	getSuggestions: () => ({ items: [
		{ value: "reload", label: "reload", description: "Reload: nothing held to fold; picks up disk edits" },
		{ value: "reload-held", label: "reload", description: "Reload: changes held to fold; /reload applies them now" },
	] }),
	applyCompletion: () => undefined,
});
assert.deepEqual(reloadProvider.getSuggestions().items.map(item => item.description), [
	"重载：没有需要折叠的内容；读取磁盘上的修改",
	"重载：有等待折叠的变更；执行 /reload 立即应用",
]);

assert.deepEqual(wrapped.applyCompletion([], 0, 0, {}, "/"), {
	lines: ["x"],
	cursorLine: 0,
	cursorCol: 1,
});
const sync = wrapped.trySyncSlashCompletion("/");
assert.equal(sync.items[0].description, "查看或修改待办", "sync path translated");
assert.equal(wrapped.getInlineHint([], 0, 0), "参数", "inline hint translated");

let finishSuggestion;
const delayedProvider = capturedFactory({
	getSuggestions: () => new Promise(resolve => { finishSuggestion = resolve; }),
	applyCompletion: () => {},
});
const pendingSuggestion = delayedProvider.getSuggestions(["/"], 0, 1);
const switchNotices = [];
const switchContext = { ui: { notify: message => switchNotices.push(message) } };
await registered.options.handler("off", switchContext);
finishSuggestion({ items: [{ value: "plan", description: "Plan: off" }] });
assert.equal((await pendingSuggestion).items[0].description, "Plan: off", "pending completion respects switch at delivery");
assert.equal((await wrapped.getSuggestions(["/"], 0, 1)).items[0].nativeDetail,
	"Toggle plan mode (agent plans before executing)", "disabled completion remains original");
assert.equal(wrapped.getInlineHint([], 0, 0), "arguments", "disabled hint remains original");
await registered.options.handler("", switchContext);
assert.match(switchNotices.at(-1), /\[omp-zh\] off ·/, "status reports disabled");
await registered.options.handler("on", switchContext);
assert.equal((await wrapped.getSuggestions(["/"], 0, 1)).items[0].description, "计划：关", "existing provider resumes localization");
assert.match(switchNotices.at(-1), /重新打开/, "switch explains existing panel limitation");
assert.equal(capturedFactory(wrapped), wrapped, "wrapping twice is idempotent");
const nonProvider = {};
assert.equal(capturedFactory(nonProvider), nonProvider, "non-provider passes through");

for (const [source, expected] of [
	["Show or set sampling overrides for this session (provider support varies)", "查看或设置本次会话的采样参数（支持情况因服务商而异）"],
	["Manage saved and session secrets (list, add, rm)", "管理已保存和本次会话的密钥（列出、添加、删除）"],
	["Show the CPU sampling report: top CPU eaters and worst stalls", "查看 CPU 采样报告：占用最高的任务和最严重的卡顿"],
	["Rewind to a previous message, keeping the old path as a branch", "回退到之前的消息，并将原路径保留为分支"],
	["Compact with a handoff summary, or export a model-free continuation brief with --local", "用交接摘要压缩上下文，或用 --local 导出无需模型的续接简报"],
]) {
	const messages = [];
	await registered.options.handler(`test ${source}`, { ui: { notify: message => messages.push(message) } });
	assert.equal(messages[0], `[omp-zh] 命中：${expected}`);
}

const notices = [];
await registered.options.handler("test Toggle plan mode (agent plans before executing)", {
	ui: { notify: (message) => notices.push(message) },
});
assert.match(notices[0], /命中.*切换计划模式/, "command self-test");

await registered.options.handler("settings Screen", {
	ui: { notify: (message) => notices.push(message) },
});
assert.match(notices[1], /命中：屏幕/, "settings static entry");

await registered.options.handler("settings Fullscreen Mouse", {
	ui: { notify: (message) => notices.push(message) },
});
assert.match(notices[2], /命中：全屏鼠标/, "settings supplemental entry");

await registered.options.handler(
	"settings What pressing Esc twice with an empty editor does: open the transcript rewind selector, open the session tree, or nothing",
	{ ui: { notify: (message) => notices.push(message) } },
);
assert.match(notices[3], /命中：输入框为空时连续按两次 Esc/, "settings template");

await registered.options.handler("", { ui: { notify: (message) => notices.push(message) } });
assert.match(notices[4], /命令 \d+ 条 · 设置 \d+ 条/, "status summary");

const missesPath = join(home, ".omp", "agent", "extensions", "omp-zh.misses.txt");
assert.ok(existsSync(missesPath), "misses file created");
assert.match(readFileSync(missesPath, "utf-8"), /Some unknown string/, "miss recorded");

// TSP sends an initial subtree and later sends deltas; the input and action IDs must survive both.
const model = {
	id: "models", k: "picker",
	p: {
		title: "Models", placeholder: "Search models…", noun: "models", query: "Models", cursor: 6,
		items: [{ id: "test/Models", label: "Models", title: "test/Models · Intelligence 62", mono: true }],
		actions: [{ id: "close", label: "Close", keys: ["esc"] }],
	},
};
const agentDescription = "Code review specialist for quality/security analysis";
const agentDescriptionZh = "专注于代码质量和安全分析的审查专家";
const reviewer = { id: "agent:bundled:reviewer", label: "reviewer", detail: agentDescription, mono: true };
const customAgent = { id: "agent:user:custom", label: "Close", detail: "Close", mono: true };
const agents = { id: "agents", k: "picker",
	p: { title: "Agents", placeholder: "Search agents…", items: [reviewer, customAgent] },
	c: [
		{ id: "agents/prompt", k: "section", p: { head: "System prompt" },
			c: [{ id: "agents/prompt/md", k: "md", p: { text: agentDescription } }] },
		{ id: "agents/description", k: "md", p: { text: agentDescription } },
	],
};
const activity = { id: "activity", k: "picker", p: { title: "Agents", placeholder: "Search activity…" } };
const other = { id: "other", k: "picker", p: { title: "Agents", placeholder: "Find something else" } };
const quick = { id: "quick", k: "picker", p: { anchor: "composer", noun: "models", placeholder: "Search, @ for roles…" } };
const modelPath = { kind: "picker", props: () => model.p };
const agentsPath = { kind: "picker", props: () => agents.p };
const resolveNode = id => {
	if (id === "models" || id === "models/child" || id === "models/facts" || id === "models/names" ||
		id === "models/preset" || id === "models/prompt") return [modelPath];
	if (id === "models/browser") return [modelPath, { kind: "list", props: () => ({ role: "omp.model-browser.list" }) }];
	if (id === "agents/prompt") return [agentsPath];
	if (id === "models/preview") return [modelPath, { kind: "text", props: () => ({ text: "New role" }) }];
};
const previewItems = [{ id: "openai/gpt-4", label: [{ s: "dim", t: "openai/" }, { t: "gpt-4" }], value: "gpt-4" }];
const agentCard = { id: "agent-card", k: "card", p: { role: "omp.hub.agents", head: "Agents" },
	c: [{ id: "agent-card/detail", k: "section", p: { head: [{ t: "reviewer" }] },
		c: [{ id: "agent-card/detail/0", k: "text", p: { spans: [{ s: "dim", t: agentDescription }], lines: 2 } }] }] };
const ops = [
	["add", "layer", "root", null, { k: "col", c: [model, agents, activity, other, quick, agentCard] }],
	["set", "models", { query: "Close", cursor: 5, actions: [{ id: "close", label: "Close" }],
		itemsAdd: [{ id: "test/Close", label: "Close", title: "Close", mono: true }], itemsDel: ["test/Models"] }],
	["add", "models/child", "models", null, { k: "text", p: { text: "Fallback chain" } }],
	["text", "models/preview", "append", " role"],
	["set", "models/facts", { title: "Models", facts: { reasoning: "yes", input: "images are optional" } }],
	["set", "models/names", { items: previewItems }],
	["set", "models/browser", { items: previewItems }],
	["set", "models/preset", { subtitle: [{ t: "Preset " }, { s: "strong", t: "Default" }] }],
	["add", "agents/prompt", "agents", null, { k: "text", p: { text: "New agent" } }],
];
localizeNativePanels(ops, resolveNode);
const [wireModel, wireAgents, wireActivity, wireOther, wireQuick, wireAgentCard] = ops[0][4].c;
assert.match(wireModel.p.title, /模型/);
assert.equal(wireModel.p.query, "Models");
assert.deepEqual(wireModel.p.items, model.p.items);
assert.match(wireAgents.p.placeholder, /搜索/);
assert.match(wireAgents.c[0].p.head, /系统提示/);
assert.equal(wireAgents.c[0].c[0].p.text, agentDescription);
assert.equal(wireAgents.c[1].p.text, agentDescriptionZh);
assert.deepEqual(wireAgents.p.items, [{ ...reviewer, detail: agentDescriptionZh }, customAgent]);
assert.deepEqual(wireAgentCard.c[0].c[0].p.spans, [{ s: "dim", t: agentDescriptionZh }]);
assert.match(wireActivity.p.placeholder, /活动/);
const activityFacts = [["add", "activity-model", "layer", null, {
	id: "activity-model", k: "picker", p: { noun: "events" }, c: [{
		id: "activity-model/facts", k: "kv", p: { items: [
			{ k: "Model", v: [{ t: "fallback → ", s: "warning" }, { t: "openai/gpt-4", s: "mono" },
				{ t: " (was user/Close)", s: "dim" }] },
			{ k: "Task", v: [{ t: " (was user/Close)", s: "dim" }] },
		] },
	}],
}]];
localizeNativePanels(activityFacts, () => undefined);
assert.deepEqual(activityFacts[0][4].c[0].p.items, [
	{ k: "模型", v: [{ t: "备用模型 → ", s: "warning" }, { t: "openai/gpt-4", s: "mono" },
		{ t: "（原为 user/Close）", s: "dim" }] },
	{ k: "任务", v: [{ t: " (was user/Close)", s: "dim" }] },
]);
assert.equal(wireOther, other);
assert.match(wireQuick.p.placeholder, /搜索模型/);
assert.deepEqual(ops[1][2], { query: "Close", cursor: 5, actions: [{ id: "close", label: "关闭" }],
	itemsAdd: [{ id: "test/Close", label: "Close", title: "Close", mono: true }], itemsDel: ["test/Models"] });
assert.equal(ops[2][4].p.text, "回退链");
assert.deepEqual(ops[3], ["text", "models/preview", "replace", "新建角色"]);
assert.deepEqual(ops[4][2].facts, { reasoning: "是", input: "images are optional" });
assert.deepEqual(ops[5][2].items, previewItems);
assert.deepEqual(ops[6][2].items, previewItems);
assert.deepEqual(ops[7][2].subtitle, [{ t: "预设 " }, { s: "strong", t: "Default" }]);
assert.equal(ops[8][4].p.text, "新建智能体");

const modelRoles = [
	["default", "DEFAULT", "Default"], ["smol", "SMOL", "Fast"], ["slow", "SLOW", "Thinking"],
	["vision", "VISION", "Vision"], ["plan", "PLAN", "Architect"], ["commit", "COMMIT", "Commit"],
	["tiny", "TINY", "Tiny"], ["memory", "MEMORY", "Memory"], ["task", "TASK", "Subtask"],
	["advisor", "ADVISOR", "Advisor"], ["widget", "WIDGET", "Job widgets"], ["web", "WEB", "Web search"],
	["judge", "JUDGE", "Judge"],
];
const roleItems = modelRoles.map(([id, label, detail]) => ({ id: `role:${id}`, label, detail }));
const roleFacts = { k: "Role", v: "Thinking" };
const modelRolesFrame = [["add", "roles", "layer", null, {
	k: "picker", p: {
		title: "Models", noun: "roles", items: roleItems,
		subtitle: [{ t: "Assigning " }, { t: "SMOL", s: "strong" }],
		columns: [{ id: "thinking", head: "Thinking" }],
	},
	c: [{ k: "kv", p: { items: [roleFacts] } }, {
		k: "row", c: modelRoles.map(([role]) => ({ k: "badge", p: { text: role } })),
	}],
}]];
localizeNativePanels(modelRolesFrame, () => undefined);
const wireRoles = modelRolesFrame[0][4];
assert.deepEqual(wireRoles.p.items, roleItems);
assert.equal(wireRoles.p.subtitle[1].t, "SMOL");
assert.equal(wireRoles.p.columns[0].head, "思考");
assert.deepEqual(wireRoles.c[0].p.items, [{ k: "角色", v: "Thinking" }]);
assert.deepEqual(wireRoles.c[1].c.map(badge => badge.p.text), modelRoles.map(([role]) => role));

// 纯增量帧：面板打开后仍要翻译；聊天文本不进这条路径。
const opened = [["add", "layer/0", "layer", null, { id: "layer/0", k: "picker",
	p: { title: "Models", noun: "models", placeholder: "Search models…" } }]];
localizeNativePanels(opened, () => undefined);
const later = [["set", "layer/0", { placeholder: "Switch model" }]];
localizeNativePanels(later, () => [modelPath]);
assert.equal(later[0][2].placeholder, "切换模型", "delta-only frame translated after the panel opened");
const chat = [["text", "main/0/text", "append", " done"]];
localizeNativePanels(chat, () => [{ kind: "text", props: () => ({ text: "Summary" }) }]);
assert.deepEqual(chat[0], ["text", "main/0/text", "append", " done"], "streaming text untouched");

const frontier = { k: "chart", p: { kind: "scatter", frontier: "up-left", xLabel: "$/M", yLabel: "Int" } };
const frontierHeading = { id: "models/frontier-head", k: "text", p: { role: "omp.picker.title", text: "Frontier" } };
const frontierFrame = [["add", "models", "layer", null, { ...model,
	p: { ...model.p, columns: [{ id: "int", head: "Int" }] },
	c: [frontierHeading, frontier],
}]];
localizeNativePanels(frontierFrame, () => undefined);
assert.deepEqual(frontierFrame[0][4].c, [frontierHeading, frontier]);
assert.equal(frontierFrame[0][4].p.columns[0].head, "智力");

const thinkingSteps = ["Auto", "Off", "Min", "Low", "Med", "High", "XHigh", "Max"]
	.map(label => ({ id: label.toLowerCase(), label }));
const thinkingPicker = { ...quick, p: { ...quick.p,
	level: { label: "Thinking", steps: thinkingSteps },
	items: [{ id: "role:slow", label: "SLOW", facts: { thinking: "high" } }],
}, c: [{ k: "kv", p: { items: [{ k: "Thinking", v: "inherit" }] } }] };
const thinkingFrame = [["add", "thinking", "layer", null, thinkingPicker]];
localizeNativePanels(thinkingFrame, () => undefined);
const thinking = thinkingFrame[0][4];
assert.deepEqual(thinking.p.level, { label: "思考", steps: thinkingSteps });
assert.equal(thinking.p.items[0].facts.thinking, "high");
assert.deepEqual(thinking.c[0].p.items, [{ k: "思考", v: "inherit" }]);

const cache = join(home, ".omp", "agent", "cache", "omp-zh");
const requestURL = "https://raw.githubusercontent.com/Luxingzhi0505/omp-zh/main/catalog/updates.json";
const catalog = revision => JSON.stringify({ schema: 1, revision, translations: {
	commands: { "New command description": "新增命令说明", "Plan: off": "不该覆盖" },
	settings: { "New preference description": "新增设置说明", Screen: "不该覆盖" },
	models: { "Models toolbar mode": "新增模型工具栏", "Int": "不该覆盖", "High": "不该覆盖",
		"Nebula": "不该覆盖", "Model hover": "不该覆盖", "SLOW": "不该覆盖" },
	agents: { "New reviewer description": "新增智能体说明", "reviewer": "不该覆盖", "Agent hover": "不该覆盖",
		[agentDescription]: "不该覆盖" },
	"agent-activity": { "New activity message": "新增活动提示" },
} });
const setFetch = response => {
	const requests = [];
	globalThis.fetch = async (url, options) => {
		requests.push([url, options]);
		return response(options);
	};
	return requests;
};
async function mount(ui = true) {
	const notices = [];
	let wrap;
	factory(pi);
	await handlers.session_start({}, { hasUI: ui, ui: {
		addAutocompleteProvider: f => { wrap = f; },
		notify: message => notices.push(message),
	} });
	assert.equal(typeof wrap, ui ? "function" : "undefined", "无界面不安装补全");
	const provider = new MockProvider();
	const suggestions = () => ({ prefix: "/", items: [
		{ value: "new-command", label: "new-command", description: "New command description", nativeDetail: "New command description" },
		{ value: "plan", label: "plan", description: "Plan: off" },
	] });
	provider.getSuggestions = suggestions;
	provider.trySyncSlashCompletion = suggestions;
	provider.trySyncModelMentionCompletion = suggestions;
	return { notices, provider: wrap?.(provider), command: args => registered.options.handler(args, { hasUI: ui, ui: {
		notify: message => notices.push(message),
	} }) };
}

try {
	const firstFetch = setFetch(() => new Response(catalog(2), { headers: { ETag: '"two"' } }));
	const first = await mount();
	assert.equal(firstFetch.length, 0, "禁用自动检查");
	const headless = await mount(false);
	assert.equal(firstFetch.length, 0, "无界面不检查");
	await headless.command("update");
	assert.equal(firstFetch.length, 0, "无界面手动入口不检查");
	await first.command("update");
	assert.match(first.notices.at(-1), /已下载.*2.*重启/);
	assert.equal(firstFetch[0][0], requestURL);
	assert.equal(firstFetch[0][1].redirect, "error");
	assert.equal(firstFetch[0][1].credentials, "omit");
	assert.equal(first.provider.trySyncSlashCompletion("/").items[0].description, "New command description");
	await first.command("settings New preference description");
	assert.match(first.notices.at(-1), /未命中/);

	writeFileSync(join(cache, "90.json"), "{");
	writeFileSync(join(cache, "91.json"), catalog(92));
	delete process.env.OMP_ZH_AUTO_UPDATE;
	const next = await mount();
	assert.equal(firstFetch.length, 1, "下次会话沿用检查时间，不立即联网");
	assert.match(readFileSync(join(cache, "last-check.txt"), "utf8"), /^\d+$/);
	const result = await next.provider.getSuggestions(["/n"], 0, 2);
	assert.deepEqual(result.items[0], { value: "new-command", label: "new-command", description: "新增命令说明", nativeDetail: "新增命令说明" });
	assert.equal(result.items[1].description, "计划：关");
	assert.equal(next.provider.trySyncModelMentionCompletion("@new").items[0].description, "New command description");
	assert.equal((await next.provider.getSuggestions(["@new"], 0, 4)).items[0].description, "New command description");
	await next.command("settings New preference description");
	await next.command("settings Screen");
	assert.deepEqual(next.notices.slice(-2), ["[omp-zh] 命中：新增设置说明", "[omp-zh] 命中：屏幕"]);

	const frames = [
		["add", "cache-model", "layer", null, { k: "picker", p: { title: "Models", noun: "models", placeholder: "Models toolbar mode",
			subtitle: "Nebula provider/model", columns: [{ head: "Int" }], level: { steps: [{ label: "High" }] },
			scopes: [{ id: "provider:nebula", label: "Nebula" }],
			order: [{ group: "provider:nebula:0", label: "Nebula", count: 1 }],
			items: [{ id: "model:id", label: "Nebula", detail: "Nebula", title: "Model hover", mono: true, facts: { model: "Nebula", thinking: "High" } },
				{ id: "role:slow", label: "SLOW", detail: "Thinking" }],
		} }],
		["add", "cache-agents", "layer", null, { k: "picker", p: { title: "Agents", placeholder: "Search agents…",
			selected: "agent:bundled:reviewer",
			items: [{ id: "agent:bundled:reviewer", label: "reviewer", detail: "New reviewer description", title: "Agent hover", mono: true },
				{ ...reviewer }, { id: "agent:user:local", label: "reviewer", detail: "New reviewer description", mono: true }],
		}, c: [
			{ id: "cache-agents/description", k: "md", p: { text: "New reviewer description" } },
			{ id: "cache-agents/prompt", k: "section", p: { role: "omp.agents.prompt" }, c: [
				{ id: "cache-agents/prompt/text", k: "text", p: { text: "New reviewer description" } },
			] },
		] }],
		["add", "cache-activity", "layer", null, { k: "picker", p: { title: "Agents", noun: "events", empty: "New activity message" } }],
	];
	localizeNativePanels(frames, () => undefined);
	const modelProps = frames[0][4].p;
	assert.equal(modelProps.placeholder, "新增模型工具栏");
	assert.equal(modelProps.subtitle, "Nebula provider/model", "在线词条不逐词查找");
	assert.equal(modelProps.columns[0].head, "智力", "随安装的面板翻译优先");
	assert.equal(modelProps.items[0].label, "Nebula");
	assert.equal(modelProps.scopes[0].label, "Nebula", "在线词表不翻译供应商标识");
	assert.equal(modelProps.order[0].label, "Nebula", "在线词表不翻译供应商分组");
	assert.equal(modelProps.items[0].detail, "Nebula");
	assert.equal(modelProps.items[0].title, "Model hover");
	assert.deepEqual(modelProps.items[0].facts, { model: "Nebula", thinking: "High" });
	assert.deepEqual(modelProps.level.steps, [{ label: "High" }]);
	assert.equal(modelProps.items[1].label, "SLOW");
	assert.deepEqual(frames[1][4].p.items[0], {
		id: "agent:bundled:reviewer", label: "reviewer", detail: "新增智能体说明", title: "Agent hover", mono: true,
	});
	assert.equal(frames[1][4].p.items[1].detail, agentDescriptionZh, "随安装的描述优先");
	assert.equal(frames[1][4].p.items[2].detail, "New reviewer description", "在线词表不补译自定义描述");
	assert.equal(frames[1][4].c[0].p.text, "新增智能体说明");
	assert.equal(frames[1][4].c[1].c[0].p.text, "New reviewer description", "在线词表不翻译提示词");
	const agentDelta = [["text", "cache-agents/description", "replace", "New reviewer description"]];
	localizeNativePanels(agentDelta, () => [
		{ kind: "picker", props: () => ({ ...agents.p, selected: "agent:user:local" }) },
		{ kind: "md", props: () => ({ text: "New reviewer description" }), key: () => "description" },
	]);
	assert.equal(agentDelta[0][3], "New reviewer description", "切到自定义智能体后保留详情原文");
	assert.equal(frames[2][4].p.empty, "新增活动提示");
	const delta = [["set", "cache-model", { placeholder: "Models toolbar mode" }]];
	localizeNativePanels(delta, () => [modelPath]);
	assert.equal(delta[0][2].placeholder, "新增模型工具栏");

	const notModified = setFetch(() => new Response(null, { status: 304 }));
	await next.command("update");
	assert.equal(notModified[0][1].headers?.["If-None-Match"], '"two"');
	assert.match(next.notices.at(-1), /没有新版本/);
	rmSync(join(cache, "2.etag"));
	const unchanged = setFetch(() => new Response(catalog(2)));
	await next.command("update");
	assert.equal(unchanged[0][1].headers?.["If-None-Match"], undefined);
	assert.match(next.notices.at(-1), /没有新版本/);
	for (const response of [
		() => new Response(catalog(1)),
		() => new Response("{"),
		() => new Response(new ReadableStream({
			start(controller) {
				controller.enqueue(new Uint8Array(261_000).fill(32));
				controller.enqueue(new Uint8Array(264_000).fill(32));
				controller.close();
			},
		})),
		() => { throw new Error("offline"); },
		() => new Response(null, { status: 503 }),
	]) {
		setFetch(response);
		await next.command("update");
		assert.match(next.notices.at(-1), /没有新版本|更新失败/);
		assert.equal(readFileSync(join(cache, "2.json"), "utf8"), catalog(2));
		assert.equal(existsSync(join(cache, "1.json")), false);
	}
	const originalTimeout = AbortSignal.timeout;
	try {
		AbortSignal.timeout = ms => {
			assert.equal(ms, 5000);
			return originalTimeout(8);
		};
		const keepAlive = setTimeout(() => {}, 100);
		setFetch(({ signal }) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true })));
		try { await next.command("update"); } finally { clearTimeout(keepAlive); }
		assert.match(next.notices.at(-1), /更新失败/);
	} finally {
		AbortSignal.timeout = originalTimeout;
	}

	writeFileSync(join(cache, "last-check.txt"), "broken");
	const offline = setFetch(() => { throw new Error("offline"); });
	const lock = join(cache, "last-check.lock");
	mkdirSync(lock);
	await mount();
	assert.equal(offline.length, 0, "另一个窗口已在记录检查");
	utimesSync(lock, new Date(0), new Date(0));
	const automatic = await mount();
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(offline.length, 1, "损坏时间戳允许后台检查");
	assert.deepEqual(automatic.notices, [], "后台失败保持静默");
	await mount();
	assert.equal(offline.length, 1, "后台失败也记录 24 小时间隔");
	assert.equal(readFileSync(join(cache, "2.json"), "utf8"), catalog(2));

	writeFileSync(join(cache, "last-check.txt"), String(Date.now() - 86_400_001));
	let finish;
	const outdated = setFetch(() => new Promise(resolve => { finish = resolve; }));
	const background = await mount();
	assert.equal(outdated.length, 1, "超过 24 小时再次发起检查");
	const manual = background.command("update");
	assert.equal(outdated.length, 1, "手动和后台检查合用同一次下载");
	finish(new Response(catalog(3)));
	await manual;
	assert.match(background.notices.at(-1), /已下载.*3.*重启/);
	assert.equal(readFileSync(join(cache, "3.json"), "utf8"), catalog(3));

	writeFileSync(join(cache, "4.json"), "corrupt");
	setFetch(() => new Response(catalog(4)));
	await background.command("update");
	assert.match(background.notices.at(-1), /更新失败/);
	assert.equal(readFileSync(join(cache, "4.json"), "utf8"), "corrupt", "下载不能覆盖同名修订文件");
	assert.equal(readFileSync(join(cache, "3.json"), "utf8"), catalog(3));
} finally {
	rmSync(home, { recursive: true, force: true });
}
console.log("omp-zh tests passed");
