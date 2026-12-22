'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { App, Button, Checkbox, Dropdown, Empty, Input, InputNumber, Radio, Segmented, Select, Slider, Switch } from 'antd';
import { ArrowDown, ArrowUp, ChevronDown, Copy, Download, EllipsisVertical, GripVertical, Info, Plus, Redo2, RotateCcw, Trash2, Undo2 } from 'lucide-react';

import type { ToolProps } from '@/lib/tool-runtime';
import {
  DEFAULT_COLOR,
  TEMPLATES,
  TYPE_GLYPHS,
  WIDGET_DEFS,
  WIDGET_GROUPS,
  WIDGET_ORDER,
  convertNodeWidget,
  countFields,
  createInitialRoot,
  createNode,
  createRoot,
  createTemplateRoot,
  createWidgetNode,
  duplicateNodeById,
  findDuplicateKeys,
  findNodeById,
  fromPlain,
  getNodeOptions,
  getWidget,
  moveNodeById,
  parseOptionText,
  reorderNode,
  removeNodeById,
  setAllCollapsed,
  setNodeOptions,
  setStringArray,
  toPlain,
  uniqueKey,
  updateNodeById,
} from './model';
import type { JsonNode, JsonNodeType, JsonWidget, NodeDropPosition, TemplateId } from './model';
import styles from './JsonParameterBuilder.module.css';

type BuilderView = 'form' | 'json';

const QUICK_ADD_WIDGETS: JsonWidget[] = [
  'number',
  'switch',
  'multiselect',
  'object',
  'array',
  'null',
  'toggle',
  'slider',
  'date',
  'color',
];

const CHILD_QUICK_WIDGETS: JsonWidget[] = ['number', 'switch', 'multiselect', 'object', 'array', 'null'];
const HISTORY_LIMIT = 60;

const TYPE_CLASS: Record<JsonNodeType, string> = {
  string: styles.typeString,
  number: styles.typeNumber,
  boolean: styles.typeBoolean,
  object: styles.typeObject,
  array: styles.typeArray,
  null: styles.typeNull,
};

