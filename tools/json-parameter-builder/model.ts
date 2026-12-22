export type JsonNodeType = 'string' | 'number' | 'boolean' | 'object' | 'array' | 'null';

export type JsonWidget =
  | 'text'
  | 'textarea'
  | 'password'
  | 'email'
  | 'url'
  | 'select'
  | 'radio'
  | 'date'
  | 'time'
  | 'datetime'
  | 'color'
  | 'number'
  | 'stepper'
  | 'slider'
  | 'switch'
  | 'toggle'
  | 'multiselect'
  | 'checkbox'
  | 'tags'
  | 'array'
  | 'object'
  | 'null';

export interface WidgetDefinition {
  id: JsonWidget;
  label: string;
  type: JsonNodeType;
  group: string;
}

export interface JsonNode {
  id: string;
  type: JsonNodeType;
  key: string;
  widget?: JsonWidget;
  options?: string[];
  value?: string | boolean | null;
  children?: JsonNode[];
  collapsed?: boolean;
}

export const TYPE_LABELS: Record<JsonNodeType, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
  array: '数组',
  null: 'null',
};

export const TYPE_GLYPHS: Record<JsonNodeType, string> = {
  string: 'T',
  number: '#',
  boolean: '◐',
  object: '{ }',
  array: '[ ]',
  null: '∅',
};

export const WIDGET_GROUPS = ['文本', '日期', '数字', '开关', '多选', '结构'] as const;

export const WIDGET_ORDER: JsonWidget[] = [
  'text',
  'textarea',
  'password',
  'email',
  'url',
  'select',
  'radio',
  'color',
  'date',
  'time',
  'datetime',
  'number',
  'stepper',
  'slider',
  'switch',
  'toggle',
  'multiselect',
  'checkbox',
  'tags',
  'array',
  'object',
  'null',
];

export const WIDGET_DEFS: Record<JsonWidget, WidgetDefinition> = {
  text: { id: 'text', label: '单行文本', type: 'string', group: '文本' },
  textarea: { id: 'textarea', label: '多行文本', type: 'string', group: '文本' },
  password: { id: 'password', label: '密码', type: 'string', group: '文本' },
  email: { id: 'email', label: '邮箱', type: 'string', group: '文本' },
  url: { id: 'url', label: '网址', type: 'string', group: '文本' },
  select: { id: 'select', label: '下拉单选', type: 'string', group: '文本' },
  radio: { id: 'radio', label: '单选按钮', type: 'string', group: '文本' },
  date: { id: 'date', label: '日期', type: 'string', group: '日期' },
  time: { id: 'time', label: '时间', type: 'string', group: '日期' },
  datetime: { id: 'datetime', label: '日期时间', type: 'string', group: '日期' },
  color: { id: 'color', label: '颜色', type: 'string', group: '文本' },
  number: { id: 'number', label: '数字输入', type: 'number', group: '数字' },
  stepper: { id: 'stepper', label: '步进数字', type: 'number', group: '数字' },
  slider: { id: 'slider', label: '滑块', type: 'number', group: '数字' },
  switch: { id: 'switch', label: '开关', type: 'boolean', group: '开关' },
  toggle: { id: 'toggle', label: '按钮开关', type: 'boolean', group: '开关' },
  multiselect: { id: 'multiselect', label: '下拉多选', type: 'array', group: '多选' },
  checkbox: { id: 'checkbox', label: '复选组', type: 'array', group: '多选' },
  tags: { id: 'tags', label: '标签输入', type: 'array', group: '多选' },
  array: { id: 'array', label: '数组', type: 'array', group: '结构' },
  object: { id: 'object', label: '对象', type: 'object', group: '结构' },
  null: { id: 'null', label: '空值', type: 'null', group: '结构' },
};

export const DEFAULT_WIDGET: Record<JsonNodeType, JsonWidget> = {
  string: 'text',
  number: 'number',
  boolean: 'switch',
  object: 'object',
  array: 'array',
  null: 'null',
};

export const DEFAULT_CHOICE_OPTIONS = ['选项一', '选项二', '选项三'];
export const DEFAULT_COLOR = '#3563e9';

let sequence = 0;

