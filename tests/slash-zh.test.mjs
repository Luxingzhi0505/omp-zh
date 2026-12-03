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
const { default: factory } = await import(pathToFileURL(extPath).href);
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

rmSync(home, { recursive: true, force: true });
console.log("omp-slash-zh tests passed");
