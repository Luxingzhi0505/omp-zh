import { pathToFileURL } from "node:url";
import { resolve, join } from "node:path";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";

const home = mkdtempSync(join(tmpdir(), "omp-slash-zh-test-"));
process.env.HOME = home;
process.env.USERPROFILE = home;
mkdirSync(join(home, ".omp", "agent", "extensions"), { recursive: true });

const extPath = resolve("extensions/omp-slash-zh.ts");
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
assert.equal(registered.name, "slash-zh", "registers /slash-zh");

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

assert.deepEqual(wrapped.applyCompletion([], 0, 0, {}, "/"), {
	lines: ["x"],
	cursorLine: 0,
	cursorCol: 1,
});
const sync = wrapped.trySyncSlashCompletion("/");
assert.equal(sync.items[0].description, "查看或修改待办", "sync path translated");
assert.equal(wrapped.getInlineHint([], 0, 0), "参数", "inline hint translated");
assert.equal(capturedFactory(wrapped), wrapped, "wrapping twice is idempotent");
const nonProvider = {};
assert.equal(capturedFactory(nonProvider), nonProvider, "non-provider passes through");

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

const missesPath = join(home, ".omp", "agent", "extensions", "omp-slash-zh.misses.txt");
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

rmSync(home, { recursive: true, force: true });
console.log("omp-slash-zh tests passed");