export function createNode(type: JsonNodeType = 'string', key = ''): JsonNode {
  const node: JsonNode = {
    id: `jpb-${++sequence}`,
    type,
    key,
    collapsed: false,
    widget: DEFAULT_WIDGET[type],
  };

  if (type === 'object' || type === 'array') {
    node.children = [];
  } else if (type === 'string') {
    node.value = '';
  } else if (type === 'number') {
    node.value = '0';
  } else if (type === 'boolean') {
    node.value = true;
  } else {
    node.value = null;
  }

  return node;
}

export function createRoot(children: JsonNode[] = []): JsonNode {
  return { id: 'root', type: 'object', key: '', children, collapsed: false, widget: 'object' };
}

/** The default example mirrors the launch-parameter shape from the design prototype. */
export function createInitialRoot(): JsonNode {
  const launch = createNode('object', 'launch');
  const version = createNode('string', 'package_version');
  version.value = '0.00.39347.59';
  launch.children = [version];

  const server = createNode('string', 'ServerName');
  server.value = '示例服务器';

  return createRoot([launch, server]);
}

export function findNodeById(node: JsonNode, id: string): JsonNode | undefined {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = findNodeById(child, id);
    if (found) return found;
  }
  return undefined;
}

/** Immutable update by id; returns the same object when the id is not present. */
export function updateNodeById(
  node: JsonNode,
  id: string,
  updater: (node: JsonNode) => JsonNode,
): JsonNode {
  if (node.id === id) return updater(node);
  if (!node.children) return node;

  let changed = false;
  const children = node.children.map((child) => {
    const next = updateNodeById(child, id, updater);
    if (next !== child) changed = true;
    return next;
  });

  return changed ? { ...node, children } : node;
}

export function removeNodeById(node: JsonNode, id: string): JsonNode {
  if (!node.children) return node;

  let changed = false;
  const children: JsonNode[] = [];

  for (const child of node.children) {
    if (child.id === id) {
      changed = true;
      continue;
    }
    const next = removeNodeById(child, id);
    if (next !== child) changed = true;
    children.push(next);
  }

  return changed ? { ...node, children } : node;
}

export function setAllCollapsed(node: JsonNode, collapsed: boolean): JsonNode {
  if (!node.children) return node;
  return {
    ...node,
    collapsed,
    children: node.children.map((child) => setAllCollapsed(child, collapsed)),
  };
}

export function uniqueKey(children: JsonNode[], base: string): string {
  const used = new Set(children.map((child) => child.key));
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) candidate = `${base}_${suffix++}`;
  return candidate;
}

/** Array items have no object keys; give them stable, collision-free names on conversion. */
function withUniqueObjectKeys(children: JsonNode[]): JsonNode[] {
  const used = new Set<string>();
  return children.map((child, index) => {
    const base = child.key.length > 0 ? child.key : `item_${index + 1}`;
    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) candidate = `${base}_${suffix++}`;
    used.add(candidate);
    return candidate === child.key ? child : { ...child, key: candidate };
  });
}

export type NodeMoveDirection = 'up' | 'down';

function moveInSiblings(
  children: JsonNode[],
  id: string,
  direction: NodeMoveDirection,
): JsonNode[] | null {
  const index = children.findIndex((child) => child.id === id);
  if (index >= 0) {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= children.length) return null;
    const reordered = [...children];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    return reordered;
  }
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (!child.children) continue;
    const reordered = moveInSiblings(child.children, id, direction);
    if (reordered) {
      const next = [...children];
      next[i] = { ...child, children: reordered };
      return next;
    }
  }
  return null;
}

/** Moves one property or array item a single slot while keeping ids and values intact. */
export function moveNodeById(root: JsonNode, id: string, direction: NodeMoveDirection): JsonNode {
  const children = moveInSiblings(root.children ?? [], id, direction);
  return children ? { ...root, children } : root;
}

export type NodeDropPosition = 'before' | 'after';

