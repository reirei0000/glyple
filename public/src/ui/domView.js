import { ATTEMPT_STATUS, GAME_STATUS } from '../core/gameState.js';
import { COLOR_MODES } from '../storage/settings.js';

const ATTEMPT_ICON_SRC = Object.freeze({
  [ATTEMPT_STATUS.CORRECT]: './resources/bg_atari_mono.png',
  [ATTEMPT_STATUS.PARTIAL]: './resources/bg_succ_mono.png',
  [ATTEMPT_STATUS.MISS]: './resources/bg_fail_mono.png',
});

const MODE_LABELS = Object.freeze({
  [COLOR_MODES.COLOR]: '🎨',
  [COLOR_MODES.MONO]: '✏️',
});

export class DomView {
  constructor(doc = document) {
    this._doc = doc;
    this._modeEl = doc.getElementById('mode');
    this._boardContainerEl = doc.getElementById('board-container');
    this._resultEl = doc.getElementById('result');
    this._failResultEl = doc.getElementById('fail_result');
    this._shakeTimerId = null;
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

  renderAttempt({ attemptNumber, glyph, attemptStatus, gameStatus, question }) {
    this._resultEl.textContent = glyph.names.join(',');

    const answerIcon = this._doc.getElementById(`answer${attemptNumber}`);
    if (answerIcon && ATTEMPT_ICON_SRC[attemptStatus]) {
      answerIcon.src = ATTEMPT_ICON_SRC[attemptStatus];
    }

    if (gameStatus === GAME_STATUS.LOST) {
      this._resultEl.style.textDecoration = 'line-through';
      this._failResultEl.textContent = question.names.join(',');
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
