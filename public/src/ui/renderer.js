import { BOARD_SIZE, GLYPH_POINTS } from '../data/glyphs.js';
import { pointIdToCoord } from '../core/glyph.js';
import { COLOR_MODES } from '../storage/settings.js';

const THEMES = Object.freeze({
  [COLOR_MODES.COLOR]: Object.freeze({
    guessed: Object.freeze({
      color: '#cab558',
      coreColor: '#f5e8a8',
      glowColor: 'rgba(202, 181, 88, 0.5)',
      width: 12,
      coreWidth: 3.5,
      glowBlur: 12,
      alpha: 0.85,
      dash: null,
    }),
    matched: Object.freeze({
      color: '#4cd97b',
      coreColor: '#e2ffec',
      glowColor: 'rgba(76, 217, 123, 0.75)',
      width: 13,
      coreWidth: 4,
      glowBlur: 16,
      alpha: 0.95,
      dash: null,
    }),
    active: Object.freeze({
      color: '#2ad4ff',
      coreColor: '#effcff',
      glowColor: 'rgba(42, 212, 255, 0.85)',
      width: 12,
      coreWidth: 4,
      glowBlur: 18,
      alpha: 0.95,
    }),
    revealed: Object.freeze([
      Object.freeze({
        color: '#ff881a',
        coreColor: '#ffe6c7',
        glowColor: 'rgba(255, 136, 26, 0.8)',
        width: 13,
        coreWidth: 4,
        glowBlur: 16,
        alpha: 0.95,
        dash: null,
      }),
    ]),
  }),
  [COLOR_MODES.MONO]: Object.freeze({
    guessed: Object.freeze({
      color: '#d4bc59',
      coreColor: null,
      glowColor: 'rgba(212, 188, 89, 0.45)',
      width: 14,
      coreWidth: 0,
      glowBlur: 10,
      alpha: 0.88,
      dash: [1, 20],
    }),
    matched: Object.freeze({
      color: '#4cd97b',
      coreColor: '#e2ffec',
      glowColor: 'rgba(76, 217, 123, 0.75)',
      width: 13,
      coreWidth: 4,
      glowBlur: 16,
      alpha: 1,
      dash: null,
    }),
    active: Object.freeze({
      color: '#5ce1ff',
      coreColor: '#ffffff',
      glowColor: 'rgba(92, 225, 255, 0.85)',
      width: 12,
      coreWidth: 4,
      glowBlur: 18,
      alpha: 1,
    }),
    revealed: Object.freeze([
      Object.freeze({
        color: '#ffffff',
        coreColor: null,
        glowColor: 'rgba(255, 255, 255, 0.55)',
        width: 16,
        coreWidth: 0,
        glowBlur: 10,
        alpha: 1,
        dash: null,
      }),
      Object.freeze({
        color: '#ff7e00',
        coreColor: null,
        glowColor: 'rgba(255, 126, 0, 0.65)',
        width: 11,
        coreWidth: 0,
        glowBlur: 8,
        alpha: 1,
        dash: null,
      }),
    ]),
  }),
});

export class CanvasRenderer {
  constructor({
    width = BOARD_SIZE,
    height = BOARD_SIZE,
    points = GLYPH_POINTS,
    onBackgroundLoad = null,
  } = {}) {
    this._width = width;
    this._height = height;
    this._points = points;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.style.touchAction = 'none';

    this._canvas = canvas;
    this._ctx = canvas.getContext('2d');

    if (onBackgroundLoad) {
      queueMicrotask(() => onBackgroundLoad());
    }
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
      trail = [],
      pointerPos = null,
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

    this._drawScannerBackground(ctx);
    this._drawNodes(ctx, activePoints);

    this._drawSegments(ctx, guessedSegments, theme.guessed);
    this._drawSegments(ctx, matchedSegments, theme.matched);

    for (const style of theme.revealed) {
      this._drawSegments(ctx, revealedSegments, style);
    }

    this._drawPointerGuide(ctx, activePoints, pointerPos);
    this._drawPolyline(ctx, activePoints, theme.active);
    this._drawActiveNodeCores(ctx, activePoints);

    this._drawShockwaves(ctx, hits);
    this._drawEnergyTrail(ctx, trail);
    this._drawSparks(ctx, particles);
    this._drawPointerFlare(ctx, pointerPos);

    ctx.restore();
  }