function reorderInSiblings(
  children: JsonNode[],
  draggedId: string,
  targetId: string,
  position: NodeDropPosition,
): JsonNode[] | null {
  const from = children.findIndex((child) => child.id === draggedId);
  const to = children.findIndex((child) => child.id === targetId);
  if (from >= 0 && to >= 0) {
    if (from === to) return null;
    const reordered = [...children];
    const [moved] = reordered.splice(from, 1);
    const targetIndex = reordered.findIndex((child) => child.id === targetId);
    reordered.splice(targetIndex + (position === 'after' ? 1 : 0), 0, moved);
    return reordered;
  }
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (!child.children) continue;
    const reordered = reorderInSiblings(child.children, draggedId, targetId, position);
    if (reordered) {
      const next = [...children];
      next[i] = { ...child, children: reordered };
      return next;
    }
  }
  return null;
}

/** Moves a node next to a sibling; dropping across different parents is ignored. */
export function reorderNode(
  root: JsonNode,
  draggedId: string,
  targetId: string,
  position: NodeDropPosition,
): JsonNode {
  if (draggedId === targetId) return root;
  const children = reorderInSiblings(root.children ?? [], draggedId, targetId, position);
  return children ? { ...root, children } : root;
}

function cloneWithFreshIds(node: JsonNode): JsonNode {
  return {
    ...node,
    id: `jpb-${++sequence}`,
    ...(node.options ? { options: [...node.options] } : {}),
    ...(node.children ? { children: node.children.map(cloneWithFreshIds) } : {}),
  };
}

function duplicateInSiblings(
  children: JsonNode[],
  id: string,
  parentType: JsonNodeType,
): JsonNode[] | null {
  const index = children.findIndex((child) => child.id === id);
  if (index >= 0) {
    const source = children[index];
    const copy = cloneWithFreshIds(source);
    copy.key =
      parentType === 'object'
        ? uniqueKey(children, `${source.key || 'field'}_copy`)
        : '';
    return [...children.slice(0, index + 1), copy, ...children.slice(index + 1)];
  }
  for (let i = 0; i < children.length; i += 1) {
    const child = children[i];
    if (!child.children) continue;
    const duplicated = duplicateInSiblings(child.children, id, child.type);
    if (duplicated) {
      const next = [...children];
      next[i] = { ...child, children: duplicated };
      return next;
    }
  }
  return null;
}

/** Copies a node (including all nested content) right after the source node. */
export function duplicateNodeById(root: JsonNode, id: string): JsonNode {
  const children = duplicateInSiblings(root.children ?? [], id, root.type);
  return children ? { ...root, children } : root;
}

export function convertNodeType(node: JsonNode, type: JsonNodeType): JsonNode {
  if (node.type === type) return node;

  if (type === 'object' || type === 'array') {
    return {
      id: node.id,
      type,
      key: node.key,
      collapsed: false,
      widget: DEFAULT_WIDGET[type],
      children:
        type === 'object' && node.type === 'array'
          ? withUniqueObjectKeys(node.children ?? [])
          : node.children ?? [],
    };
  }

  const next: JsonNode = {
    id: node.id,
    type,
    key: node.key,
    collapsed: false,
    widget: DEFAULT_WIDGET[type],
  };
  if (type === 'string') next.value = '';
  else if (type === 'number') next.value = '0';
  else if (type === 'boolean') next.value = true;
  else next.value = null;
  return next;
}

export function getWidget(node: JsonNode): JsonWidget {
  const candidate = node.widget;
  if (candidate && WIDGET_DEFS[candidate] && WIDGET_DEFS[candidate].type === node.type) return candidate;
  return DEFAULT_WIDGET[node.type];
}

export function getNodeOptions(node: JsonNode): string[] {
  return node.options ?? [...DEFAULT_CHOICE_OPTIONS];
}

export function parseOptionText(text: string): string[] {
  const options: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const value = line.trim();
    if (value && !options.includes(value)) options.push(value);
  }
  return options;
}

function stringItem(value: string): JsonNode {
  const item = createNode('string');
  item.value = value;
  return item;
}

/** Builds a node with the widget's default options/value; used by quick-add shortcuts. */
export function createWidgetNode(widget: JsonWidget, key = ''): JsonNode {
  return convertNodeWidget(createNode(WIDGET_DEFS[widget].type, key), widget);
}

/**
 * Switches the presentation widget. The JSON type follows the widget; values and
 * children are converted to sensible defaults instead of dropping unrelated data.
 */
