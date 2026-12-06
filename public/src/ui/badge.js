import { ATTEMPT_STATUS } from '../core/gameState.js';

export const BADGE_STATUS = Object.freeze({
  EMPTY: 'empty',
  CORRECT: ATTEMPT_STATUS.CORRECT,
  PARTIAL: ATTEMPT_STATUS.PARTIAL,
  MISS: ATTEMPT_STATUS.MISS,
});

const SYMBOL_COLOR = '#070b12';

const BADGE_PALETTES = Object.freeze({
  [BADGE_STATUS.EMPTY]: Object.freeze({
    fill: 'rgba(10, 18, 30, 0.7)',
    stroke: '#7e93b8',
    glow: 'rgba(126, 147, 184, 0.4)',
    symbol: null,
  }),
  [BADGE_STATUS.CORRECT]: Object.freeze({
    fill: '#56d4e0',
    stroke: '#9ef4fc',
    glow: 'rgba(86, 212, 224, 0.75)',
    symbol: 'check',
  }),
  [BADGE_STATUS.PARTIAL]: Object.freeze({
    fill: '#ebd060',
    stroke: '#faea9e',
    glow: 'rgba(235, 208, 96, 0.7)',
    symbol: 'minus',
  }),
  [BADGE_STATUS.MISS]: Object.freeze({
    fill: '#e6809c',
    stroke: '#f7b2c5',
    glow: 'rgba(230, 128, 156, 0.65)',
    symbol: 'cross',
  }),
});

/**
 * 中心 (cx, cy)、外接半径 radius の縦向き正六角形の頂点座標配列を返す。
 */
export function getHexVertices(cx, cy, radius) {
  const vertices = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = ((60 * i - 90) * Math.PI) / 180;
    vertices.push({
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    });
  }
  return vertices;
}

function getBadgePalette(status) {
  return BADGE_PALETTES[status] ?? BADGE_PALETTES[BADGE_STATUS.EMPTY];
}

/**
 * 回答バッジ用のインライン SVG マークアップを返す（viewBox: 0 0 100 100）。
 */
export function buildBadgeSvg(status = BADGE_STATUS.EMPTY) {
  const palette = getBadgePalette(status);
  const points = getHexVertices(50, 50, 41)
    .map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)}`)
    .join(' ');

  let symbolMarkup = '';
  if (palette.symbol === 'check') {
    symbolMarkup =
      `<path d="M30,52 L44,66 L71,35" fill="none" stroke="${SYMBOL_COLOR}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" />`;
  } else if (palette.symbol === 'minus') {
    symbolMarkup =
      `<line x1="32" y1="50" x2="68" y2="50" stroke="${SYMBOL_COLOR}" stroke-width="11" stroke-linecap="round" />`;
  } else if (palette.symbol === 'cross') {
    symbolMarkup =
      `<path d="M35,35 L65,65 M65,35 L35,65" fill="none" stroke="${SYMBOL_COLOR}" stroke-width="11" stroke-linecap="round" />`;
  }

  const strokeWidth = palette.symbol ? 4 : 5;
  return [
    `<svg viewBox="0 0 100 100" class="answer-svg" data-status="${status}" aria-hidden="true">`,
    `<polygon points="${points}" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round" />`,
    symbolMarkup,
    '</svg>',
  ].join('');
}

/**
 * Canvas 2D コンテキスト上の (x, y, size, size) 矩形内に回答バッジを描画する。
 */
export function drawBadgeToContext(ctx, status, x, y, size) {
  const palette = getBadgePalette(status);
  const scale = size / 100;
  const cx = x + size / 2;
  const cy = y + size / 2;
  const vertices = getHexVertices(cx, cy, 41 * scale);

  ctx.save();
  ctx.shadowColor = palette.glow;
  ctx.shadowBlur = 10 * scale;
  ctx.fillStyle = palette.fill;
  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = (palette.symbol ? 4 : 5) * scale;
  ctx.lineJoin = 'round';

  ctx.beginPath();
  vertices.forEach((v, idx) => {
    if (idx === 0) {
      ctx.moveTo(v.x, v.y);
    } else {
      ctx.lineTo(v.x, v.y);
    }
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = SYMBOL_COLOR;
  ctx.fillStyle = SYMBOL_COLOR;

  if (palette.symbol === 'check') {
    ctx.lineWidth = 11 * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 30 * scale, y + 52 * scale);
    ctx.lineTo(x + 44 * scale, y + 66 * scale);
    ctx.lineTo(x + 71 * scale, y + 35 * scale);
    ctx.stroke();
  } else if (palette.symbol === 'minus') {
    ctx.lineWidth = 11 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 32 * scale, y + 50 * scale);
    ctx.lineTo(x + 68 * scale, y + 50 * scale);
    ctx.stroke();
  } else if (palette.symbol === 'cross') {
    ctx.lineWidth = 11 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 35 * scale, y + 35 * scale);
    ctx.lineTo(x + 65 * scale, y + 65 * scale);
    ctx.moveTo(x + 65 * scale, y + 35 * scale);
    ctx.lineTo(x + 35 * scale, y + 65 * scale);
    ctx.stroke();
  }

  ctx.restore();
}
