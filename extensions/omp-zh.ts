/**
 * omp-zh — `/` 命令菜单中文描述（显示层翻译）。
 *
 * 原理：omp 19.4 的官方扩展点 `ctx.ui.addAutocompleteProvider(factory)`。
 * 在 `session_start` 里包住内置补全 provider，只改展示用的
 * `description` / `hint`，`value` / `label`（真正会执行的命令名）原样保留，
 * 执行路径、参数补全、命令路由一概不动。字典缺失时回退英文。
 *
 * 终端和 Tern 原生 agent 窗格走的是同一套补全管线，因此两边同时生效。
 * RPC / ACP / print 模式下 `addAutocompleteProvider` 不存在或无操作，
 * 扩展静默跳过，只保留 `/omp-zh` 状态命令。
 */
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, readdirSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { link, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { localizePendingNative } from "./omp-zh/pending-native.ts";

const LOCALE_SCOPES = ["commands", "settings", "models", "agents", "agent-activity"] as const;
type LocaleScope = typeof LOCALE_SCOPES[number];
type LocaleUpdate = { schema: 1; revision: number; translations: Record<LocaleScope, Record<string, string>> };
const LOCALE_LIMIT = 512 * 1024;

function localeObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function staticLocaleText(value: unknown): value is string {
	return typeof value === "string" && value.length <= 4096 && value.trim() !== "" &&
		value !== "prototype" && !Object.hasOwn(Object.prototype, value) &&
		!/[\u0000-\u0009\u000b\u000c\u000e-\u001f\u007f-\u009f\uD800-\uDFFF\p{Cf}]|\r(?!\n)/u.test(value) &&
		!/\$\{|\{\{|\{[\w.-]+\}|%(?:\d+\$)?[sdifjoO%]/.test(value) &&
		!/^\/(?:\\.|[^/\r\n])+\/[dgimsuvy]*$/.test(value);
}

/** 在线词表的唯一格式校验。只读数据，不联网，也不修改已加载词表。 */
export function parseLocaleUpdate(raw: string): LocaleUpdate | undefined {
	if (Buffer.byteLength(raw) > LOCALE_LIMIT) return;
	let doc: unknown;
	try {
		doc = JSON.parse(raw);
	} catch {
		return;
	}
	if (!localeObject(doc) || Object.keys(doc).length !== 3 || doc.schema !== 1 ||
		typeof doc.revision !== "number" || !Number.isSafeInteger(doc.revision) || doc.revision <= 0 ||
		!localeObject(doc.translations) || Object.keys(doc.translations).length !== LOCALE_SCOPES.length) return;
	for (const scope of LOCALE_SCOPES) {
		if (!Object.hasOwn(doc.translations, scope)) return;
		const section = doc.translations[scope];
		if (!localeObject(section)) return;
		for (const [source, target] of Object.entries(section)) {
			if (!staticLocaleText(source) || !staticLocaleText(target) ||
				!/\b[A-Za-z]+\b/.test(source) || !/\p{Script=Han}/u.test(target)) return;
		}
	}
	return doc as LocaleUpdate;
}

const LOCALE_URL = "https://raw.githubusercontent.com/Luxingzhi0505/omp-zh/main/catalog/updates.json";
const CHECK_INTERVAL = 24 * 60 * 60 * 1000;
const utf8 = new TextDecoder("utf-8", { fatal: true });
let activeLocale: LocaleUpdate | undefined;
let localizationEnabled = true;
type UpdateResult = { kind: "downloaded"; revision: number } | { kind: "unchanged" | "failed" | "skipped" };
let checkingLocale: Promise<UpdateResult> | undefined;

function appHome(): string {
	return typeof process === "object" && process !== null
		? process.env.HOME ?? process.env.USERPROFILE ?? homedir()
		: homedir();
}

function localeCacheDir(): string | undefined {
	try {
		const home = appHome();
		if (home) return join(home, ".omp", "agent", "cache", "omp-zh");
	} catch {
		// 无法定位 HOME 时继续使用随安装版提供的词表。
	}
}

function readSmall(path: string, limit: number): string | undefined {
	try {
		const stat = statSync(path);
		if (stat.isFile() && stat.size <= limit) return utf8.decode(readFileSync(path));
	} catch {
		// 不存在、不可读或 UTF-8 损坏。
	}
}

function readLocaleCache(dir: string): LocaleUpdate | undefined {
	try {
		const revisions = readdirSync(dir, { withFileTypes: true })
			.filter(file => file.isFile() && /^[1-9]\d*\.json$/.test(file.name))
			.map(file => Number(file.name.slice(0, -5)))
			.filter(Number.isSafeInteger)
			.sort((a, b) => b - a);
		for (const revision of revisions) {
			const raw = readSmall(join(dir, `${revision}.json`), LOCALE_LIMIT);
			const parsed = raw === undefined ? undefined : parseLocaleUpdate(raw);
			if (parsed?.revision === revision) return parsed;
		}
	} catch {
		// 缓存目录不可用。
	}
}

function localeExact(scope: LocaleScope, text: string): string {
	const dict = activeLocale?.translations[scope];
	return dict && Object.hasOwn(dict, text) ? dict[text] : text;
}

function localeETag(tag: string | null | undefined): string | undefined {
	const clean = tag?.trim();
	return clean && clean.length <= 512 && /^(?:W\/)?"[\x21\x23-\x7e]+"$/.test(clean) ? clean : undefined;
}

async function readLocaleBody(body: ReadableStream<Uint8Array>): Promise<string> {
	const reader = body.getReader();
	// Each request needs its own streaming decoder; the shared one only reads complete files.
	const decoder = new TextDecoder("utf-8", { fatal: true });
	let size = 0;
	let text = "";
	let done = false;
	try {
		for (;;) {
			const chunk = await reader.read();
			if (chunk.done) {
				done = true;
				return text + decoder.decode();
			}
			size += chunk.value.byteLength;
			if (size > LOCALE_LIMIT) throw new Error("Locale catalog exceeds 512 KiB");
			text += decoder.decode(chunk.value, { stream: true });
		}
	} finally {
		if (!done) void reader.cancel().catch(() => {});
		reader.releaseLock();
	}
}

function recordLocaleCheck(dir: string, force: boolean): boolean {
	const now = Date.now();
	const timestamp = join(dir, "last-check.txt");
	const due = () => {
		const previous = readSmall(timestamp, 32)?.trim();
		const last = previous && /^\d+$/.test(previous) ? Number(previous) : NaN;
		return !(last <= now && now - last < CHECK_INTERVAL);
	};
	if (!force && !due()) return false;
	mkdirSync(dir, { recursive: true });
	if (force) {
		writeFileSync(timestamp, String(now));
		return true;
	}
	// 多个窗口共用 HOME。只锁住读取和记录时间的短步骤，不等网络。
	const lock = join(dir, "last-check.lock");
	try {
		mkdirSync(lock);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
		// 上次进程若在记录时间前被终止，旧锁不应永久阻止更新。
		const age = now - statSync(lock).mtimeMs;
		if (age < 60_000) return false;
		rmdirSync(lock);
		mkdirSync(lock);
	}
	try {
		if (!due()) return false;
		writeFileSync(timestamp, String(now));
		return true;
	} finally {
		rmdirSync(lock);
	}
}

async function downloadLocale(dir: string, force: boolean): Promise<UpdateResult> {
	try {
		if (!recordLocaleCheck(dir, force)) return { kind: "skipped" };
		const latest = readLocaleCache(dir);
		const tag = latest && localeETag(readSmall(join(dir, `${latest.revision}.etag`), 512));
		const response = await fetch(LOCALE_URL, {
			redirect: "error", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(5000),
			headers: tag ? { "If-None-Match": tag } : undefined,
		});
		if (response.status === 304) return { kind: "unchanged" };
		if (!response.ok || response.status !== 200 || !response.body) {
			if (response.body) void response.body.cancel().catch(() => {});
			return { kind: "failed" };
		}
		const raw = await readLocaleBody(response.body);
		const update = parseLocaleUpdate(raw);
		if (!update) return { kind: "failed" };
		if (update.revision <= Math.max(latest?.revision ?? 0, activeLocale?.revision ?? 0)) return { kind: "unchanged" };

		const target = join(dir, `${update.revision}.json`);
		const temp = join(dir, `.download-${randomUUID()}.tmp`);
		try {
			await writeFile(temp, raw, { flag: "wx" });
			// 普通 rename 会覆盖旧文件。硬链接同样原子公布，但不替换同修订缓存。
			await link(temp, target);
		} finally {
			await unlink(temp).catch(() => {});
		}
		const etag = localeETag(response.headers.get("etag"));
		if (etag) await writeFile(join(dir, `${update.revision}.etag`), etag, { flag: "wx" }).catch(() => {});
		return { kind: "downloaded", revision: update.revision };
	} catch {
		return { kind: "failed" };
	}
}

function checkLocale(force: boolean): Promise<UpdateResult> {
	if (checkingLocale) {
		return force ? checkingLocale.then(result => result.kind === "skipped" ? checkLocale(true) : result) : checkingLocale;
	}
	const dir = localeCacheDir();
	if (!dir) return Promise.resolve({ kind: "failed" });
	checkingLocale = downloadLocale(dir, force).finally(() => { checkingLocale = undefined; });
	return checkingLocale;
}

function loadActiveLocale(): void {
	const dir = localeCacheDir();
	activeLocale = dir ? readLocaleCache(dir) : undefined;
}

const COMMAND_ZH: Record<string, string> = {
	"Enable this mode": "启用此模式",
	"Disable this mode": "禁用此模式",
	"Leave the current preset for the configured role models": "退出当前预设，使用配置的角色模型",
	"Toggle precise mode (auto-continues when Jev detects cut corners)": "切换精确模式（Jev 检测到敷衍时自动继续）",
	"Precise: off": "精确模式：关闭",
	"Precise: on": "精确模式：开启",
	"Apply held context changes now (tools, MCP, skills, settings); breaks the prompt cache once": "立即应用暂存的上下文变更（工具、MCP、技能、设置）；会使提示词缓存失效一次",
	"Show or set sampling overrides for this session (provider support varies)": "查看或设置本次会话的采样参数（支持情况因服务商而异）",
	"Manage saved and session secrets (list, add, rm)": "管理已保存和本次会话的密钥（列出、添加、删除）",
	"Show the CPU sampling report: top CPU eaters and worst stalls": "查看 CPU 采样报告：占用最高的任务和最严重的卡顿",
	"Rewind to a previous message, keeping the old path as a branch": "回退到之前的消息，并将原路径保留为分支",
	"Compact with a handoff summary, or export a model-free continuation brief with --local": "用交接摘要压缩上下文，或用 --local 导出无需模型的续接简报",
	// ---- 顶层命令 ----
	"Add a workspace directory to this session": "为本次会话添加工作区目录",
	"Toggle advisor": "切换顾问开关",
	"Annotate a diff or text from a file, prompt, latest reply, or session": "审阅 diff 或文本并附加备注",
	"Toggle builtin autoresearch mode, or pass off / clear, or a goal message.": "切换自动深度研究模式（off 关闭、clear 清空，或直接给目标）",
	"Toggle browser eval-prelude headless vs visible mode": "切换浏览器前置脚本无头 / 可见模式",
	"Show changelog": "查看更新日志",
	"Commit only the changes this agent and its subagents made": "仅提交本智能体及子智能体的改动",
	"Compact the conversation": "压缩对话上下文",
	"Toggle computer use for this session": "切换本会话的电脑操控",
	"Show context usage": "查看上下文用量",
	"List this session's workspace directories": "列出本会话的工作区目录",
	"Return full transcript as plain text, with LLM request JSON path": "导出完整对话文本（含 LLM 请求 JSON 路径）",
	"Set or show reasoning effort (thinking level, intelligence)": "设置或查看推理强度",
	"Export session to HTML file": "导出会话为 HTML 文件",
	"Toggle extended context": "切换扩展上下文",
	"Toggle fast service (priority tier)": "切换快速服务（优先档）",
	"Force next turn to use a specific tool": "强制下一轮使用指定工具",
	"Forget every file and folder approval Ask and remember has recorded": "清除已记住的文件 / 目录审批",
	"Reset provider stream state without changing the local transcript": "重置模型流状态（不改动本地记录）",
	"Generate a prompt to iterate on CI failures until the branch is green": "生成提示词：持续修复 CI 直到变绿",
	"Compact in the background with a handoff summary (alias for /compact handoff)": "后台压缩并生成交接摘要",
	"Generate AGENTS.md for current codebase": "为当前代码库生成 AGENTS.md",
	"Show background jobs": "查看后台任务",
	"Manage plugins from marketplaces": "管理插件市场",
	"Manage MCP servers": "管理 MCP 服务器",
	"Manage memory": "管理记忆",
	"Show current model selection": "查看当前模型",
	"Manage model presets": "管理模型预设",
	"Move the current session to a different directory": "移动会话到其他目录",
	"Pin or unpin a session at the top of the resume list": "置顶 / 取消置顶会话",
	"Manage plugins": "管理插件",
	"Arm, restart, or cancel prewalk": "启用 / 重启 / 取消 prewalk",
	"Build (or reuse) an eval for an LLM flow, then hillclimb it unattended": "为 LLM 流程构建评测并自动爬山优化",
	"Reload plugin skills and commands (restart for extension hooks/tools)": "重载插件技能与命令",
	"Remove a workspace directory from this session": "从会话移除工作区目录",
	"Rename the current session (omit title to generate)": "重命名会话（留空自动生成）",
	"Retry the last failed agent turn": "重试上一次失败的轮次",
	"Launch interactive code review": "发起交互式代码评审",
	"Plan, run, inspect, import, and compare OMP-native security scans": "计划 / 运行 / 查看 / 导入 / 对比原生安全扫描",
	"Show or configure the current session": "查看或配置当前会话",
	"Shake heavy content out of the conversation context": "清理上下文中的重型内容",
	"Share session via an encrypted link (share server or secret gist)": "通过加密链接分享会话",
	"Toggle skill listing": "切换技能列表展示",
	"Toggle slow mode": "切换慢速模式",
	"Manage SSH connections": "管理 SSH 连接",
	"Launch the local stats dashboard": "打开本地用量看板",
	"Switch model for this session only": "仅为本会话切换模型",
	"Manage todos": "管理待办",
	"Show available tools": "查看可用工具",
	"Open this session's trace in the stats dashboard": "在看板中打开本次追踪",
	"Toggle Ultrafast service on supported OpenAI-family models": "切换 Ultrafast 服务（支持的 OpenAI 系模型）",
	"Unpin a session from the top of the resume list": "取消会话置顶",
	"Show token usage": "查看 Token 用量",
	"Move this session into a new worktree, changes included": "将会话（含改动）搬进新 worktree",

	// ---- skill:*（只翻菜单展示用的短摘要，不碰技能原文与触发逻辑）----
	"You MUST use this before any creative work - creating features, building components, adding functionality, modifying behavior, or planning anything new, in software or out of it (a talk, a business, a renovation).": "创意工作前必读：头脑风暴",
	"Use when a superpowers session went wrong and your human partner wants to know why — repeated work, ignored plans, stumbles, poor results, a skill that didn't fire, \"it took too long\", \"why is it so expensive\", \"what is it doing\" — or wants to build a bug report for the superpowers maintainers, for the current session or a past one identified by id or path, on any harness.": "会话出问题时诊断原因：重复劳动 / 计划被忽略 / 变慢变贵",
	"Use when facing 2+ independent tasks that can be worked on without shared state or sequential dependencies": "2 个以上独立任务时并行派发",
	"When you need a browser, read this Skill by default. Use it to open and operate websites, fill forms, click buttons, take screenshots, extract page data, sign in, and perform other browser automation tasks, as well as web app testing, dogfooding, QA, bug investigation, and app-quality review. ego-browser (ego-lite) is a Chromium browser designed for both human users and AI Agents. Agents can use the user's logged-in websites and personal context to complete tasks and collaborate smoothly with the user through the browser interface. Therefore, prefer ego-browser over built-in browsers or other web tools.": "浏览器自动化：开网页 / 填表单 / 截图 / 登录",
	"Use when executing an implementation plan in the current session as the implementer yourself — your human partner chose inline execution, or no subagent tool is available": "在本会话内亲自执行实施计划时读我",
	"Helps users discover and install agent skills when they ask questions like \"how do I do X\", \"find a skill for X\", \"is there a skill that can...\", or express interest in extending capabilities. This skill should be used when the user is looking for functionality that might exist as an installable skill.": "帮用户发现 / 安装技能",
	"Use when implementation is complete, all tests pass, and you need to decide how to integrate the work": "实现完成、测试通过后决定如何合入",
	"Use when receiving code review feedback, before implementing suggestions, especially if feedback seems unclear or technically questionable - requires technical rigor and verification, not performative agreement or blind implementation": "收到评审意见后、动手改之前先读我",
	"Use when completing tasks, implementing major features, or before merging to verify work meets requirements": "完成功能 / 合入前做代码评审",
	"Create new skills, modify and improve existing skills, and measure skill performance. Use when users want to create a skill from scratch, edit, or optimize an existing skill, run evals to test a skill, benchmark skill performance with variance analysis, or optimize a skill's description for better triggering accuracy.": "创建 / 优化 / 评测技能",
	"Use when executing implementation plans with independent tasks in the current session": "用子智能体并行执行计划",
	"Use when encountering any bug, test failure, or unexpected behavior, before proposing fixes": "遇到 bug / 测试失败先读我再修",
	"Use when implementing any feature or bugfix, before writing implementation code": "写功能修 bug 之前先写测试",
	"Use when starting feature work that needs isolation from current workspace or before executing implementation plans - ensures an isolated workspace exists via native tools or git worktree fallback": "需要隔离工作区时用 git worktree",
	"Use when starting any conversation - establishes how to find and use skills, requiring skill invocation before ANY response including clarifying questions": "会话开始时确立技能使用方式",
	"Use when about to claim work is complete, fixed, or passing, before committing or creating PRs - requires running verification commands and confirming output before making any success claims; evidence before assertions always": "声称完成 / 修好 / 通过之前先跑验证",
	"Use when you have a spec or requirements for a multi-step task, before touching code": "动手写多步任务之前先写计划",
	"Use when creating new skills, editing existing skills, or verifying skills work before deployment": "创建 / 修改 / 验证技能",

	// ---- 子命令 / 参数补全 ----
	"Add a marketplace source": "添加插件市场源",
	"Add a new MCP server": "添加 MCP 服务器",
	"Add an SSH host": "添加 SSH 主机",
	"Write a zip with the main transcript, LLM request JSON, and one file per subagent": "打包主对话、LLM 请求与子智能体记录为 zip",
	"Write a zip of anonymized session JSONL (contents redacted, metadata kept) plus subagents": "打包脱敏会话为 zip",
	"Append a task; phase fuzzy-matched or auto-created": "追加待办（阶段模糊匹配或自动创建）",
	"Auto-detect per prompt": "按提示词自动判断",
	"Cancel a running native scan": "取消正在运行的扫描",
	"Clear persisted memory data and artifacts": "清除持久化记忆与产物",
	"Restore the bounded HUD preview": "恢复 HUD 精简预览",
	"Compare finding lineage across two scans": "对比两次扫描的问题脉络",
	"Open the advisor configuration editor (TUI)": "打开顾问配置编辑器",
	"Copy todos as Markdown to clipboard": "复制待办为 Markdown",
	"Delete a saved preset": "删除已保存的预设",
	"Delete current session and return to selector": "删除当前会话并返回列表",
	"Run memory backend diagnostics": "运行记忆后端诊断",
	"Disable an MCP server": "禁用 MCP 服务器",
	"Disable an installed plugin": "禁用已装插件",
	"Browse available plugins": "浏览可用插件",
	"Set a finding disposition with rationale": "设置问题处置结论及理由",
	"Mark task/phase/all completed (fuzzy-matched)": "标记完成（模糊匹配）",
	"Mark task/phase/all abandoned (fuzzy-matched)": "标记放弃（模糊匹配）",
	"Copy the advisor's transcript to clipboard": "复制顾问对话到剪贴板",
	"Open todos in $EDITOR (Markdown round-trip)": "在编辑器中打开待办",
	"Strip tool results + large blocks (default)": "精简工具结果与大块内容（默认）",
	"Enable an MCP server": "启用 MCP 服务器",
	"Enable an installed plugin": "启用已装插件",
	"Enqueue memory consolidation maintenance": "排队执行记忆整理",
	"Show every phase and task in the HUD": "在 HUD 展开全部阶段与任务",
	"Export a canonical bundle, SARIF, or report": "导出标准包 / SARIF / 报告",
	"Write todos as Markdown to a file (default: TODO.md)": "导出待办为 Markdown 文件",
	"Show complete changelog": "查看完整更新日志",
	"Show full, untruncated command lines": "显示完整未截断命令行",
	"Generate a handoff summary in the background and compact in place": "后台生成交接摘要并原地压缩",
	"Switch to headless mode": "切换无头模式",
	"Show help message": "显示帮助",
	"Show usage guide": "显示用法指南",
	"Deep reasoning (~16k tokens)": "深度推理（约 16k）",
	"Strip image blocks": "清理图片块",
	"Import SARIF or a Codex Security bundle": "导入 SARIF 或 Codex 安全包",
	"Replace todos from a Markdown file (default: TODO.md)": "从 Markdown 导入待办",
	"Show session info and stats": "查看会话信息与统计",
	"Install a plugin (interactive browser if no args)": "安装插件（无参数则打开浏览）",
	"List installed marketplace plugins": "列出已装市场插件",
	"Cancel a running background job": "取消后台任务",
	"Show the last N releases": "查看最近 N 个版本",
	"List all configured MCP servers": "列出已配置 MCP 服务器",
	"List all configured SSH hosts": "列出已配置 SSH 主机",
	"List all installed plugins (npm + marketplace)": "列出已装插件",
	"List configured marketplaces": "列出已配置市场",
	"List saved presets": "列出已保存预设",
	"Light reasoning (~2k tokens)": "轻量推理（约 2k）",
	"Maximum reasoning the model supports": "模型支持的最强推理",
	"Moderate reasoning (~8k tokens)": "中等推理（约 8k）",
	"Very brief reasoning (~1k tokens)": "极简推理（约 1k）",
	"Delete a mental model from the bank": "从模型库删除心智模型",
	"Diff the change history of a mental model": "对比心智模型的变更历史",
	"List mental models on the active bank": "列出当前库的心智模型",
	"Refresh auto-refresh models bank-wide, or one model by id": "刷新心智模型库",
	"Re-pull the cached <mental_models> block": "重新拉取心智模型缓存块",
	"Create any built-in mental models that are missing": "补齐缺失的内置心智模型",
	"Show one mental model (id required)": "查看单个心智模型",
	"Show notification capabilities and subscriptions": "查看通知能力与订阅",
	"Cancel this session's handoff without changing the active model": "取消本次交接（不换模型）",
	"Disable the advisor": "关闭顾问",
	"No reasoning": "不推理",
	"Omit the skills listing for this session": "本会话不列出技能",
	"Standard service; stop Anthropic low priority": "标准服务；停止 Anthropic 低优先级",
	"Use default or standard-pricing context windows": "使用默认 / 标准价上下文窗口",
	"Enable larger context windows": "启用更大上下文窗口",
	"Enable the advisor": "启用顾问",
	"Flex tier, or Anthropic low priority at the session limit (auto)": "Flex 档或 Anthropic 低优先级",
	"List skills in the prompt for this session": "在提示词中列出技能",
	"Pin a stored OAuth account to the current provider for this session": "绑定 OAuth 账号到当前服务商",
	"Create an immutable security scan plan": "创建安全扫描计划",
	"List available prompts from connected servers": "列出已连接服务器的提示词",
	"Show pending memory deltas awaiting consolidation": "查看待整理的记忆增量",
	"Reauthorize OAuth for a server": "重新授权服务器 OAuth",
	"Alias for enqueue": "等同于 enqueue（排队整理）",
	"Reconnect to a specific MCP server": "重连指定 MCP 服务器",
	"Force reload MCP runtime tools": "强制重载 MCP 运行时工具",
	"Summarize via OpenAI-compatible server compaction, then fall back to a local summary": "服务端压缩摘要，失败回退本地",
	"Remove a marketplace source": "移除市场源",
	"Remove an MCP server": "移除 MCP 服务器",
	"Remove an SSH host": "移除 SSH 主机",
	"Alias for clear": "等同于 clear（清空）",
	"Spend a saved provider rate-limit reset": "使用已保存的限流重置",
	"List available resources from connected servers": "列出已连接服务器的资源",
	"Return to the planning model and re-arm the handoff": "回到规划模型并重新交接",
	"Remove task/phase/all (fuzzy-matched)": "删除待办（模糊匹配）",
	"Save the current role models and thinking level": "保存当前角色模型与推理强度",
	"Start a planned or newly planned native scan": "开始扫描",
	"List stored project security scans": "列出已存扫描",
	"Render a scan or security:// resource": "渲染扫描结果",
	"Show provider usage and limits": "查看服务商用量与限额",
	"Archive history onto dense bitmap images the model reads back (no LLM call)": "历史存档为模型可读位图（无 LLM 调用）",
	"Summarize locally with the active model (skip server compaction)": "本地模型摘要（跳过服务端）",
	"Mark task in_progress (fuzzy-matched)": "标记进行中（模糊匹配）",
	"Show memory backend statistics": "查看记忆后端统计",
	"Show advisor status": "查看顾问状态",
	"Show extended context status": "查看扩展上下文状态",
	"Show native scan operation status": "查看扫描状态",
	"Show skill listing status": "查看技能列表状态",
	"Show slow mode status": "查看慢速模式状态",
	"Apply a saved preset": "应用已保存预设",
	"Run memory consolidation now": "立即执行记忆整理",
	"Test connection to a server": "测试服务器连接",
	"Drop all thinking blocks": "丢弃全部思考块",
	"Remove OAuth auth from a server": "移除服务器 OAuth 授权",
	"Uninstall a plugin (selector if no args)": "卸载插件",
	"Update marketplace catalog(s)": "更新市场目录",
	"Upgrade outdated plugins": "升级过期插件",
	"Validate one finding with OMP-native tools": "用原生工具验证单个问题",
	"Show current memory injection payload": "查看当前记忆注入内容",
	"Switch to visible mode": "切换可见模式",
	"Extended reasoning (~32k tokens)": "超强推理（约 32k）",
	// ---- TUI 内置命令（源码定义；部分与 ACP 目录文案不同，逐条收录）----
	"Add a workspace directory to this session (multi-root)": "为本次会话添加工作区目录（多根）",
	"Arm, restart, or cancel a one-shot model handoff": "启用 / 重启 / 取消一次性模型交接",
	"Ask a side question, or browse this session's BTW history": "提一个旁路问题，或浏览旁问历史",
	"Browse context usage and detailed content": "浏览上下文用量与明细",
	"Clear the conversation context in place, keeping the session": "原地清空对话上下文（保留会话）",
	"Copy session transcript to clipboard (and write LLM request JSON to tmp)": "复制会话文本到剪贴板（LLM 请求 JSON 写临时文件）",
	"Delete the current session and start a new one": "删除当前会话并新建",
	"Detect and fix project diagnostics with weighted parallel subagents": "并行检测并修复项目诊断问题",
	"Drop heavy content from context (tool results, large blocks)": "清理上下文中的重型内容",
	"Exit the application": "退出应用",
	"Forge a TTSR rule from a complaint to stop a recurring behavior": "把抱怨锻造成 TTSR 规则，杜绝复发",
	"Fork this session, or open it in a multiplexer pane or window": "分叉会话，或在复用器窗格 / 窗口中打开",
	"Freeze all agents (main, subagents, advisor) until resumed": "冻结全部智能体直到恢复",
	"Have the agent interview you in chat, then set up goal mode": "让智能体在对话中访谈你，然后设置目标模式",
	"Inspect and operate memory maintenance": "查看与执行记忆维护",
	"Join a shared collab session": "加入共享协作会话",
	"Leave the collab session": "离开协作会话",
	"Login with OAuth provider": "用 OAuth 服务商登录",
	"Logout from OAuth provider": "退出 OAuth 登录",
	"Manage MCP servers (add, list, remove, test)": "管理 MCP 服务器（增删查测）",
	"Manage SSH hosts (add, list, remove)": "管理 SSH 主机（增删查）",
	"Manage marketplace plugin sources and installed plugins": "管理插件市场源与已装插件",
	"Manually compact the session context": "手动压缩会话上下文",
	"Navigate session tree (switch branches)": "浏览会话树（切换分支）",
	"Open Extension Control Center dashboard": "打开扩展控制中心",
	"Open a session local:// file in $EDITOR (picker when no name given)": "在编辑器中打开会话本地文件（无名则选择）",
	"Open debug tools selector": "打开调试工具选择器",
	"Open provider setup": "打开服务商配置",
	"Open settings menu": "打开设置菜单",
	"Open the agents hub (per-agent model, prewalk, and advisor)": "打开智能体中心（分智能体模型 / 交接 / 顾问）",
	"Open the git UI (split diff viewer, staging, commit composer)": "打开 Git 界面（分栏 diff、暂存、提交）",
	"Open the last link from the conversation in your browser (or pick one with /copy)": "在浏览器打开对话中的上一个链接",
	"Open the live Agent Hub (subagents, including finished ones)": "打开实时智能体中心（含已完成的子智能体）",
	"Pick text or code from the conversation to copy": "从对话中选取文本 / 代码复制",
	"Queue a message for after the agent yields": "排队一条消息，等智能体让出后发送",
	"Quit the application": "退出应用",
	"Re-open the plan review for the latest plan (plan mode only)": "重新打开最新计划的评审（仅计划模式）",
	"Reload plugin skills, commands, agents, and MCP (restart for extension hooks/tools)": "重载插件技能、命令、智能体与 MCP",
	"Restart omp with the same launch flags, resuming this session and its running subagents": "按相同启动参数重启 omp 并恢复会话",
	"Resume a different session": "恢复另一个会话",
	"Rewind to a previous message in a new session, keeping this one unchanged": "回到某条消息处另开新会话（原会话不动）",
	"Run a full background agent on tangential work": "后台跑一个完整的旁支智能体",
	"Save and switch model presets (role models + thinking level)": "保存并切换模型预设",
	"Search, install, and update registry skills; review learned skills": "搜索 / 安装 / 更新官方技能，查看已学技能",
	"Send a prompt later: after a duration, at a time, or when the rate limit resets": "定时发送提示词（延时 / 定点 / 限流重置时）",
	"Session management commands": "会话管理命令",
	"Share this session live via a relay": "通过中继实时共享会话",
	"Show all keyboard shortcuts": "显示全部快捷键",
	"Show async background jobs status": "查看异步后台任务状态",
	"Show changelog entries": "查看更新日志条目",
	"Show tools currently visible to the agent": "查看智能体当前可见工具",
	"Start Codex-backed realtime voice mode": "启动实时语音模式",
	"Start a new session": "开始新会话",
	"Start or stop recording this screen to a replayable file (omp play)": "开始 / 停止录屏（可回放）",
	"Switch model for this session": "为本会话切换模型",
	"Toggle extended context windows": "切换扩展上下文窗口",
	"Toggle goal mode (persistent autonomous objective for this session)": "切换目标模式（本会话的持久自主目标）",
	"Toggle listing available skills in the system prompt (session only)": "切换是否在系统提示词中列出技能（仅本会话）",
	"Toggle plan mode (agent plans before executing)": "切换计划模式（先规划后执行）",
	"Toggle slow mode: flex tier on OpenAI/Google; on Anthropic, continue at low priority after the Claude session limit": "切换慢速模式（Flex 档；Anthropic 达限后低优先级继续）",
	"Toggle the advisor (a second model that reviews each turn and injects notes)": "切换顾问（每轮评审并注入备注的第二个模型）",
	"Toggle vibe mode (direct persistent fast/good worker sessions; read-only toolset)": "切换氛围模式（持久高速执行会话，只读工具集）",
	"View and manage installed plugins": "查看与管理已装插件",
	"View or modify the agent's todo list": "查看或修改待办",
};

/** 输入框幽灵提示：只做整串精确匹配，语法型 hint 一律不动。 */
const HINT_ZH: Record<string, string> = {
	"arguments": "参数",
};

/** 动态状态（右侧 value）：整串精确匹配。 */
const STATE_ZH: Record<string, string> = {
	off: "关",
	on: "开",
	paused: "已暂停",
	active: "进行中",
	completed: "已完成",
	dropped: "已放弃",
	ready: "就绪",
	available: "可用",
	unavailable: "不可用",
	none: "无",
	"none saved": "未保存",
	"none available": "无可用",
	"no active tools": "无启用工具",
	"blocked by plan mode": "被计划模式阻止",
	"blocked by goal mode": "被目标模式阻止",
	"disabled in settings": "已在设置中禁用",
	"context unavailable": "上下文不可用",
	"configured, no model": "已配置，无模型",
	disabled: "已禁用",
	minimal: "极简",
	low: "低",
	medium: "中",
	high: "高",
	xhigh: "超高",
	max: "最大",
	auto: "自动",
	"plan mode inactive": "计划模式未启用",
	"unavailable while streaming": "流式输出中不可用",
	"drop context, keep session": "丢弃上下文，保留会话",
	"choose provider": "选择服务商",
	"model default": "模型默认",
	guest: "访客",
	"read-only guest": "只读访客",
	"not in collab": "未在协作中",
	headless: "无头",
	visible: "可见",
	hosting: "主持中",
	current: "当前",
	dirty: "有改动",
	recent: "最近",
	"repeating prompt": "重复提示词",
	"waiting for next prompt": "等待下一条提示词",
	"nothing held to fold; picks up disk edits": "没有需要折叠的内容；读取磁盘上的修改",
	"changes held to fold; /reload applies them now": "有等待折叠的变更；执行 /reload 立即应用",
};

/** `Plan: off` 这类动态描述的前缀。 */
const PREFIX_ZH: Record<string, string> = {
	Plan: "计划",
	Vibe: "氛围",
	Goal: "目标",
	Loop: "循环",
	"Plan review": "计划评审",
	Fresh: "刷新",
	Clear: "清空",
	Compact: "压缩",
	Reload: "重载",
	Jobs: "任务",
	Todos: "待办",
	Tools: "工具",
	Context: "上下文",
	Advisor: "顾问",
	Collab: "协作",
	Login: "登录",
	Browser: "浏览器",
	Presets: "预设",
	Force: "强制",
	Scheduled: "定时",
	"Leave collab": "离开协作",
	"Extended context": "扩展上下文",
	Thinking: "推理",
	Model: "模型",
	"Slow mode": "慢速模式",
	"Skill listing": "技能列表",
};

/** 自定义命令的来源后缀（`description (bundled)` 等）。 */
const SOURCE_ZH: Record<string, string> = {
	bundled: "内置",
	user: "用户",
	project: "项目",
};

function zhText(text: string | undefined, online = true): string | undefined {
	if (typeof text !== "string" || text === "") return text;
	const installed = translateDetail(text);
	if (installed !== text || !online || !activeLocale || / \((?:bundled|user|project)\)$/.test(text)) return installed;
	const hit = localeExact("commands", text);
	if (hit !== text) return hit;
	const pair = /^(\[[^\]\n]+\]|arguments) - (.+)$/s.exec(text);
	if (pair) {
		const detail = localeExact("commands", pair[2]);
		if (detail !== pair[2]) return `${zhHint(pair[1])} - ${detail}`;
	}
	return text;
}

function zhHint(hint: string | undefined): string | undefined {
	if (typeof hint !== "string" || hint === "") return hint;
	return Object.hasOwn(HINT_ZH, hint) ? HINT_ZH[hint] : hint;
}

function translateInner(inner: string): string {
	if (Object.hasOwn(STATE_ZH, inner)) return STATE_ZH[inner];
	const advisors = /^(\d+) advisors?$/.exec(inner);
	if (advisors) return `${advisors[1]} 个顾问`;
	const iterations = /^(\d+) iterations?$/.exec(inner);
	if (iterations) return `${iterations[1]} 次迭代`;
	const bound = /^(\d+) iterations?, (.*)$/.exec(inner);
	if (bound) return `${bound[1]} 次迭代，${bound[2]}`;
	return inner;
}

function translateState(state: string): string {
	if (state === "") return state;
	if (Object.hasOwn(STATE_ZH, state)) return STATE_ZH[state];
	let m = /^on \((.*)\)$/.exec(state);
	if (m) return `开（${translateInner(m[1])}）`;
	m = /^(active|paused|completed|dropped) \((.*)\)$/.exec(state);
	if (m) return `${STATE_ZH[m[1]] ?? m[1]}（${m[2]}）`;
	m = /^hosting \((\d+) guests?\)$/.exec(state);
	if (m) return `主持中（${m[1]} 位参与者）`;
	m = /^(\d+) advisors?$/.exec(state);
	if (m) return `${m[1]} 个顾问`;
	m = /^(\d+) active \/ (\d+) available$/.exec(state);
	if (m) return `${m[1]} 启用 / ${m[2]} 可用`;
	m = /^(\d+) active tools$/.exec(state);
	if (m) return `${m[1]} 个启用工具`;
	m = /^(\d+) saved$/.exec(state);
	if (m) return `已保存 ${m[1]} 个`;
	m = /^(\d+) running, (\d+) recent$/.exec(state);
	if (m) return `${m[1]} 运行中，${m[2]} 最近`;
	m = /^(\d+) open \((\d+) in progress, (\d+) done\)$/.exec(state);
	if (m) return `${m[1]} 待办（${m[2]} 进行中，${m[3]} 完成）`;
	m = /^context (\d+)% used$/.exec(state);
	if (m) return `上下文已用 ${m[1]}%`;
	m = /^(\d+)% \((.*)\)$/.exec(state);
	if (m) return `${m[1]}%（${m[2]}）`;
	m = /^waiting for (.+) callback$/.exec(state);
	if (m) return `等待 ${m[1]} 回调`;
	m = /^blocked by (.+) mode$/.exec(state);
	if (m) return `被${m[1]}模式阻止`;
	m = /^(\d+) iterations?$/.exec(state);
	if (m) return `${m[1]} 次迭代`;
	return state;
}

/** 把 `Plan: off` / `Loop: on (5 iterations)` 这类动态描述翻成中文。 */
function translateLive(text: string): string {
	const m = /^([A-Za-z][A-Za-z ]{0,20}): (.+)$/.exec(text);
	if (!m) return text;
	const label = PREFIX_ZH[m[1]];
	if (!label) return text;
	return `${label}：${translateState(m[2])}`;
}

/** 静态描述 + 动态描述 + `[hint] - detail` 组合。 */
function translateDetail(text: string | undefined): string | undefined {
	if (typeof text !== "string" || text === "") return text;
	if (Object.hasOwn(COMMAND_ZH, text)) return COMMAND_ZH[text];
	const source = /^(.*) \((bundled|user|project)\)$/.exec(text);
	if (source) {
		const base = translateDetail(source[1]);
		if (base !== source[1]) return `${base}（${SOURCE_ZH[source[2]]}）`;
	}
	const sep = text.indexOf(" - ");
	if (sep > 0) {
		const left = text.slice(0, sep);
		if ((left.startsWith("[") && left.endsWith("]")) || Object.hasOwn(HINT_ZH, left)) {
			const right = text.slice(sep + 3);
			const translated = translateDetail(right);
			if (translated !== right) return `${zhHint(left) ?? left} - ${translated}`;
		}
	}
	const live = translateLive(text);
	if (live !== text) return live;
	const skills = /^(\d+) skills?$/.exec(text);
	if (skills) return `${skills[1]} 个技能`;
	if (/^Toggle loop mode\./.test(text)) {
		return "切换循环模式（每轮自动重发提示词，可限次数 / 时长或按命令结果判断）";
	}
	if (/^Switch model for this session/.test(text)) {
		return "为本会话切换模型（支持模糊 ID、provider/id、@角色、:强度）";
	}
	if (/^Set reasoning effort/.test(text)) {
		return "设置本会话推理强度（可用快捷键循环）";
	}
	if (/^Extended context is (on|off)\.$/.test(text)) {
		return text.endsWith("on.") ? "扩展上下文已开启" : "扩展上下文已关闭";
	}
	return text;
}

/** 未命中字典的英文原文：内存去重 + 落盘，方便后续补字典。 */
const misses = new Set<string>();
let missFile: string | false | undefined;

function missFilePath(): string | undefined {
	if (missFile !== undefined) return missFile || undefined;
	try {
		const home = appHome();
		missFile =
			typeof home === "string" && home !== ""
				? join(home, ".omp", "agent", "extensions", "omp-zh.misses.txt")
				: false;
	} catch {
		missFile = false;
	}
	return missFile || undefined;
}

function noteMiss(text: string): void {
	// 只记像 UI 文案的字符串，避免把路径、模型 id 灌进 misses。
	const prose = text.length <= 300 && /\s/.test(text) && !/[\\/]/.test(text) && /^[A-Za-z[]/.test(text);
	if (text === "" || misses.size >= 1000 || misses.has(text) || !prose) return;
	misses.add(text);
	const path = missFilePath();
	if (!path) return;
	try {
		appendFileSync(path, text + "\n", "utf-8");
	} catch {
		// 写失败只保留内存记录。
	}
}

/**
 * 只翻译展示字段：description / nativeDetail / hint / state。
 * value、label、icon 等执行相关字段原样保留，命令路由不受影响。
 */
function translateItem(item: unknown, online: boolean): unknown {
	if (typeof item !== "object" || item === null) return item;
	if (!("description" in item) && !("hint" in item) && !("nativeDetail" in item)) return item;
	const rawDescription = "description" in item ? item.description : undefined;
	const rawHint = "hint" in item ? item.hint : undefined;
	const rawNativeDetail = "nativeDetail" in item ? item.nativeDetail : undefined;
	const rawState = "state" in item ? item.state : undefined;
	const description = typeof rawDescription === "string" ? zhText(rawDescription, online) : rawDescription;
	const hint = typeof rawHint === "string" ? zhHint(rawHint) : rawHint;
	const nativeDetail = typeof rawNativeDetail === "string" ? zhText(rawNativeDetail, online) : rawNativeDetail;
	const detailTranslated = typeof rawNativeDetail === "string" && nativeDetail !== rawNativeDetail;
	const descriptionTranslated = typeof rawDescription === "string" && description !== rawDescription;
	// state 只在补全项确实是命令（nativeDetail / description 命中）时才翻，避免误伤文件、模型项。
	const state =
		typeof rawState === "string" && (detailTranslated || descriptionTranslated)
			? translateState(rawState)
			: rawState;
	if (typeof rawNativeDetail === "string" && !detailTranslated) noteMiss(rawNativeDetail);
	if (typeof rawDescription === "string" && !descriptionTranslated && !detailTranslated) {
		noteMiss(rawDescription);
	}
	const patch: Record<string, unknown> = {};
	if (description !== rawDescription) patch.description = description;
	if (hint !== rawHint) patch.hint = hint;
	if (nativeDetail !== rawNativeDetail) patch.nativeDetail = nativeDetail;
	if (state !== rawState) patch.state = state;
	return Object.keys(patch).length > 0 ? { ...item, ...patch } : item;
}

function mapResult(result: unknown, online = false): unknown {
	if (typeof result === "object" && result !== null && "then" in result && typeof result.then === "function") {
		return result.then((next: unknown) => mapResult(next, online));
	}
	if (!localizationEnabled) return result;
	if (typeof result === "object" && result !== null && "items" in result && Array.isArray(result.items)) {
		let changed = false;
		const mapped = result.items.map((entry: unknown) => {
			const next = translateItem(entry, online);
			if (next !== entry) changed = true;
			return next;
		});
		if (changed) return { ...result, items: mapped };
		return result;
	}
	if (typeof result === "string") return zhHint(result) ?? result;
	return result;
}

/**
 * 补全 provider 的最小消费面：两个必需方法在包装前用 typeof 验证；
 * 其余可选方法存在才委托。provider 可能是类实例（方法在原型上），
 * 因此不做对象展开，逐方法委托并保留 receiver。
 */
interface ProviderMethods {
	getSuggestions: (...args: unknown[]) => unknown;
	applyCompletion: (...args: unknown[]) => unknown;
	getInlineHint?: (...args: unknown[]) => unknown;
	trySyncSlashCompletion?: (...args: unknown[]) => unknown;
	trySyncModelMentionCompletion?: (...args: unknown[]) => unknown;
	trySyncInlineReplace?: (...args: unknown[]) => unknown;
	getForceFileSuggestions?: (...args: unknown[]) => unknown;
	shouldTriggerFileCompletion?: (...args: unknown[]) => unknown;
	invalidateDirCache?: (...args: unknown[]) => unknown;
	__ompZh?: unknown;
}

/** 需要翻译展示字段的方法；其余（执行、开关判断、缓存失效）原样委托。 */
const MAPPED_KEYS = [
	"getSuggestions",
	"getInlineHint",
	"trySyncSlashCompletion",
	"trySyncModelMentionCompletion",
	"trySyncInlineReplace",
	"getForceFileSuggestions",
] as const;

const RAW_KEYS = ["applyCompletion", "shouldTriggerFileCompletion", "invalidateDirCache"] as const;

function wrapProvider(current: unknown): unknown {
	if (typeof current !== "object" || current === null) return current;
	if ("__ompZh" in current && current.__ompZh === true) return current;
	if (!("getSuggestions" in current) || !("applyCompletion" in current)) return current;
	if (typeof current.getSuggestions !== "function" || typeof current.applyCompletion !== "function") {
		return current;
	}
	// 宿主保证传入的是补全 provider：必需方法已在上面验证，其余可选。
	const provider = current as ProviderMethods;
	const target = current;
	const wrapped: ProviderMethods = {
		getSuggestions: (...args: unknown[]) => {
			const [lines, line, col] = args;
			const online = line === 0 && Array.isArray(lines) && typeof lines[0] === "string" &&
				typeof col === "number" && /^\s*\/[a-zA-Z0-9_:-]*$/.test(lines[0].slice(0, col));
			return mapResult(provider.getSuggestions.apply(target, args), online);
		},
		applyCompletion: (...args: unknown[]) => provider.applyCompletion.apply(target, args),
		__ompZh: true as const,
	};
	for (const key of MAPPED_KEYS) {
		if (key === "getSuggestions") continue;
		const fn = provider[key];
		if (typeof fn !== "function") continue;
		wrapped[key] = (...args: unknown[]) => mapResult(fn.apply(target, args), key === "trySyncSlashCompletion");
	}
	for (const key of RAW_KEYS) {
		if (key === "applyCompletion") continue;
		const fn = provider[key];
		if (typeof fn !== "function") continue;
		wrapped[key] = (...args: unknown[]) => fn.apply(target, args);
	}
	return wrapped;
}

// ---------------------------------------------------------------------------
// OMP 设置面板汉化（从 omp-di18n 移植，只保留 19.4 可用的 patch 点）
// ---------------------------------------------------------------------------

const SETTINGS_DICT_PATH = join(dirname(fileURLToPath(import.meta.url)), "omp-zh.settings.json");
const SETTINGS_EXTRA_PATH = join(dirname(fileURLToPath(import.meta.url)), "omp-zh.settings-extra.json");
let settingsDict: Record<string, string> | undefined;
let settingsDictNorm: Record<string, string> | undefined;
const settingsPatches: string[] = [];
let settingsInstall: Promise<void> | undefined;

function loadSettingsDict(): number {
	if (settingsDict) return Object.keys(settingsDict).length;
	const dict: Record<string, string> = {};
	const norm: Record<string, string> = {};
	for (const path of [SETTINGS_DICT_PATH, SETTINGS_EXTRA_PATH]) {
		try {
			const parsed: unknown = JSON.parse(readFileSync(path, "utf-8"));
			if (typeof parsed !== "object" || parsed === null) continue;
			for (const [key, value] of Object.entries(parsed)) {
				if (typeof value !== "string" || key === "" || value === "") continue;
				dict[key] = value;
				const normalized = key.replace(/[—–−]/g, "-");
				if (!(normalized in norm)) norm[normalized] = value;
			}
		} catch {
			// 补丁字典缺失或损坏时保留已加载部分。
		}
	}
	settingsDict = dict;
	settingsDictNorm = norm;
	return Object.keys(dict).length;
}

interface SettingsTemplate {
	re: RegExp;
	names: string[];
	to: string;
}

let settingsTemplates: SettingsTemplate[] | undefined;

function getSettingsTemplates(): SettingsTemplate[] {
	if (settingsTemplates) return settingsTemplates;
	if (!settingsDict) loadSettingsDict();
	const templates: SettingsTemplate[] = [];
	for (const [key, value] of Object.entries(settingsDict ?? {})) {
		if (!key.includes("${")) continue;
		const names: string[] = [];
		const pattern = key
			.split(/(\$\{[^}]+\})/)
			.map(part => {
				const placeholder = /^\$\{([^}]+)\}$/.exec(part);
				if (placeholder) {
					names.push(placeholder[1]);
					return "(.*?)";
				}
				return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
			})
			.join("");
		templates.push({ re: new RegExp(`^${pattern}$`), names, to: value });
	}
	settingsTemplates = templates;
	return templates;
}

const settingsMisses = new Set<string>();
let settingsMissFile: string | false | undefined;

function settingsMissFilePath(): string | undefined {
	if (settingsMissFile !== undefined) return settingsMissFile || undefined;
	try {
		const home = appHome();
		settingsMissFile =
			typeof home === "string" && home !== ""
				? join(home, ".omp", "agent", "extensions", "omp-zh.settings-misses.txt")
				: false;
	} catch {
		settingsMissFile = false;
	}
	return settingsMissFile || undefined;
}

function noteSettingsMiss(text: string): void {
	const looksLikeText =
		text.length >= 4 &&
		text.length <= 500 &&
		/\s/.test(text) &&
		!/[\\/]/.test(text) &&
		/^[A-Za-z]/.test(text) &&
		!/[\u4e00-\u9fff]/.test(text);
	if (!looksLikeText || settingsMisses.size >= 2000 || settingsMisses.has(text)) return;
	settingsMisses.add(text);
	const path = settingsMissFilePath();
	if (!path) return;
	try {
		appendFileSync(path, text + "\n", "utf-8");
	} catch {
		// 写失败只保留内存记录。
	}
}

function settingsExact(text: string): string {
	if (!settingsDict) loadSettingsDict();
	const hit = settingsDict?.[text];
	if (hit !== undefined) return hit;
	const normalized = text.replace(/[—–−]/g, "-");
	const normalizedHit = settingsDictNorm?.[normalized];
	if (normalizedHit !== undefined) return normalizedHit;
	for (const template of getSettingsTemplates()) {
		const match = template.re.exec(text);
		if (!match) continue;
		let out = template.to;
		template.names.forEach((name, index) => {
			out = out.split(`\${${name}}`).join(match[index + 1] ?? "");
		});
		return out;
	}
	const online = localeExact("settings", text);
	if (online !== text) return online;
	noteSettingsMiss(text);
	return text;
}

const TEXT_FIELDS: Record<string, true> = {
	label: true,
	title: true,
	lead: true,
	description: true,
	hint: true,
	warning: true,
	defaultLabel: true,
	detail: true,
	group: true,
	text: true,
	placeholder: true,
};

function translateSettingsHint(text: string): string {
	const translated = settingsExact(text);
	if (translated !== text) return translated;
	const fallback = /^(.*?) Unset, it falls back to \$([A-Za-z_][A-Za-z0-9_]*)\.$/s.exec(text);
	if (fallback) return `${settingsExact(fallback[1])}未设置此项时，使用环境变量 $${fallback[2]}。`;
	const override = /^(.*?) \$([A-Za-z_][A-Za-z0-9_]*) overrides this setting while it is set\.$/s.exec(text);
	if (override) return `${settingsExact(override[1])}设置了 $${override[2]} 时，该环境变量会覆盖此设置。`;
	return text;
}

/**
 * 设置页是宿主提供的动态 TSP 树：只翻已知文本字段，id/value/枚举值原样保留。
 * `translateStrings` 用于 options / labels 这类键名不固定的文本容器。
 */
function translateSettingsTree(value: unknown, translate: (text: string) => string, translateStrings = false): unknown {
	if (typeof value === "string") return translateStrings ? translate(value) : value;
	if (Array.isArray(value)) return value.map(child => translateSettingsTree(child, translate));
	if (typeof value !== "object" || value === null) return value;
	const out: Record<string, unknown> = {};
	for (const [key, child] of Object.entries(value)) {
		if (key === "hint" && typeof child === "string") {
			out[key] = translateSettingsHint(child);
		} else if (key === "labels" && typeof child === "object" && child !== null && !Array.isArray(child)) {
			out[key] = Object.fromEntries(
				Object.entries(child).map(([option, label]) => [option, translateSettingsTree(label, translate, true)]),
			);
		} else if (TEXT_FIELDS[key] === true) {
			out[key] = translateSettingsTree(child, translate, true);
		} else {
			out[key] = translateSettingsTree(child, translate, false);
		}
	}
	return out;
}

function translateNativePrefs(node: unknown, translate: (text: string) => string): unknown {
	if (typeof node !== "object" || node === null) return node;
	if (!("k" in node) || node.k !== "prefs" || !("p" in node)) return node;
	return translateSettingsTree(node, translate);
}

const patchedFunctions = new WeakSet<object>();
type AnyFn = (...args: unknown[]) => unknown;

function patchProtoMethod(proto: unknown, name: string, make: (orig: AnyFn) => AnyFn): boolean {
	if (typeof proto !== "object" || proto === null) return false;
	const target = proto as Record<string, unknown>;
	const current = target[name];
	if (typeof current !== "function" || patchedFunctions.has(current)) return false;
	const wrapped = make(current as AnyFn);
	patchedFunctions.add(wrapped);
	target[name] = wrapped;
	return true;
}

function isOmpSettingsTitle(value: unknown): boolean {
	return value === "omp settings" || value === "OMP 设置";
}

function translateSettingsNode(node: unknown, translate: (text: string) => string): unknown {
	if (typeof node === "object" && node !== null && "k" in node && node.k === "prefs" && "p" in node) {
		const p = node.p;
		if (typeof p === "object" && p !== null && "title" in p && isOmpSettingsTitle(p.title)) {
			return translateNativePrefs(node, translate);
		}
	}
	if (typeof node === "object" && node !== null && "c" in node && Array.isArray(node.c)) {
		const children = node.c.map((child: unknown) => translateSettingsNode(child, translate));
		if (children.some((child: unknown, index: number) => child !== node.c[index])) {
			return { ...node, c: children };
		}
	}
	return node;
}

type NativePanel = "models" | "agents" | "agent-activity";
type NativeProps = Record<string, unknown>;
type NativeNode = { kind?: string; props?: () => unknown; key?: () => string | undefined };
type ResolveNativeNode = (id: string) => readonly NativeNode[] | null | undefined;

const panelLookups = new Map<NativePanel, (text: string) => string>();

function panelLookup(panel: NativePanel): (text: string) => string {
	const cached = panelLookups.get(panel);
	if (cached) return cached;
	const exact = new Map<string, string>();
	const templates: SettingsTemplate[] = [];
	try {
		const path = join(dirname(fileURLToPath(import.meta.url)), `omp-zh.${panel}.json`);
		for (const [source, target] of Object.entries(JSON.parse(readFileSync(path, "utf-8")))) {
			if (typeof target !== "string") continue;
			const names: string[] = [];
			const pattern = source.split(/(\$\{[^}]+\})/).map(part => {
				if (part.startsWith("${") && part.endsWith("}")) {
					names.push(part.slice(2, -1));
					return "(.*?)";
				}
				return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
			}).join("");
			if (names.length > 0) templates.push({ re: new RegExp(`^${pattern}$`, "s"), names, to: target });
			else exact.set(source, target);
		}
	} catch {
		// 旧安装缺少面板词表时保留原文。
	}
	const translate = (text: string): string => {
		const hit = exact.get(text);
		if (hit !== undefined) return hit;
		for (const { re, names, to } of templates) {
			const match = re.exec(text);
			if (match) return to.replace(/\$\{([^}]+)\}/g, (token, name) => {
				const index = names.indexOf(name);
				return index < 0 ? token : match[index + 1];
			});
		}
		return text;
	};
	panelLookups.set(panel, translate);
	return translate;
}

