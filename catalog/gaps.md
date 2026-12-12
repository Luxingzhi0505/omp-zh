# omp UI audit: 19.4.11 → 19.5.1

missing: 6 · needs-hook: 20 · keep: 0

| 分区 | 字段 | 英文原文 | 来源 | 状态 |
| --- | --- | --- | --- | --- |
| commands | description | Disable this mode | pi-coding-agent/src/slash-commands/builtin-modes.ts:158 | needs-hook |
| commands | description | Enable this mode | pi-coding-agent/src/slash-commands/builtin-modes.ts:158 | needs-hook |
| settings | description | Let the model pick one engine from your web search chain per request. A picked engine does not fall back to the rest of the chain. | pi-coding-agent/src/session/settings.ts:1605 | missing |
| settings | description | Maximum concurrent LLM requests per provider id (for example "openai" or "anthropic"), shared across local OMP processes with this config root. Omitted providers use their auth rule's cap, if any, and are otherwise unlimited; an entry may lower that cap but never raise it. | pi-coding-agent/src/session/settings.ts:253 | missing |
| settings | description | Select the edit tool variant (sloppy, replace, patch, hashline, or apply&#95;patch); magic takes described changes that a fast model writes; none removes the edit tool and keeps bash enabled | pi-coding-agent/src/edit/settings.ts:56 | missing |
| settings | description | When Claude refuses a request, save the request and the reply streamed before the refusal to ~/.omp/logs/http-400-requests/ (kept 7 days, 64 MB total); the error names the file | pi-coding-agent/src/session/settings.ts:1091 | missing |
| settings | label | Model Picks Search Engine | pi-coding-agent/src/session/settings.ts:1603 | missing |
| settings | label | Save Refused Requests | pi-coding-agent/src/session/settings.ts:1089 | missing |
| unrouted | description | Enter a positive number up to the plan limit of {0}. Decimals round down. Clear the field to use the plan limit. | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:179 | needs-hook |
| unrouted | description | Select a provider, enter a positive number to cap concurrent LLM requests, or clear it to remove your limit (a plan limit still applies). | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:192 | needs-hook |
| unrouted | detail | Remove every limit you set; plan limits still apply | pi-coding-agent/src/ui/overlays/settings/provider-limits.tsx:85 | needs-hook |
| unrouted | label | Cancel job | pi-coding-agent/src/ui/dock/jobs.tsx:189 | needs-hook |
| unrouted | label | Show job details | pi-coding-agent/src/ui/dock/jobs.tsx:188 | needs-hook |
| unrouted | label | shared context | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:181 | needs-hook |
| unrouted | showStatus | /{0} is host-only during a collab session | pi-coding-agent/src/slash-commands/builtin-registry.ts:235 | needs-hook |
| unrouted | showStatus | {0} queued for when the agent yields | pi-coding-agent/src/slash-commands/builtin-lifecycle.ts:166 | needs-hook |
| unrouted | t | Shared context | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:179 | needs-hook |
| unrouted | t | &#91;{0}: {1}k tokens&#93; | pi-coding-agent/src/ui/overlays/pickers/tree-selector.tsx:207 | needs-hook |
| unrouted | t | tan | pi-coding-agent/src/ui/fleet/tangent.tsx:76 | needs-hook |
| unrouted | t | {0} tokens | pi-coding-agent/src/ui/transcript/messages/summaries.tsx:104 | needs-hook |
| unrouted | title | Back to Main | pi-coding-agent/src/ui/fleet/tangent.tsx:216 | needs-hook |
| unrouted | title | Message {0} | pi-coding-agent/src/ui/fleet/tangent.tsx:216 | needs-hook |
| unrouted | title | Messaging tangent {0} · back to Main  {1} | pi-coding-agent/src/ui/composer/composer.tsx:2880 | needs-hook |
| unrouted | title | Show this tangent | pi-coding-agent/src/ui/fleet/tangent.tsx:184 | needs-hook |
| unrouted | title | {0} branches here | pi-coding-agent/src/ui/overlays/pickers/rewind-selector.tsx:831 | needs-hook |
| unrouted | title | {0}{1} on send{2} · ⌫ at start or click to cancel | pi-coding-agent/src/ui/composer/composer.tsx:2920 | needs-hook |
