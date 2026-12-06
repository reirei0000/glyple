import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { GameState } from '../public/src/core/gameState.js';
import {
  DEFAULT_SHARE_URL,
  buildShareText,
  buildXIntentUrl,
  formatScore,
} from '../public/src/core/shareText.js';

const ADVANCE = { path: '0949', names: ['advance'] };

describe('shareText', () => {
  it('formats winning share text with score, emojis, hashtag, and URL without spoilers', () => {
    const game = new GameState({ question: ADVANCE });
    game.submitPath(['7', '8']); // miss: simple
    game.submitPath(['0', '9']); // partial: see
    game.submitPath(['0', '9', '4']); // correct: advance

    assert.equal(formatScore(game), '3/6');
    const text = buildShareText(game);
    assert.equal(
      text,
      `Glyple 3/6\n🟥🟨🟦\n#Glyple\n${DEFAULT_SHARE_URL}`,
    );
    assert.equal(text.includes('advance'), false);
    assert.equal(text.includes('simple'), false);
    assert.equal(text.includes('see'), false);
  });

  it('formats losing share text with X/6', () => {
    const game = new GameState({ question: ADVANCE });
    for (let i = 0; i < 6; i += 1) {
      game.submitPath(['7', '8']);
    }

    assert.equal(formatScore(game), 'X/6');
    assert.equal(
      buildShareText(game),
      `Glyple X/6\n🟥🟥🟥🟥🟥🟥\n#Glyple\n${DEFAULT_SHARE_URL}`,
    );
  });

  it('builds a valid X Web Intent URL encoding the share text', () => {
    const text = 'Glyple 2/6\n🟨🟦\n#Glyple\nhttps://example.com/';
    const intentUrl = buildXIntentUrl(text);
    const parsed = new URL(intentUrl);

    assert.equal(parsed.origin, 'https://x.com');
    assert.equal(parsed.pathname, '/intent/tweet');
    assert.equal(parsed.searchParams.get('text'), text);
  });
});
