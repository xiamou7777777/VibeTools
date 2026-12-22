'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { App, Button, Empty, Input, Segmented, Switch } from 'antd';
import { ChevronDown, Copy, Info, Plus, RotateCcw, Trash2 } from 'lucide-react';

import type { ToolProps } from '@/lib/tool-runtime';
import {
  TYPE_GLYPHS,
  TYPE_LABELS,
  convertNodeType,
  countFields,
  createInitialRoot,
  createNode,
  createRoot,
  findDuplicateKeys,
  findNodeById,
  fromPlain,
  removeNodeById,
  setAllCollapsed,
  toPlain,
  uniqueKey,
  updateNodeById,
} from './model';
import type { JsonNode, JsonNodeType } from './model';
import styles from './JsonParameterBuilder.module.css';

type BuilderView = 'form' | 'json';

const TYPE_ORDER: JsonNodeType[] = ['string', 'number', 'boolean', 'object', 'array', 'null'];
const QUICK_ADD_TYPES: JsonNodeType[] = ['number', 'boolean', 'object', 'array'];

const TYPE_CLASS: Record<JsonNodeType, string> = {
  string: styles.typeString,
  number: styles.typeNumber,
  boolean: styles.typeBoolean,
  object: styles.typeObject,
  array: styles.typeArray,
  null: styles.typeNull,
};

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character] ?? character);
}

function highlightJson(line: string): string {
  const token = /("(?:\\.|[^"\\])*")(\s*:)?|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g;
  let result = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = token.exec(line))) {
    result += escapeHtml(line.slice(lastIndex, match.index));

    if (match[1]) {
      if (match[2]) {
        result += `<span class="${styles.tkKey}">${escapeHtml(match[1])}</span><span class="${styles.tkPunc}">${escapeHtml(match[2])}</span>`;
      } else {
        result += `<span class="${styles.tkStr}">${escapeHtml(match[0])}</span>`;
      }
    } else if (match[0] === 'true' || match[0] === 'false' || match[0] === 'null') {
      result += `<span class="${styles.tkLit}">${match[0]}</span>`;
    } else {
      result += `<span class="${styles.tkNum}">${match[0]}</span>`;
    }

    lastIndex = match.index + match[0].length;
  }

  return result + escapeHtml(line.slice(lastIndex));
}

