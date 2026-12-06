import { GLYPHS, MAX_ATTEMPTS } from '../data/glyphs.js';
import {
  findGlyphByPath,
  findMatchedEdges,
  normalizePath,
  parseEdges,
} from './glyph.js';

export const GAME_STATUS = Object.freeze({
  PLAYING: 'playing',
  WON: 'won',
  LOST: 'lost',
});

export const ATTEMPT_STATUS = Object.freeze({
  CORRECT: 'correct',
  PARTIAL: 'partial',
  MISS: 'miss',
});

export function pickRandomGlyph(
  glyphs = GLYPHS,
  random = Math.random,
  excludePath = null,
) {
  const candidates =
    excludePath && glyphs.length > 1
      ? glyphs.filter((glyph) => glyph.path !== excludePath)
      : glyphs;
  const index = Math.floor(random() * candidates.length);
  return candidates[index];
}

export class GameState {
  constructor({
    question = pickRandomGlyph(),
    glyphs = GLYPHS,
    maxAttempts = MAX_ATTEMPTS,
  } = {}) {
    this._glyphs = glyphs;
    this._maxAttempts = maxAttempts;
    this._question = question;
    this._attempts = [];
    this._status = GAME_STATUS.PLAYING;
    this._guessedEdges = new Set();
    this._matchedEdges = new Set();
  }

  get question() {
    return this._question;
  }

  get status() {
    return this._status;
  }

  get isFinished() {
    return this._status !== GAME_STATUS.PLAYING;
  }

  get attempts() {
    return [...this._attempts];
  }

  get guessedEdges() {
    return [...this._guessedEdges].sort();
  }

  get matchedEdges() {
    return [...this._matchedEdges].sort();
  }

  get maxAttempts() {
    return this._maxAttempts;
  }

  get revealedAnswerEdges() {
    return this._status === GAME_STATUS.LOST
      ? parseEdges(this._question.path)
      : [];
  }

  reset(nextQuestion = null) {
    this._question =
      nextQuestion ??
      pickRandomGlyph(this._glyphs, Math.random, this._question?.path ?? null);
    this._attempts = [];
    this._status = GAME_STATUS.PLAYING;
    this._guessedEdges.clear();
    this._matchedEdges.clear();
  }

  submitPath(pointIds) {
    if (this.isFinished) {
      return { type: 'ignored', reason: 'game_over' };
    }

    if (!Array.isArray(pointIds) || pointIds.length < 2) {
      return { type: 'ignored', reason: 'too_short' };
    }

    const normalizedPath = normalizePath(pointIds);
    const glyph = findGlyphByPath(normalizedPath, this._glyphs);
    if (!glyph) {
      return { type: 'invalid', normalizedPath };
    }

    const glyphEdges = parseEdges(glyph.path);
    for (const edge of glyphEdges) {
      this._guessedEdges.add(edge);
    }

    const attemptMatchedEdges = findMatchedEdges(this._question.path, glyphEdges);
    for (const edge of attemptMatchedEdges) {
      this._matchedEdges.add(edge);
    }

    let attemptStatus;
    if (glyph.path === this._question.path) {
      attemptStatus = ATTEMPT_STATUS.CORRECT;
      this._status = GAME_STATUS.WON;
    } else if (attemptMatchedEdges.length > 0) {
      attemptStatus = ATTEMPT_STATUS.PARTIAL;
    } else {
      attemptStatus = ATTEMPT_STATUS.MISS;
    }

    this._attempts.push({
      glyph,
      status: attemptStatus,
      matchedEdges: attemptMatchedEdges,
    });

    if (
      this._status === GAME_STATUS.PLAYING &&
      this._attempts.length >= this._maxAttempts
    ) {
      this._status = GAME_STATUS.LOST;
    }

    return {
      type: 'accepted',
      attemptNumber: this._attempts.length,
      glyph,
      attemptStatus,
      attemptMatchedEdges,
      gameStatus: this._status,
      question: this._question,
    };
  }
}
