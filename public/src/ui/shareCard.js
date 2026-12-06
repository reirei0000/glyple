import { BOARD_SIZE } from '../data/glyphs.js';
import { edgesToSegments } from '../core/glyph.js';
import { GAME_STATUS } from '../core/gameState.js';
import { formatScore } from '../core/shareText.js';
import { BADGE_STATUS, drawBadgeToContext } from './badge.js';

export const CARD_WIDTH = 600;
export const CARD_HEIGHT = 760;

export function buildShareFilename(question) {
  const rawName = question?.names?.[0] ?? 'result';
  const safeName = rawName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  return `glyple-${safeName || 'result'}.png`;
}

export function renderShareCardCanvas({
  gameState,
  colorMode,
  boardRenderer,
  doc = document,
}) {
  const canvas = doc.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');

  // カード背景と外枠（Ingress スキャナー調）
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  ctx.strokeStyle = '#275754';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, CARD_WIDTH - 24, CARD_HEIGHT - 24);

  // ヘッダ（タイトル & スコア）
  const isWon = gameState.status === GAME_STATUS.WON;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 36px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Glyple', 44, 64);

  ctx.fillStyle = isWon ? '#52c97a' : '#f08020';
  ctx.font = '700 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(formatScore(gameState).replace('/', ' / '), CARD_WIDTH - 44, 64);

  // ヘッダ下の区切り線
  ctx.strokeStyle = '#275754';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, 82);
  ctx.lineTo(CARD_WIDTH - 40, 82);
  ctx.stroke();

  // 回答バッジ列（6スロット・ベクター描画）
  const slotCount = gameState.maxAttempts;
  const iconSize = 48;
  const iconGap = 8;
  const totalIconsWidth = slotCount * iconSize + (slotCount - 1) * iconGap;
  const startX = (CARD_WIDTH - totalIconsWidth) / 2;
  const iconsY = 94;
  const attempts = gameState.attempts;

  for (let i = 0; i < slotCount; i += 1) {
    const statusKey = attempts[i]?.status ?? BADGE_STATUS.EMPTY;
    const x = startX + i * (iconSize + iconGap);
    drawBadgeToContext(ctx, statusKey, x, iconsY, iconSize);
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
  const canvas = renderShareCardCanvas({
    gameState,
    colorMode,
    boardRenderer,
  });
  const blob = await canvasToPngBlob(canvas);
  const filename = buildShareFilename(gameState.question);
  const file =
    typeof File === 'function'
      ? new File([blob], filename, { type: 'image/png' })
      : null;

  return { blob, file, filename };
}
