import test from 'node:test';
import assert from 'node:assert/strict';

import {
  convertNodeType,
  countFields,
  createInitialRoot,
  createNode,
  findDuplicateKeys,
  fromPlain,
  removeNodeById,
  setAllCollapsed,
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
