import { BOARD_SIZE } from './data/glyphs.js';
import { edgesToSegments } from './core/glyph.js';
import { COLOR_MODES } from './storage/settings.js';
import { buildBadgeSvg } from './ui/badge.js';
import { CanvasRenderer } from './ui/renderer.js';

// 例: "seek,search" (696a7889) を入力し、左の縦線 (89) のみが正解と一致した状態
const EXAMPLE_GUESSED_EDGES = ['69', '6a', '78', '89'];
const EXAMPLE_MATCHED_EDGES = ['89'];

function renderHelpBadges(doc = document) {
  for (const el of doc.querySelectorAll('[data-badge]')) {
    const status = el.dataset.badge;
    el.innerHTML = buildBadgeSvg(status);
  }
}

function renderHelpBoards(doc = document) {
  const guessedSegments = edgesToSegments(
    EXAMPLE_GUESSED_EDGES,
    BOARD_SIZE,
    BOARD_SIZE,
  );
  const matchedSegments = edgesToSegments(
    EXAMPLE_MATCHED_EDGES,
    BOARD_SIZE,
    BOARD_SIZE,
  );

  for (const container of doc.querySelectorAll('[data-example-board]')) {
    const colorMode =
      container.dataset.exampleBoard === COLOR_MODES.MONO
        ? COLOR_MODES.MONO
        : COLOR_MODES.COLOR;

    const renderer = new CanvasRenderer({
      width: BOARD_SIZE,
      height: BOARD_SIZE,
    });
    renderer.render({
      colorMode,
      guessedSegments,
      matchedSegments,
    });
    container.innerHTML = '';
    container.appendChild(renderer.canvas);
  }
}

function initHelpPage() {
  renderHelpBadges();
  renderHelpBoards();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initHelpPage, { once: true });
} else {
  initHelpPage();
}