export default function JsonParameterBuilder({ tool }: ToolProps) {
  const { message } = App.useApp();
  const [root, setRoot] = useState<JsonNode>(createInitialRoot);
  const [view, setView] = useState<BuilderView>('form');
  const [source, setSource] = useState('');
  const [sourceError, setSourceError] = useState('');
  const [focusId, setFocusId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const json = useMemo(() => JSON.stringify(toPlain(root), null, 2), [root]);
  const jsonLines = useMemo(() => json.split('\n'), [json]);
  const fieldCount = countFields(root);
  const duplicates = useMemo(() => findDuplicateKeys(root), [root]);

  useEffect(() => {
    if (!focusId) return;
    const input = rootRef.current?.querySelector<HTMLInputElement>(`[data-node-id="${focusId}"] input`);
    if (input) {
      input.focus();
      input.select();
    }
    setFocusId(null);
  }, [focusId, root]);

  function patchNode(id: string, updater: (node: JsonNode) => JsonNode) {
    setRoot((current) => updateNodeById(current, id, updater));
  }

  function changeView(next: BuilderView) {
    if (next === 'json') {
      setSource(json);
      setSourceError('');
    }
    setView(next);
  }

  function handleAddRoot(type: JsonNodeType) {
    const child = createNode(type, uniqueKey(root.children ?? [], 'new_param'));
    setRoot((current) => ({ ...current, children: [...(current.children ?? []), child] }));
    setView('form');
    setFocusId(child.id);
  }

  function handleAddChild(parentId: string) {
    const parent = findNodeById(root, parentId);
    if (!parent) return;
    const child = createNode('string', parent.type === 'object' ? uniqueKey(parent.children ?? [], 'new_field') : '');
    patchNode(parentId, (node) => ({ ...node, collapsed: false, children: [...(node.children ?? []), child] }));
    setFocusId(child.id);
  }

  function handleReset() {
    setRoot(createInitialRoot());
    setView('form');
    setSourceError('');
    message.success('已恢复示例参数');
  }

  function toggleAll(collapsed: boolean) {
    setRoot((current) => setAllCollapsed(current, collapsed));
  }

  function formatSource() {
    try {
      const parsed: unknown = JSON.parse(source);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('顶层必须是对象 { ... }');
      }
      setSource(JSON.stringify(parsed, null, 2));
      setSourceError('');
    } catch (error) {
      setSourceError(`JSON 解析失败：${error instanceof Error ? error.message : '格式错误'}`);
    }
  }

  function applySource() {
    try {
      const parsed: unknown = JSON.parse(source);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('顶层必须是对象 { ... }');
      }
      const record = parsed as Record<string, unknown>;
      setRoot(createRoot(Object.keys(record).map((key) => fromPlain(record[key], key))));
      setSourceError('');
      setView('form');
      message.success('已解析并应用到表单');
    } catch (error) {
      setSourceError(`JSON 解析失败：${error instanceof Error ? error.message : '格式错误'}`);
    }
  }

  async function handleCopy() {
    const text = json;
    try {
      await navigator.clipboard.writeText(text);
      message.success('已复制原生 JSON');
      return;
    } catch {
      // Local files, iframes or restricted clipboard permissions: fall through to execCommand.
    }

    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(area);
      if (copied) message.success('已复制原生 JSON');
      else message.error('复制失败，请手动选择 JSON');
    } catch {
      message.error('复制失败，请手动选择 JSON');
    }
  }

  function renderTypeSelect(node: JsonNode): ReactNode {
    return (
      <div className={`${styles.typeWrap} ${TYPE_CLASS[node.type]}`}>
        <span className={styles.typeGlyph} aria-hidden="true">
          {TYPE_GLYPHS[node.type]}
        </span>
        <select
          className={styles.typeSelect}
          value={node.type}
          onChange={(event) => {
            const nextType = event.target.value as JsonNodeType;
            patchNode(node.id, (current) => convertNodeType(current, nextType));
          }}
          aria-label={`${node.key || '未命名参数'}的类型`}
        >
          {TYPE_ORDER.map((type) => (
            <option key={type} value={type}>
              {TYPE_LABELS[type]}
            </option>
          ))}
        </select>
        <ChevronDown className={styles.typeChevron} size={10} aria-hidden="true" />
      </div>
    );
  }

  function renderValue(node: JsonNode): ReactNode {
    if (node.type === 'string' || node.type === 'number') {
      const value = typeof node.value === 'string' ? node.value : '';
      return (
        <div className={styles.valueCell}>
          <Input
            size="small"
            className={styles.valueInput}
            value={value}
            inputMode={node.type === 'number' ? 'decimal' : undefined}
            onChange={(event) => {
              const nextValue = event.target.value;
              patchNode(node.id, (current) => ({ ...current, value: nextValue }));
            }}
            placeholder={node.type === 'number' ? '0' : '输入文本'}
            aria-label={`${node.key || '未命名参数'}的值`}
            spellCheck={false}
          />
        </div>
      );
    }

    if (node.type === 'boolean') {
      return (
        <div className={styles.valueCell}>
          <div className={styles.boolWrap}>
            <Switch
              size="small"
              checked={Boolean(node.value)}
              onChange={(checked) => patchNode(node.id, (current) => ({ ...current, value: checked }))}
              aria-label={`${node.key || '未命名参数'}的布尔值`}
            />
            <span className={styles.boolLabel}>{node.value ? 'true' : 'false'}</span>
          </div>
        </div>
      );
    }

    if (node.type === 'null') {
      return (
        <div className={styles.valueCell}>
          <span className={styles.nullValue}>null</span>
        </div>
      );
    }

    return <div className={styles.valueCell} />;
  }

  function renderNode(node: JsonNode, parentType: JsonNodeType, index: number, depth: number): ReactNode {
    const isGroup = node.type === 'object' || node.type === 'array';
    const isArrayItem = parentType === 'array';
    const childCount = node.children?.length ?? 0;

    return (
      <div
        key={node.id}
        data-node-id={node.id}
        className={`${styles.fieldCard} ${depth > 0 ? styles.nested : ''}`}
      >
        <div className={styles.row}>
          <div className={styles.keyCell}>
            {isGroup ? (
              <button
                type="button"
                className={styles.chev}
                onClick={() => patchNode(node.id, (current) => ({ ...current, collapsed: !current.collapsed }))}
                aria-label={node.collapsed ? '展开' : '收起'}
                aria-expanded={!node.collapsed}
              >
                <ChevronDown
                  size={14}
                  strokeWidth={2.2}
                  style={{ transform: node.collapsed ? 'rotate(-90deg)' : 'rotate(0deg)' }}
                />
              </button>
            ) : null}

            {isArrayItem ? (
              <span className={styles.indexLabel}>项目 {index + 1}</span>
            ) : (
              <Input
                variant="borderless"
                size="small"
                className={`${styles.keyInput} ${isGroup ? styles.keyInputStrong : ''}`}
                value={node.key}
                onChange={(event) => {
                  const nextKey = event.target.value;
                  patchNode(node.id, (current) => ({ ...current, key: nextKey }));
                }}
                placeholder="参数名"
                aria-label="参数名"
                spellCheck={false}
              />
            )}
          </div>

          <div className={styles.typeCell}>{renderTypeSelect(node)}</div>

          {isGroup ? (
            <div className={styles.summary}>
              {node.type === 'object' ? `包含 ${childCount} 个字段` : `包含 ${childCount} 个元素`}
            </div>
          ) : (
            renderValue(node)
          )}

          <div className={styles.ops}>
            <button
              type="button"
              className={styles.del}
              onClick={() => setRoot((current) => removeNodeById(current, node.id))}
              title="删除"
              aria-label="删除参数"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        {isGroup && !node.collapsed ? (
          <div className={styles.children}>
            {(node.children ?? []).map((child, childIndex) => renderNode(child, node.type, childIndex, depth + 1))}
            <button type="button" className={styles.addChild} onClick={() => handleAddChild(node.id)}>
              ＋ 添加{node.type === 'object' ? '字段' : '元素'}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div ref={rootRef} className={styles.root} aria-label={`${tool.name} 参数构建器`}>
      <div className={styles.toolbar}>
        <Segmented
          size="small"
          value={view}
          onChange={(value) => changeView(value === 'json' ? 'json' : 'form')}
          options={[
            { label: '可视化表单', value: 'form' },
            { label: 'JSON 源码', value: 'json' },
          ]}
        />
        <div className={styles.toolbarActions}>
          {view === 'form' ? (
            <>
              <Button type="text" size="small" className={styles.toolLink} onClick={() => toggleAll(false)}>
                全部展开
              </Button>
              <Button type="text" size="small" className={styles.toolLink} onClick={() => toggleAll(true)}>
                全部收起
              </Button>
            </>
          ) : (
            <Button type="text" size="small" className={styles.toolLink} onClick={formatSource}>
              格式化
            </Button>
          )}
          <Button type="text" size="small" className={styles.toolLink} icon={<RotateCcw size={12} />} onClick={handleReset}>
            重置示例
          </Button>
        </div>
      </div>

      <div className={styles.stage}>
        <section className={styles.formPanel} aria-label={view === 'form' ? '参数表单' : 'JSON 源码编辑'}>
          {view === 'form' ? (
            <>
              <div className={styles.hint}>
                <Info size={13} />
                <span>像填表一样写参数：改键名、选类型、填值，右侧实时生成 JSON，无需手写引号和花括号。</span>
              </div>

              {duplicates.length > 0 ? (
                <div className={styles.warn} role="status">
                  参数名重复：{duplicates.join('、')}。右侧 JSON 中同名键将以最后出现的一个为准。
                </div>
              ) : null}

              <div className={styles.tableHead}>
                <span>参数名</span>
                <span>类型</span>
                <span>值</span>
                <span />
              </div>

              <div className={styles.fieldList}>
                {root.children?.length ? (
                  root.children.map((child, index) => renderNode(child, 'object', index, 0))
                ) : (
                  <div className={styles.emptyState}>
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="还没有参数，点“添加参数”开始" />
                  </div>
                )}
              </div>

              <div className={styles.addBar}>
                <Button
                  size="small"
                  className={styles.addMain}
                  icon={<Plus size={13} />}
                  onClick={() => handleAddRoot('string')}
                >
                  添加参数
                </Button>
                <div className={styles.quickRow}>
                  <span>快捷添加</span>
                  {QUICK_ADD_TYPES.map((type) => (
                    <button key={type} type="button" className={styles.quickChip} onClick={() => handleAddRoot(type)}>
                      ＋ {TYPE_LABELS[type]}
                    </button>
                  ))}
                </div>
              </div>

              <div className={styles.formFoot}>
                <span>修改实时同步到右侧 JSON</span>
                <span>
                  共 <strong>{fieldCount}</strong> 个字段
                </span>
              </div>
            </>
          ) : (
            <div className={styles.jsonMode}>
              <div className={styles.hint}>
                <Info size={13} />
                <span>粘贴完整 JSON 对象后点“解析并应用到表单”，即可回到可视化表单继续编辑。</span>
              </div>
              <Input.TextArea
                className={styles.sourceArea}
                value={source}
                onChange={(event) => {
                  setSource(event.target.value);
                  setSourceError('');
                }}
                spellCheck={false}
                aria-label="JSON 源码"
              />
              {sourceError ? (
                <div className={styles.errorText} role="alert">
                  {sourceError}
                </div>
              ) : null}
              <div className={styles.jsonActions}>
                <span className={styles.jsonActionHint}>顶层必须是 {'{ ... }'} 对象</span>
                <Button type="primary" size="small" onClick={applySource}>
                  解析并应用到表单
                </Button>
              </div>
            </div>
          )}
        </section>

        <aside className={styles.previewPanel} aria-label="原生 JSON 预览">
          <div className={styles.previewHead}>
            <div className={styles.previewTitle}>
              <span className={styles.liveDot} />
              原生 JSON
              <span className={styles.syncPill}>{view === 'json' ? '应用后同步' : '实时同步'}</span>
            </div>
            <Button size="small" className={styles.copyButton} icon={<Copy size={12} />} onClick={handleCopy}>
              复制
            </Button>
          </div>

          <div className={styles.codeMeta}>
            <span className={styles.fileName}>launch_params.json</span>
            <span className={styles.validBadge}>✓ JSON 语法有效</span>
          </div>

          <div className={styles.codeBox} aria-label="JSON 预览内容">
            {jsonLines.map((line, lineIndex) => (
              <div
                key={lineIndex}
                className={styles.codeLine}
                dangerouslySetInnerHTML={{ __html: highlightJson(line) || '&nbsp;' }}
              />
            ))}
          </div>

          <div className={styles.previewFoot}>
            <span>
              {jsonLines.length} 行 · {json.length} 字符
            </span>
            <span>可直接复制到启动参数</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
