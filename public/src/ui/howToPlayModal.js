import { BOARD_SIZE } from '../data/glyphs.js';
import { edgesToSegments } from '../core/glyph.js';
import { COLOR_MODES } from '../storage/settings.js';
import { BADGE_STATUS, buildBadgeSvg } from './badge.js';
import { CanvasRenderer } from './renderer.js';

const EXAMPLE_GUESSED_EDGES = Object.freeze(['69', '6a', '78', '89']);
const EXAMPLE_MATCHED_EDGES = Object.freeze(['89']);

const COPY_JA = Object.freeze({
  title: '遊び方',
  summary: '6回以内にグリフを当てよう。',
  rule1: '実在する Ingress グリフを一筆でなぞります。',
  rule2: '線の色と上部バッジで正解への近さがわかります。',
  exampleTitle: '例',
  greenTitle: '緑の線',
  greenDesc: '正解に含まれる線',
  otherTitleColor: '黄色の線',
  otherTitleMono: '破線',
  otherDesc: '正解にない線',
  badgeCorrect: '正解',
  badgePartial: '一部一致',
  badgeMiss: 'なし',
  modeHint: '右上の 🎨 / ✏️ で色覚サポート（破線）に切替できます。',
  fullHelpLabel: '詳しいヘルプ・グリフ一覧 →',
  fullHelpHref: './help_ja.html',
  closeLabel: '閉じる',
});

const COPY_EN = Object.freeze({
  title: 'How To Play',
  summary: 'Guess the Glyph in 6 tries.',
  rule1: 'Trace a valid Ingress Glyph in one stroke.',
  rule2: 'Line colors and top badges show how close your guess was.',
  exampleTitle: 'Example',
  greenTitle: 'Green line',
  greenDesc: 'Line is in the glyph.',
  otherTitleColor: 'Yellow line',
  otherTitleMono: 'Dashed line',
  otherDesc: 'Line is not in the glyph.',
  badgeCorrect: 'Correct',
  badgePartial: 'Partial',
  badgeMiss: 'None',
  modeHint: 'Tap 🎨 / ✏️ at top-right to toggle dashed mode.',
  fullHelpLabel: 'Full guide & glyph reference →',
  fullHelpHref: './help.html',
  closeLabel: 'Close',
});

export function getHowToPlayCopy(lang = globalThis.navigator?.language) {
  if (typeof lang === 'string' && lang.toLowerCase().startsWith('ja')) {
    return COPY_JA;
  }
  return COPY_EN;
}

export class HowToPlayModal {
  constructor({
    doc = document,
    lang = globalThis.navigator?.language,
    onClose = null,
  } = {}) {
    this._doc = doc;
    this._copy = getHowToPlayCopy(lang);
    this._onClose = onClose;

    this._modalEl = doc.getElementById('howtoplay-modal');
    this._backdropEl = doc.getElementById('howtoplay-backdrop');
    this._closeBtn = doc.getElementById('howtoplay-close-btn');
    this._boardHostEl = doc.getElementById('howtoplay-example-board');
    this._otherSwatchEl = doc.getElementById('howtoplay-other-swatch');
    this._otherTitleEl = doc.getElementById('howtoplay-other-title');

    this._exampleRenderer = null;

    this._applyCopy();
    this._renderBadges();
    this._bindEvents();
  }

  get isOpen() {
    return Boolean(this._modalEl && !this._modalEl.hidden);
  }

  _applyCopy() {
    if (!this._modalEl) {
      return;
    }

    const setText = (id, text) => {
      const el = this._doc.getElementById(id);
      if (el) {
        el.textContent = text;
      }
    };

    const c = this._copy;
    setText('howtoplay-title', c.title);
    setText('howtoplay-summary', c.summary);
    setText('howtoplay-rule-1', c.rule1);
    setText('howtoplay-rule-2', c.rule2);
    setText('howtoplay-example-title', c.exampleTitle);
    setText('howtoplay-green-title', c.greenTitle);
    setText('howtoplay-green-desc', c.greenDesc);
    setText('howtoplay-other-desc', c.otherDesc);
    setText('howtoplay-badge-correct', c.badgeCorrect);
    setText('howtoplay-badge-partial', c.badgePartial);
    setText('howtoplay-badge-miss', c.badgeMiss);
    setText('howtoplay-mode-hint', c.modeHint);

    const helpLink = this._doc.getElementById('howtoplay-full-link');
    if (helpLink) {
      helpLink.textContent = c.fullHelpLabel;
      helpLink.href = c.fullHelpHref;
    }
    if (this._closeBtn) {
      this._closeBtn.setAttribute('aria-label', c.closeLabel);
    }
  }

  _renderBadges() {
    if (!this._modalEl) {
      return;
    }
    const mapping = [
      ['howtoplay-icon-correct', BADGE_STATUS.CORRECT],
      ['howtoplay-icon-partial', BADGE_STATUS.PARTIAL],
      ['howtoplay-icon-miss', BADGE_STATUS.MISS],
    ];
    for (const [id, status] of mapping) {
      const el = this._doc.getElementById(id);
      if (el) {
        el.innerHTML = buildBadgeSvg(status);
      }
    }
  }

  _renderExampleBoard(colorMode) {
    if (!this._boardHostEl) {
      return;
    }
    if (!this._exampleRenderer) {
      this._exampleRenderer = new CanvasRenderer({
        width: BOARD_SIZE,
        height: BOARD_SIZE,
      });
      this._boardHostEl.innerHTML = '';
      this._boardHostEl.appendChild(this._exampleRenderer.canvas);
    }

    const mode =
      colorMode === COLOR_MODES.MONO ? COLOR_MODES.MONO : COLOR_MODES.COLOR;

    this._exampleRenderer.render({
      colorMode: mode,
      guessedSegments: edgesToSegments(
        EXAMPLE_GUESSED_EDGES,
        BOARD_SIZE,
        BOARD_SIZE,
      ),
      matchedSegments: edgesToSegments(
        EXAMPLE_MATCHED_EDGES,
        BOARD_SIZE,
        BOARD_SIZE,
      ),
    });

    if (this._otherTitleEl) {
      this._otherTitleEl.textContent =
        mode === COLOR_MODES.MONO
          ? this._copy.otherTitleMono
          : this._copy.otherTitleColor;
    }
    if (this._otherSwatchEl) {
      this._otherSwatchEl.classList.toggle(
        'is-dashed',
        mode === COLOR_MODES.MONO,
      );
    }
  }

  _bindEvents() {
    this._closeBtn?.addEventListener('click', () => this.close());
    this._backdropEl?.addEventListener('click', () => this.close());
    this._doc.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });
  }

  open({ colorMode = COLOR_MODES.COLOR } = {}) {
    if (!this._modalEl) {
      return;
    }
    this._renderExampleBoard(colorMode);
    this._modalEl.hidden = false;
  }

  close() {
    if (!this._modalEl || this._modalEl.hidden) {
      return;
    }
    this._modalEl.hidden = true;
    this._onClose?.();
  }
}
