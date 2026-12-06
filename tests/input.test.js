import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { PointerInputController } from '../public/src/ui/input.js';

function createMockCanvas(rect = { left: 0, top: 0, width: 500, height: 500 }) {
  const listeners = new Map();
  const captured = new Set();
  return {
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    removeEventListener(type, fn) {
      if (listeners.get(type) === fn) {
        listeners.delete(type);
      }
    },
    getBoundingClientRect() {
      return rect;
    },
    setPointerCapture(id) {
      captured.add(id);
    },
    hasPointerCapture(id) {
      return captured.has(id);
    },
    releasePointerCapture(id) {
      captured.delete(id);
    },
    dispatch(type, event) {
      const fn = listeners.get(type);
      if (fn) {
        fn({ currentTarget: this, ...event });
      }
    },
  };
}

describe('PointerInputController', () => {
  it('tracks vertices across pointerdown -> pointermove -> pointerup and ignores duplicates', () => {
    const canvas = createMockCanvas();
    const hits = [];
    const moves = [];
    let completed = null;

    const controller = new PointerInputController({
      element: canvas,
      width: 500,
      height: 500,
      onMove: (x, y) => moves.push({ x, y }),
      onHitPoint: (pointId) => hits.push(pointId),
      onComplete: (passes) => {
        completed = passes;
      },
    });
    controller.attach();

    // 頂点 '0' (250, 34) -> 頂点 '0' (重複) -> 頂点 'a' (250, 250) -> 頂点 '3' (250, 466)
    canvas.dispatch('pointerdown', { pointerId: 1, button: 0, pointerType: 'mouse', clientX: 250, clientY: 34 });
    canvas.dispatch('pointermove', { pointerId: 1, clientX: 252, clientY: 36 });
    canvas.dispatch('pointermove', { pointerId: 1, clientX: 250, clientY: 250 });
    canvas.dispatch('pointermove', { pointerId: 1, clientX: 250, clientY: 466 });
    assert.deepEqual(controller.passes, ['0', 'a', '3']);
    assert.deepEqual(controller.pointerPos, { x: 250, y: 466 });
    assert.equal(moves.length, 4);

    canvas.dispatch('pointerup', { pointerId: 1, clientX: 250, clientY: 466 });
    assert.deepEqual(hits, ['0', 'a', '3']);
    assert.deepEqual(completed, ['0', 'a', '3']);
    assert.equal(controller.isDrawing, false);
    assert.equal(controller.pointerPos, null);
    assert.deepEqual(controller.passes, []);
  });

  it('ignores input when disabled and resets on pointercancel', () => {
    const canvas = createMockCanvas();
    let enabled = false;
    let canceled = false;

    const controller = new PointerInputController({
      element: canvas,
      width: 500,
      height: 500,
      isEnabled: () => enabled,
      onCancel: () => {
        canceled = true;
      },
    });
    controller.attach();

    canvas.dispatch('pointerdown', { pointerId: 1, button: 0, pointerType: 'touch', clientX: 250, clientY: 34 });
    assert.equal(controller.isDrawing, false);

    enabled = true;
    canvas.dispatch('pointerdown', { pointerId: 2, button: 0, pointerType: 'touch', clientX: 250, clientY: 34 });
    assert.equal(controller.isDrawing, true);
    canvas.dispatch('pointercancel', { pointerId: 2 });
    assert.equal(controller.isDrawing, false);
    assert.equal(canceled, true);
    assert.deepEqual(controller.passes, []);
  });
});