function nativeProps(value: unknown): NativeProps | undefined {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value as NativeProps : undefined;
}

function identifyPanel(kind: unknown, props: NativeProps | undefined): NativePanel | undefined {
	if (!props) return;
	if (kind === "card" && props.role === "omp.hub.agents") return "agents";
	if (kind === "overlay" && props.role === "omp.provider-icon") return "models";
	if (kind !== "picker") return;
	if (
		props.noun === "roles" || (props.noun === "models" && (props.title === "Models" || props.anchor === "composer")) ||
		(props.title === "Choose a picture" && props.placeholder === "Type or drop a path…")
	) return "models";
	if (props.noun === "events") return "agent-activity";
	if (props.title !== "Agents" && props.noun !== "agents") return;
	if (props.placeholder === "Search agents…") return "agents";
	if (props.placeholder === "Filter agents…" || props.placeholder === "Search activity…") return "agent-activity";
}

function containsAgentText(kind: unknown, key: unknown, props?: NativeProps): boolean {
	if (kind !== "section" && kind !== "card") return false;
	const head = props?.head;
	return key === "prompt" || props?.role === "omp.agents.prompt" ||
		(Array.isArray(head) && head.some(span => nativeProps(span)?.t === "whenToUse"));
}

const PANEL_TEXT_FIELDS: Record<string, true> = {
	title: true, subtitle: true, noun: true, placeholder: true, label: true, detail: true, description: true,
	hint: true, warning: true, head: true, sub: true, group: true, aria: true, empty: true, message: true,
	disabled: true, text: true, t: true, k: true, v: true, xLabel: true, yLabel: true,
};
/** 可能夹着模型、路径、密钥等标识的整段事实：只译其中的界面词。 */
const PANEL_VALUE_PARTS: Record<string, true> = {
	detail: true, v: true, description: true, hint: true, warning: true, disabled: true,
	subtitle: true, message: true, empty: true,
};
/** 纯枚举值；其余单个单词视为名称，不按词表替换。 */
const PANEL_VALUE_LABELS: Record<string, true> = {
	yes: true, no: true, free: true, auto: true, on: true, off: true, custom: true, unassigned: true,
	optional: true, required: true, enabled: true, disabled: true, running: true, done: true,
	parked: true, aborted: true, killed: true, pending: true, error: true, "read-only": true,
};
const PROSE_WORDS = /(?:^|\s)(?:yes|no|free|auto|on|off|custom|unassigned|optional|required|enabled|disabled|running|done|parked|aborted|killed|pending|error|read-only)(?:\s|$)/i;
const PANEL_CONTAINERS: Record<string, true> = {
	actions: true, badges: true, chips: true, columns: true, facts: true, items: true, itemsAdd: true,
	level: true, order: true, scopes: true, spans: true, steps: true, strip: true, tabs: true,
};

