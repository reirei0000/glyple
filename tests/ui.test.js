import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { ATTEMPT_STATUS, GAME_STATUS, GameState } from '../public/src/core/gameState.js';
import { COLOR_MODES } from '../public/src/storage/settings.js';
import { DomView } from '../public/src/ui/domView.js';
import { CanvasRenderer } from '../public/src/ui/renderer.js';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  buildShareFilename,
  renderShareCardCanvas,
} from '../public/src/ui/shareCard.js';

function createMockElement() {
  const classes = new Set();
  const listeners = new Map();
  return {
    textContent: '',
    src: './resources/answer.png',
    style: {},
    children: [],
    offsetWidth: 100,
    appendChild(child) {
      this.children.push(child);
    },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    dispatch(type) {
      const fn = listeners.get(type);
      if (fn) {
        listeners.delete(type);
        fn();
      }
    },
    classList: {
      add(name) {
        classes.add(name);
      },
      remove(name) {
        classes.delete(name);
      },
      contains(name) {
        return classes.has(name);
      },
    },
  };
}

describe('DomView', () => {
  it('renders attempt results, icons, lose state, and cleans up shake class', () => {
    const elements = {
      mode: createMockElement(),
      'board-container': createMockElement(),
      result: createMockElement(),
      fail_result: createMockElement(),
      'post-game-actions': { ...createMockElement(), hidden: true },
      'open-share-btn': createMockElement(),
      'replay-btn': createMockElement(),
      answer1: createMockElement(),
      answer2: createMockElement(),
      answer3: createMockElement(),
      answer4: createMockElement(),
      answer5: createMockElement(),
      answer6: createMockElement(),
    };
    const body = createMockElement();
    const doc = {
      body,
      getElementById(id) {
        return elements[id] ?? null;
      },
    };

    const view = new DomView(doc);
    view.setColorMode(COLOR_MODES.MONO);
    assert.equal(elements.mode.textContent, '✏️');

    view.renderAttempt({
      attemptNumber: 1,
      glyph: { path: '09', names: ['see'] },
      attemptStatus: ATTEMPT_STATUS.PARTIAL,
      gameStatus: GAME_STATUS.PLAYING,
      question: { path: '0949', names: ['advance'] },
    });
    assert.equal(elements.result.textContent, 'see');
    assert.equal(elements.answer1.src, './resources/bg_succ_mono.png');

    view.renderAttempt({
      attemptNumber: 6,
      glyph: { path: '78', names: ['simple'] },
      attemptStatus: ATTEMPT_STATUS.MISS,
      gameStatus: GAME_STATUS.LOST,
      question: { path: '0949', names: ['advance'] },
    });
    assert.equal(elements.answer6.src, './resources/bg_fail_mono.png');
    assert.equal(elements.result.style.textDecoration, 'line-through');
    assert.equal(elements.fail_result.textContent, 'advance');
    assert.equal(elements['post-game-actions'].hidden, false);

    view.reset();
    assert.equal(elements.answer1.src, './resources/answer.png');
    assert.equal(elements.answer6.src, './resources/answer.png');
    assert.equal(elements.result.textContent, '');
    assert.equal(elements.result.style.textDecoration, '');
    assert.equal(elements.fail_result.textContent, '');
    assert.equal(elements['post-game-actions'].hidden, true);

    view.triggerInvalidShake();
    assert.equal(body.classList.contains('shake'), true);
    body.dispatch('animationend');
    assert.equal(body.classList.contains('shake'), false);
  });
});

