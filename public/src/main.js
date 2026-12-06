import { BOARD_SIZE } from './data/glyphs.js';
import { edgesToSegments, pointIdToCoord } from './core/glyph.js';
import { GameState } from './core/gameState.js';
import {
  hasSeenHowToPlay,
  loadColorMode,
  markHowToPlaySeen,
  saveColorMode,
  toggleColorMode,
} from './storage/settings.js';
import { DomView, getInvalidGlyphMessage } from './ui/domView.js';
import { HowToPlayModal } from './ui/howToPlayModal.js';
import { PointerInputController } from './ui/input.js';
import { CanvasRenderer } from './ui/renderer.js';
import { ShareModal } from './ui/shareModal.js';

const HIT_INITIAL_RADIUS = 16;
const HIT_RADIUS_STEP = 5.8;
const HIT_MAX_RADIUS = 108;
const TRAIL_MAX_LIFE = 24;
const TRAIL_MAX_POINTS = 56;
const SPARK_COLORS = Object.freeze(['#ffffff', '#c8faf3', '#59fbea', '#d4e4e2']);
const MAX_SPARKS = 180;

function createSpark(
  x,
  y,
  { minSpeed = 2.0, maxSpeed = 5.6, minLife = 18, maxLife = 32, spread = 16 } = {},
) {
  const angle = Math.random() * Math.PI * 2;
  const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
  const maxLifeVal = Math.floor(minLife + Math.random() * (maxLife - minLife));
  return {
    x: x + Math.cos(angle) * (Math.random() * spread),
    y: y + Math.sin(angle) * (Math.random() * spread),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    size: 3.0 + Math.random() * 3.2,
    life: maxLifeVal,
    maxLife: maxLifeVal,
    color: SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)],
  };
}

function startApp() {
  const game = new GameState();
  const view = new DomView();

  let colorMode = loadColorMode();
  saveColorMode(colorMode);
  view.setColorMode(colorMode);

  let hits = [];
  let particles = [];
  let trail = [];
  let animationFrameId = null;

  const renderer = new CanvasRenderer({
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    onBackgroundLoad: () => requestRender(),
  });
  view.mountCanvas(renderer.canvas);

  function resetGame() {
    shareModal.close();
    game.reset();
    hits = [];
    particles = [];
    trail = [];
    view.reset();
    requestRender();
  }

  const shareModal = new ShareModal({
    onReplay: resetGame,
  });

  const howToPlayModal = new HowToPlayModal({
    onClose: () => {
      markHowToPlaySeen();
    },
  });

  view.bindHelpOpen(() => {
    howToPlayModal.open({ colorMode });
  });

  function openShareModal() {
    if (!game.isFinished) {
      return;
    }
    shareModal.open({
      gameState: game,
      colorMode,
      boardRenderer: renderer,
    });
  }

  view.bindPostGameActions({
    onShare: openShareModal,
    onReplay: resetGame,
  });

  function pushSparks(newSparks) {
    particles.push(...newSparks);
    if (particles.length > MAX_SPARKS) {
      particles = particles.slice(particles.length - MAX_SPARKS);
    }
  }

  const input = new PointerInputController({
    element: renderer.canvas,
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    isEnabled: () => !game.isFinished,
    onStart: () => {
      view.hideToast();
      trail = [];
      requestRender();
    },
    onMove: (x, y) => {
      const prev = trail[trail.length - 1];
      const dist = prev ? Math.hypot(x - prev.x, y - prev.y) : Infinity;
      if (dist >= 3) {
        trail.push({ x, y, life: TRAIL_MAX_LIFE, maxLife: TRAIL_MAX_LIFE });
        if (trail.length > TRAIL_MAX_POINTS) {
          trail.shift();
        }
        const count = dist > 16 ? 3 : 2;
        const sparks = [];
        for (let i = 0; i < count; i += 1) {
          sparks.push(createSpark(x, y));
        }
        pushSparks(sparks);
      }
      requestRender();
    },
    onHitPoint: (_pointId, coord) => {
      hits.push({
        x: coord.x,
        y: coord.y,
        radius: HIT_INITIAL_RADIUS,
        maxRadius: HIT_MAX_RADIUS,
      });
      const burst = [];
      for (let i = 0; i < 16; i += 1) {
        burst.push(
          createSpark(coord.x, coord.y, {
            minSpeed: 3.5,
            maxSpeed: 8.5,
            minLife: 20,
            maxLife: 36,
            spread: 12,
          }),
        );
      }
      pushSparks(burst);
      requestRender();
    },
    onComplete: (passes) => {
      const outcome = game.submitPath(passes);
      if (outcome.type === 'invalid') {
        view.triggerInvalidShake();
        view.showToast(getInvalidGlyphMessage());
      } else if (outcome.type === 'accepted') {
        view.renderAttempt(outcome);
        if (game.isFinished) {
          openShareModal();
        }
      }
      requestRender();
    },
    onCancel: () => {
      requestRender();
    },
  });
  input.attach();

  view.bindModeToggle(() => {
    colorMode = toggleColorMode(colorMode);
    saveColorMode(colorMode);
    view.setColorMode(colorMode);
    requestRender();
    if (shareModal.isOpen) {
      openShareModal();
    }
    if (howToPlayModal.isOpen) {
      howToPlayModal.open({ colorMode });
    }
  });

  function renderFrame() {
    animationFrameId = null;

    hits = hits
      .map((hit) => ({ ...hit, radius: hit.radius + HIT_RADIUS_STEP }))
      .filter((hit) => hit.radius < hit.maxRadius);

    trail = trail
      .map((pt) => ({ ...pt, life: pt.life - 1 }))
      .filter((pt) => pt.life > 0);

    particles = particles
      .map((p) => ({
        ...p,
        x: p.x + p.vx,
        y: p.y + p.vy,
        vx: p.vx * 0.93,
        vy: p.vy * 0.93,
        life: p.life - 1,
      }))
      .filter((p) => p.life > 0);

    const activePoints = input.passes.map((pointId) =>
      pointIdToCoord(pointId, BOARD_SIZE, BOARD_SIZE),
    );

    renderer.render({
      colorMode,
      hits,
      particles,
      trail,
      pointerPos: input.pointerPos,
      activePoints,
      guessedSegments: edgesToSegments(game.guessedEdges, BOARD_SIZE, BOARD_SIZE),
      matchedSegments: edgesToSegments(game.matchedEdges, BOARD_SIZE, BOARD_SIZE),
      revealedSegments: edgesToSegments(game.revealedAnswerEdges, BOARD_SIZE, BOARD_SIZE),
    });

    if (
      hits.length > 0 ||
      particles.length > 0 ||
      trail.length > 0 ||
      input.isDrawing
    ) {
      requestRender();
    }
  }

  function requestRender() {
    if (animationFrameId === null) {
      animationFrameId = requestAnimationFrame(renderFrame);
    }
  }

  requestRender();

  if (!hasSeenHowToPlay()) {
    howToPlayModal.open({ colorMode });
  }
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', startApp, { once: true });
} else {
  startApp();
}