function mapPanelArray(values: unknown[], map: (value: unknown) => unknown): unknown[] {
	let changed: unknown[] | undefined;
	for (let i = 0; i < values.length; i++) {
		const value = map(values[i]);
		if (value !== values[i]) (changed ??= values.slice())[i] = value;
	}
	return changed ?? values;
}

function translateAgentDescription(text: string, translate: (text: string) => string, bundled: boolean): string {
	// 描述只按全文匹配，不把自定义描述里的词逐个替换。
	const source = `agent-description:${text.trim().replace(/\s+/g, " ")}`;
	const localized = translate(source);
	return localized === source ? (bundled ? localeExact("agents", text) : text) : localized;
}

function isBundledAgent(value: unknown): boolean {
	return typeof value === "string" && value.startsWith("agent:bundled:");
}

function translatePanelProps(
	props: NativeProps,
	translate: (text: string) => string,
	kind?: string,
	key?: string,
	parentField?: string,
	panel?: NativePanel,
	itemId?: string,
	bundledPreview = false,
): NativeProps {
	const protectedText = kind === "code" || kind === "input" || kind === "editor" ||
		key === "description" || props.role === "omp.hub.title" ||
		(kind === "md" && panel === "models") || props.role === "omp.picker.prompt" ||
		(props.role === "omp.picker.title" && !props.s &&
			!(panel === "models" && key === "newRole")) ||
		(typeof props.s === "string" && /(?:^|\s)(?:mono|path)(?:\s|$)/.test(props.s));
	const pickerItem = parentField === "items" || parentField === "itemsAdd";
	const valueItem = pickerItem || parentField === "list-items";
	const agentPreview = panel === "agents" && ((kind === "md" && key === "description") ||
		(kind === "text" && (key === "description" || props.lines === 2)));
	const agentRow = panel === "agents" && pickerItem && itemId?.startsWith("agent:");
	let out: NativeProps | undefined;
	for (const [field, value] of Object.entries(props)) {
		if (field === "note") continue;
		let localized: unknown = value;
		if (pickerItem && field === "title") continue;
		if (panel === "models" && kind === "chart" && (
			(field === "yLabel" && value === "Int") || (field === "xLabel" && value === "$/M") ||
			(field === "title" && value === "Frontier"))) continue;
		if (panel === "models" && field === "steps" && parentField === "level") continue;
		if (panel === "models" && field === "v" && (props.k === "Thinking" ||
			(Array.isArray(props.k) && props.k.some(span => nativeProps(span)?.t === "Thinking")))) continue;
		// Thinking 也是界面列名，只在角色条目和角色详情中保留英文。
		if (panel === "models" && value === "Thinking" && (
			(pickerItem && field === "detail") ||
			(field === "v" && (props.k === "Role" ||
				(Array.isArray(props.k) && props.k.some(span => nativeProps(span)?.t === "Role"))))
		)) continue;
		if ((agentRow && field === "detail") || (agentPreview && field === "text")) {
			if (typeof value === "string") {
				localized = translateAgentDescription(value, translate, agentRow ? isBundledAgent(itemId) : bundledPreview);
			}
		} else if (agentPreview && field === "spans" && Array.isArray(value)) {
			localized = mapPanelArray(value, span => {
				const data = nativeProps(span);
				if (typeof data?.t !== "string") return span;
				const t = translateAgentDescription(data.t, translate, bundledPreview);
				return t === data.t ? span : { ...data, t };
			});
		} else if (PANEL_TEXT_FIELDS[field] === true) {
			if (protectedText && (field === "text" || field === "t")) continue;
			if (kind === "section" && panel === "agents" && key === "detail" && field === "head") continue;
			if (field === "v" && (props.k === "Task" || props.k === "File" ||
				(Array.isArray(props.k) && props.k.some(span => nativeProps(span)?.t === "Identifier")))) continue;
			const strong = field === "t" && props.s === "strong";
			if (strong && PANEL_VALUE_LABELS[value] !== true) continue;
			if (field === "label" && valueItem && (props.mono === true || Array.isArray(value) ||
				parentField === "list-items" ||
				(itemId !== "new" && itemId !== "newRole" && itemId !== "newFallback"))) continue;
			if (field === "detail" && valueItem &&
				(panel === "agent-activity" ||
					(props.mono === true && !(typeof props.id === "string" && /^(?:chain|fallback):/.test(props.id))))) continue;
			if (parentField === "order" && field === "group") continue;
			if (parentField === "actions" && panel === "agent-activity" && props.id === "agents" &&
				field === "label" && value !== "All agents" && value !== "Selected agent" &&
				!(typeof value === "string" && value.endsWith(" subtree"))) continue;
			if (parentField === "strip" && panel === "agents" && field === "label" &&
				!(typeof value === "string" && / · (?:model|prewalk|advisor)$/.test(value))) continue;
			const activityRow = props.role === "omp.hub.activity.row";
			// 只给整串补译。动态值、供应商分组和徽章不走在线词表。
			const modelIdentifier = panel === "models" && (itemId?.startsWith("provider:") || parentField === "chips" ||
				(typeof props.group === "string" && props.group.startsWith("provider:")));
			const online = field !== "v" && field !== "k" && kind !== "badge" && parentField !== "badges" &&
				!modelIdentifier && !itemId?.startsWith("role:") && !protectedText && props.s !== "strong" && !activityRow ? panel : undefined;
			if (typeof value === "string") {
				if (activityRow && !((field === "text" || field === "v" || field === "detail") &&
					PROSE_WORDS.test(value.replace(/["'—–]/g, " ")))) continue;
				localized = translatePanelParts(value, translate, online);
			} else if (panel === "agent-activity" && field === "v" && props.k === "Model" && Array.isArray(value)) {
				localized = mapPanelArray(value, span => {
					const data = nativeProps(span);
					if (!data) return span;
					const previous = data.s === "dim" && typeof data.t === "string" && /^ \(was (.+)\)$/s.exec(data.t);
					if (previous) {
						const prefix = translate(" (was ");
						return prefix === " (was " ? span : { ...data, t: `${prefix}${previous[1]}）` };
					}
					return translatePanelProps(data, translate, undefined, undefined, undefined, online);
				});
			} else {
				localized = translatePanelText(value, translate, online);
			}
		} else if (PANEL_CONTAINERS[field] === true && !(protectedText && field === "spans")) {
			if (field === "facts") {
				const facts = nativeProps(value);
				if (!facts) continue;
				let next: NativeProps | undefined;
				for (const [name, fact] of Object.entries(facts)) {
					if (panel === "models" && name === "thinking") continue;
					// 模型引用、代理名称和自定义模式不是界面标签；整段界面事实可逐词翻译。
					if (typeof fact === "string" && (name === "agent" || name === "prewalk" || name === "advisor" ||
						(name === "model" && !fact.startsWith("auto → ")))) continue;
					const text = translatePanelText(
						typeof fact === "string" && PROSE_WORDS.test(fact.replace(/["'—–]/g, " "))
							? translatePanelParts(fact, translate) : fact, translate);
					if (text !== fact) (next ??= { ...facts })[name] = text;
				}
				localized = next ?? value;
			} else {
				const map = (entry: unknown): unknown => {
					const child = nativeProps(entry);
					if (!child) return entry; // order 中的字符串是条目 ID。
					if (field === "strip" && child.label !== undefined && typeof child.label === "string" &&
						!/ · (?:model|prewalk|advisor)$/.test(child.label)) {
						const { label, ...rest } = child;
						const localized = translatePanelProps(rest, translate, undefined, undefined, undefined, panel);
						return { ...localized, label };
					}
					const context = field === "level" || field === "badges" || field === "chips" ? field : field !== "items" && field !== "itemsAdd" ? undefined
						: kind === "picker" ? field
						: key === "recentActivity" || props.role === "omp.model-browser.list" ? "list-items" : undefined;
					return translatePanelProps(child, translate, undefined, undefined, context, panel,
						typeof child.id === "string" ? child.id : undefined);
				};
				localized = Array.isArray(value) ? mapPanelArray(value, map) : map(value);
			}
		}
		if (localized !== value) (out ??= { ...props })[field] = localized;
	}
	return out ?? props;
}

/** 先查安装版整句和模板，再查在线整句。逐词回退只用安装版。 */
function translatePanelParts(text: string, translate: (text: string) => string, online?: NativePanel): string {
	const whole = translate(text);
	if (whole !== text) return whole;
	if (online) {
		const localized = localeExact(online, text);
		if (localized !== text) return localized;
	}
	return text.replace(/[A-Za-z][A-Za-z-]*/g, word => translate(word));
}

function translatePanelText(text: unknown, translate: (text: string) => string, panel?: NativePanel): unknown {
	if (typeof text === "string") return translate(text);
	if (!Array.isArray(text)) return text;
	return mapPanelArray(text, span => {
		const props = nativeProps(span);
		return props ? translatePanelProps(props, translate, undefined, undefined, undefined, panel) : span;
	});
}

function translatePanelTree(value: unknown, inherited?: NativePanel, bundledPreview = false): unknown {
	const node = nativeProps(value);
	if (!node) return value;
	const props = nativeProps(node.p);
	const rootPanel = identifyPanel(node.k, props);
	const panel = rootPanel ?? inherited;
	const kind = typeof node.k === "string" ? node.k : undefined;
	const key = typeof node.id === "string" ? node.id.slice(node.id.lastIndexOf("/") + 1) : undefined;
	if (rootPanel) bundledPreview = rootPanel === "agents" && isBundledAgent(props?.selected);
	const p = panel && props
		? translatePanelProps(props, panelLookup(panel), kind, key, undefined, panel, undefined, bundledPreview) : node.p;
	const c = Array.isArray(node.c) && !(panel === "agents" && containsAgentText(kind, key, props))
		? mapPanelArray(node.c, child => translatePanelTree(child, panel, bundledPreview)) : node.c;
	if (p === node.p && c === node.c) return value;
	return { ...node, ...(p !== undefined ? { p } : {}), ...(c !== undefined ? { c } : {}) };
}

/** 已发送的面板根节点：纯增量帧只处理它们的子树。 */
const openPanels = new Set<string>();

/** 只改发往原生客户端的显示数据；不修改宿主树、操作 ID 或用户输入。 */
export function localizeNativePanels(ops: unknown[], resolve: ResolveNativeNode): void {
	for (const op of ops) {
		if (Array.isArray(op) && op[0] === "del" && typeof op[1] === "string") openPanels.delete(op[1]);
	}
	// 流式聊天的逐字更新不追祖先链：纯增量帧只在涉及已打开的面板时继续。
	if (!ops.some(op => Array.isArray(op) && op[0] === "add") &&
		!ops.some(op => Array.isArray(op) && typeof op[1] === "string" &&
			[...openPanels].some(id => op[1] === id || op[1].startsWith(`${id}/`)))) return;
	for (const op of ops) {
		if (!Array.isArray(op) || typeof op[1] !== "string") continue;
		const type = op[0];
		if (type !== "add" && type !== "set" && type !== "text" && type !== "splice") continue;
		const path = resolve(op[1]);
		const node = path?.at(-1);
		let panel: NativePanel | undefined;
		let bundledPreview = false;
		const delta = type === "set" ? nativeProps(op[2]) : undefined;
		for (let i = (path?.length ?? 0) - 1; path && i >= 0; i--) {
			const parent = path[i];
			if (parent.kind !== "picker" && parent.kind !== "card" && parent.kind !== "overlay") continue;
			const props = nativeProps(parent.props?.());
			panel = identifyPanel(parent.kind, props);
			if (panel) {
				bundledPreview = panel === "agents" && isBundledAgent(props?.selected);
				break;
			}
		}
		if (panel === "agents" && path!.slice(0, -1)
			.some(parent => containsAgentText(parent.kind, parent.key?.(), nativeProps(parent.props?.())))) continue;
		if (type === "add") {
			// 新子树可能挂在已有面板下，也可能是面板自己的根：树内会再按自身识别一次。
			const root = nativeProps(op[4]);
			if (root && identifyPanel(root.k, nativeProps(root.p))) openPanels.add(op[1]);
			op[4] = translatePanelTree(op[4], panel, bundledPreview);
			continue;
		}
		if (!panel || !node) continue;
		const translate = panelLookup(panel);
		const current = nativeProps(node.props?.());
		const key = panel === "agents" && node.kind === "text" && current?.lines === 2 ? "description" : node.key?.();
		if (type === "set") {
			if (delta) {
				const context = current?.role === undefined || "role" in delta ? delta : { ...delta, role: current.role };
				const localized = translatePanelProps(context, translate, node.kind, key, undefined, panel, undefined, bundledPreview);
				if (localized !== context) {
					if (context !== delta) delete localized.role;
					op[2] = localized;
				}
			}
		} else if (current && (node.kind === "text" || (node.kind === "md" && panel !== "models")) &&
			(key !== "description" || panel === "agents") && typeof current.text === "string" &&
			!(typeof current.role === "string" && current.role !== "omp.agents.prompt") &&
			!(Array.isArray(current.head) && current.head.some(span => nativeProps(span)?.t === "whenToUse")) &&
			!(node.kind === "text" && current.spans !== undefined)) {
			// 英文与译文长度不同，不能沿用宿主在英文上计算的追加片段或偏移。
			const localized = translatePanelProps(current, translate, node.kind, key, undefined, panel, undefined, bundledPreview);
			op.splice(0, op.length, "text", op[1], "replace", localized.text);
		}
	}
}

interface NativeReconciler {
	resolve?: (event: { id: string }) => readonly NativeNode[] | null | undefined;
}

interface ReconcileModule {
	Reconciler: { prototype: unknown };
}

type PaintFn = (node: unknown, cx: unknown) => unknown;

interface PaintModule {
	definePainter: (kind: string, paint: PaintFn) => void;
	painterFor: (node: unknown) => PaintFn | undefined;
}

interface PaintNode {
	props?: () => unknown;
}

function installSettingsPatches(): Promise<void> {
	if (settingsInstall) return settingsInstall;
	settingsInstall = (async () => {
		try {
			// omp 版本间这些子路径不同；缺失时必须静默跳过，不能静态导入。
			const tui: unknown = await import("@oh-my-pi/pi-tui");
			if (!(typeof tui === "object" && tui !== null && "UiNode" in tui)) return;
			try {
				const mod = (await import("@oh-my-pi/pi-tui/native/reconcile")) as ReconcileModule;
				if (
					patchProtoMethod(mod.Reconciler.prototype, "reconcile", (orig) =>
						function (this: unknown, ...args: unknown[]) {
							const frame = orig.apply(this, args) as { ops?: unknown[] };
							if (!Array.isArray(frame.ops) || !localizationEnabled) return frame;
							const host = this as NativeReconciler;
							localizeNativePanels(frame.ops, id => host.resolve?.({ id }));
							localizePendingNative(frame.ops, id => host.resolve?.({ id }));
							for (const op of frame.ops) {
								if (!Array.isArray(op)) continue;
								if (op[0] === "add") {
									op[4] = translateSettingsNode(op[4], settingsExact);
								} else if (
									op[0] === "set" &&
									op[2] &&
									typeof op[2] === "object" &&
									("sections" in op[2] || "pages" in op[2] || "lead" in op[2])
								) {
									const node = typeof op[1] === "string" ? host.resolve?.({ id: op[1] })?.at(-1) : undefined;
									if (node?.kind === "prefs" && typeof node.props === "function") {
										const props = node.props();
										if (
											typeof props === "object" &&
											props !== null &&
											"title" in props &&
											isOmpSettingsTitle(props.title)
										) {
											const localized = translateNativePrefs({ k: "prefs", p: op[2] }, settingsExact);
											if (typeof localized === "object" && localized !== null && "p" in localized) {
												op[2] = localized.p;
											}
										}
									}
								}
							}
							return frame;
						},
					)
				) {
					settingsPatches.push("设置面板 reconcile");
				}
			} catch {
				// 该版本没有原生设置渲染器。
			}
			try {
				const mod = (await import("@oh-my-pi/pi-tui/term/paint")) as PaintModule;
				const paint = mod.painterFor({ kind: "prefs", props: () => ({}) });
				if (typeof paint === "function") {
					mod.definePainter("prefs", (node, cx) => {
						if (!localizationEnabled) return paint(node, cx);
						const holder = node as PaintNode;
						const props = holder.props;
						if (typeof props !== "function") return paint(node, cx);
						const original = props();
						if (
							!(typeof original === "object" && original !== null && "title" in original) ||
							!isOmpSettingsTitle(original.title)
						) {
							return paint(node, cx);
						}
						const localized = translateNativePrefs({ k: "prefs", p: original }, settingsExact);
						if (!(typeof localized === "object" && localized !== null && "p" in localized)) {
							return paint(node, cx);
						}
						holder.props = () => localized.p;
						try {
							return paint(node, cx);
						} finally {
							holder.props = props;
						}
					});
					settingsPatches.push("设置面板绘制");
				}
			} catch {
				// 终端设置面板不可用时，原生设置仍可通过 reconcile 翻译。
			}
		} catch {
			// pi-tui 不可用，保留未汉化设置。
		}
	})();
	return settingsInstall;
}

interface OmpZhUi {
	addAutocompleteProvider?: (factory: (current: unknown) => unknown) => void;
	notify?: (message: string, kind?: string) => void;
}

interface OmpZhContext {
	ui?: OmpZhUi;
	hasUI?: boolean;
}

interface OmpZhApi {
	on?: (event: string, handler: (ev: unknown, ctx: OmpZhContext) => void | Promise<void>) => void;
	registerCommand?: (
		name: string,
		options: {
			description?: string;
			handler: (args: string, ctx: OmpZhContext) => void | Promise<void>;
		},
	) => void;
}

export default function ompZh(pi: unknown): void {
	if (typeof pi !== "object" || pi === null) return;
	// 宿主保证传入扩展 API；只取用到的两个注册方法，缺失则静默跳过。
	const api = pi as OmpZhApi;
	const settingsCount = loadSettingsDict();
	void installSettingsPatches();
	let applied = 0;

	api.on?.("session_start", (_ev, ctx) => {
		localizationEnabled = true;
		loadActiveLocale();
		void installSettingsPatches();
		if (ctx?.hasUI === false || typeof ctx?.ui?.addAutocompleteProvider !== "function") return;
		try {
			ctx.ui.addAutocompleteProvider((current: unknown) => {
				applied++;
				return wrapProvider(current);
			});
		} catch {
			// RPC / ACP / print 模式没有补全 UI，直接跳过。
			return;
		}
		if (process.env.OMP_ZH_AUTO_UPDATE !== "0") {
			void checkLocale(false).then(result => {
				if (result.kind === "downloaded") {
					ctx.ui?.notify?.(`[omp-zh] 已下载词表 ${result.revision}，重启会话后生效`, "info");
				}
			}).catch(() => {});
		}
	});

	api.registerCommand?.("omp-zh", {
		description: "界面汉化：状态、自检与词表更新",
		handler: async (args: string, ctx) => {
			const cmd = String(args ?? "").trim();
			if (cmd === "on" || cmd === "off") {
				localizationEnabled = cmd === "on";
				ctx.ui?.notify?.(
					`[omp-zh] 汉化已${localizationEnabled ? "开启" : "关闭"}；已打开的界面请关闭后重新打开`,
					"info",
				);
				return;
			}
			if (cmd === "update") {
				if (ctx.hasUI === false || typeof ctx.ui?.notify !== "function") return;
				const result = await checkLocale(true);
				if (result.kind === "downloaded") {
					ctx.ui.notify(`[omp-zh] 已下载词表 ${result.revision}，重启会话后生效`, "info");
				} else if (result.kind === "unchanged") {
					ctx.ui.notify("[omp-zh] 没有新版本", "info");
				} else {
					ctx.ui.notify("[omp-zh] 更新失败，继续使用现有词表", "warning");
				}
				return;
			}
			if (cmd.startsWith("test ")) {
				const source = cmd.slice(5);
				const hit = zhText(source);
				ctx.ui?.notify?.(`[omp-zh] ${hit === source ? "未命中，回退英文" : "命中"}：${hit}`, "info");
				return;
			}
			if (cmd.startsWith("settings ")) {
				const source = cmd.slice(9);
				const hit = settingsExact(source);
				ctx.ui?.notify?.(`[omp-zh] ${hit === source ? "未命中，回退英文" : "命中"}：${hit}`, "info");
				return;
			}
			if (cmd === "settings-misses") {
				const path = settingsMissFilePath();
				ctx.ui?.notify?.(
					`[omp-zh] 设置未命中 ${settingsMisses.size} 条${path ? ` → ${path}` : "（仅内存记录）"}`,
					"info",
				);
				return;
			}
			if (cmd === "misses") {
				const path = missFilePath();
				ctx.ui?.notify?.(
					`[omp-zh] 未命中 ${misses.size} 条${path ? ` → ${path}` : "（仅内存记录）"}`,
					"info",
				);
				return;
			}
			ctx.ui?.notify?.(
				`[omp-zh] ${localizationEnabled ? "on" : "off"} · 命令 ${Object.keys(COMMAND_ZH).length} 条 · 设置 ${settingsCount} 条 · 设置 patch ${settingsPatches.length} 个 · provider 包装 ${applied} 次 · 未命中 ${misses.size} 条 · 设置未命中 ${settingsMisses.size} 条`,
				"info",
			);
		},
	});
}
