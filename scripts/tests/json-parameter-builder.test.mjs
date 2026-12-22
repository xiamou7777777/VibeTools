import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_CHOICE_OPTIONS,
  TYPE_GLYPHS,
  WIDGET_DEFS,
  WIDGET_ORDER,
  convertNodeWidget,
  convertNodeType,
  countFields,
  createInitialRoot,
  createNode,
  createWidgetNode,
  findDuplicateKeys,
  fromPlain,
  getNodeOptions,
  getWidget,
  parseOptionText,
  removeNodeById,
  setAllCollapsed,
  setNodeOptions,
  setStringArray,
  toPlain,
  uniqueKey,
  updateNodeById,
} from '../../tools/json-parameter-builder/model.ts';

test('initial example serializes to the expected launch params', () => {
  const root = createInitialRoot();
  assert.deepEqual(toPlain(root), {
    launch: { package_version: '0.00.39347.59' },
    ServerName: '私服-夏佳琪',
  });
  assert.equal(countFields(root), 3);
});

test('nodes can be added, edited, collapsed and removed immutably', () => {
  const root = createInitialRoot();
  const launch = root.children[0];
  const added = createNode('number', uniqueKey(launch.children, 'new_field'));
  added.value = '3';

  const updated = updateNodeById(root, launch.id, (node) => ({
    ...node,
    children: [...node.children, added],
  }));
  assert.notEqual(updated, root);
  assert.equal(countFields(updated), 4);
  assert.deepEqual(toPlain(updated).launch.new_field, 3);

  const collapsed = setAllCollapsed(updated, true);
  assert.equal(collapsed.children[0].collapsed, true);
  const removed = removeNodeById(collapsed, added.id);
  assert.equal(countFields(removed), 3);

  assert.equal(updateNodeById(root, 'missing', () => root), root);
  assert.equal(removeNodeById(root, 'missing'), root);
});

test('changing a field type creates a sensible default value', () => {
  const node = createNode('string', 'flag');
  const bool = convertNodeType(node, 'boolean');
  assert.equal(bool.type, 'boolean');
  assert.equal(bool.value, true);
  assert.equal(toPlain(bool), true);

  const object = convertNodeType(node, 'object');
  assert.deepEqual(object.children, []);
  assert.equal(toPlain(convertNodeType(node, 'null')), null);

  const number = createNode('number', 'n');
  number.value = '12.5';
  assert.equal(toPlain(number), 12.5);
  number.value = 'not-a-number';
  assert.equal(toPlain(number), 0);
});

test('JSON source round-trips nested objects, arrays and null', () => {
  const input = {
    foo: 1,
    nested: { flag: false, items: ['a', 'b'] },
    empty: null,
    list: [{ x: 2 }, [3]],
  };
  const root = {
    id: 'root',
    type: 'object',
    key: '',
    children: Object.keys(input).map((key) => fromPlain(input[key], key)),
  };

  assert.deepEqual(toPlain(root), input);
  assert.equal(countFields(root), 12);
});

test('duplicate keys are reported with their path', () => {
  const root = {
    id: 'root',
    type: 'object',
    key: '',
    children: [
      fromPlain('a', 'dup'),
      fromPlain('b', 'dup'),
      {
        id: 'nested',
        type: 'object',
        key: 'nest',
        children: [fromPlain('x', 'same'), fromPlain('y', 'same')],
      },
    ],
  };

  assert.deepEqual(findDuplicateKeys(root), ['dup', 'nest.same']);
  assert.deepEqual(findDuplicateKeys(createInitialRoot()), []);
});

test('every widget maps to a supported JSON type and glyph', () => {
  for (const widget of WIDGET_ORDER) {
    const node = createWidgetNode(widget, 'value');
    assert.equal(getWidget(node), widget);
    assert.equal(node.type, WIDGET_DEFS[widget].type);
    assert.ok(TYPE_GLYPHS[node.type]);
    assert.equal(node.key, 'value');
  }
});

test('choice widgets keep existing text and create default options', () => {
  const source = createNode('string', 'mode');
  source.value = 'custom';

  const single = convertNodeWidget(source, 'select');
  assert.equal(single.type, 'string');
  assert.equal(single.value, 'custom');
  assert.equal(getNodeOptions(single)[0], 'custom');

  const multi = convertNodeWidget(source, 'multiselect');
  assert.equal(multi.type, 'array');
  assert.deepEqual(toPlain(multi), ['custom']);
  assert.ok(getNodeOptions(multi).includes('custom'));
  assert.deepEqual(DEFAULT_CHOICE_OPTIONS, ['选项一', '选项二', '选项三']);
  assert.deepEqual(toPlain(convertNodeWidget(multi, 'tags')), ['custom']);
  assert.equal(typeof toPlain(convertNodeWidget(source, 'switch')), 'boolean');
  assert.equal(toPlain(createWidgetNode('color', 'c')), '#3563e9');
  assert.equal(getWidget(convertNodeWidget(createNode('string', 'day'), 'date')), 'date');
});

test('editing options repairs single and multiple selections', () => {
  let node = createWidgetNode('radio', 'env');
  node = { ...node, value: '选项二' };
  node = setNodeOptions(node, ['选项二', '选项一', '选项二', '  ']);
  assert.deepEqual(getNodeOptions(node), ['选项二', '选项一']);
  assert.equal(node.value, '选项二');

  node = setNodeOptions(node, ['选项三']);
  assert.equal(node.value, '选项三');
  node = setNodeOptions(node, []);
  assert.equal(node.value, '');

  let multi = createWidgetNode('checkbox', 'features');
  multi = { ...multi, options: ['a', 'b', 'c'], children: [fromPlain('a'), fromPlain('c')] };
  multi = setNodeOptions(multi, ['b', 'c']);
  assert.deepEqual(toPlain(multi), ['c']);
  assert.deepEqual(getNodeOptions(multi), ['b', 'c']);
});

test('array widgets dedupe values and follow option order', () => {
  let multi = createWidgetNode('multiselect', 'targets');
  multi = { ...multi, options: ['选项一', '选项二', '选项三'] };
  multi = setStringArray(multi, ['选项三', 'bad', '选项一', '选项三', ' ']);
  assert.deepEqual(toPlain(multi), ['选项一', '选项三']);
  assert.equal(multi.children.length, 2);

  multi = setStringArray(multi, ['选项三', '选项二']);
  assert.deepEqual(toPlain(multi), ['选项二', '选项三']);

  const tags = setStringArray(createWidgetNode('tags', 'tags'), ['手动二', '手动一', '手动二']);
  assert.deepEqual(toPlain(tags), ['手动二', '手动一']);
  assert.deepEqual(parseOptionText('a\n a\n\nb '), ['a', 'b']);
});

test('changing JSON type resets the widget to that type default', () => {
  const numberNode = convertNodeType(createWidgetNode('multiselect', 'flags'), 'number');
  assert.equal(getWidget(numberNode), 'number');
  assert.equal(toPlain(numberNode), 0);

  const textNode = convertNodeType(numberNode, 'string');
  assert.equal(getWidget(textNode), 'text');
  assert.equal(toPlain(textNode), '');
});