function isChoiceWidget(widget: JsonWidget): boolean {
  return widget === 'select' || widget === 'radio' || widget === 'multiselect' || widget === 'checkbox';
}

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
  const [optionDraft, setOptionDraft] = useState<{ nodeId: string; text: string } | null>(null);
  const [past, setPast] = useState<JsonNode[]>([]);
  const [future, setFuture] = useState<JsonNode[]>([]);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropHint, setDropHint] = useState<{ id: string; position: NodeDropPosition } | null>(null);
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

  function commitRoot(next: JsonNode) {
    if (next === root) return;
    setPast((current) => [...current.slice(-(HISTORY_LIMIT - 1)), root]);
    setFuture([]);
    setRoot(next);
  }

  function handleUndo() {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast(past.slice(0, -1));
    setFuture((current) => [root, ...current].slice(0, HISTORY_LIMIT));
    setRoot(previous);
    setSourceError('');
    setOptionDraft(null);
  }

  function handleRedo() {
    if (future.length === 0) return;
    const next = future[0];
    setFuture(future.slice(1));
    setPast((current) => [...current.slice(-(HISTORY_LIMIT - 1)), root]);
    setRoot(next);
    setSourceError('');
    setOptionDraft(null);
  }

  function patchNode(id: string, updater: (node: JsonNode) => JsonNode) {
    commitRoot(updateNodeById(root, id, updater));
  }

  function changeView(next: BuilderView) {
    if (next === 'json') {
      setSource(json);
      setSourceError('');
      setOptionDraft(null);
    }
    setView(next);
  }

  function handleAddRoot(widget: JsonWidget) {
    const child = createWidgetNode(widget, uniqueKey(root.children ?? [], 'new_param'));
    commitRoot({ ...root, children: [...(root.children ?? []), child] });
    setView('form');
    setFocusId(child.id);
  }

  function handleAddChild(parentId: string, widget: JsonWidget = 'text') {
    const parent = findNodeById(root, parentId);
    if (!parent) return;
    const child = createWidgetNode(
      widget,
      parent.type === 'object' ? uniqueKey(parent.children ?? [], 'new_field') : '',
    );
    patchNode(parentId, (node) => ({ ...node, collapsed: false, children: [...(node.children ?? []), child] }));
    setFocusId(child.id);
  }

  function handleReset() {
    commitRoot(createInitialRoot());
    setView('form');
    setSourceError('');
    setOptionDraft(null);
    message.success('已恢复示例参数');
  }

  function handleUseTemplate(template: TemplateId) {
    const selected = TEMPLATES.find((item) => item.id === template);
    commitRoot(createTemplateRoot(template));
    setView('form');
    setSourceError('');
    setOptionDraft(null);
    setFocusId(null);
    message.success('已载入模板：' + (selected?.label ?? ''));
  }

  function handleMove(id: string, direction: 'up' | 'down') {
    commitRoot(moveNodeById(root, id, direction));
    setOptionDraft(null);
  }

  function handleDuplicate(id: string) {
    commitRoot(duplicateNodeById(root, id));
    setOptionDraft(null);
  }

  function handleDropOnNode(targetId: string, position: NodeDropPosition) {
    if (dragId && dragId !== targetId) {
      commitRoot(reorderNode(root, dragId, targetId, position));
      setOptionDraft(null);
    }
    setDragId(null);
    setDropHint(null);
  }

  function handleDownload() {
    const blob = new Blob([json + '\n'], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'launch_params.json';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    message.success('已导出 launch_params.json');
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (view !== 'form' || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key === 'z') {
      event.preventDefault();
      if (event.shiftKey) handleRedo();
      else handleUndo();
    } else if (key === 'y') {
      event.preventDefault();
      handleRedo();
    } else if (key === 's') {
      event.preventDefault();
      void handleCopy();
    }
  }

  function toggleAll(collapsed: boolean) {
    commitRoot(setAllCollapsed(root, collapsed));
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
      commitRoot(createRoot(Object.keys(record).map((key) => fromPlain(record[key], key))));
      setSourceError('');
      setOptionDraft(null);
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

  function renderWidgetSelect(node: JsonNode): ReactNode {
    return (
      <div className={`${styles.typeWrap} ${TYPE_CLASS[node.type]}`}>
        <span className={styles.typeGlyph} aria-hidden="true">
          {TYPE_GLYPHS[node.type]}
        </span>
        <select
          className={styles.typeSelect}
          value={getWidget(node)}
          onChange={(event) => {
            const nextWidget = event.target.value as JsonWidget;
            setOptionDraft(null);
            patchNode(node.id, (current) => convertNodeWidget(current, nextWidget));
          }}
          aria-label={`${node.key || '未命名参数'}的控件`}
        >
          {WIDGET_GROUPS.map((group) => (
            <optgroup key={group} label={group}>
              {WIDGET_ORDER.filter((id) => WIDGET_DEFS[id].group === group).map((id) => (
                <option key={id} value={id}>
                  {WIDGET_DEFS[id].label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <ChevronDown className={styles.typeChevron} size={10} aria-hidden="true" />
      </div>
    );
  }

  function renderValue(node: JsonNode): ReactNode {
    const widget = getWidget(node);
    const textValue = typeof node.value === 'string' ? node.value : '';
    const boolValue = Boolean(node.value);
    const options = getNodeOptions(node);
    const valueLabel = `${node.key || '未命名参数'}的值`;
    const draft = optionDraft?.nodeId === node.id ? optionDraft : null;

    function setText(value: string) {
      patchNode(node.id, (current) => ({ ...current, value }));
    }

    let content: ReactNode = null;

    if (widget === 'text') {
      content = (
        <Input
          size="small"
          className={styles.valueInput}
          value={textValue}
          onChange={(event) => setText(event.target.value)}
          placeholder="输入文本"
          aria-label={valueLabel}
          spellCheck={false}
        />
      );
    } else if (widget === 'textarea') {
      content = (
        <Input.TextArea
          className={styles.textArea}
          value={textValue}
          onChange={(event) => setText(event.target.value)}
          autoSize={{ minRows: 2, maxRows: 5 }}
          placeholder="输入多行文本"
          aria-label={valueLabel}
          spellCheck={false}
        />
      );
    } else if (widget === 'password') {
      content = (
        <Input.Password
          size="small"
          className={styles.valueInput}
          value={textValue}
          onChange={(event) => setText(event.target.value)}
          placeholder="输入密码"
          aria-label={valueLabel}
          autoComplete="off"
          spellCheck={false}
        />
      );
    } else if (widget === 'email') {
      content = (
        <Input
          size="small"
          type="email"
          className={styles.valueInput}
          value={textValue}
          onChange={(event) => setText(event.target.value)}
          placeholder="name@example.com"
          aria-label={valueLabel}
          spellCheck={false}
        />
      );
    } else if (widget === 'url') {
      content = (
        <Input
          size="small"
          type="url"
          className={styles.valueInput}
          value={textValue}
          onChange={(event) => setText(event.target.value)}
          placeholder="https://example.com"
          aria-label={valueLabel}
          spellCheck={false}
        />
      );
    } else if (widget === 'stepper') {
      const numeric = Number(textValue);
      content = (
        <InputNumber
          size="small"
          className={styles.valueInput + ' ' + styles.stepperInput}
          value={textValue.trim() !== '' && Number.isFinite(numeric) ? numeric : null}
          onChange={(value) => setText(value == null ? '' : String(value))}
          aria-label={valueLabel}
        />
      );
    } else if (widget === 'number') {
      content = (
        <Input
          size="small"
          className={styles.valueInput}
          value={textValue}
          inputMode="decimal"
          onChange={(event) => setText(event.target.value)}
          placeholder="0"
          aria-label={valueLabel}
          spellCheck={false}
        />
      );
    } else if (widget === 'select') {
      content = (
        <Select
          size="small"
          className={styles.selectInput}
          value={textValue || undefined}
          placeholder="请选择"
          showSearch
          optionFilterProp="label"
          options={options.map((option) => ({ label: option, value: option }))}
          onChange={(value) => setText(value == null ? '' : String(value))}
          aria-label={valueLabel}
        />
      );
    } else if (widget === 'radio') {
      content = (
        <Radio.Group
          className={styles.radioGroup}
          value={textValue}
          size="small"
          optionType="button"
          buttonStyle="solid"
          options={options.map((option) => ({ label: option, value: option }))}
          onChange={(event) => setText(String(event.target.value))}
          aria-label={valueLabel}
        />
      );
    } else if (widget === 'switch') {
      content = (
        <div className={styles.boolWrap}>
          <Switch
            size="small"
            checked={boolValue}
            onChange={(checked) => patchNode(node.id, (current) => ({ ...current, value: checked }))}
            aria-label={valueLabel}
          />
          <span className={styles.boolLabel}>{boolValue ? 'true' : 'false'}</span>
        </div>
      );
    } else if (widget === 'toggle') {
      content = (
        <div className={styles.toggleWrap} role="group" aria-label={`${node.key || '未命名参数'}的按钮开关`}>
          <Segmented
            className={styles.toggleGroup}
            size="small"
            value={boolValue ? 'on' : 'off'}
            options={[
              { label: '关', value: 'off' },
              { label: '开', value: 'on' },
            ]}
            onChange={(value) => patchNode(node.id, (current) => ({ ...current, value: value === 'on' }))}
          />
          <span className={styles.boolLabel}>{boolValue ? 'true' : 'false'}</span>
        </div>
      );
    } else if (widget === 'date') {
      content = (
        <Input
          size="small"
          type="date"
          className={`${styles.valueInput} ${styles.dateInput}`}
          value={/^\d{4}-\d{2}-\d{2}$/.test(textValue) ? textValue : ''}
          onChange={(event) => setText(event.target.value)}
          aria-label={valueLabel}
        />
      );
    } else if (widget === 'time') {
      content = (
        <Input
          size="small"
          type="time"
          className={styles.valueInput + ' ' + styles.dateInput}
          value={/^\d{2}:\d{2}$/.test(textValue) ? textValue : ''}
          onChange={(event) => setText(event.target.value)}
          aria-label={valueLabel}
        />
      );
    } else if (widget === 'datetime') {
      content = (
        <Input
          size="small"
          type="datetime-local"
          className={styles.valueInput + ' ' + styles.dateInput}
          value={/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(textValue) ? textValue : ''}
          onChange={(event) => setText(event.target.value)}
          aria-label={valueLabel}
        />
      );
    } else if (widget === 'color') {
      const safeColor = /^#[0-9a-fA-F]{6}$/.test(textValue) ? textValue : DEFAULT_COLOR;
      content = (
        <div className={styles.colorRow}>
          <label className={styles.colorSwatch} style={{ backgroundColor: safeColor }} title="选择颜色">
            <input
              type="color"
              className={styles.colorNative}
              value={safeColor}
              onChange={(event) => setText(event.target.value)}
              aria-label={`${node.key || '未命名参数'}的颜色`}
            />
          </label>
          <Input
            size="small"
            className={`${styles.valueInput} ${styles.colorText}`}
            value={textValue}
            onChange={(event) => setText(event.target.value)}
            placeholder={DEFAULT_COLOR}
            aria-label={valueLabel}
            spellCheck={false}
          />
        </div>
      );
    } else if (widget === 'slider') {
      const numeric = Number(textValue);
      const safeNumber = Number.isFinite(numeric) ? numeric : 0;
      content = (
        <div className={styles.sliderRow} role="group" aria-label={`${node.key || '未命名参数'}的滑块`}>
          <Slider
            className={styles.slider}
            min={Math.min(0, safeNumber)}
            max={Math.max(100, safeNumber)}
            value={safeNumber}
            onChange={(value) => setText(String(value))}
            tooltip={{ open: false }}
          />
          <Input
            size="small"
            className={`${styles.valueInput} ${styles.sliderNumber}`}
            value={textValue}
            inputMode="decimal"
            onChange={(event) => setText(event.target.value)}
            aria-label={valueLabel}
            spellCheck={false}
          />
        </div>
      );
    } else if (widget === 'multiselect') {
      const selected = (node.children ?? [])
        .filter((child) => child.type === 'string')
        .map((child) => String(child.value ?? ''));
      content = (
        <Select
          mode="multiple"
          size="small"
          className={styles.selectInput}
          value={selected}
          placeholder="请选择一个或多个选项"
          options={options.map((option) => ({ label: option, value: option }))}
          maxTagCount="responsive"
          allowClear
          onChange={(values) =>
            patchNode(node.id, (current) => setStringArray(current, values.map((value) => String(value))))
          }
          aria-label={valueLabel}
        />
      );
    } else if (widget === 'checkbox') {
      const selected = (node.children ?? [])
        .filter((child) => child.type === 'string')
        .map((child) => String(child.value ?? ''));
      content = (
        <Checkbox.Group
          className={styles.checkboxGroup}
          value={selected}
          options={options.map((option) => ({ label: option, value: option }))}
          onChange={(values) =>
            patchNode(node.id, (current) => setStringArray(current, values.map((value) => String(value))))
          }
          aria-label={valueLabel}
        />
      );
    } else if (widget === 'tags') {
      const tags = (node.children ?? [])
        .filter((child) => child.type === 'string')
        .map((child) => String(child.value ?? ''));
      content = (
        <Select
          mode="tags"
          size="small"
          className={styles.selectInput}
          value={tags}
          placeholder="输入后按回车添加标签"
          suffixIcon={null}
          tokenSeparators={[',', '，']}
          notFoundContent={null}
          onChange={(values) =>
            patchNode(node.id, (current) => setStringArray(current, values.map((value) => String(value))))
          }
          aria-label={valueLabel}
        />
      );
    } else if (widget === 'null') {
      content = <span className={styles.nullValue}>null</span>;
    }

    return (
      <div className={styles.fieldValue}>
        {content}
        {isChoiceWidget(widget) ? (
          <>
            <div className={styles.optionBar}>
              <span className={styles.optionSummary} title={options.join('、')}>
                {options.length > 0 ? `选项：${options.join(' · ')}` : '未设置选项'}
              </span>
              <button
                type="button"
                className={styles.optionEdit}
                onClick={() => {
                  setOptionDraft((current) =>
                    current?.nodeId === node.id ? null : { nodeId: node.id, text: getNodeOptions(node).join('\n') },
                  );
                }}
              >
                {draft ? '收起' : '编辑选项'}
              </button>
            </div>
            {draft ? (
              <div className={styles.optionEditor}>
                <span className={styles.optionEditorHint}>每行一个选项，应用后立即生效</span>
                <Input.TextArea
                  className={styles.optionTextarea}
                  value={draft.text}
                  onChange={(event) => {
                    const text = event.target.value;
                    setOptionDraft((current) => (current ? { ...current, text } : current));
                  }}
                  autoSize={{ minRows: 2, maxRows: 5 }}
                  placeholder={'选项一\n选项二\n选项三'}
                  spellCheck={false}
                />
                <div className={styles.optionEditorActions}>
                  <Button size="small" type="text" onClick={() => setOptionDraft(null)}>
                    取消
                  </Button>
                  <Button
                    size="small"
                    type="primary"
                    onClick={() => {
                      const nextOptions = parseOptionText(draft.text);
                      patchNode(node.id, (current) => setNodeOptions(current, nextOptions));
                      setOptionDraft(null);
                    }}
                  >
                    应用选项
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    );
  }

  function renderNode(
    node: JsonNode,
    parentType: JsonNodeType,
    index: number,
    depth: number,
    siblingCount: number,
  ): ReactNode {
    const widget = getWidget(node);
    const isGroup = node.type === 'object' || (node.type === 'array' && widget === 'array');
    const isArrayItem = parentType === 'array';
    const childCount = node.children?.length ?? 0;
    const dropPosition = dropHint?.id === node.id ? dropHint.position : null;
    const dropClass = dropPosition === 'before' ? styles.dropBefore : dropPosition === 'after' ? styles.dropAfter : '';

    return (
      <div
        key={node.id}
        data-node-id={node.id}
        className={`${styles.fieldCard} ${depth > 0 ? styles.nested : ''} ${dragId === node.id ? styles.dragging : ''} ${dropClass}`}
        onDragOver={(event) => {
          if (!dragId || dragId === node.id) return;
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer.dropEffect = 'move';
          const rect = event.currentTarget.getBoundingClientRect();
          const position: NodeDropPosition = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
          setDropHint((current) => current?.id === node.id && current.position === position ? current : { id: node.id, position });
        }}
        onDrop={(event) => {
          if (!dragId || dragId === node.id) return;
          event.preventDefault();
          event.stopPropagation();
          const rect = event.currentTarget.getBoundingClientRect();
          const position: NodeDropPosition = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
          handleDropOnNode(node.id, position);
        }}
        onDragLeave={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
          setDropHint((current) => (current?.id === node.id ? null : current));
        }}
      >
        <div className={styles.fieldHead}>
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

          <div className={styles.typeCell}>{renderWidgetSelect(node)}</div>

          {isGroup ? (
            <span className={styles.summary}>
              {node.type === 'object' ? `${childCount} 个字段` : `${childCount} 个元素`}
            </span>
          ) : null}

          <div className={styles.ops}>
            <button
              type="button"
              className={styles.dragHandle}
              draggable
              title="拖动排序"
              aria-label="拖动排序"
              onDragStart={(event) => {
                event.stopPropagation();
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', node.id);
                setDragId(node.id);
              }}
              onDragEnd={() => {
                setDragId(null);
                setDropHint(null);
              }}
            >
              <GripVertical size={13} />
            </button>
            <Dropdown
              trigger={['click']}
              menu={{
                items: [
                  { key: 'up', icon: <ArrowUp size={12} />, label: '上移', disabled: index === 0 },
                  { key: 'down', icon: <ArrowDown size={12} />, label: '下移', disabled: index >= siblingCount - 1 },
                  { key: 'duplicate', icon: <Copy size={12} />, label: '复制一份' },
                ],
                onClick: ({ key }) => {
                  if (key === 'up') handleMove(node.id, 'up');
                  else if (key === 'down') handleMove(node.id, 'down');
                  else if (key === 'duplicate') handleDuplicate(node.id);
                },
              }}
            >
              <button type="button" className={styles.more} title="上移、下移或复制" aria-label="更多操作">
                <EllipsisVertical size={14} />
              </button>
            </Dropdown>
            <button
              type="button"
              className={styles.del}
              onClick={() => commitRoot(removeNodeById(root, node.id))}
              title="删除"
              aria-label="删除参数"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        {!isGroup ? renderValue(node) : null}

        {isGroup && !node.collapsed ? (
          <div className={styles.children}>
            {(node.children ?? []).map((child, childIndex, children) => renderNode(child, node.type, childIndex, depth + 1, children.length))}
            <div className={styles.addChildBar}>
              <button type="button" className={styles.addChild} onClick={() => handleAddChild(node.id)}>
                ＋ 添加{node.type === 'object' ? '字段' : '元素'}
              </button>
              <span className={styles.childQuickLabel}>或</span>
              {CHILD_QUICK_WIDGETS.map((widget) => (
                <button
                  key={widget}
                  type="button"
                  className={styles.childQuickChip}
                  onClick={() => handleAddChild(node.id, widget)}
                >
                  ＋ {WIDGET_DEFS[widget].label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div ref={rootRef} className={styles.root} onKeyDown={handleKeyDown} aria-label={`${tool.name} 参数构建器`}>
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
              <Button
                type="text"
                size="small"
                className={styles.toolLink}
                icon={<Undo2 size={12} />}
                disabled={past.length === 0}
                onClick={handleUndo}
                title="撤销（Ctrl+Z）"
              >
                撤销
              </Button>
              <Button
                type="text"
                size="small"
                className={styles.toolLink}
                icon={<Redo2 size={12} />}
                disabled={future.length === 0}
                onClick={handleRedo}
                title="重做（Ctrl+Shift+Z）"
              >
                重做
              </Button>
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
          <select
            className={styles.templateSelect}
            aria-label="从模板新建"
            value=""
            onChange={(event) => {
              const template = event.target.value as TemplateId;
              if (template) handleUseTemplate(template);
            }}
          >
            <option value="" disabled>
              模板…
            </option>
            {TEMPLATES.map((template) => (
              <option key={template.id} value={template.id}>
                {template.label}
              </option>
            ))}
          </select>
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
                <span>
                  像填表一样写参数：改键名、选控件、填值。对象和数组可以继续添加任意子项，支持多层嵌套；右侧实时生成 JSON。
                </span>
              </div>

              {duplicates.length > 0 ? (
                <div className={styles.warn} role="status">
                  参数名重复：{duplicates.join('、')}。右侧 JSON 中同名键将以最后出现的一个为准。
                </div>
              ) : null}

              <div className={styles.fieldList}>
                {root.children?.length ? (
                  root.children.map((child, index, children) => renderNode(child, 'object', index, 0, children.length))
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
                  onClick={() => handleAddRoot('text')}
                >
                  添加参数
                </Button>
                <div className={styles.quickRow}>
                  <span>快捷添加</span>
                  {QUICK_ADD_WIDGETS.map((widget) => (
                    <button
                      key={widget}
                      type="button"
                      className={styles.quickChip}
                      onClick={() => handleAddRoot(widget)}
                    >
                      ＋ {WIDGET_DEFS[widget].label}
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
                <span>粘贴完整 JSON 对象后点“解析并应用到表单”回到可视化表单；字段会按数据类型显示为默认控件。</span>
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
            <div className={styles.previewActions}>
              <Button size="small" className={styles.copyButton} icon={<Copy size={12} />} onClick={handleCopy} title="复制 JSON（Ctrl+S）">
                复制
              </Button>
              <Button
                size="small"
                className={styles.copyButton}
                icon={<Download size={12} />}
                onClick={handleDownload}
                title="下载 JSON 文件"
                aria-label="下载 JSON 文件"
              >
                下载
              </Button>
            </div>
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
