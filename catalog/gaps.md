# omp UI audit: 19.4.11 → 19.6.1

missing: 36 · needs-hook: 30 · keep: 0

| 分区 | 字段 | 英文原文 | 来源 | 状态 |
| --- | --- | --- | --- | --- |
| commands | description | Disable this mode | pi-coding-agent/src/slash-commands/builtin-modes.ts:163 | needs-hook |
| commands | description | Enable this mode | pi-coding-agent/src/slash-commands/builtin-modes.ts:163 | needs-hook |
| commands | description | Leave the current preset for the configured role models | pi-coding-agent/src/slash-commands/builtin-modes.ts:725 | needs-hook |
| commands | description | Toggle precise mode (auto-continues when Jev detects cut corners) | pi-coding-agent/src/slash-commands/builtin-modes.ts:375 | missing |
| settings | description | Cache-read tokens | pi-coding-agent/src/modes/settings.ts:1006 | missing |
| settings | description | How long this API call took | pi-coding-agent/src/modes/settings.ts:1003 | missing |
| settings | description | Let extensions enter and exit plan, vibe, precise, goal, and loop modes via ctx.sessionModes.set(); reading mode state stays available | pi-coding-agent/src/extensibility/settings.ts:174 | missing |
| settings | description | Let the model pick one engine from your web search chain per request. A picked engine does not fall back to the rest of the chain. | pi-coding-agent/src/session/settings.ts:1605 | missing |
| settings | description | Maximum concurrent LLM requests per provider id (for example "openai" or "anthropic"), shared across local OMP processes with this config root. Omitted providers use their auth rule's cap, if any, and are otherwise unlimited; an entry may lower that cap but never raise it. | pi-coding-agent/src/session/settings.ts:253 | missing |
| settings | description | Maximum reasoning effort allowed for the task tool's per-spawn effort hint or a per-call model. An explicit &#96;:level&#96; is clamped to the highest supported effort at or below this ceiling, and an omitted &#96;:level&#96; inherits the agent's thinking level capped at this value; cold revival re-applies the cap. Unset, &#96;:inherit&#96; and &#96;:off&#96; keep their existing meaning. A per-call model must support an effort at or below this ceiling; even &#96;max&#96; excludes persistent mode. | pi-coding-agent/src/task/settings.ts:723 | missing |
| settings | description | Output tokens per second | pi-coding-agent/src/modes/settings.ts:1008 | missing |
| settings | description | Prompt and output tokens of every request | pi-coding-agent/src/modes/settings.ts:999 | missing |
| settings | description | Prompt to this request (Δ) | pi-coding-agent/src/modes/settings.ts:1002 | missing |
| settings | description | Prompt to yield, tool calls included | pi-coding-agent/src/modes/settings.ts:998 | missing |
| settings | description | Prompt tokens, cache writes included | pi-coding-agent/src/modes/settings.ts:1004 | missing |
| settings | description | Reasoning depth or mode for thinking-capable models | pi-coding-agent/src/session/settings.ts:291 | missing |
| settings | description | Select the edit tool variant (sloppy, replace, patch, hashline, or apply&#95;patch); magic takes described changes that a fast model writes; none removes the edit tool and keeps bash enabled | pi-coding-agent/src/edit/settings.ts:56 | missing |
| settings | description | Show usage under assistant replies; Usage Items picks what they hold | pi-coding-agent/src/modes/settings.ts:981 | missing |
| settings | description | Time to first token | pi-coding-agent/src/modes/settings.ts:1007 | missing |
| settings | description | Turn items draw one line under the answer that ends a turn; request items draw a row under each request | pi-coding-agent/src/modes/settings.ts:995 | missing |
| settings | description | What this API call cost | pi-coding-agent/src/modes/settings.ts:1009 | missing |
| settings | description | When Claude refuses a request, save the request and the reply streamed before the refusal to ~/.omp/logs/http-400-requests/ (kept 7 days, 64 MB total); the error names the file | pi-coding-agent/src/session/settings.ts:1091 | missing |
| settings | description | When the request finished | pi-coding-agent/src/modes/settings.ts:1001 | missing |
| settings | label | Model Picks Search Engine | pi-coding-agent/src/session/settings.ts:1603 | missing |
| settings | label | Request TTFT | pi-coding-agent/src/modes/settings.ts:1007 | missing |
| settings | label | Request cache | pi-coding-agent/src/modes/settings.ts:1006 | missing |
| settings | label | Request cost | pi-coding-agent/src/modes/settings.ts:1009 | missing |
| settings | label | Request delta | pi-coding-agent/src/modes/settings.ts:1002 | missing |
| settings | label | Request duration | pi-coding-agent/src/modes/settings.ts:1003 | missing |
| settings | label | Request input | pi-coding-agent/src/modes/settings.ts:1004 | missing |
| settings | label | Request output | pi-coding-agent/src/modes/settings.ts:1005 | missing |
| settings | label | Request speed | pi-coding-agent/src/modes/settings.ts:1008 | missing |
| settings | label | Request time | pi-coding-agent/src/modes/settings.ts:1001 | missing |
| settings | label | Save Refused Requests | pi-coding-agent/src/session/settings.ts:1089 | missing |
| settings | label | Turn cost | pi-coding-agent/src/modes/settings.ts:1000 | missing |
| settings | label | Turn time | pi-coding-agent/src/modes/settings.ts:998 | missing |
| settings | label | Turn tokens | pi-coding-agent/src/modes/settings.ts:999 | missing |
| settings | label | Usage Items | pi-coding-agent/src/modes/settings.ts:993 | missing |
| settings | label | Usage Lines | pi-coding-agent/src/modes/settings.ts:980 | missing |
| unrouted | description | Enter a positive number up to the plan limit of {0}. Decimals round down. Clear the field to use the plan limit. | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:179 | needs-hook |
| unrouted | description | Select a provider, enter a positive number to cap concurrent LLM requests, or clear it to remove your limit (a plan limit still applies). | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:192 | needs-hook |
| unrouted | detail | Remove every limit you set; plan limits still apply | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:85 | needs-hook |
| unrouted | label | Cancel job | pi-coding-agent/src/ui/dock/jobs.tsx:189 | needs-hook |
| unrouted | label | Load more… | pi-coding-agent/src/ui/overlays/pickers/search-selector.tsx:233 | needs-hook |
| unrouted | label | Loading more… | pi-coding-agent/src/ui/overlays/pickers/search-selector.tsx:233 | needs-hook |
| unrouted | label | Show job details | pi-coding-agent/src/ui/dock/jobs.tsx:188 | needs-hook |
| unrouted | label | shared context | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:183 | needs-hook |
| unrouted | message | Usage: /modelpreset &#91;list &#124; save &#60;name&#62; &#124; switch &#60;name&#62; &#124; clear &#124; delete &#60;name&#62;&#93; | pi-coding-agent/src/slash-commands/builtin-modes.ts:912 | needs-hook |
| unrouted | message | Usage: /modelpreset clear | pi-coding-agent/src/slash-commands/builtin-modes.ts:901 | needs-hook |
| unrouted | showStatus | /{0} is host-only during a collab session | pi-coding-agent/src/slash-commands/builtin-registry.ts:235 | needs-hook |
| unrouted | showStatus | {0} queued for when the agent yields | pi-coding-agent/src/slash-commands/builtin-lifecycle.ts:167 | needs-hook |
| unrouted | span | Precise | pi-coding-agent/src/ui/status/segments.ts:331 | needs-hook |
| unrouted | span | {0}% used | pi-coding-agent/src/ui/status/segments.ts:585 | needs-hook |
| unrouted | t | Precise | pi-coding-agent/src/ui/status/segments.ts:334 | needs-hook |
| unrouted | t | Shared context | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:181 | needs-hook |
| unrouted | t | &#91;model preset: none&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:221 | needs-hook |
| unrouted | t | &#91;model preset: {0}{1}&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:224 | needs-hook |
| unrouted | t | &#91;{0}: {1}k tokens&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:208 | needs-hook |
| unrouted | t | tan | pi-coding-agent/src/ui/fleet/tangent.tsx:79 | needs-hook |
| unrouted | t | {0} tokens | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:106 | needs-hook |
| unrouted | title | Back to Main | pi-coding-agent/src/ui/fleet/tangent.tsx:220 | needs-hook |
| unrouted | title | Message {0} | pi-coding-agent/src/ui/fleet/tangent.tsx:220 | needs-hook |
| unrouted | title | Messaging tangent {0} · back to Main  {1} | pi-coding-agent/src/ui/composer/composer.tsx:3047 | needs-hook |
| unrouted | title | Show this tangent | pi-coding-agent/src/ui/fleet/tangent.tsx:188 | needs-hook |
| unrouted | title | {0} branches here | pi-coding-agent/src/ui/overlays/pickers/rewind-selector.tsx:831 | needs-hook |
| unrouted | title | {0}{1} on send{2} · ⌫ at start or click to cancel | pi-coding-agent/src/ui/composer/composer.tsx:3087 | needs-hook |
