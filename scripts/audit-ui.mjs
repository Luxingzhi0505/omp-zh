import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { x } from 'tar';
import ts from 'typescript';
import { parseLocaleUpdate } from '../extensions/omp-zh.ts';

const packages = ['pi-coding-agent', 'pi-tui'];
const pickerPath = 'pi-coding-agent/src/ui/overlays/pickers/';
const modelColumnsFile = 'pi-coding-agent/src/modes/view-model/overlays/model-browser.ts';
const panels = new Map(Object.entries({
  'model-hub.tsx': 'models', 'model-picker.tsx': 'models', 'model-browser.tsx': 'models',
  'agents-hub.tsx': 'agents', 'agent-hub.tsx': 'agent-activity',
}));
const fields = new Set('label description title subtitle placeholder hint head empty message detail group xLabel yLabel t'.split(' '));
const settingsFields = new Set('label description title placeholder hint detail group'.split(' '));
const callees = new Set(['notify', 'showStatus', 'showWarning', 'showError', 'span']);
const containers = new Set('actions badges chips columns facts items itemsAdd level order scopes spans steps strip tabs'.split(' '));
const roleLabels = new Set(['DEFAULT', 'Default', 'SMOL', 'Fast', 'SLOW', 'Thinking', 'VISION', 'Vision',
  'PLAN', 'Architect', 'COMMIT', 'Commit', 'TINY', 'Tiny', 'MEMORY', 'Memory', 'TASK', 'Subtask',
  'ADVISOR', 'Advisor', 'WIDGET', 'Job widgets', 'WEB', 'Web search', 'JUDGE', 'Judge']);
const skipPath = /(?:\/(?:tools|prompts?|schemas?|__tests__|__fixtures__|gallery-fixtures|test)\/|(?:\.d|\.test|\.spec)\.tsx?$)/;
const versionPattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const repo = new URL('../', import.meta.url);

function argumentsFor(args) {
  const flags = new Map();
  for (let i = 0; i < args.length; i += 2) {
    if (!['--out', '--from', '--to', '--old-dir', '--new-dir'].includes(args[i]) ||
        flags.has(args[i]) || !args[i + 1] || args[i + 1].startsWith('--')) throw new Error('Invalid audit arguments');
    flags.set(args[i], args[i + 1]);
  }
  const out = flags.get('--out');
  const oldDir = flags.get('--old-dir');
  const newDir = flags.get('--new-dir');
  const from = flags.get('--from');
  const to = flags.get('--to');
  if (flags.size === 3 && out) {
    if (oldDir && newDir) return { from: 'fixture-old', to: 'fixture-new', oldDir, newDir, out };
    if (versionPattern.test(from) && versionPattern.test(to)) return { from, to, out };
  }
  throw new Error('Usage: audit-ui.mjs (--from X.Y.Z --to X.Y.Z | --old-dir DIR --new-dir DIR) --out DIR');
}

async function download(root, version) {
  const dir = join(root, version);
  mkdirSync(dir);
  const specs = packages.map(pkg => `@oh-my-pi/${pkg}@${version}`).join(' ');
  const packed = JSON.parse(execSync(`npm pack --ignore-scripts --registry https://registry.npmjs.org --json ${specs}`, {
    cwd: dir, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 120_000,
  }));
  if (!Array.isArray(packed) || packed.length !== packages.length) throw new Error(`Incomplete npm pack for ${version}`);
  await Promise.all(packages.map(async pkg => {
    const filename = `oh-my-pi-${pkg}-${version}.tgz`;
    if (!packed.some(entry => entry.name === `@oh-my-pi/${pkg}` && entry.version === version && entry.filename === filename)) {
      throw new Error(`Wrong npm package or version: ${pkg}@${version}`);
    }
    const cwd = join(dir, pkg);
    mkdirSync(cwd);
    await x({ file: join(dir, filename), cwd, strip: 1, strict: true,
      filter: (path, entry) => entry.type === 'File' && path.startsWith('package/src/') &&
        !/[\\:\u0000]/.test(path) && path.split('/').every(part => part && !/[. ]$/.test(part)),
    });
  }));
  return dir;
}

function* files(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) yield* files(path);
    else if (item.isFile() && /\.tsx?$/.test(item.name)) yield path;
  }
}