  _drawScannerBackground(ctx) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, this._width, this._height);
  }

  _drawNodes(ctx, activePoints) {
    const w = this._width;
    const h = this._height;

    ctx.save();
    for (const id of Object.keys(this._points)) {
      const { x, y } = pointIdToCoord(id, w, h, this._points);
      const isActive = activePoints.some(
        (pt) => Math.abs(pt.x - x) < 1 && Math.abs(pt.y - y) < 1,
      );

      // 外側グロー付きリング
      ctx.save();
      ctx.shadowColor = isActive
        ? 'rgba(56, 224, 255, 0.95)'
        : 'rgba(130, 180, 255, 0.55)';
      ctx.shadowBlur = isActive ? 16 : 8;
      ctx.fillStyle = '#040812';
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isActive ? '#7ceeff' : '#b7c9e6';
      ctx.lineWidth = isActive ? 3 : 2.2;
      ctx.stroke();
      ctx.restore();

      // 内側ドット
      ctx.fillStyle = isActive
        ? 'rgba(124, 238, 255, 0.7)'
        : 'rgba(160, 195, 235, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawActiveNodeCores(ctx, activePoints) {
    if (activePoints.length === 0) {
      return;
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const pt of activePoints) {
      ctx.shadowColor = 'rgba(42, 212, 255, 0.95)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#e8fcff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSegments(
    ctx,
    segments,
    { color, coreColor, glowColor, width, coreWidth, glowBlur, alpha, dash },
  ) {
    if (segments.length === 0) {
      return;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.setLineDash(dash ?? []);

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.shadowColor = glowColor ?? color;
    ctx.shadowBlur = glowBlur ?? 0;

    ctx.beginPath();
    for (const { from, to } of segments) {
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
    }
    ctx.stroke();

    if (coreColor && coreWidth > 0) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = coreWidth;
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawPointerGuide(ctx, activePoints, pointerPos) {
    if (!pointerPos || activePoints.length === 0) {
      return;
    }
    const last = activePoints[activePoints.length - 1];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(80, 224, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.setLineDash([8, 8]);
    ctx.shadowColor = 'rgba(56, 216, 255, 0.7)';
    ctx.shadowBlur = 8;

    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(pointerPos.x, pointerPos.y);
    ctx.stroke();
    ctx.restore();
  }

  _drawPolyline(
    ctx,
    points,
    { color, coreColor, glowColor, width, coreWidth, glowBlur, alpha },
  ) {
    if (points.length < 2) {
      return;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.shadowColor = glowColor ?? color;
    ctx.shadowBlur = glowBlur ?? 0;

    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();

    if (coreColor && coreWidth > 0) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = coreWidth;
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawShockwaves(ctx, hits) {
    if (hits.length === 0) {
      return;
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const hit of hits) {
      const maxRadius = hit.maxRadius ?? 56;
      const progress = Math.min(1, hit.radius / maxRadius);
      const fade = (1 - progress) * (1 - progress);
      if (fade <= 0 || hit.radius <= 0) {
        continue;
      }

      // 外側シアン衝撃波リング
      ctx.strokeStyle = `rgba(60, 225, 255, ${(fade * 0.9).toFixed(3)})`;
      ctx.lineWidth = 1.2 + (1 - progress) * 4.5;
      ctx.shadowColor = 'rgba(40, 210, 255, 0.9)';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(hit.x, hit.y, hit.radius, 0, Math.PI * 2);
      ctx.stroke();

      // 内側ホワイトセカンダリリング
      const innerR = hit.radius * 0.62;
      if (innerR > 2) {
        ctx.shadowBlur = 6;
        ctx.strokeStyle = `rgba(230, 252, 255, ${(fade * 0.7).toFixed(3)})`;
        ctx.lineWidth = 1 + (1 - progress) * 2;
        ctx.beginPath();
        ctx.arc(hit.x, hit.y, innerR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawEnergyTrail(ctx, trail) {
    if (trail.length < 2) {
      return;
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < trail.length; i += 1) {
      const prev = trail[i - 1];
      const curr = trail[i];
      const ratio = Math.max(0, Math.min(1, curr.life / (curr.maxLife || 1)));
      if (ratio <= 0) {
        continue;
      }

      // 大きなジャンプ（別ストローク等）は線で繋がない
      if (Math.hypot(curr.x - prev.x, curr.y - prev.y) > 140) {
        continue;
      }

      // 外側シアングロー
      ctx.strokeStyle = `rgba(28, 210, 255, ${(ratio * 0.45).toFixed(3)})`;
      ctx.lineWidth = 2 + ratio * 11;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();

      // 中心の鋭いホワイトコア
      ctx.strokeStyle = `rgba(228, 253, 255, ${(ratio * 0.92).toFixed(3)})`;
      ctx.lineWidth = 0.8 + ratio * 3.2;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSparks(ctx, particles) {
    if (particles.length === 0) {
      return;
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const p of particles) {
      const maxLife = p.maxLife ?? 24;
      const ratio = Math.max(0, Math.min(1, p.life / maxLife));
      if (ratio <= 0) {
        continue;
      }

      const radius = (p.size ?? 2.2) * (0.4 + ratio * 0.8);
      ctx.globalAlpha = ratio;
      ctx.fillStyle = p.color ?? '#9ef0ff';
      ctx.shadowColor = p.color ?? '#38d9ff';
      ctx.shadowBlur = 8;

      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();

      // 移動方向へ極細の光の尾を引く
      if (p.vx !== undefined && p.vy !== undefined) {
        ctx.strokeStyle = p.color ?? '#d8fbff';
        ctx.lineWidth = Math.max(0.8, radius * 0.65);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawPointerFlare(ctx, pointerPos) {
    if (!pointerPos) {
      return;
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (typeof ctx.createRadialGradient === 'function') {
      const grad = ctx.createRadialGradient(
        pointerPos.x,
        pointerPos.y,
        1,
        pointerPos.x,
        pointerPos.y,
        24,
      );
      grad.addColorStop(0, 'rgba(240, 254, 255, 0.95)');
      grad.addColorStop(0.35, 'rgba(42, 212, 255, 0.55)');
      grad.addColorStop(1, 'rgba(42, 212, 255, 0)');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = 'rgba(42, 212, 255, 0.5)';
    }
    ctx.beginPath();
    ctx.arc(pointerPos.x, pointerPos.y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
