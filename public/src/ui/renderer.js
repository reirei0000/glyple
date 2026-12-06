import { BOARD_SIZE } from '../data/glyphs.js';
import { COLOR_MODES } from '../storage/settings.js';

const LINE_WIDTH = 16;

const THEMES = Object.freeze({
  [COLOR_MODES.COLOR]: Object.freeze({
    effectAlpha: 0.8,
    guessed: Object.freeze({ color: '#cab558', width: LINE_WIDTH, alpha: 0.8, dash: null }),
    matched: Object.freeze({ color: '#6aac64', width: LINE_WIDTH, alpha: 0.8, dash: null }),
    active: Object.freeze({ color: '#8080ff', width: LINE_WIDTH, alpha: 0.8 }),
    revealed: Object.freeze([
      Object.freeze({ color: '#fd7e00', width: LINE_WIDTH, alpha: 0.8, dash: null }),
    ]),
  }),
  [COLOR_MODES.MONO]: Object.freeze({
    effectAlpha: 1,
    guessed: Object.freeze({ color: '#cab558', width: LINE_WIDTH, alpha: 0.8, dash: [1, 20] }),
    matched: Object.freeze({ color: '#6aac64', width: LINE_WIDTH, alpha: 1, dash: null }),
    active: Object.freeze({ color: '#a0a0ff', width: LINE_WIDTH, alpha: 1 }),
    revealed: Object.freeze([
      Object.freeze({ color: '#ffffff', width: LINE_WIDTH, alpha: 1, dash: null }),
      Object.freeze({ color: '#fd7e00', width: LINE_WIDTH * 0.8, alpha: 1, dash: null }),
    ]),
  }),
});

export class CanvasRenderer {
  constructor({
    width = BOARD_SIZE,
    height = BOARD_SIZE,
    backgroundSrc = './resources/bg500.png',
    onBackgroundLoad = null,
  } = {}) {
    this._width = width;
    this._height = height;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.style.touchAction = 'none';

    this._canvas = canvas;
    this._ctx = canvas.getContext('2d');
    this._bgImage = new Image();
    this._bgReady = false;

    this._bgImage.addEventListener('load', () => {
      this._bgReady = true;
      onBackgroundLoad?.();
    });
    this._bgImage.src = backgroundSrc;
  }

  get canvas() {
    return this._canvas;
  }

  render(state) {
    this.renderToContext(this._ctx, state, 0, 0);
  }

  renderToContext(
    ctx,
    {
      colorMode = COLOR_MODES.COLOR,
      hits = [],
      particles = [],
      activePoints = [],
      guessedSegments = [],
      matchedSegments = [],
      revealedSegments = [],
    },
    offsetX = 0,
    offsetY = 0,
  ) {
    const theme = THEMES[colorMode] ?? THEMES[COLOR_MODES.COLOR];

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, this._width, this._height);

    if (this._bgReady) {
      ctx.drawImage(this._bgImage, 0, 0, this._width, this._height);
    }

    this._drawCircles(ctx, hits, '#ff00ff', theme.effectAlpha, (p) => p.radius);
    this._drawCircles(ctx, particles, '#eeeeff', theme.effectAlpha, (p) => p.life / 10);
    this._drawCircles(ctx, activePoints, '#ffffff', theme.effectAlpha, () => 12);

    this._drawSegments(ctx, guessedSegments, theme.guessed);
    this._drawSegments(ctx, matchedSegments, theme.matched);
    this._drawPolyline(ctx, activePoints, theme.active);

    for (const style of theme.revealed) {
      this._drawSegments(ctx, revealedSegments, style);
    }

    ctx.restore();
  }

  _drawCircles(ctx, items, color, alpha, getRadius) {
    if (items.length === 0) {
      return;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;

    for (const item of items) {
      const radius = getRadius(item);
      if (radius <= 0) {
        continue;
      }
      ctx.beginPath();
      ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawSegments(ctx, segments, { color, width, alpha, dash }) {
    if (segments.length === 0) {
      return;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.setLineDash(dash ?? []);

    ctx.beginPath();
    for (const { from, to } of segments) {
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
    }
    ctx.stroke();

    ctx.restore();
  }

  _drawPolyline(ctx, points, { color, width, alpha }) {
    if (points.length < 2) {
      return;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();

    ctx.restore();
  }
}
