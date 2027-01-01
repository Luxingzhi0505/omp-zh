# omp UI audit: 19.7.0 → 19.9.2

missing: 74 · needs-hook: 96 · keep: 0

| 分区 | 字段 | 英文原文 | 来源 | 状态 |
| --- | --- | --- | --- | --- |
| agent-activity | span |  (was {0}) | pi-coding-agent/src/ui/overlays/pickers/agent-hub.tsx:1059<br>pi-coding-agent/src/ui/overlays/pickers/agent-hub.tsx:1063 | needs-hook |
| commands | description | Also reload every live subagent below this session | pi-coding-agent/src/slash-commands/builtin-lifecycle.ts:660 | needs-hook |
| commands | description | Dangerously allow the current model to call tools by writing them as text (saved per model) | pi-coding-agent/src/slash-commands/builtin-modes.ts:690 | missing |
| commands | description | Dose the model's neurons for this session, by preset or like L43N1087+0.2 | pi-coding-agent/src/slash-commands/builtin-modes.ts:959 | missing |
| commands | description | Reload extensions and everything that reaches the context (prompt files, rules, skills, agents, commands, MCP) and apply it now; may break the prompt cache once | pi-coding-agent/src/slash-commands/builtin-lifecycle.ts:657 | missing |
| commands | description | Reload without breaking the prompt cache; tools update now where possible, the rest at the next prompt refresh | pi-coding-agent/src/slash-commands/builtin-lifecycle.ts:661 | needs-hook |
| commands | description | Start realtime voice mode (Codex or Stencil Cloud) | pi-coding-agent/src/slash-commands/builtin-control.ts:147 | missing |
| commands | description | Toggle extended context windows for this session | pi-coding-agent/src/slash-commands/builtin-modes.ts:718 | missing |
| settings | description | After SnapCompact, remind the model that it can grep and read earlier tool calls and output at history://current/archive | pi-coding-agent/src/session/context-settings.ts:296 | missing |
| settings | description | Always classify text-only stops in interactive TUI sessions | pi-coding-agent/src/session/settings.ts:1310 | missing |
| settings | description | Base URL of an OpenAI Realtime WebRTC-compatible server (e.g. http://127.0.0.1:8080/v1) used for live voice instead of Codex or Stencil Cloud; empty uses live.provider | pi-coding-agent/src/live/settings.ts:169 | missing |
| settings | description | Bearer token sent to the CPU sampling digest endpoint | pi-coding-agent/src/perf/settings.ts:48 | missing |
| settings | description | Choose project or global roles; save the startup preset globally | pi-coding-agent/src/config/model-settings.ts:201 | missing |
| settings | description | Codex with an OpenAI Codex login, else Stencil Cloud with a Stencil account | pi-coding-agent/src/live/settings.ts:30 | missing |
| settings | description | Detect when the assistant yields in prose asking for confirmation or a choice and open an interactive ask form before marking the turn complete. | pi-coding-agent/src/session/settings.ts:1307 | missing |
| settings | description | Drop exactly what is over; a cache break per new image or recording | pi-coding-agent/src/modes/settings.ts:412 | missing |
| settings | description | Enabled when a native judge is available (default) | pi-coding-agent/src/session/settings.ts:1309 | missing |
| settings | description | Enabling, disabling or connecting tools and MCP servers reaches the model at once. Each change rewrites the cached prompt prefix, so the next request pays full input price (a prompt cache break). Off holds changes while the cache is warm and tells the model what changed; they apply at the next refresh, compaction, or /reload. Models whose prompt cache does not expire apply changes immediately either way. | pi-coding-agent/src/session/context-settings.ts:86 | missing |
| settings | description | End a live call whose audio runs on this machine or a Tern viewer after this many minutes without speech or agent work (a muted call still bills by the minute); 0 keeps calls open until you end them | pi-coding-agent/src/live/settings.ts:223 | missing |
| settings | description | Expose each MCP server as an eval global (github.create&#95;issue(...)) instead of top-level tools or tool commands; servers over the namespace threshold get a namespace regardless | pi-coding-agent/src/mcp/settings.ts:89 | missing |
| settings | description | For models that write tool calls as text, run edit payloads the model writes as plain text by converting them into edit tool calls. Follows Dangerously Enable In-Band Text Tool Calls, and shares its warning | pi-coding-agent/src/edit/settings.ts:145 | missing |
| settings | description | For pastes over this many lines, the large-paste menu lists "Attach as local file" first and selects it. 0 keeps the usual order. | pi-coding-agent/src/modes/settings.ts:1760 | missing |
| settings | description | Full URL that receives a summary of the CPU samples every 12 hours while Background CPU Sampling is on; needs the digest token too. It names omp's own functions, threads and times, never your projects, prompts or commands | pi-coding-agent/src/perf/settings.ts:33 | missing |
| settings | description | GPT-Live through Stencil Cloud, billed to your omp pass | pi-coding-agent/src/live/settings.ts:36 | missing |
| settings | description | GPT-Live through your OpenAI Codex (ChatGPT) login | pi-coding-agent/src/live/settings.ts:32 | missing |
| settings | description | In Tern, let /btw and aside answers open new blocks, tabs, sessions and files when you ask. They never launch a command in them, or type into, move or close blocks | pi-coding-agent/src/modes/settings.ts:1276 | missing |
| settings | description | Keep role edits and preset switches in this session without changing config | pi-coding-agent/src/config/model-settings.ts:206 | missing |
| settings | description | Keep subagents from thinking harder than the session that spawned them: the parent's thinking level caps the child's own level, &#96;effort&#96; hints and later agent-originated effort changes, also after a revive, and a parent thinking &#96;off&#96; spawns its subagents with thinking off. Disable to let each subagent think at its own configured level. Explicit user effort changes (including a &#96;^model:level&#96; tag) are never capped and survive a revive. | pi-coding-agent/src/task/settings.ts:739 | missing |
| settings | description | Maximum reasoning effort allowed for the task tool's per-spawn effort hint or a per-call model. An explicit &#96;:level&#96; is mapped through the model's effort aliases and clamped to the highest supported effort at or below this ceiling, and an omitted &#96;:level&#96; inherits the agent's thinking level capped at this value; cold revival re-applies the cap. Unset, &#96;:inherit&#96; and &#96;:off&#96; keep their existing meaning. A per-call model must support an effort at or below this ceiling; even &#96;max&#96; excludes persistent mode. | pi-coding-agent/src/task/settings.ts:725 | missing |
| settings | description | Preferred fallback order for idle compaction; prefix-free methods (such as shake, smolscan, snapcompact) defer to cold resumption while warm-prefix methods (remote, handoff, soft) run on the idle timer | pi-coding-agent/src/session/context-settings.ts:386 | missing |
| settings | description | Present an MCP server with more than this many tools as one namespace — an eval global and an mcp-&#60;server&#62; bash command — grouping its tools by shared name prefixes (auth&#95;&#42;, cloud&#95;&#42;); 0 disables | pi-coding-agent/src/mcp/settings.ts:102 | missing |
| settings | description | Ranker used by Spotlight. For a custom endpoint, set its model ID in spotlight.model. | pi-coding-agent/src/spotlight/settings.ts:108 | missing |
| settings | description | Refresh the last request's prompt-cache entry shortly before it expires (Anthropic max&#95;tokens 0 pre-warm, else a capped replay) | pi-coding-agent/src/session/settings.ts:1501 | missing |
| settings | description | Report over OSC 7501 whether the agent is working and on what, waiting on you, done, or failed, and which background jobs run, for terminal tab indicators and agent inboxes | pi-coding-agent/src/modes/settings.ts:616 | missing |
| settings | description | Return to the primary model after its suppression window ends, or once its usage recovers after a usage fallback | pi-coding-agent/src/session/settings.ts:1063 | missing |
| settings | description | Run tool calls a model writes as text instead of calling the tool: DeepSeek, Kimi K2 and Qwen-on-Ollama calls, tool calling for models without tool support (see Tool Calling Mode), and edit payloads written in a reply. Danger: a file, web page or image can get the model to write out a call, and omp cannot tell it from one the model meant. Off, such calls are reported as failed and the first one asks whether to enable them for that model, unless it has made a regular tool call before; set this to false yourself to never be asked. /text-tools switches the current model. A call without the intent its tool asks for is refused even if this is on. Project settings cannot set this | pi-coding-agent/src/session/context-settings.ts:575 | missing |
| settings | description | Save role models and the startup preset in the active profile config | pi-coding-agent/src/config/model-settings.ts:196 | missing |
| settings | description | Seconds a reply may show no progress before a line under it explains what its provider request is doing (waiting, retrying, or receiving no data) | pi-coding-agent/src/modes/settings.ts:1128 | missing |
| settings | description | Send omp pass and auth-gateway requests over one WebSocket per session, uploading only what changed since the previous request; falls back to HTTP when the server refuses it | pi-coding-agent/src/session/settings.ts:1377 | missing |
| settings | description | Service that runs live voice calls; live.endpoint overrides it | pi-coding-agent/src/live/settings.ts:25 | missing |
| settings | description | Serving path for Fireworks and Fireworks Nexus requests. Priority sends &#96;service&#95;tier: "priority"&#96; for higher reliability during peak traffic at a higher price; Standard omits it. Fast (&#96;-fast&#96;), Ultrafast, Flex, and router models without a Priority lane ignore this. | pi-coding-agent/src/session/settings.ts:1201 | missing |
| settings | description | Shape tool output, rank find results, and compact context with Stencil Spotlight, logging each shaped result to the session. Off, nothing calls Spotlight | pi-coding-agent/src/spotlight/settings.ts:23 | missing |
| settings | description | Show short live titles of what the model is working on instead of thinking summaries (Claude 4 and later on the Anthropic API; beta, rejected for HIPAA-enabled organizations) | pi-coding-agent/src/session/settings.ts:372 | missing |
| settings | description | Show the agent run state in the terminal title's separator — an animated spinner while working (a static ':' under WSL and VS Code), '&#62;' when it's your turn, '!' when the agent is waiting on you. Left out in terminals that show the run state themselves over OSC 7501 | pi-coding-agent/src/modes/settings.ts:765 | missing |
| settings | description | Speaking rate of the local TTS backend (media.speech.speak, omp say). 1 = normal; clamped to 0.8–1.3 | pi-coding-agent/src/tts/settings.ts:37 | missing |
| settings | description | Subagents started together on OpenAI GPT-5.6+ let the first one write their shared system prompt to the prompt cache; the others wait for its first output, then read it | pi-coding-agent/src/task/settings.ts:829 | missing |
| settings | description | Takes turns; uses this machine's microphone and speaker, never a remote viewer's | pi-coding-agent/src/live/settings.ts:64 | missing |
| settings | description | Vocalize through the configured cloud speech models (openai-speech/xai-tts/xiaomi-tts) in modelRoles.speech and its fallbacks, sending each spoken segment to that endpoint. Off keeps vocalization on local Phonon | pi-coding-agent/src/tts/settings.ts:63 | missing |
| settings | description | Voice model of live calls on Stencil Cloud; Codex and a custom live endpoint use their own | pi-coding-agent/src/live/settings.ts:54 | missing |
| settings | description | Voice of realtime voice sessions, by id or name; empty uses the voice selected in your ChatGPT account (Stencil Cloud: marin, Grok Voice: eve). Stencil Cloud and a custom live endpoint take other names (set in config); Grok Voice speaks as eve under a name it lacks | pi-coding-agent/src/live/settings.ts:79 | missing |
| settings | description | What Enter does while the agent works: steer sends the message to the agent; aside answers it right away in the agent's voice, from one side conversation per run, and steers the agent only with requests it must act on (press Enter twice quickly to send straight to the agent) | pi-coding-agent/src/modes/settings.ts:1290 | missing |
| settings | description | When /btw gets an actionable request, correction, or preference for the main session, offer a drafted steer in &#60;inject&#62; tags to send with a click or Alt+I (app.btw.inject) | pi-coding-agent/src/modes/settings.ts:1263 | missing |
| settings | description | When a conversation holds more images, image bytes or decoded audio than the provider accepts, drop the oldest ones in steps of this percent of the limit. Larger steps drop more at once but rewrite the cached prompt less often; 0 drops exactly what is over, which breaks the prompt cache on every new image or recording past the limit. | pi-coding-agent/src/modes/settings.ts:407 | missing |
| settings | description | Where model role edits apply and whether preset switches change the startup preset | pi-coding-agent/src/config/model-settings.ts:191 | missing |
| settings | description | Windows FSCTL&#95;DUPLICATE&#95;EXTENTS&#95;TO&#95;FILE (ReFS / Dev Drive) | pi-coding-agent/src/task/settings.ts:77 | missing |
| settings | label | /btw and Aside Tern Actions | pi-coding-agent/src/modes/settings.ts:1274 | missing |
| settings | label | CPU Sampling Digest Endpoint | pi-coding-agent/src/perf/settings.ts:31 | missing |
| settings | label | CPU Sampling Digest Token | pi-coding-agent/src/perf/settings.ts:47 | missing |
| settings | label | Cap Subagent Effort at Parent | pi-coding-agent/src/task/settings.ts:737 | missing |
| settings | label | Codex | pi-coding-agent/src/live/settings.ts:32 | missing |
| settings | label | Dangerously Enable In-Band Text Tool Calls | pi-coding-agent/src/session/context-settings.ts:572 | missing |
| settings | label | Delta Tunnel | pi-coding-agent/src/session/settings.ts:1375 | missing |
| settings | label | Image and Audio Eviction Step | pi-coding-agent/src/modes/settings.ts:405 | missing |
| settings | label | Live Idle Stop | pi-coding-agent/src/live/settings.ts:221 | missing |
| settings | label | Live Model | pi-coding-agent/src/live/settings.ts:53 | missing |
| settings | label | Live Provider | pi-coding-agent/src/live/settings.ts:24 | missing |
| settings | label | MCP Namespace Threshold | pi-coding-agent/src/mcp/settings.ts:100 | missing |
| settings | label | Prefer File for Large Pastes | pi-coding-agent/src/modes/settings.ts:1758 | missing |
| settings | label | Request Status Delay | pi-coding-agent/src/modes/settings.ts:1126 | missing |
| settings | label | Session only | pi-coding-agent/src/config/model-settings.ts:205 | missing |
| settings | label | Share Subagent Prompt Cache Head | pi-coding-agent/src/task/settings.ts:827 | missing |
| settings | label | Snapcompact Recovery Reminder | pi-coding-agent/src/session/context-settings.ts:294 | missing |
| settings | label | Spotlight Model | pi-coding-agent/src/spotlight/settings.ts:107 | missing |
| settings | label | Steering Target | pi-coding-agent/src/modes/settings.ts:1288 | missing |
| settings | label | Stencil Cloud | pi-coding-agent/src/live/settings.ts:35 | missing |
| settings | label | Thinking titles instead of summaries | pi-coding-agent/src/session/settings.ts:370 | missing |
| settings | label | Yield to Ask | pi-coding-agent/src/session/settings.ts:1305 | missing |
| unrouted | description | Enter a positive number up to the plan limit of {0}. Decimals round down. Clear the field to use the plan limit. | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:179 | needs-hook |
| unrouted | description | Select a provider, enter a positive number to cap concurrent LLM requests, or clear it to remove your limit (a plan limit still applies). | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:192 | needs-hook |
| unrouted | detail | Remove every limit you set; plan limits still apply | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:85 | needs-hook |
| unrouted | empty | No items | pi-coding-agent/src/ui/composer/completion-popup.tsx:51<br>pi-coding-agent/src/ui/composer/completion-popup.tsx:53 | needs-hook |
| unrouted | empty | No matching options | pi-coding-agent/src/ui/overlays/pickers/hook-selector.tsx:362<br>pi-coding-agent/src/ui/overlays/pickers/hook-selector.tsx:448 | needs-hook |
| unrouted | empty | No microphones | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:29<br>pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:30 | needs-hook |
| unrouted | empty | No speakers | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:29<br>pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:30 | needs-hook |
| unrouted | empty | No turns match "{0}" | pi-coding-agent/src/ui/overlays/pickers/copy-selector.tsx:716<br>pi-coding-agent/src/ui/overlays/pickers/copy-selector.tsx:770 | needs-hook |
| unrouted | label |  {0} block{1} {2}  | pi-coding-agent/src/ui/styles/pickers/copy.ts:107 | needs-hook |
| unrouted | label | Cancel job | pi-coding-agent/src/ui/dock/jobs.tsx:224<br>pi-coding-agent/src/ui/dock/jobs.tsx:243 | needs-hook |
| unrouted | label | Deny | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:490<br>pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:561 | needs-hook |
| unrouted | label | Details | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:554 | needs-hook |
| unrouted | label | Force kill | pi-coding-agent/src/ui/dock/jobs.tsx:283<br>pi-coding-agent/src/ui/dock/jobs.tsx:302 | needs-hook |
| unrouted | label | Less | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:554 | needs-hook |
| unrouted | label | Load more… | pi-coding-agent/src/ui/overlays/pickers/search-selector.tsx:235 | needs-hook |
| unrouted | label | Loading more… | pi-coding-agent/src/ui/overlays/pickers/search-selector.tsx:235 | needs-hook |
| unrouted | label | Minimize | pi-coding-agent/src/ui/overlays/panels/pty-console.tsx:290 | needs-hook |
| unrouted | label | Send as steer | pi-coding-agent/src/ui/overlays/panels/btw-history-panel.tsx:296 | needs-hook |
| unrouted | label | Show all | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:403 | needs-hook |
| unrouted | label | Show console | pi-coding-agent/src/ui/dock/jobs.tsx:282<br>pi-coding-agent/src/ui/dock/jobs.tsx:301 | needs-hook |
| unrouted | label | Show job details | pi-coding-agent/src/ui/dock/jobs.tsx:223<br>pi-coding-agent/src/ui/dock/jobs.tsx:242 | needs-hook |
| unrouted | label | Show less | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:403 | needs-hook |
| unrouted | label | Switch model | pi-coding-agent/src/ui/dock/tray.tsx:298 | needs-hook |
| unrouted | label | shared context | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:183<br>pi-coding-agent/src/ui/transcript/messages/summaries.tsx:194 | needs-hook |
| unrouted | label | to steer | pi-coding-agent/src/ui/overlays/panels/btw-panel.tsx:122 | needs-hook |
| unrouted | message | Usage: /modelpreset &#91;list &#124; save &#60;name&#62; &#124; switch &#60;name&#62; &#124; clear &#124; delete &#60;name&#62;&#93; | pi-coding-agent/src/slash-commands/builtin-modes.ts:1085<br>pi-coding-agent/src/slash-commands/builtin-modes.ts:912 | needs-hook |
| unrouted | message | Usage: /modelpreset clear | pi-coding-agent/src/slash-commands/builtin-modes.ts:1074<br>pi-coding-agent/src/slash-commands/builtin-modes.ts:901 | needs-hook |
| unrouted | placeholder | type your own | pi-coding-agent/src/ui/forms/html-form/html-form.tsx:311 | needs-hook |
| unrouted | placeholder | words… | pi-coding-agent/src/ui/overlays/pickers/copy-selector.tsx:758 | needs-hook |
| unrouted | showStatus | /{0} is host-only during a collab session | pi-coding-agent/src/slash-commands/builtin-registry.ts:235<br>pi-coding-agent/src/slash-commands/builtin-registry.ts:243 | needs-hook |
| unrouted | showStatus | {0} queued for when the agent yields | pi-coding-agent/src/slash-commands/builtin-lifecycle.ts:167<br>pi-coding-agent/src/slash-commands/builtin-lifecycle.ts:171 | needs-hook |
| unrouted | span | Precise | pi-coding-agent/src/ui/status/segments.ts:364<br>pi-coding-agent/src/ui/status/segments.ts:365 | needs-hook |
| unrouted | span | btw | pi-coding-agent/src/ui/status/segments.ts:175<br>pi-coding-agent/src/ui/status/segments.ts:176 | needs-hook |
| unrouted | span | {0}% used | pi-coding-agent/src/ui/status/segments.ts:624<br>pi-coding-agent/src/ui/status/segments.ts:629 | needs-hook |
| unrouted | subtitle | A remote viewer takes both microphone and speaker | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:30<br>pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:31 | needs-hook |
| unrouted | t | Cancelled | pi-coding-agent/src/ui/transcript/btw-aside.tsx:287 | needs-hook |
| unrouted | t | Credits · {0} | pi-coding-agent/src/ui/overlays/panels/usage-dashboard.tsx:705 | needs-hook |
| unrouted | t | Delegated to agent ·  | pi-coding-agent/src/ui/transcript/messages/frame.tsx:136<br>pi-coding-agent/src/ui/transcript/messages/frame.tsx:141 | needs-hook |
| unrouted | t | Enter again to steer | pi-coding-agent/src/ui/transcript/btw-aside.tsx:280 | needs-hook |
| unrouted | t | Failed | pi-coding-agent/src/ui/transcript/btw-aside.tsx:282 | needs-hook |
| unrouted | t | Interrupted | pi-coding-agent/src/ui/transcript/btw-aside.tsx:286 | needs-hook |
| unrouted | t | Keys go to the program | pi-coding-agent/src/ui/overlays/panels/pty-console.tsx:284 | needs-hook |
| unrouted | t | No answer text. | pi-coding-agent/src/ui/transcript/btw-aside.tsx:492 | needs-hook |
| unrouted | t | Not passed to the agent | pi-coding-agent/src/ui/transcript/btw-aside.tsx:277 | needs-hook |
| unrouted | t | Passed to the agent | pi-coding-agent/src/ui/transcript/btw-aside.tsx:276<br>pi-coding-agent/src/ui/transcript/btw-aside.tsx:559 | needs-hook |
| unrouted | t | Passing to the agent… | pi-coding-agent/src/ui/transcript/btw-aside.tsx:275 | needs-hook |
| unrouted | t | Paused — ready to suspend | pi-coding-agent/src/ui/overlays/panels/pause-screen.tsx:45 | needs-hook |
| unrouted | t | Pausing — waiting for work to settle | pi-coding-agent/src/ui/overlays/panels/pause-screen.tsx:46 | needs-hook |
| unrouted | t | Precise | pi-coding-agent/src/ui/status/segments.ts:367<br>pi-coding-agent/src/ui/status/segments.ts:368 | needs-hook |
| unrouted | t | Remember across sessions | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:251 | needs-hook |
| unrouted | t | Retry steer | pi-coding-agent/src/ui/transcript/btw-aside.tsx:441 | needs-hook |
| unrouted | t | Sent to main | pi-coding-agent/src/ui/transcript/btw-aside.tsx:559 | needs-hook |
| unrouted | t | Shared context | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:181<br>pi-coding-agent/src/ui/transcript/messages/summaries.tsx:192 | needs-hook |
| unrouted | t | Steer ready | pi-coding-agent/src/ui/transcript/btw-aside.tsx:562 | needs-hook |
| unrouted | t | Thinking… | pi-coding-agent/src/ui/overlays/panels/btw-thinking.tsx:69<br>pi-coding-agent/src/ui/transcript/messages/assistant-message.tsx:949 | needs-hook |
| unrouted | t | Thought | pi-coding-agent/src/ui/overlays/panels/btw-thinking.tsx:69 | needs-hook |
| unrouted | t | Unfinished jobs: {0} | pi-coding-agent/src/ui/overlays/panels/pause-screen.tsx:92 | needs-hook |
| unrouted | t | Unsettled turns: {0} | pi-coding-agent/src/ui/overlays/panels/pause-screen.tsx:87 | needs-hook |
| unrouted | t | Why try it?  | pi-coding-agent/src/ui/setup/scenes/changed-default.tsx:109 | needs-hook |
| unrouted | t | You can change this any time in /settings. | pi-coding-agent/src/ui/setup/scenes/changed-default.tsx:143 | needs-hook |
| unrouted | t | Your next message goes to this side chat | pi-coding-agent/src/ui/transcript/btw-aside.tsx:674 | needs-hook |
| unrouted | t | &#91;model preset: none&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:222 | needs-hook |
| unrouted | t | &#91;model preset: {0}{1}&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:225 | needs-hook |
| unrouted | t | &#91;{0}: {1}k tokens&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:209 | needs-hook |
| unrouted | t | btw → {0} | pi-coding-agent/src/ui/transcript/btw-aside.tsx:323 | needs-hook |
| unrouted | t | btw | pi-coding-agent/src/ui/status/segments.ts:175<br>pi-coding-agent/src/ui/status/segments.ts:176 | needs-hook |
| unrouted | t | tan | pi-coding-agent/src/ui/fleet/tangent.tsx:79<br>pi-coding-agent/src/ui/fleet/tangent.tsx:81 | needs-hook |
| unrouted | t | {0} pastes it as text | pi-coding-agent/src/ui/overlays/panels/secret-paste-prompt.tsx:205 | needs-hook |
| unrouted | t | {0} tokens | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:106<br>pi-coding-agent/src/ui/transcript/messages/summaries.tsx:111 | needs-hook |
| unrouted | title | Approve this call  {0} | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:498<br>pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:569 | needs-hook |
| unrouted | title | Back to Main | pi-coding-agent/src/ui/fleet/tangent.tsx:220<br>pi-coding-agent/src/ui/fleet/tangent.tsx:233 | needs-hook |
| unrouted | title | Background jobs | pi-coding-agent/src/ui/overlays/pickers/jobs-panel.tsx:357<br>pi-coding-agent/src/ui/overlays/pickers/jobs-panel.tsx:410 | needs-hook |
| unrouted | title | Deny this call  {0} | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:491<br>pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:562 | needs-hook |
| unrouted | title | Double-click to edit | pi-coding-agent/src/ui/composer/chips.tsx:234 | needs-hook |
| unrouted | title | Edit in editor | pi-coding-agent/src/ui/composer/chips.tsx:222 | needs-hook |
| unrouted | title | Fold{0} | pi-coding-agent/src/ui/transcript/btw-aside.tsx:224 | needs-hook |
| unrouted | title | Hide the console; the program keeps running | pi-coding-agent/src/ui/overlays/panels/pty-console.tsx:291 | needs-hook |
| unrouted | title | Message {0} | pi-coding-agent/src/ui/fleet/tangent.tsx:220<br>pi-coding-agent/src/ui/fleet/tangent.tsx:233 | needs-hook |
| unrouted | title | Messaging tangent {0} · back to Main  {1} | pi-coding-agent/src/ui/composer/composer.tsx:3108<br>pi-coding-agent/src/ui/composer/composer.tsx:3220 | needs-hook |
| unrouted | title | Microphone | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:24<br>pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:31<br>pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:32 | needs-hook |
| unrouted | title | Minimize; the program keeps running | pi-coding-agent/src/ui/overlays/panels/pty-console.tsx:287 | needs-hook |
| unrouted | title | Note for {0} | pi-coding-agent/src/ui/forms/html-form/html-form.tsx:272 | needs-hook |
| unrouted | title | Purchased credits · {0}{1} | pi-coding-agent/src/ui/overlays/panels/usage-dashboard.tsx:396 | needs-hook |
| unrouted | title | Retry steer{0} | pi-coding-agent/src/ui/transcript/btw-aside.tsx:448 | needs-hook |
| unrouted | title | Show this tangent | pi-coding-agent/src/ui/fleet/tangent.tsx:188<br>pi-coding-agent/src/ui/fleet/tangent.tsx:201 | needs-hook |
| unrouted | title | Show this {0}{1} | pi-coding-agent/src/ui/transcript/btw-aside.tsx:256 | needs-hook |
| unrouted | title | Speaker | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:24<br>pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:31<br>pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:32 | needs-hook |
| unrouted | title | Stop {0} | pi-coding-agent/src/ui/composer/composer.tsx:3332 | needs-hook |
| unrouted | title | Switch voice model  {0} | pi-coding-agent/src/ui/apps/live-visualizer/live-visualizer.tsx:136 | needs-hook |
| unrouted | title | Voice model | pi-coding-agent/src/ui/apps/live-visualizer/model-picker.tsx:20<br>pi-coding-agent/src/ui/apps/live-visualizer/model-picker.tsx:26 | needs-hook |
| unrouted | title | {0} branches here | pi-coding-agent/src/ui/overlays/pickers/rewind-selector.tsx:804<br>pi-coding-agent/src/ui/overlays/pickers/rewind-selector.tsx:831 | needs-hook |
| unrouted | title | {0} this call  {1} | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:405<br>pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:555 | needs-hook |
| unrouted | title | {0}{1} on send{2} · ⌫ at start or click to cancel | pi-coding-agent/src/ui/status/composer-facts.tsx:171<br>pi-coding-agent/src/ui/status/composer-facts.tsx:174 | needs-hook |
