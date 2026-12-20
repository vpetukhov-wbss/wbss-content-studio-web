import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  blank,
  duration,
  isSnapshot,
  problem,
  atTime,
  startOf,
  reorder,
  stamp,
} from '../src/app/core/story.ts';
import { templates } from '../src/app/core/templates.ts';

test('every template has valid text in both languages', () => {
  for (const draft of templates) assert.equal(problem(draft), '');
});
test('timeline uses the next scene at a cut and retains the end frame', () => {
  const draft = templates[0];
  assert.equal(duration(draft), 20);
  assert.equal(startOf(draft.scenes, 3), 16);
  assert.equal(atTime(draft.scenes, 4.99), 0);
  assert.equal(atTime(draft.scenes, 5), 1);
  assert.equal(atTime(draft.scenes, 20), 3);
  assert.equal(stamp(61.5), '01:01');
});
test('reordering preserves source order for another revision', () => {
  const a = templates[0].scenes;
  assert.equal(reorder(a, 0, 1)[1].motif, 'bag');
  assert.equal(a[0].motif, 'bag');
  assert.deepEqual(reorder(a, 0, -1), a);
});
test('each language needs a title and plain text suitable for SRT', () => {
  const d = templates[0];
  assert.match(problem({ ...d, scenes: [blank()] }), /BG/);
  const scene = d.scenes[0];
  for (const text of ['<i>text</i>', 'a\nb', 'x'.repeat(44), ' ']) {
    assert.match(problem({ ...d, scenes: [{ ...scene, en: { heading: 'Heading', text } }] }), /EN/);
  }
  assert.ok(problem({ ...d, scenes: Array(7).fill({ ...scene, seconds: 20 }) }));
});
test('invalid HTTP response cannot masquerade as a saved project', () => {
  const item = {
    id: 'ab2404cd-95c3-4fef-83e4-8e429a7ace8e',
    version: 1,
    draft: templates[0],
    savedAt: '2026-01-01T11:00:00Z',
  };
  assert.ok(isSnapshot(item));
  for (const value of [
    false,
    null,
    {},
    { ...item, draft: { ...item.draft, scenes: [null] } },
    { ...item, id: '../' },
  ])
    assert.equal(isSnapshot(value), false);
});