export function convertNodeWidget(node: JsonNode, widget: JsonWidget): JsonNode {
  if (getWidget(node) === widget) return node;

  const targetType = WIDGET_DEFS[widget].type;
  const sourceType = node.type;
  const sourceString = typeof node.value === 'string' ? node.value : '';
  let next: JsonNode =
    sourceType === targetType
      ? { ...node, widget }
      : { ...convertNodeType(node, targetType), widget };

  if (widget === 'select' || widget === 'radio') {
    const options = [...DEFAULT_CHOICE_OPTIONS];
    if (sourceType === 'string' && sourceString && !options.includes(sourceString)) {
      options.unshift(sourceString);
    }
    next.options = options;
    next.value = sourceType === 'string' ? sourceString : '';
    delete next.children;
    return next;
  }

  if (widget === 'multiselect' || widget === 'checkbox') {
    const selected: string[] = [];
    if (sourceType === 'array') {
      for (const child of node.children ?? []) {
        if (child.type === 'string' && typeof child.value === 'string' && child.value) {
          selected.push(child.value);
        }
      }
    } else if (sourceType === 'string' && sourceString) {
      selected.push(sourceString);
    }

    const options = [...DEFAULT_CHOICE_OPTIONS];
    for (const value of selected) {
      if (!options.includes(value)) options.push(value);
    }
    next.options = options;
    next.children = selected.map(stringItem);
    delete next.value;
    return next;
  }

  if (widget === 'tags') {
    const tags: string[] = [];
    if (sourceType === 'array') {
      for (const child of node.children ?? []) {
        if (child.type === 'string' && typeof child.value === 'string' && child.value) {
          tags.push(child.value);
        }
      }
    } else if (sourceType === 'string' && sourceString) {
      tags.push(sourceString);
    }
    delete next.options;
    next.children = tags.map(stringItem);
    delete next.value;
    return next;
  }

  delete next.options;

  if (widget === 'object' || widget === 'array') return next;

  if (widget === 'null') {
    delete next.children;
    next.value = null;
    return next;
  }

  if (widget === 'switch' || widget === 'toggle') {
    next.value = sourceType === 'boolean' ? Boolean(node.value) : Boolean(next.value);
    return next;
  }

  if (widget === 'slider' || widget === 'stepper') {
    const numeric = sourceType === 'number' ? Number(sourceString) : 0;
    next.value = String(Number.isFinite(numeric) ? numeric : 0);
    return next;
  }

  if (widget === 'date') {
    next.value = /^\d{4}-\d{2}-\d{2}$/.test(sourceString) ? sourceString : '';
    return next;
  }

  if (widget === 'time') {
    next.value = /^\d{2}:\d{2}$/.test(sourceString) ? sourceString : '';
    return next;
  }

  if (widget === 'datetime') {
    next.value = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(sourceString)
      ? sourceString
      : '';
    return next;
  }

  if (widget === 'color') {
    next.value = /^#[0-9a-fA-F]{6}$/.test(sourceString) ? sourceString : DEFAULT_COLOR;
    return next;
  }

  return next;
}

/** Updates editable choices and keeps single/array selections valid. */
export function setNodeOptions(node: JsonNode, options: string[]): JsonNode {
  const cleaned: string[] = [];
  for (const option of options) {
    const value = option.trim();
    if (value && !cleaned.includes(value)) cleaned.push(value);
  }

  const widget = getWidget(node);
  if (widget === 'select' || widget === 'radio') {
    const current = typeof node.value === 'string' ? node.value : '';
    const value = cleaned.length === 0 ? '' : cleaned.includes(current) ? current : cleaned[0];
    return { ...node, options: cleaned, value };
  }

  if (widget === 'multiselect' || widget === 'checkbox') {
    const allowed = new Set(cleaned);
    return {
      ...node,
      options: cleaned,
      children: (node.children ?? []).filter(
        (child) => child.type === 'string' && allowed.has(String(child.value ?? '')),
      ),
    };
  }

  return { ...node, options: cleaned };
}

/**
 * Replaces string-array contents. Multiselect and checkbox widgets follow the
 * order of their option list; tags preserve the order the user entered.
 */