describe('CanvasRenderer', () => {
  it('renders color and mono themes using standard Canvas 2D API without errors', () => {
    const ops = [];
    const ctx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
      lineCap: '',
      lineJoin: '',
      globalAlpha: 1,
      save: () => ops.push('save'),
      restore: () => ops.push('restore'),
      translate: (...args) => ops.push(['translate', ...args]),
      fillRect: (...args) => ops.push(['fillRect', ...args]),
      drawImage: (...args) => ops.push(['drawImage', ...args]),
      beginPath: () => ops.push('beginPath'),
      arc: (...args) => ops.push(['arc', ...args]),
      fill: () => ops.push('fill'),
      moveTo: (...args) => ops.push(['moveTo', ...args]),
      lineTo: (...args) => ops.push(['lineTo', ...args]),
      stroke: () => ops.push('stroke'),
      setLineDash: (dash) => ops.push(['setLineDash', dash]),
    };

    const origDocument = globalThis.document;
    const origImage = globalThis.Image;
    let imageLoadHandler = null;

    globalThis.document = {
      createElement(tag) {
        assert.equal(tag, 'canvas');
        return {
          width: 0,
          height: 0,
          style: {},
          getContext(type) {
            assert.equal(type, '2d');
            return ctx;
          },
        };
      },
    };
    globalThis.Image = class {
      addEventListener(type, fn) {
        if (type === 'load') {
          imageLoadHandler = fn;
        }
      }
    };

    try {
      let loaded = false;
      const renderer = new CanvasRenderer({
        width: 500,
        height: 500,
        onBackgroundLoad: () => {
          loaded = true;
        },
      });
      assert.equal(renderer.canvas.style.touchAction, 'none');

      imageLoadHandler();
      assert.equal(loaded, true);

      const sampleFrame = {
        hits: [{ x: 250, y: 34, radius: 10 }],
        particles: [{ x: 250, y: 100, life: 50 }],
        activePoints: [
          { x: 250, y: 34 },
          { x: 250, y: 250 },
        ],
        guessedSegments: [{ from: { x: 10, y: 10 }, to: { x: 20, y: 20 } }],
        matchedSegments: [{ from: { x: 30, y: 30 }, to: { x: 40, y: 40 } }],
        revealedSegments: [{ from: { x: 50, y: 50 }, to: { x: 60, y: 60 } }],
      };

      renderer.render({ colorMode: COLOR_MODES.COLOR, ...sampleFrame });
      renderer.render({ colorMode: COLOR_MODES.MONO, ...sampleFrame });

      assert.ok(ops.some((op) => Array.isArray(op) && op[0] === 'drawImage'));
      assert.ok(
        ops.some(
          (op) =>
            Array.isArray(op) &&
            op[0] === 'setLineDash' &&
            op[1].length === 2 &&
            op[1][0] === 1 &&
            op[1][1] === 20,
        ),
      );
    } finally {
      globalThis.document = origDocument;
      globalThis.Image = origImage;
    }
  });
});

describe('shareCard', () => {
  it('sanitizes filenames safely', () => {
    assert.equal(buildShareFilename({ names: ["n'zeer"] }), 'glyple-n-zeer.png');
    assert.equal(buildShareFilename({ names: ['advance'] }), 'glyple-advance.png');
  });

  it('renders a full result card canvas with header, icons, board, and answer name', () => {
    const texts = [];
    let boardRendered = false;

    const ctx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
      font: '',
      textAlign: '',
      textBaseline: '',
      fillRect() {},
      strokeRect() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      arc() {},
      fill() {},
      stroke() {},
      drawImage() {},
      fillText(text) {
        texts.push(text);
      },
    };

    const mockDoc = {
      createElement(tag) {
        assert.equal(tag, 'canvas');
        return {
          width: 0,
          height: 0,
          getContext() {
            return ctx;
          },
        };
      },
    };

    const game = new GameState({ question: { path: '0949', names: ['advance'] } });
    game.submitPath(['0', '9', '4']);

    const boardRenderer = {
      renderToContext(_targetCtx, state, offsetX, offsetY) {
        boardRendered = true;
        assert.equal(offsetX, 50);
        assert.equal(offsetY, 156);
        assert.equal(state.colorMode, COLOR_MODES.COLOR);
        assert.deepEqual(state.hits, []);
        assert.deepEqual(state.particles, []);
      },
    };

    const canvas = renderShareCardCanvas({
      gameState: game,
      colorMode: COLOR_MODES.COLOR,
      boardRenderer,
      iconImages: {},
      doc: mockDoc,
    });

    assert.equal(canvas.width, CARD_WIDTH);
    assert.equal(canvas.height, CARD_HEIGHT);
    assert.equal(boardRendered, true);
    assert.ok(texts.includes('Glyple'));
    assert.ok(texts.includes('1 / 6'));
    assert.ok(texts.includes('ANSWER: advance'));
    assert.ok(texts.includes('#Glyple'));
  });
});
