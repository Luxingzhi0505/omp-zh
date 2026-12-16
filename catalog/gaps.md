# omp UI audit: 19.4.11 → 19.7.0

missing: 88 · needs-hook: 59 · keep: 0

| 分区 | 字段 | 英文原文 | 来源 | 状态 |
| --- | --- | --- | --- | --- |
| agent-activity | span |  (was {0}) | pi-coding-agent/src/ui/overlays/pickers/agent-hub.tsx:1059 | needs-hook |
| commands | description | Apply held context changes now (tools, MCP, skills, settings); breaks the prompt cache once | pi-coding-agent/src/slash-commands/builtin-lifecycle.ts:576 | missing |
| commands | description | Disable this mode | pi-coding-agent/src/slash-commands/builtin-modes.ts:163 | needs-hook |
| commands | description | Enable this mode | pi-coding-agent/src/slash-commands/builtin-modes.ts:163 | needs-hook |
| commands | description | Leave the current preset for the configured role models | pi-coding-agent/src/slash-commands/builtin-modes.ts:725 | needs-hook |
| commands | description | Toggle precise mode (auto-continues when Jev detects cut corners) | pi-coding-agent/src/slash-commands/builtin-modes.ts:375 | missing |
| settings | description | Cache-read tokens | pi-coding-agent/src/modes/settings.ts:1065 | missing |
| settings | description | Drop exactly what is over; a cache break per new image | pi-coding-agent/src/modes/settings.ts:398 | missing |
| settings | description | Enabling, disabling or connecting tools and MCP servers reaches the model at once. Each change rewrites the cached prompt prefix, so the next request pays full input price (a prompt cache break). Off holds changes while the cache is warm and tells the model what changed; they apply at the next refresh, compaction, or /refresh. Models whose prompt cache does not expire apply changes immediately either way. | pi-coding-agent/src/session/context-settings.ts:86 | missing |
| settings | description | How long the agent worked | pi-coding-agent/src/modes/settings.ts:214 | missing |
| settings | description | How long this API call took | pi-coding-agent/src/modes/settings.ts:1062 | missing |
| settings | description | Large steps; fewest cache breaks | pi-coding-agent/src/modes/settings.ts:401 | missing |
| settings | description | Let extensions enter and exit plan, vibe, precise, goal, and loop modes via ctx.sessionModes.set(); reading mode state stays available | pi-coding-agent/src/extensibility/settings.ts:174 | missing |
| settings | description | Let the model pick one engine from your web search chain per request. A picked engine does not fall back to the rest of the chain. | pi-coding-agent/src/session/settings.ts:1618 | missing |
| settings | description | Level this machine's microphone volume automatically during live calls | pi-coding-agent/src/live/settings.ts:81 | missing |
| settings | description | Maximum concurrent LLM requests per provider id (for example "openai" or "anthropic"), shared across local OMP processes with this config root. Omitted providers use their auth rule's cap, if any, and are otherwise unlimited; an entry may lower that cap but never raise it. | pi-coding-agent/src/session/settings.ts:253 | missing |
| settings | description | Maximum reasoning effort allowed for the task tool's per-spawn effort hint or a per-call model. An explicit &#96;:level&#96; is clamped to the highest supported effort at or below this ceiling, and an omitted &#96;:level&#96; inherits the agent's thinking level capped at this value; cold revival re-applies the cap. Unset, &#96;:inherit&#96; and &#96;:off&#96; keep their existing meaning. A per-call model must support an effort at or below this ceiling; even &#96;max&#96; excludes persistent mode. | pi-coding-agent/src/task/settings.ts:723 | missing |
| settings | description | Microphone of live voice sessions on this machine, by device id; empty uses the system default | pi-coding-agent/src/live/settings.ts:31 | missing |
| settings | description | Output tokens per second | pi-coding-agent/src/modes/settings.ts:1067 | missing |
| settings | description | Plan, a goal and its budget, a loop and its limit | pi-coding-agent/src/modes/settings.ts:200 | missing |
| settings | description | Prompt and output tokens of every request | pi-coding-agent/src/modes/settings.ts:1058 | missing |
| settings | description | Prompt to this request (Δ) | pi-coding-agent/src/modes/settings.ts:1061 | missing |
| settings | description | Prompt to yield, tool calls included | pi-coding-agent/src/modes/settings.ts:1057 | missing |
| settings | description | Prompt tokens, cache writes included | pi-coding-agent/src/modes/settings.ts:1063 | missing |
| settings | description | Reasoning depth or mode for thinking-capable models | pi-coding-agent/src/session/settings.ts:291 | missing |
| settings | description | Remove the call's own voice from this machine's microphone, so speakers work without headphones | pi-coding-agent/src/live/settings.ts:57 | missing |
| settings | description | Select the edit tool variant (sloppy, replace, patch, hashline, or apply&#95;patch); magic takes described changes that a fast model writes; none removes the edit tool and keeps bash enabled | pi-coding-agent/src/edit/settings.ts:56 | missing |
| settings | description | Show usage under assistant replies; Usage Items picks what they hold | pi-coding-agent/src/modes/settings.ts:1040 | missing |
| settings | description | Small steps | pi-coding-agent/src/modes/settings.ts:399 | missing |
| settings | description | Speaker of live voice sessions on this machine, by device id; empty uses the system default | pi-coding-agent/src/live/settings.ts:44 | missing |
| settings | description | Stream Gemini 3+ tool-call arguments as they are generated (Vertex AI, Google AI Ultra). Long calls show progress instead of a silent stream, but fail as malformed far more often | pi-coding-agent/src/session/settings.ts:1348 | missing |
| settings | description | Suppress steady background noise in this machine's microphone during live calls | pi-coding-agent/src/live/settings.ts:69 | missing |
| settings | description | The branch and what changed | pi-coding-agent/src/modes/settings.ts:202 | missing |
| settings | description | The branch's pull request | pi-coding-agent/src/modes/settings.ts:203 | missing |
| settings | description | Time to first token | pi-coding-agent/src/modes/settings.ts:1066 | missing |
| settings | description | Turn items draw one line under the answer that ends a turn; request items draw a row under each request | pi-coding-agent/src/modes/settings.ts:1054 | missing |
| settings | description | Viewers of a streamed session | pi-coding-agent/src/modes/settings.ts:218 | missing |
| settings | description | Voice of realtime voice sessions, by id or name; empty uses the voice selected in your ChatGPT account. A custom live endpoint may take other names (set in config) | pi-coding-agent/src/live/settings.ts:18 | missing |
| settings | description | What extensions report, as one item | pi-coding-agent/src/modes/settings.ts:216 | missing |
| settings | description | What the native composer bar (Tern's) shows beside the model, effort and Send. The folder, branch and pull request keep their place before the rest and the cost its place after them; the rest show left to right in this order, and when the bar is too narrow, the last ones go first | pi-coding-agent/src/modes/settings.ts:198 | missing |
| settings | description | What the session spent | pi-coding-agent/src/modes/settings.ts:204 | missing |
| settings | description | What this API call cost | pi-coding-agent/src/modes/settings.ts:1068 | missing |
| settings | description | When Claude refuses a request, save the request and the reply streamed before the refusal to ~/.omp/logs/http-400-requests/ (kept 7 days, 64 MB total); the error names the file | pi-coding-agent/src/session/settings.ts:1091 | missing |
| settings | description | When a conversation holds more images (or image bytes) than the provider accepts, drop the oldest ones in steps of this percent of the limit. Larger steps drop more at once but rewrite the cached prompt less often; 0 drops exactly what is over, which breaks the prompt cache on every new image past the limit. | pi-coding-agent/src/modes/settings.ts:396 | missing |
| settings | description | When the request finished | pi-coding-agent/src/modes/settings.ts:1060 | missing |
| settings | description | Where the session works; click to move it | pi-coding-agent/src/modes/settings.ts:201 | missing |
| settings | description | Where you are when off the latest turn | pi-coding-agent/src/modes/settings.ts:206 | missing |
| settings | description | Whether the next message reads from cache | pi-coding-agent/src/modes/settings.ts:207 | missing |
| settings | description | Who shares the session | pi-coding-agent/src/modes/settings.ts:217 | missing |
| settings | description | Your subscription's limits | pi-coding-agent/src/modes/settings.ts:205 | missing |
| settings | label | Apply Tool Changes Immediately | pi-coding-agent/src/session/context-settings.ts:84 | missing |
| settings | label | Cache hit rate | pi-coding-agent/src/modes/settings.ts:208 | missing |
| settings | label | Cache reads | pi-coding-agent/src/modes/settings.ts:209 | missing |
| settings | label | Cache writes | pi-coding-agent/src/modes/settings.ts:210 | missing |
| settings | label | Clock | pi-coding-agent/src/modes/settings.ts:215 | missing |
| settings | label | Composer Bar | pi-coding-agent/src/modes/settings.ts:196 | missing |
| settings | label | Cost | pi-coding-agent/src/modes/settings.ts:204 | missing |
| settings | label | Extension status | pi-coding-agent/src/modes/settings.ts:216 | missing |
| settings | label | Folder | pi-coding-agent/src/modes/settings.ts:201 | missing |
| settings | label | Gemini Streamed Tool Arguments | pi-coding-agent/src/session/settings.ts:1346 | missing |
| settings | label | Image Eviction Step | pi-coding-agent/src/modes/settings.ts:394 | missing |
| settings | label | Input tokens | pi-coding-agent/src/modes/settings.ts:212 | missing |
| settings | label | Live Auto Gain | pi-coding-agent/src/live/settings.ts:80 | missing |
| settings | label | Live Echo Cancellation | pi-coding-agent/src/live/settings.ts:56 | missing |
| settings | label | Live Microphone | pi-coding-agent/src/live/settings.ts:30 | missing |
| settings | label | Live Noise Suppression | pi-coding-agent/src/live/settings.ts:68 | missing |
| settings | label | Live Speaker | pi-coding-agent/src/live/settings.ts:43 | missing |
| settings | label | Mode | pi-coding-agent/src/modes/settings.ts:200 | missing |
| settings | label | Model Picks Search Engine | pi-coding-agent/src/session/settings.ts:1616 | missing |
| settings | label | Output tokens | pi-coding-agent/src/modes/settings.ts:213 | missing |
| settings | label | Plan usage | pi-coding-agent/src/modes/settings.ts:205 | missing |
| settings | label | Prompt cache | pi-coding-agent/src/modes/settings.ts:207 | missing |
| settings | label | Pull request | pi-coding-agent/src/modes/settings.ts:203 | missing |
| settings | label | Request TTFT | pi-coding-agent/src/modes/settings.ts:1066 | missing |
| settings | label | Request cache | pi-coding-agent/src/modes/settings.ts:1065 | missing |
| settings | label | Request cost | pi-coding-agent/src/modes/settings.ts:1068 | missing |
| settings | label | Request delta | pi-coding-agent/src/modes/settings.ts:1061 | missing |
| settings | label | Request duration | pi-coding-agent/src/modes/settings.ts:1062 | missing |
| settings | label | Request input | pi-coding-agent/src/modes/settings.ts:1063 | missing |
| settings | label | Request output | pi-coding-agent/src/modes/settings.ts:1064 | missing |
| settings | label | Request speed | pi-coding-agent/src/modes/settings.ts:1067 | missing |
| settings | label | Request time | pi-coding-agent/src/modes/settings.ts:1060 | missing |
| settings | label | Save Refused Requests | pi-coding-agent/src/session/settings.ts:1089 | missing |
| settings | label | Session ID | pi-coding-agent/src/modes/settings.ts:220 | missing |
| settings | label | Session tree | pi-coding-agent/src/modes/settings.ts:206 | missing |
| settings | label | Time spent | pi-coding-agent/src/modes/settings.ts:214 | missing |
| settings | label | Tokens | pi-coding-agent/src/modes/settings.ts:211 | missing |
| settings | label | Turn cost | pi-coding-agent/src/modes/settings.ts:1059 | missing |
| settings | label | Turn time | pi-coding-agent/src/modes/settings.ts:1057 | missing |
| settings | label | Turn tokens | pi-coding-agent/src/modes/settings.ts:1058 | missing |
| settings | label | Usage Items | pi-coding-agent/src/modes/settings.ts:1052 | missing |
| settings | label | Usage Lines | pi-coding-agent/src/modes/settings.ts:1039 | missing |
| unrouted | description | Enter a positive number up to the plan limit of {0}. Decimals round down. Clear the field to use the plan limit. | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:179 | needs-hook |
| unrouted | description | Select a provider, enter a positive number to cap concurrent LLM requests, or clear it to remove your limit (a plan limit still applies). | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:192 | needs-hook |
| unrouted | detail | Remove every limit you set; plan limits still apply | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:85 | needs-hook |
| unrouted | empty | No items | pi-coding-agent/src/ui/composer/completion-popup.tsx:51 | needs-hook |
| unrouted | empty | No matching options | pi-coding-agent/src/ui/overlays/pickers/hook-selector.tsx:448 | needs-hook |
| unrouted | empty | No microphones | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:29 | needs-hook |
| unrouted | empty | No speakers | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:29 | needs-hook |
| unrouted | label | Cancel job | pi-coding-agent/src/ui/dock/jobs.tsx:243 | needs-hook |
| unrouted | label | Deny | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:490<br>pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:561 | needs-hook |
| unrouted | label | Details | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:554 | needs-hook |
| unrouted | label | Force kill | pi-coding-agent/src/ui/dock/jobs.tsx:302 | needs-hook |
| unrouted | label | Less | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:554 | needs-hook |
| unrouted | label | Load more… | pi-coding-agent/src/ui/overlays/pickers/search-selector.tsx:235 | needs-hook |
| unrouted | label | Loading more… | pi-coding-agent/src/ui/overlays/pickers/search-selector.tsx:235 | needs-hook |
| unrouted | label | Minimize | pi-coding-agent/src/ui/overlays/panels/pty-console.tsx:290 | needs-hook |
| unrouted | label | Show all | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:403 | needs-hook |
| unrouted | label | Show console | pi-coding-agent/src/ui/dock/jobs.tsx:301 | needs-hook |
| unrouted | label | Show job details | pi-coding-agent/src/ui/dock/jobs.tsx:242 | needs-hook |
| unrouted | label | Show less | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:403 | needs-hook |
| unrouted | label | shared context | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:183 | needs-hook |
| unrouted | message | Usage: /modelpreset &#91;list &#124; save &#60;name&#62; &#124; switch &#60;name&#62; &#124; clear &#124; delete &#60;name&#62;&#93; | pi-coding-agent/src/slash-commands/builtin-modes.ts:912 | needs-hook |
| unrouted | message | Usage: /modelpreset clear | pi-coding-agent/src/slash-commands/builtin-modes.ts:901 | needs-hook |
| unrouted | placeholder | type your own | pi-coding-agent/src/ui/forms/html-form/html-form.tsx:311 | needs-hook |
| unrouted | showStatus | /{0} is host-only during a collab session | pi-coding-agent/src/slash-commands/builtin-registry.ts:235 | needs-hook |
| unrouted | showStatus | {0} queued for when the agent yields | pi-coding-agent/src/slash-commands/builtin-lifecycle.ts:167 | needs-hook |
| unrouted | span | Precise | pi-coding-agent/src/ui/status/segments.ts:364 | needs-hook |
| unrouted | span | btw | pi-coding-agent/src/ui/status/segments.ts:175 | needs-hook |
| unrouted | span | {0}% used | pi-coding-agent/src/ui/status/segments.ts:624 | needs-hook |
| unrouted | subtitle | A remote viewer takes both microphone and speaker | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:30 | needs-hook |
| unrouted | t | Delegated to agent ·  | pi-coding-agent/src/ui/transcript/messages/frame.tsx:136 | needs-hook |
| unrouted | t | Keys go to the program | pi-coding-agent/src/ui/overlays/panels/pty-console.tsx:284 | needs-hook |
| unrouted | t | Precise | pi-coding-agent/src/ui/status/segments.ts:367 | needs-hook |
| unrouted | t | Remember across sessions | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:251 | needs-hook |
| unrouted | t | Shared context | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:181 | needs-hook |
| unrouted | t | &#91;model preset: none&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:222 | needs-hook |
| unrouted | t | &#91;model preset: {0}{1}&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:225 | needs-hook |
| unrouted | t | &#91;{0}: {1}k tokens&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:209 | needs-hook |
| unrouted | t | btw | pi-coding-agent/src/ui/status/segments.ts:175 | needs-hook |
| unrouted | t | tan | pi-coding-agent/src/ui/fleet/tangent.tsx:79 | needs-hook |
| unrouted | t | {0} pastes it as text | pi-coding-agent/src/ui/overlays/panels/secret-paste-prompt.tsx:205 | needs-hook |
| unrouted | t | {0} tokens | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:106 | needs-hook |
| unrouted | title | Approve this call  {0} | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:498<br>pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:569 | needs-hook |
| unrouted | title | Back to Main | pi-coding-agent/src/ui/fleet/tangent.tsx:220 | needs-hook |
| unrouted | title | Background jobs | pi-coding-agent/src/ui/overlays/pickers/jobs-panel.tsx:410 | needs-hook |
| unrouted | title | Deny this call  {0} | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:491<br>pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:562 | needs-hook |
| unrouted | title | Hide the console; the program keeps running | pi-coding-agent/src/ui/overlays/panels/pty-console.tsx:291 | needs-hook |
| unrouted | title | Message {0} | pi-coding-agent/src/ui/fleet/tangent.tsx:220 | needs-hook |
| unrouted | title | Messaging tangent {0} · back to Main  {1} | pi-coding-agent/src/ui/composer/composer.tsx:3108 | needs-hook |
| unrouted | title | Microphone | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:24<br>pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:31 | needs-hook |
| unrouted | title | Note for {0} | pi-coding-agent/src/ui/forms/html-form/html-form.tsx:272 | needs-hook |
| unrouted | title | Show this tangent | pi-coding-agent/src/ui/fleet/tangent.tsx:188 | needs-hook |
| unrouted | title | Speaker | pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:24<br>pi-coding-agent/src/ui/apps/live-visualizer/device-picker.tsx:31 | needs-hook |
| unrouted | title | {0} branches here | pi-coding-agent/src/ui/overlays/pickers/rewind-selector.tsx:831 | needs-hook |
| unrouted | title | {0} this call  {1} | pi-coding-agent/src/ui/overlays/panels/approval-dialog.tsx:555 | needs-hook |
| unrouted | title | {0}{1} on send{2} · ⌫ at start or click to cancel | pi-coding-agent/src/ui/status/composer-facts.tsx:171 | needs-hook |
