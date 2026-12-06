import { ATTEMPT_STATUS, GAME_STATUS } from './gameState.js';

export const DEFAULT_SHARE_URL = 'https://reirei0000.github.io/glyple/public/';

export const ATTEMPT_EMOJI = Object.freeze({
  [ATTEMPT_STATUS.CORRECT]: '🟦',
  [ATTEMPT_STATUS.PARTIAL]: '🟨',
  [ATTEMPT_STATUS.MISS]: '🟥',
});

export function formatScore(gameState) {
  const numerator =
    gameState.status === GAME_STATUS.WON
      ? String(gameState.attempts.length)
      : 'X';
  return `${numerator}/${gameState.maxAttempts}`;
}

export function buildAttemptEmojiLine(attempts) {
  return attempts
    .map((attempt) => ATTEMPT_EMOJI[attempt.status] ?? '⬜')
    .join('');
}

export function buildShareText(
  gameState,
  { url = DEFAULT_SHARE_URL } = {},
) {
  const score = formatScore(gameState);
  const emojis = buildAttemptEmojiLine(gameState.attempts);
  const lines = [`Glyple ${score}`];

  if (emojis) {
    lines.push(emojis);
  }
  lines.push('#Glyple');
  if (url) {
    lines.push(url);
  }

  return lines.join('\n');
}

export function buildXIntentUrl(text) {
  const params = new URLSearchParams({ text });
  return `https://x.com/intent/tweet?${params.toString()}`;
}
