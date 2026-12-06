import { BOARD_SIZE, GLYPH_POINTS } from '../data/glyphs.js';
import { pointIdToCoord } from '../core/glyph.js';
import { COLOR_MODES } from '../storage/settings.js';

const THEMES = Object.freeze({
  [COLOR_MODES.COLOR]: Object.freeze({
    guessed: Object.freeze({
      color: '#cab558',
      coreColor: null,
      glowColor: 'rgba(202, 181, 88, 0.25)',
      width: 12,
      coreWidth: 0,
      glowBlur: 4,
      alpha: 0.85,
      dash: null,
    }),
    matched: Object.freeze({
      color: '#52c97a',
      coreColor: '#dcf7e5',
      glowColor: 'rgba(82, 201, 122, 0.35)',
      width: 12,
      coreWidth: 3,
      glowBlur: 6,
      alpha: 0.95,
      dash: null,
    }),
    active: Object.freeze({
      color: '#49c5b6',
      coreColor: '#f4fffe',
      glowColor: 'rgba(89, 251, 234, 0.45)',
      width: 11,
      coreWidth: 3.5,
      glowBlur: 6,
      alpha: 0.95,
    }),
    revealed: Object.freeze([
      Object.freeze({
        color: '#f08020',
        coreColor: '#ffe4c7',
        glowColor: 'rgba(240, 128, 32, 0.35)',
        width: 12,
        coreWidth: 3,
        glowBlur: 6,
        alpha: 0.95,
        dash: null,
      }),
    ]),
  }),
  [COLOR_MODES.MONO]: Object.freeze({
    guessed: Object.freeze({
      color: '#cab558',
      coreColor: null,
      glowColor: 'rgba(202, 181, 88, 0.2)',
      width: 13,
      coreWidth: 0,
      glowBlur: 3,
      alpha: 0.9,
      dash: [1, 20],
    }),
    matched: Object.freeze({
      color: '#52c97a',
      coreColor: '#dcf7e5',
      glowColor: 'rgba(82, 201, 122, 0.35)',
      width: 12,
      coreWidth: 3,
      glowBlur: 6,
      alpha: 1,
      dash: null,
    }),
    active: Object.freeze({
      color: '#59fbea',
      coreColor: '#ffffff',
      glowColor: 'rgba(89, 251, 234, 0.45)',
      width: 11,
      coreWidth: 3.5,
      glowBlur: 6,
      alpha: 1,
    }),
    revealed: Object.freeze([
      Object.freeze({
        color: '#ffffff',
        coreColor: null,
        glowColor: 'rgba(255, 255, 255, 0.25)',
        width: 15,
        coreWidth: 0,
        glowBlur: 3,
        alpha: 1,
        dash: null,
      }),
      Object.freeze({
        color: '#f08020',
        coreColor: null,
        glowColor: 'rgba(240, 128, 32, 0.3)',
        width: 10,
        coreWidth: 0,
        glowBlur: 3,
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

      // シャープなスキャナーノードリング
      ctx.save();
      ctx.shadowColor = isActive
        ? 'rgba(89, 251, 234, 0.6)'
        : 'rgba(200, 218, 216, 0.25)';
      ctx.shadowBlur = isActive ? 6 : 3;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isActive ? '#59fbea' : '#c8d6d5';
      ctx.lineWidth = isActive ? 2.8 : 2;
      ctx.stroke();
      ctx.restore();

      // 内側ドット
      ctx.fillStyle = isActive
        ? 'rgba(89, 251, 234, 0.75)'
        : 'rgba(200, 214, 213, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawActiveNodeCores(ctx, activePoints) {
    if (activePoints.length === 0) {
      return;
    }

    ctx.save();
    for (const pt of activePoints) {
      ctx.shadowColor = 'rgba(89, 251, 234, 0.55)';
      ctx.shadowBlur = 5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6.5, 0, Math.PI * 2);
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
    ctx.strokeStyle = 'rgba(89, 251, 234, 0.5)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.setLineDash([10, 10]);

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

      // 外側ティールリング（指の外周までしっかり広がるサイズ）
      ctx.strokeStyle = `rgba(89, 251, 234, ${(fade * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2 + (1 - progress) * 6;
      ctx.shadowColor = 'rgba(89, 251, 234, 0.45)';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(hit.x, hit.y, hit.radius, 0, Math.PI * 2);
      ctx.stroke();

      // 内側ホワイトリング
      const innerR = hit.radius * 0.65;
      if (innerR > 4) {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(fade * 0.7).toFixed(3)})`;
        ctx.lineWidth = 1.5 + (1 - progress) * 3;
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
      if (Math.hypot(curr.x - prev.x, curr.y - prev.y) > 160) {
        continue;
      }

      // 外側ティールトレイル（約3倍スケール）
      ctx.strokeStyle = `rgba(73, 197, 182, ${(ratio * 0.42).toFixed(3)})`;
      ctx.lineWidth = 4 + ratio * 22;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.stroke();

      // 中心のシャープな白芯
      ctx.strokeStyle = `rgba(244, 255, 254, ${(ratio * 0.9).toFixed(3)})`;
      ctx.lineWidth = 2 + ratio * 6.5;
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

      const radius = (p.size ?? 4.2) * (0.45 + ratio * 0.65);
      ctx.globalAlpha = ratio * 0.9;
      ctx.fillStyle = p.color ?? '#b8f8f0';
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();

      // 移動方向へ尾を引く
      if (p.vx !== undefined && p.vy !== undefined) {
        ctx.strokeStyle = p.color ?? '#ffffff';
        ctx.lineWidth = Math.max(1.4, radius * 0.55);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 2.6, p.y - p.vy * 2.6);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawPointerFlare(ctx, pointerPos) {
    if (!pointerPos) {
      return;
    }

    const flareRadius = 44;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (typeof ctx.createRadialGradient === 'function') {
      const grad = ctx.createRadialGradient(
        pointerPos.x,
        pointerPos.y,
        2,
        pointerPos.x,
        pointerPos.y,
        flareRadius,
      );
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      grad.addColorStop(0.42, 'rgba(89, 251, 234, 0.42)');
      grad.addColorStop(1, 'rgba(89, 251, 234, 0)');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = 'rgba(89, 251, 234, 0.4)';
    }
    ctx.beginPath();
    ctx.arc(pointerPos.x, pointerPos.y, flareRadius, 0, Math.PI * 2);
    ctx.fill();

    // 指の外周で位置がわかる細いリング
    ctx.strokeStyle = 'rgba(89, 251, 234, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pointerPos.x, pointerPos.y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
