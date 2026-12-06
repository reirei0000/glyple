import { MAX_ATTEMPTS } from '../data/glyphs.js';
import { GAME_STATUS } from '../core/gameState.js';
import { COLOR_MODES } from '../storage/settings.js';
import { BADGE_STATUS, buildBadgeSvg } from './badge.js';

const MODE_LABELS = Object.freeze({
  [COLOR_MODES.COLOR]: '🎨',
  [COLOR_MODES.MONO]: '✏️',
});

const DEFAULT_TOAST_DURATION_MS = 2200;

export function getInvalidGlyphMessage(lang = globalThis.navigator?.language) {
  if (typeof lang === 'string' && lang.toLowerCase().startsWith('ja')) {
    return '実在するグリフを描いてください';
  }
  return 'Not a valid glyph';
}

export class DomView {
  constructor(doc = document) {
    this._doc = doc;
    this._helpBtn = doc.getElementById('help-btn');
    this._modeEl = doc.getElementById('mode');
    this._boardContainerEl = doc.getElementById('board-container');
    this._toastEl = doc.getElementById('toast');
    this._resultEl = doc.getElementById('result');
    this._failResultEl = doc.getElementById('fail_result');
    this._postGameActionsEl = doc.getElementById('post-game-actions');
    this._openShareBtn = doc.getElementById('open-share-btn');
    this._replayBtn = doc.getElementById('replay-btn');
    this._shakeTimerId = null;
    this._toastTimerId = null;

    this._renderAllEmptyBadges();
  }

  _setAnswerBadge(attemptNumber, status) {
    const answerEl = this._doc.getElementById(`answer${attemptNumber}`);
    if (!answerEl) {
      return;
    }
    answerEl.innerHTML = buildBadgeSvg(status);
    if (answerEl.dataset) {
      answerEl.dataset.status = status;
    }
  }

  _renderAllEmptyBadges() {
    for (let i = 1; i <= MAX_ATTEMPTS; i += 1) {
      this._setAnswerBadge(i, BADGE_STATUS.EMPTY);
    }
  }

  mountCanvas(canvas) {
    this._boardContainerEl.appendChild(canvas);
  }

  setColorMode(mode) {
    this._modeEl.textContent = MODE_LABELS[mode] ?? MODE_LABELS[COLOR_MODES.COLOR];
  }

  bindModeToggle(handler) {
    this._modeEl.addEventListener('click', handler);
  }

  bindHelpOpen(handler) {
    this._helpBtn?.addEventListener('click', handler);
  }

  bindPostGameActions({ onShare, onReplay }) {
    this._openShareBtn?.addEventListener('click', onShare);
    this._replayBtn?.addEventListener('click', onReplay);
  }

  setPostGameActionsVisible(visible) {
    if (this._postGameActionsEl) {
      this._postGameActionsEl.hidden = !visible;
    }
  }

  reset() {
    this._renderAllEmptyBadges();
    this.hideToast();
    this._resultEl.textContent = '';
    this._resultEl.style.textDecoration = '';
    this._failResultEl.textContent = '';
    this.setPostGameActionsVisible(false);
  }

  showToast(message, durationMs = DEFAULT_TOAST_DURATION_MS) {
    if (!this._toastEl) {
      return;
    }
    if (this._toastTimerId !== null) {
      clearTimeout(this._toastTimerId);
      this._toastTimerId = null;
    }
    this._toastEl.textContent = message;
    this._toastEl.classList.add('is-visible');
    this._toastTimerId = setTimeout(() => {
      this.hideToast();
    }, durationMs);
  }

  hideToast() {
    if (this._toastTimerId !== null) {
      clearTimeout(this._toastTimerId);
      this._toastTimerId = null;
    }
    if (this._toastEl) {
      this._toastEl.classList.remove('is-visible');
    }
  }

  renderAttempt({ attemptNumber, glyph, attemptStatus, gameStatus, question }) {
    this._resultEl.textContent = glyph.names.join(',');
    this._setAnswerBadge(attemptNumber, attemptStatus);

    if (gameStatus === GAME_STATUS.LOST) {
      this._resultEl.style.textDecoration = 'line-through';
      this._failResultEl.textContent = question.names.join(',');
    }

    if (gameStatus !== GAME_STATUS.PLAYING) {
      this.setPostGameActionsVisible(true);
    }
  }

  triggerInvalidShake() {
    const body = this._doc.body;
    if (this._shakeTimerId !== null) {
      clearTimeout(this._shakeTimerId);
      this._shakeTimerId = null;
    }

    body.classList.remove('shake');
    // 連続ミス時にも CSS アニメーションを再発火させるためリフローを強制する
    void body.offsetWidth;
    body.classList.add('shake');

    const cleanup = () => {
      body.classList.remove('shake');
      if (this._shakeTimerId !== null) {
        clearTimeout(this._shakeTimerId);
        this._shakeTimerId = null;
      }
    };

    body.addEventListener('animationend', cleanup, { once: true });
    this._shakeTimerId = setTimeout(cleanup, 400);
  }
}
