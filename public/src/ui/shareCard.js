import { BOARD_SIZE } from '../data/glyphs.js';
import { edgesToSegments } from '../core/glyph.js';
import { ATTEMPT_STATUS, GAME_STATUS } from '../core/gameState.js';
import { formatScore } from '../core/shareText.js';

export const CARD_WIDTH = 600;
export const CARD_HEIGHT = 760;

const ICON_SOURCES = Object.freeze({
  empty: './resources/answer.png',
  [ATTEMPT_STATUS.CORRECT]: './resources/bg_atari_mono.png',
  [ATTEMPT_STATUS.PARTIAL]: './resources/bg_succ_mono.png',
  [ATTEMPT_STATUS.MISS]: './resources/bg_fail_mono.png',
});

const FALLBACK_ICON_COLORS = Object.freeze({
  empty: '#333b4d',
  [ATTEMPT_STATUS.CORRECT]: '#4ea8de',
  [ATTEMPT_STATUS.PARTIAL]: '#cab558',
  [ATTEMPT_STATUS.MISS]: '#c94c4c',
});

const imageCache = new Map();

function loadImage(src) {
  if (imageCache.has(src)) {
    return imageCache.get(src);
  }

  const promise = new Promise((resolve) => {
    const img = new Image();
    img.addEventListener('load', () => resolve(img), { once: true });
    img.addEventListener('error', () => resolve(null), { once: true });
    img.src = src;
  });

  imageCache.set(src, promise);
  return promise;
}

async function loadIconImages() {
  const entries = await Promise.all(
    Object.entries(ICON_SOURCES).map(async ([key, src]) => [key, await loadImage(src)]),
  );
  return Object.fromEntries(entries);
}

function drawRoundedRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function buildShareFilename(question) {
  const rawName = question?.names?.[0] ?? 'result';
  const safeName = rawName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  return `glyple-${safeName || 'result'}.png`;
}

export function renderShareCardCanvas({
  gameState,
  colorMode,
  boardRenderer,
  iconImages = {},
  doc = document,
}) {
  const canvas = doc.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');

  // カード背景と外枠
  ctx.fillStyle = '#0b0d12';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  drawRoundedRect(ctx, 12, 12, CARD_WIDTH - 24, CARD_HEIGHT - 24, 20);
  ctx.fillStyle = '#000000';
  ctx.fill();
  ctx.strokeStyle = '#2a3140';
  ctx.lineWidth = 2;
  ctx.stroke();

  // ヘッダ（タイトル & スコア）
  const isWon = gameState.status === GAME_STATUS.WON;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 38px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Glyple', 48, 66);

  ctx.fillStyle = isWon ? '#6aac64' : '#fd7e00';
  ctx.font = '700 36px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(formatScore(gameState).replace('/', ' / '), CARD_WIDTH - 48, 66);

  // ヘッダ下の区切り線
  ctx.strokeStyle = '#242b38';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, 82);
  ctx.lineTo(CARD_WIDTH - 40, 82);
  ctx.stroke();

  // 回答アイコン列（6スロット）
  const slotCount = gameState.maxAttempts;
  const iconSize = 48;
  const iconGap = 8;
  const totalIconsWidth = slotCount * iconSize + (slotCount - 1) * iconGap;
  const startX = (CARD_WIDTH - totalIconsWidth) / 2;
  const iconsY = 94;
  const attempts = gameState.attempts;

  for (let i = 0; i < slotCount; i += 1) {
    const statusKey = attempts[i]?.status ?? 'empty';
    const x = startX + i * (iconSize + iconGap);
    const img = iconImages[statusKey];
    if (img) {
      ctx.drawImage(img, x, iconsY, iconSize, iconSize);
    } else {
      ctx.fillStyle = FALLBACK_ICON_COLORS[statusKey] ?? '#333b4d';
      ctx.beginPath();
      ctx.arc(x + iconSize / 2, iconsY + iconSize / 2, iconSize / 2 - 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 最終盤面（500 x 500、エフェクトなしのクリーン描画）
  const boardX = (CARD_WIDTH - BOARD_SIZE) / 2;
  const boardY = 156;
  boardRenderer.renderToContext(
    ctx,
    {
      colorMode,
      hits: [],
      particles: [],
      activePoints: [],
      guessedSegments: edgesToSegments(gameState.guessedEdges, BOARD_SIZE, BOARD_SIZE),
      matchedSegments: edgesToSegments(gameState.matchedEdges, BOARD_SIZE, BOARD_SIZE),
      revealedSegments: edgesToSegments(
        gameState.revealedAnswerEdges,
        BOARD_SIZE,
        BOARD_SIZE,
      ),
    },
    boardX,
    boardY,
  );

  ctx.strokeStyle = '#1f2633';
  ctx.lineWidth = 1;
  ctx.strokeRect(boardX, boardY, BOARD_SIZE, BOARD_SIZE);

  // 正解グリフ名
  const answerText = `ANSWER: ${gameState.question.names.join(' / ')}`;
  ctx.fillStyle = isWon ? '#ffffff' : '#fd7e00';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(answerText, CARD_WIDTH / 2, 698, CARD_WIDTH - 64);

  // フッター
  ctx.fillStyle = '#8a94a6';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('#Glyple', CARD_WIDTH / 2, 732);

  return canvas;
}

export function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to export share card PNG'));
      }
    }, 'image/png');
  });
}

export async function createShareCardAsset({
  gameState,
  colorMode,
  boardRenderer,
}) {
  const iconImages = await loadIconImages();
  const canvas = renderShareCardCanvas({
    gameState,
    colorMode,
    boardRenderer,
    iconImages,
  });
  const blob = await canvasToPngBlob(canvas);
  const filename = buildShareFilename(gameState.question);
  const file =
    typeof File === 'function'
      ? new File([blob], filename, { type: 'image/png' })
      : null;

  return { blob, file, filename };
}
