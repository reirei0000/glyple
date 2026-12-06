import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { ATTEMPT_STATUS, GAME_STATUS, GameState } from '../public/src/core/gameState.js';
import { COLOR_MODES } from '../public/src/storage/settings.js';
import {
  BADGE_STATUS,
  buildBadgeSvg,
  drawBadgeToContext,
  getHexVertices,
} from '../public/src/ui/badge.js';
import { DomView, getInvalidGlyphMessage } from '../public/src/ui/domView.js';
import { getHowToPlayCopy } from '../public/src/ui/howToPlayModal.js';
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
    innerHTML: '',
    dataset: {},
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

function createMockCanvas2dContext(ops = []) {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    lineCap: '',
    lineJoin: '',
    font: '',
    textAlign: '',
    textBaseline: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    shadowColor: '',
    shadowBlur: 0,
    save: () => ops.push('save'),
    restore: () => ops.push('restore'),
    translate: (...args) => ops.push(['translate', ...args]),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    fillRect: (...args) => ops.push(['fillRect', ...args]),
    strokeRect: (...args) => ops.push(['strokeRect', ...args]),
    beginPath: () => ops.push('beginPath'),
    closePath: () => ops.push('closePath'),
    arc: (...args) => ops.push(['arc', ...args]),
    fill: () => ops.push('fill'),
    moveTo: (...args) => ops.push(['moveTo', ...args]),
    lineTo: (...args) => ops.push(['lineTo', ...args]),
    quadraticCurveTo: (...args) => ops.push(['quadraticCurveTo', ...args]),
    stroke: () => ops.push('stroke'),
    setLineDash: (dash) => ops.push(['setLineDash', dash]),
    fillText: (text) => ops.push(['fillText', text]),
  };
}

describe('badge vector renderer', () => {
  it('generates 6 vertices and distinct SVG markup for each badge status', () => {
    assert.equal(getHexVertices(50, 50, 41).length, 6);

    const emptySvg = buildBadgeSvg(BADGE_STATUS.EMPTY);
    const correctSvg = buildBadgeSvg(BADGE_STATUS.CORRECT);
    const partialSvg = buildBadgeSvg(BADGE_STATUS.PARTIAL);
    const missSvg = buildBadgeSvg(BADGE_STATUS.MISS);

    assert.ok(emptySvg.includes('data-status="empty"'));
    assert.ok(correctSvg.includes('M30,52 L44,66 L71,35'));
    assert.ok(partialSvg.includes('<line x1="32" y1="50" x2="68" y2="50"'));
    assert.ok(missSvg.includes('M35,35 L65,65 M65,35 L35,65'));
  });

  it('draws all badge states to a Canvas 2D context', () => {
    for (const status of Object.values(BADGE_STATUS)) {
      const ops = [];
      const ctx = createMockCanvas2dContext(ops);
      drawBadgeToContext(ctx, status, 10, 20, 48);
      assert.ok(ops.includes('fill'));
      assert.ok(ops.includes('stroke'));
    }
  });
});

describe('DomView', () => {
  it('renders vector SVG badges, lose state, reset, and cleans up shake class', () => {
    const elements = {
      mode: createMockElement(),
      'board-container': createMockElement(),
      toast: createMockElement(),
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
    assert.equal(elements.answer1.dataset.status, BADGE_STATUS.EMPTY);
    assert.ok(elements.answer1.innerHTML.includes('<svg'));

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
    assert.equal(elements.answer1.dataset.status, ATTEMPT_STATUS.PARTIAL);
    assert.ok(elements.answer1.innerHTML.includes('data-status="partial"'));

    view.renderAttempt({
      attemptNumber: 6,
      glyph: { path: '78', names: ['simple'] },
      attemptStatus: ATTEMPT_STATUS.MISS,
      gameStatus: GAME_STATUS.LOST,
      question: { path: '0949', names: ['advance'] },
    });
    assert.equal(elements.answer6.dataset.status, ATTEMPT_STATUS.MISS);
    assert.equal(elements.result.style.textDecoration, 'line-through');
    assert.equal(elements.fail_result.textContent, 'advance');
    assert.equal(elements['post-game-actions'].hidden, false);

    view.reset();
    assert.equal(elements.answer1.dataset.status, BADGE_STATUS.EMPTY);
    assert.equal(elements.answer6.dataset.status, BADGE_STATUS.EMPTY);
    assert.equal(elements.result.textContent, '');
    assert.equal(elements.result.style.textDecoration, '');
    assert.equal(elements.fail_result.textContent, '');
    assert.equal(elements['post-game-actions'].hidden, true);

    view.triggerInvalidShake();
    assert.equal(body.classList.contains('shake'), true);
    body.dispatch('animationend');
    assert.equal(body.classList.contains('shake'), false);

    assert.equal(getInvalidGlyphMessage('ja-JP'), '実在するグリフを描いてください');
    assert.equal(getInvalidGlyphMessage('en-US'), 'Not a valid glyph');

    view.showToast('Not a valid glyph', 5000);
    assert.equal(elements.toast.textContent, 'Not a valid glyph');
    assert.equal(elements.toast.classList.contains('is-visible'), true);
    view.hideToast();
    assert.equal(elements.toast.classList.contains('is-visible'), false);
  });
});

describe('CanvasRenderer', () => {
  it('renders Ingress-style glow lines, trail, sparks, and shockwaves', async () => {
    const ops = [];
    const ctx = createMockCanvas2dContext(ops);
    const origDocument = globalThis.document;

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

      await Promise.resolve();
      assert.equal(loaded, true);

      const sampleFrame = {
        hits: [{ x: 250, y: 34, radius: 22, maxRadius: 58 }],
        particles: [{ x: 250, y: 100, vx: 1.5, vy: -1, size: 2.2, life: 15, maxLife: 24, color: '#62e4ff' }],
        trail: [
          { x: 250, y: 34, life: 12, maxLife: 18 },
          { x: 250, y: 120, life: 18, maxLife: 18 },
        ],
        pointerPos: { x: 250, y: 120 },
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

      assert.ok(ops.some((op) => Array.isArray(op) && op[0] === 'fillRect'));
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
    }
  });
});

describe('shareCard', () => {
  it('sanitizes filenames safely', () => {
    assert.equal(buildShareFilename({ names: ["n'zeer"] }), 'glyple-n-zeer.png');
    assert.equal(buildShareFilename({ names: ['advance'] }), 'glyple-advance.png');
  });

  it('renders a full result card canvas with vector badges, board, and answer name', () => {
    const ops = [];
    const ctx = createMockCanvas2dContext(ops);
    let boardRendered = false;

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
      doc: mockDoc,
    });

    const texts = ops
      .filter((op) => Array.isArray(op) && op[0] === 'fillText')
      .map((op) => op[1]);

    assert.equal(canvas.width, CARD_WIDTH);
    assert.equal(canvas.height, CARD_HEIGHT);
    assert.equal(boardRendered, true);
    assert.ok(texts.includes('Glyple'));
    assert.ok(texts.includes('1 / 6'));
    assert.ok(texts.includes('ANSWER: advance'));
    assert.ok(texts.includes('#Glyple'));
  });
});

describe('HowToPlayModal copy', () => {
  it('returns Japanese and English localized copy and help links', () => {
    const ja = getHowToPlayCopy('ja-JP');
    assert.equal(ja.title, '遊び方');
    assert.equal(ja.fullHelpHref, './help_ja.html');

    const en = getHowToPlayCopy('en-US');
    assert.equal(en.title, 'How To Play');
    assert.equal(en.fullHelpHref, './help.html');
  });
});
