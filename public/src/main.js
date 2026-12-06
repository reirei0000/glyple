import { BOARD_SIZE } from './data/glyphs.js';
import { edgesToSegments, pointIdToCoord } from './core/glyph.js';
import { GameState } from './core/gameState.js';
import {
  loadColorMode,
  saveColorMode,
  toggleColorMode,
} from './storage/settings.js';
import { DomView } from './ui/domView.js';
import { PointerInputController } from './ui/input.js';
import { CanvasRenderer } from './ui/renderer.js';
import { ShareModal } from './ui/shareModal.js';

const HIT_RADIUS_STEP = 5;
const HIT_MAX_RADIUS = 60;
const PARTICLE_INITIAL_LIFE = 100;
const PARTICLE_JITTER = 10;

function startApp() {
  const game = new GameState();
  const view = new DomView();

  let colorMode = loadColorMode();
  saveColorMode(colorMode);
  view.setColorMode(colorMode);

  let hits = [];
  let particles = [];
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
    view.reset();
    requestRender();
  }

  const shareModal = new ShareModal({
    onReplay: resetGame,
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

  const input = new PointerInputController({
    element: renderer.canvas,
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    isEnabled: () => !game.isFinished,
    onStart: () => {
      particles = [];
      requestRender();
    },
    onParticle: (x, y) => {
      particles.push({
        x: x + (Math.random() * PARTICLE_JITTER - PARTICLE_JITTER / 2),
        y: y + (Math.random() * PARTICLE_JITTER - PARTICLE_JITTER / 2),
        life: PARTICLE_INITIAL_LIFE,
      });
      requestRender();
    },
    onHitPoint: (_pointId, coord) => {
      hits.push({ x: coord.x, y: coord.y, radius: 0 });
      requestRender();
    },
    onComplete: (passes) => {
      const outcome = game.submitPath(passes);
      if (outcome.type === 'invalid') {
        view.triggerInvalidShake();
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
  });

  function renderFrame() {
    animationFrameId = null;

    hits = hits
      .map((hit) => ({ ...hit, radius: hit.radius + HIT_RADIUS_STEP }))
      .filter((hit) => hit.radius < HIT_MAX_RADIUS);

    particles = particles
      .map((particle) => ({ ...particle, life: particle.life - 1 }))
      .filter((particle) => particle.life > 0);

    const activePoints = input.passes.map((pointId) =>
      pointIdToCoord(pointId, BOARD_SIZE, BOARD_SIZE),
    );

    renderer.render({
      colorMode,
      hits,
      particles,
      activePoints,
      guessedSegments: edgesToSegments(game.guessedEdges, BOARD_SIZE, BOARD_SIZE),
      matchedSegments: edgesToSegments(game.matchedEdges, BOARD_SIZE, BOARD_SIZE),
      revealedSegments: edgesToSegments(game.revealedAnswerEdges, BOARD_SIZE, BOARD_SIZE),
    });

    if (hits.length > 0 || particles.length > 0 || input.isDrawing) {
      requestRender();
    }
  }

  function requestRender() {
    if (animationFrameId === null) {
      animationFrameId = requestAnimationFrame(renderFrame);
    }
  }

  requestRender();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', startApp, { once: true });
} else {
  startApp();
}
