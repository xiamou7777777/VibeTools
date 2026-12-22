export type JsonNodeType = 'string' | 'number' | 'boolean' | 'object' | 'array' | 'null';

export interface JsonNode {
  id: string;
  type: JsonNodeType;
  key: string;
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

let sequence = 0;

export function createNode(type: JsonNodeType = 'string', key = ''): JsonNode {
  const node: JsonNode = { id: `jpb-${++sequence}`, type, key, collapsed: false };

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
  return { id: 'root', type: 'object', key: '', children, collapsed: false };
}

/** The default example mirrors the launch-parameter shape from the design prototype. */
export function createInitialRoot(): JsonNode {
  const launch = createNode('object', 'launch');
  const version = createNode('string', 'package_version');
  version.value = '0.00.39347.59';
  launch.children = [version];

  const server = createNode('string', 'ServerName');
  server.value = '私服-夏佳琪';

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

export function convertNodeType(node: JsonNode, type: JsonNodeType): JsonNode {
  if (node.type === type) return node;

  if (type === 'object' || type === 'array') {
    return {
      id: node.id,
      type,
      key: node.key,
      collapsed: false,
      children: node.children ? node.children : [],
    };
  }

  const next: JsonNode = { id: node.id, type, key: node.key, collapsed: false };
  if (type === 'string') next.value = '';
  else if (type === 'number') next.value = '0';
  else if (type === 'boolean') next.value = true;
  else next.value = null;
  return next;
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
