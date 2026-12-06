import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ATTEMPT_STATUS,
  GAME_STATUS,
  GameState,
  pickRandomGlyph,
} from '../public/src/core/gameState.js';

const ADVANCE = { path: '0949', names: ['advance'] }; // edges: 09, 49

describe('GameState', () => {
  it('ignores paths with fewer than 2 points', () => {
    const game = new GameState({ question: ADVANCE });
    assert.deepEqual(game.submitPath([]), { type: 'ignored', reason: 'too_short' });
    assert.deepEqual(game.submitPath(['0']), { type: 'ignored', reason: 'too_short' });
    assert.equal(game.attempts.length, 0);
  });

  it('rejects unknown glyph paths without consuming attempts', () => {
    const game = new GameState({ question: ADVANCE });
    const res = game.submitPath(['0', '2']);
    assert.equal(res.type, 'invalid');
    assert.equal(game.attempts.length, 0);
    assert.deepEqual(game.guessedEdges, []);
  });

  it('evaluates attempt status per individual guess rather than cumulative matches', () => {
    const game = new GameState({ question: ADVANCE });

    // 1回目: "see" (09) -> 正解と 09 が一致するため partial
    const first = game.submitPath(['0', '9']);
    assert.equal(first.type, 'accepted');
    assert.equal(first.attemptNumber, 1);
    assert.equal(first.attemptStatus, ATTEMPT_STATUS.PARTIAL);
    assert.deepEqual(first.attemptMatchedEdges, ['09']);
    assert.deepEqual(game.matchedEdges, ['09']);

    // 2回目: "simple" (78) -> 累計では 09 が一致しているが、今回単体は一致0のため miss
    const second = game.submitPath(['7', '8']);
    assert.equal(second.type, 'accepted');
    assert.equal(second.attemptNumber, 2);
    assert.equal(second.attemptStatus, ATTEMPT_STATUS.MISS);
    assert.deepEqual(second.attemptMatchedEdges, []);
    // 累計の一致辺は維持される
    assert.deepEqual(game.matchedEdges, ['09']);
    assert.deepEqual(game.guessedEdges, ['09', '78']);
  });

  it('deduplicates guessedEdges and matchedEdges across repeated guesses', () => {
    const game = new GameState({ question: ADVANCE });

    game.submitPath(['0', '9']);
    game.submitPath(['9', '0']);

    assert.deepEqual(game.guessedEdges, ['09']);
    assert.deepEqual(game.matchedEdges, ['09']);
  });

  it('locks input after winning', () => {
    const game = new GameState({ question: ADVANCE });

    const win = game.submitPath(['0', '9', '4']);
    assert.equal(win.type, 'accepted');
    assert.equal(win.attemptStatus, ATTEMPT_STATUS.CORRECT);
    assert.equal(win.gameStatus, GAME_STATUS.WON);
    assert.equal(game.isFinished, true);
    assert.deepEqual(game.revealedAnswerEdges, []);

    const afterWin = game.submitPath(['7', '8']);
    assert.deepEqual(afterWin, { type: 'ignored', reason: 'game_over' });
    assert.equal(game.attempts.length, 1);
  });

  it('reveals answer and locks input after 6 failed attempts', () => {
    const game = new GameState({ question: ADVANCE });

    for (let i = 1; i <= 5; i += 1) {
      const res = game.submitPath(['7', '8']);
      assert.equal(res.type, 'accepted');
      assert.equal(res.attemptNumber, i);
      assert.equal(res.gameStatus, GAME_STATUS.PLAYING);
    }

    const sixth = game.submitPath(['7', '8']);
    assert.equal(sixth.type, 'accepted');
    assert.equal(sixth.attemptNumber, 6);
    assert.equal(sixth.gameStatus, GAME_STATUS.LOST);
    assert.equal(game.isFinished, true);
    assert.deepEqual(game.revealedAnswerEdges, ['09', '49']);

    const seventh = game.submitPath(['0', '9', '4']);
    assert.deepEqual(seventh, { type: 'ignored', reason: 'game_over' });
    assert.equal(game.attempts.length, 6);
  });

  it('resets state cleanly for replay and avoids repeating the same glyph', () => {
    const SEE = { path: '09', names: ['see'] };
    const game = new GameState({ question: ADVANCE, glyphs: [ADVANCE, SEE] });
    game.submitPath(['0', '9', '4']);
    assert.equal(game.isFinished, true);

    game.reset();
    assert.equal(game.status, GAME_STATUS.PLAYING);
    assert.equal(game.isFinished, false);
    assert.equal(game.attempts.length, 0);
    assert.deepEqual(game.guessedEdges, []);
    assert.deepEqual(game.matchedEdges, []);
    assert.deepEqual(game.revealedAnswerEdges, []);
    assert.equal(game.question.path, SEE.path);

    const picked = pickRandomGlyph([ADVANCE, SEE], () => 0, ADVANCE.path);
    assert.equal(picked.path, SEE.path);
  });
});