function parse(text, path) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const diagnostic = source.parseDiagnostics[0];
  if (diagnostic) throw new Error(`${path}:${source.getLineAndCharacterOfPosition(diagnostic.start).line + 1}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`);
  return source;
}

function name(node) {
  return node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : undefined;
}

function callee(node) {
  return ts.isPropertyAccessExpression(node) ? node.name.text : name(node);
}

function literal(node) {
  if (!node) return;
  if (ts.isStringLiteralLike(node)) return { text: node.text, template: false };
  if (ts.isTemplateExpression(node)) return {
    text: node.head.text + node.templateSpans.map((span, i) => `{${i}}${span.literal.text}`).join(''), template: true,
  };
}

function unwrap(node) {
  while (node && (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.expression;
  return node;
}

function prop(owner, key) {
  const props = ts.isObjectLiteralExpression(owner) ? owner.properties : owner.attributes?.properties;
  const entry = props?.find(node => name(node.name) === key);
  return unwrap(entry?.initializer);
}

function staticProp(owner, key) {
  const value = literal(prop(owner, key));
  return value && !value.template ? value.text : undefined;
}

function shape(owner) {
  if (owner.tagName) return owner.tagName.getText();
  let node = owner.parent;
  while (node && (ts.isParenthesizedExpression(node) || ts.isArrayLiteralExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) node = node.parent;
  const ids = [node?.type?.getText(), node?.name?.getText()];
  if (node && (ts.isReturnStatement(node) || ts.isArrowFunction(node))) {
    for (let parent = node; parent && !ts.isSourceFile(parent); parent = parent.parent) {
      if (ts.isFunctionLike(parent)) {
        ids.push(parent.type?.getText(), parent.name?.getText(), parent.parent.name?.getText());
        if (parent.type) break;
      }
    }
  }
  const hint = ids.filter(Boolean).join(' ');
  if (/\bTspPickerItem\b|\bactivityItem\b/.test(hint)) return 'items';
  if (/\bTspPickerColumn\b|\b\w+_COLUMNS\b/.test(hint)) return 'columns';
  if (/\bTspPickerProps\b/.test(hint)) return 'picker-props';
  if (/\bTspSpan\b/.test(hint)) return 'spans';
  if (/\bTspPicker(?:Action|Scope|Tab)\b|\b\w+_(?:SCOPES|TABS)\b/.test(hint)) return 'picker-slot';
  return '';
}

function locationOf(node) {
  let child = node;
  let parent = node.parent;
  while (parent && (
    ts.isParenthesizedExpression(parent) || ts.isJsxExpression(parent) || ts.isAsExpression(parent) ||
    ts.isSatisfiesExpression(parent) || ts.isArrayLiteralExpression(parent) || ts.isConditionalExpression(parent) ||
    (ts.isArrowFunction(parent) && parent.body === child) ||
    (ts.isBinaryExpression(parent) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(parent.operatorToken.kind))
  )) {
    if (ts.isConditionalExpression(parent) && parent.condition === child) return;
    child = parent;
    parent = parent.parent;
  }
  if (!parent) return;
  if (ts.isPropertyAssignment(parent) && parent.initializer === child) {
    return { field: name(parent.name), owner: parent.parent };
  }
  if (ts.isJsxAttribute(parent) && parent.initializer === child) {
    return { field: name(parent.name), owner: parent.parent.parent };
  }
  if (ts.isCallExpression(parent) && parent.arguments[0] === child && callees.has(callee(parent.expression)) &&
      !/^(?:console|logger|log)(?:\.|$)/.test(parent.expression.getText())) {
    return { field: callee(parent.expression), owner: parent, call: true };
  }
}

function settingContext(node, path) {
  if (!path.startsWith('pi-coding-agent/') || /\/src\/commands\//.test(path)) return;
  for (let parent = node; parent && !ts.isSourceFile(parent); parent = parent.parent) {
    if (!ts.isPropertyAssignment(parent) || name(parent.name) !== 'ui' || !ts.isObjectLiteralExpression(parent.initializer)) continue;
    const owner = parent.parent;
    const call = owner.parent;
    if (ts.isCallExpression(call) && callee(call.expression) === 'register' && staticProp(owner, 'id') && prop(owner, 'type')) return parent;
  }
}

function commandDefinition(owner) {
  return ts.isObjectLiteralExpression(owner) && !!staticProp(owner, 'name') && (
    prop(owner, 'handler') || prop(owner, 'execute') || prop(owner, 'icon') ||
    owner.properties.some(prop => ts.isMethodDeclaration(prop) && ['handler', 'execute'].includes(name(prop.name)))
  );
}

function panelShape(owner, field) {
  const kind = shape(owner);
  const parents = [];
  let nearestElement;
  for (let parent = owner.parent; parent && !ts.isSourceFile(parent); parent = parent.parent) {
    if (ts.isPropertyAssignment(parent) || ts.isJsxAttribute(parent)) parents.push(name(parent.name));
    else if (ts.isJsxElement(parent)) nearestElement ??= parent.openingElement;
    else if (ts.isJsxSelfClosingElement(parent) || ts.isJsxOpeningElement(parent)) nearestElement ??= parent;
    else if (ts.isFunctionLike(parent) && !ts.isArrowFunction(parent)) break;
  }
  const style = staticProp(owner, 's');
  const role = staticProp(owner, 'role');
  const key = staticProp(owner, 'key');
  const id = staticProp(owner, 'id');
  const item = kind === 'items' || parents.includes('items') || parents.includes('itemsAdd');
  const span = field === 't' && (style !== undefined || prop(owner, 's') || kind === 'spans' ||
    containers.has(parents[0]) || fields.has(parents[0]));
  return { kind, parents, nearestElement, style, role, key, id, item, span };
}

function classify(located, path, text, setting) {
  const { field, owner, call } = located;
  const command = path.startsWith('pi-coding-agent/src/slash-commands/builtin-');
  if (setting && fields.has(field)) {
    return { scope: 'settings', field, hooked: settingsFields.has(field), setting: staticProp(setting.parent, 'id') };
  }
  if (command && field === 'description' && commandDefinition(owner)) return { scope: 'commands', field, hooked: true };
  if (command && !call && ts.isCallExpression(owner.parent) && callee(owner.parent.expression) === 'subcommands') {
    return { scope: 'commands', field: 'description', hooked: true, onlineHook: false, subcommand: field };
  }
  // model-hub.tsx passes this named constant directly to picker.columns.
  const modelColumns = path === modelColumnsFile && ts.isArrayLiteralExpression(owner.parent) &&
    ts.isVariableDeclaration(owner.parent.parent) && name(owner.parent.parent.name) === 'MODEL_PICKER_COLUMNS';
  if (!modelColumns && !(path.startsWith('pi-coding-agent/src/ui/') ||
      path.startsWith('pi-coding-agent/src/slash-commands/') || path.startsWith('pi-tui/src/'))) return;
  if (!call && !fields.has(field) && !['text', 'v', 'thinking'].includes(field)) return;
  const context = panelShape(owner, field);
  const { kind, parents, nearestElement, style, role, key, id, item, span } = context;
  if (parents.some(p => /^(?:schema|parameters|prompt|systemPrompt|whenToUse|messages|metadata|logs?)$/i.test(p ?? '')) ||
      /(?:^|\.)(?:prompt|editor|input|code|md)$/.test(kind) && ['text', 't'].includes(field)) return;
  for (let parent = owner.parent; parent && !ts.isSourceFile(parent); parent = parent.parent) {
    if (ts.isFunctionLike(parent)) break;
    if (ts.isCallExpression(parent) && /^(?:(?:Type|z|zod|logger|console)\.|(?:jsonSchema|defineTool)\b)/.test(parent.expression.getText())) return;
  }
  const scope = modelColumns ? 'models' : (path.startsWith(pickerPath) && panels.get(path.slice(pickerPath.length))) || 'unrouted';
  if (field === 'description' && !owner.tagName && !item && !kind && !parents.some(p => ['actions', 'scopes', 'tabs'].includes(p))) return;
  if (field === 't' && !span) return;
  if (path.startsWith('pi-tui/') && !call && !kind && !parents.some(p => containers.has(p)) && !span) return;
  if (field === 'text' && !(kind === 'text' && key === 'frontier-head') && kind !== 'badge') return;
  if (['v', 'thinking'].includes(field) && scope !== 'models') return;
  const result = { scope, field, hooked: false };
  if (item && field === 'title') return { ...result, keep: true };
  if (scope === 'unrouted') return result;
  if (scope === 'agents' && item && field === 'label') return { ...result, keep: !['new', 'newRole', 'newFallback'].includes(id), hooked: true };
  if (scope === 'models') {
    if ((kind === 'chart' && ((field === 'xLabel' && text === '$/M') || (field === 'yLabel' && text === 'Int') ||
        (field === 'title' && text === 'Frontier'))) || (key === 'frontier-head' && field === 'text' && text === 'Frontier')) return { ...result, keep: true };
    if ((parents.includes('steps') && parents.includes('level')) || (field === 'thinking' && parents.includes('facts')) ||
        (field === 'v' && staticProp(owner, 'k') === 'Thinking')) return { ...result, keep: true };
    if (roleLabels.has(text) && ((item && (id?.startsWith('role:') || field === 'detail') && ['label', 'detail'].includes(field)) ||
        kind === 'badge' || parents.includes('badges') || (field === 'v' && staticProp(owner, 'k') === 'Role'))) return { ...result, keep: true };
  }
  if (call) {
    const style = literal(owner.arguments[1])?.text;
    return { ...result, hooked: field === 'span' && (containers.has(parents[0]) || fields.has(parents[0])) &&
      !/(?:^|\s)(?:mono|path|strong)(?:\s|$)/.test(style ?? '') };
  }
  if (style && /(?:^|\s)(?:mono|path|strong)(?:\s|$)/.test(style)) return result;
  if (['v', 'thinking'].includes(field) || (parentGroup(parents, field))) return result;
  if (item && (field === 'label' && !['new', 'newRole', 'newFallback'].includes(id) ||
      field === 'detail' && (scope === 'agent-activity' || prop(owner, 'mono')?.kind === ts.SyntaxKind.TrueKeyword && !id?.startsWith('agent:')))) return result;
  // Only props of known native element types and wire containers reach the installed hook.
  const renderKind = /^((?:picker|card|chart|section|text|badge|kv|row|column|stack|box|overlay)|picker-props|columns|items|spans|picker-slot)$/;
  if (kind === 'overlay' && !['omp.provider-icon'].includes(role)) return result;
  if (role === 'omp.hub.title' || role === 'omp.picker.prompt') return result;
  if (owner.tagName || nearestElement) {
    const picker = kind === 'picker' ? owner : nearestElement?.tagName.getText() === 'picker' ? nearestElement : undefined;
    if (picker && ((staticProp(picker, 'noun') && !['models', 'roles', 'agents', 'events'].includes(staticProp(picker, 'noun'))) ||
        (staticProp(picker, 'title') && !['Models', 'Agents', 'Choose a picture'].includes(staticProp(picker, 'title'))))) return result;
  }
  const agentDescription = scope === 'agents' && item && id?.startsWith('agent:') && field === 'detail';
  const onlineHook = !(kind === 'badge' || parents.includes('badges') || role === 'omp.hub.activity.row' ||
    (scope === 'models' && (id?.startsWith('provider:') || parents.includes('chips') ||
      staticProp(owner, 'group')?.startsWith('provider:'))) || (agentDescription && !id.startsWith('agent:bundled:')));
  return { ...result, hooked: renderKind.test(kind) || containers.has(parents[0]) || span, onlineHook, agentDescription };
}

function parentGroup(parents, field) {
  return field === 'group' && parents.includes('order');
}

function identity(node, owner, context) {
  const names = [context.setting, context.subcommand];
  for (let current = owner; current && !ts.isSourceFile(current); current = current.parent) {
    if (ts.isObjectLiteralExpression(current) || current.tagName && current.attributes) {
      names.push(shape(current), ...['role', 'key', 'id', 'name', 'k'].map(key => staticProp(current, key)));
    } else if (ts.isPropertyAssignment(current) || ts.isJsxAttribute(current) || ts.isVariableDeclaration(current) || ts.isFunctionDeclaration(current)) {
      names.push(name(current.name));
    } else if (ts.isCallExpression(current)) names.push(callee(current.expression));
  }
  if (ts.isStringLiteral(node) && ts.isArrayLiteralExpression(node.parent) && context.subcommand && node.parent.elements[0] !== node) return;
  return names.filter(Boolean);
}

function scan(root) {
  const found = new Map();
  for (const pkg of packages) {
    let sourceCount = 0;
    for (const file of files(join(root, pkg, 'src'))) {
      const path = relative(root, file).replaceAll('\\', '/');
      if (skipPath.test(path)) continue;
      sourceCount++;
      const source = parse(readFileSync(file, 'utf8'), path);
      const visit = node => {
        const value = literal(node);
        if (value && /\b[A-Za-z]+\b/.test(value.text)) {
          const located = locationOf(node);
          if (located?.field) {
            const context = classify(located, path, value.text, settingContext(node, path));
            if (context) {
              const role = identity(node, located.owner, context);
              if (role) {
                const { scope, field, keep, hooked, onlineHook, agentDescription } = context;
                const { text, template } = value;
                const key = JSON.stringify([scope, field, text, path, role, !!keep, hooked]);
                const entry = found.get(key) ?? { scope, field, text, keep, hooked, onlineHook, template, agentDescription, path, sources: new Set() };
                entry.sources.add(`${path}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
                found.set(key, entry);
              }
            }
          }
        }
        if (!ts.isTemplateExpression(node)) ts.forEachChild(node, visit);
      };
      visit(source);
    }
    if (sourceCount === 0) throw new Error(`${pkg}/src: missing TypeScript sources`);
  }
  return found;
}

const entryKey = ({ scope, field, text }) => JSON.stringify([scope, field, text]);
const dash = text => text.replace(/[—–−]/g, '-');
function installedCatalogs() {
  const source = parse(readFileSync(new URL('extensions/omp-zh.ts', repo), 'utf8'), 'omp-zh.ts');
  const commands = new Set();
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (name(declaration.name) === 'COMMAND_ZH') {
        for (const property of declaration.initializer.properties) commands.add(name(property.name));
      }
    }
  }
  const catalogs = { commands: { exact: commands, templates: new Set() } };
  for (const scope of ['settings', 'models', 'agents', 'agent-activity']) {
    const exact = new Set();
    const templates = new Set();
    for (const suffix of scope === 'settings' ? ['settings', 'settings-extra'] : [scope]) {
      const dict = JSON.parse(readFileSync(new URL(`extensions/omp-zh.${suffix}.json`, repo), 'utf8'));
      for (const raw of Object.keys(dict)) {
        let index = 0;
        const template = raw.replace(/\$\{[^}]+\}/g, () => `{${index++}}`);
        if (index) templates.add(template);
        else exact.add(scope === 'settings' ? dash(raw) : raw);
      }
    }
    catalogs[scope] = { exact, templates };
  }
  return catalogs;
}

function optionalFile(dir, file) {
  try {
    return readFileSync(dir instanceof URL ? new URL(file, dir) : join(dir, file), 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function loadOnline(dir) {
  const raw = optionalFile(dir, 'updates.json');
  if (raw === undefined) return;
  const parsed = parseLocaleUpdate(raw);
  if (!parsed) throw new Error('catalog/updates.json: invalid locale update');
  return parsed.translations;
}

function loadPending(dir) {
  const raw = optionalFile(dir, 'pending-gaps.json');
  const pending = raw === undefined ? [] : JSON.parse(raw);
  if (!Array.isArray(pending) || pending.some(entry => !entry || typeof entry !== 'object' ||
    !['commands', 'settings', 'models', 'agents', 'agent-activity', 'unrouted'].includes(entry.scope) ||
    !/^[a-zA-Z]+$/.test(entry.field) || typeof entry.text !== 'string' || !entry.text.trim() ||
    !['missing', 'needs-hook', 'keep'].includes(entry.status) || !Array.isArray(entry.sources) ||
    !entry.sources.length || entry.sources.some(source => typeof source !== 'string' || !/^[^:\r\n]+:[1-9]\d*$/.test(source)))) {
    throw new Error('catalog/pending-gaps.json: invalid gap entries');
  }
  return pending;
}

function covered(entry, catalogs, online) {
  if (!entry.hooked) return false;
  const { scope, template, agentDescription } = entry;
  let text = scope === 'settings' && !template ? dash(entry.text) : entry.text;
  if (agentDescription) text = `agent-description:${text.trim().replace(/\s+/g, ' ')}`;
  const dict = catalogs[scope];
  if (template) return dict?.templates.has(text);
  const section = online?.[scope];
  return dict?.exact.has(text) || (entry.onlineHook !== false && section && Object.hasOwn(section, entry.text));
}

function report(from, to, old, current, catalogDir) {
  const entries = new Map();
  const catalogs = installedCatalogs();
  const online = loadOnline(catalogDir);
  const pending = loadPending(catalogDir);
  const keyForFile = (entry, file) => JSON.stringify([entryKey(entry), file]);
  const pendingPaths = new Set(pending.flatMap(entry =>
    entry.sources.map(source => keyForFile(entry, source.slice(0, source.lastIndexOf(':'))))));
  const observed = new Map();
  const add = (item, status) => {
    const { scope, field, text, sources } = item;
    const id = JSON.stringify([entryKey(item), status]);
    const entry = entries.get(id) ?? { scope, field, text, sources: new Set(), status };
    for (const source of sources) entry.sources.add(source);
    entries.set(id, entry);
  };
  for (const [key, item] of current) {
    const status = item.keep ? 'keep' : covered(item, catalogs, online) ? undefined :
      !item.hooked || item.onlineHook === false || item.template ? 'needs-hook' : 'missing';
    const pendingKey = keyForFile(item, item.path);
    if (pendingPaths.has(pendingKey)) {
      const file = observed.get(pendingKey) ?? new Map();
      if (status && status !== 'keep') {
        const sources = file.get(status) ?? new Set();
        for (const source of item.sources) sources.add(source);
        file.set(status, sources);
      }
      observed.set(pendingKey, file);
    }
    if (status && !old.has(key)) add(item, status);
  }
  for (const item of pending) {
    if (item.status === 'keep') continue;
    for (const source of item.sources) {
      const found = observed.get(keyForFile(item, source.slice(0, source.lastIndexOf(':'))));
      if (!found) {
        // No current source evidence: keep the old work item rather than guessing a hook.
        add({ ...item, sources: [source] }, item.status);
        continue;
      }
      for (const [status, sources] of found) add({ ...item, sources: [source, ...sources] }, status);
    }
  }
  return { from, to, entries: [...entries.keys()].sort().map(id => {
    const entry = entries.get(id);
    return { ...entry, sources: [...entry.sources].sort() };
  }) };
}

export function markdown({ from, to, entries }, limit = entries.length) {
  const cell = text => text.replace(/[@&<>|`*_[\]\\]/g, ch => `&#${ch.charCodeAt(0)};`).replace(/\r?\n/g, '<br>');
  const counts = ['missing', 'needs-hook', 'keep'].map(status => `${status}: ${entries.filter(entry => entry.status === status).length}`);
  return [`# omp UI audit: ${from} → ${to}`, '', counts.join(' · '), '',
    '| 分区 | 字段 | 英文原文 | 来源 | 状态 |', '| --- | --- | --- | --- | --- |',
    ...entries.slice(0, limit).map(({ scope, field, text, sources, status }) =>
      `| ${scope} | ${field} | ${cell(text)} | ${sources.map(cell).join('<br>')} | ${status} |`),
    ...(entries.length > limit ? ['', `仅显示前 ${limit} 项；完整清单见工作流产物。`] : []), '',
  ].join('\n');
}

export async function audit(opts, catalogDir = new URL('catalog/', repo)) {
  const temp = opts.oldDir ? undefined : mkdtempSync(join(tmpdir(), 'omp-ui-audit-'));
  try {
    const oldDir = opts.oldDir ?? await download(temp, opts.from);
    const newDir = opts.newDir ?? (opts.to === opts.from ? oldDir : await download(temp, opts.to));
    const old = scan(oldDir);
    return report(opts.from, opts.to, old, oldDir === newDir ? old : scan(newDir), catalogDir);
  } finally {
    if (temp) rmSync(temp, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  try {
    const opts = argumentsFor(process.argv.slice(2));
    const data = await audit(opts);
    mkdirSync(opts.out, { recursive: true });
    writeFileSync(join(opts.out, 'gaps.json'), JSON.stringify(data, null, 2) + '\n');
    writeFileSync(join(opts.out, 'gaps.md'), markdown(data));
  } catch (error) {
    console.error(`audit-ui: ${error.message}`);
    process.exitCode = 1;
  }
}