export function setStringArray(node: JsonNode, values: string[]): JsonNode {
  if (node.type !== 'array') return node;

  const widget = getWidget(node);
  const unique: string[] = [];
  for (const raw of values) {
    const value = raw.trim();
    if (value && !unique.includes(value)) unique.push(value);
  }

  let ordered = unique;
  if (widget === 'multiselect' || widget === 'checkbox') {
    ordered = getNodeOptions(node).filter((option) => unique.includes(option));
  }

  const previous = new Map<string, JsonNode>();
  for (const child of node.children ?? []) {
    if (child.type === 'string') previous.set(String(child.value ?? ''), child);
  }
  const children = ordered.map((value) => previous.get(value) ?? stringItem(value));
  return { ...node, children };
}

export function countFields(node: JsonNode): number {
  let count = 0;
  for (const child of node.children ?? []) {
    count += 1 + countFields(child);
  }
  return count;
}

export function toPlain(node: JsonNode): unknown {
  if (node.type === 'object') {
    const result: Record<string, unknown> = {};
    for (const child of node.children ?? []) result[child.key] = toPlain(child);
    return result;
  }

  if (node.type === 'array') return (node.children ?? []).map((child) => toPlain(child));

  if (node.type === 'number') {
    const parsed = Number(node.value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (node.type === 'boolean') return Boolean(node.value);
  if (node.type === 'null') return null;
  return typeof node.value === 'string' ? node.value : '';
}

export function fromPlain(value: unknown, key = ''): JsonNode {
  if (Array.isArray(value)) {
    const node = createNode('array', key);
    node.children = value.map((item) => fromPlain(item, ''));
    return node;
  }

  if (value !== null && typeof value === 'object') {
    const node = createNode('object', key);
    node.children = Object.keys(value as Record<string, unknown>).map((childKey) =>
      fromPlain((value as Record<string, unknown>)[childKey], childKey),
    );
    return node;
  }

  if (typeof value === 'number') {
    const node = createNode('number', key);
    node.value = String(value);
    return node;
  }
  if (typeof value === 'boolean') {
    const node = createNode('boolean', key);
    node.value = value;
    return node;
  }
  if (value === null) return createNode('null', key);

  const node = createNode('string', key);
  node.value = String(value);
  return node;
}

/** Returns paths of duplicate keys so the UI can warn before the JSON preview hides one. */
export function findDuplicateKeys(node: JsonNode, path = ''): string[] {
  const duplicates: string[] = [];
  if (!node.children) return duplicates;

  if (node.type === 'object') {
    const seen = new Set<string>();
    const reported = new Set<string>();
    for (const child of node.children) {
      if (seen.has(child.key) && !reported.has(child.key)) {
        reported.add(child.key);
        duplicates.push(path ? `${path}.${child.key}` : child.key);
      }
      seen.add(child.key);
    }
    for (const child of node.children) {
      const childPath = path ? `${path}.${child.key}` : child.key;
      duplicates.push(...findDuplicateKeys(child, childPath));
    }
  } else {
    node.children.forEach((child, index) => {
      duplicates.push(...findDuplicateKeys(child, `${path}[${index}]`));
    });
  }

  return duplicates;
}


export type TemplateId = 'launch' | 'server' | 'ui' | 'empty';

export interface TemplateDefinition {
  id: TemplateId;
  label: string;
}

export const TEMPLATES: TemplateDefinition[] = [
  { id: 'launch', label: '启动参数' },
  { id: 'server', label: '服务器配置' },
  { id: 'ui', label: '界面偏好' },
  { id: 'empty', label: '空白表单' },
];

function templateRootFromData(data: Record<string, unknown>): JsonNode {
  return createRoot(Object.keys(data).map((key) => fromPlain(data[key], key)));
}

/** Creates a ready-to-edit example; every template stays a valid plain JSON object. */
export function createTemplateRoot(template: TemplateId): JsonNode {
  if (template === 'launch') return createInitialRoot();
  if (template === 'empty') return createRoot([]);
  if (template === 'server') {
    return templateRootFromData({
      server: {
        host: '127.0.0.1',
        port: 8080,
        tls: false,
        retries: 3,
        features: ['自动重连', '请求日志'],
        headers: { 'X-Client': 'VibeTools' },
      },
    });
  }
  return templateRootFromData({
    appearance: {
      theme: '#3563e9',
      compact: false,
      language: 'zh-CN',
    },
    notifications: { desktop: true, sound: false },
    panels: ['sidebar', 'preview'],
  });
}
