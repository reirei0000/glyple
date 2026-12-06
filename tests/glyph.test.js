import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { GLYPHS, GLYPH_POINTS } from '../public/src/data/glyphs.js';
import {
  canonicalizeEdge,
  edgesToSegments,
  findGlyphByPath,
  findMatchedEdges,
  normalizePath,
  parseEdges,
} from '../public/src/core/glyph.js';

describe('GLYPHS dataset integrity', () => {
  it('contains 143 unique, properly normalized glyphs using valid point IDs', () => {
    assert.equal(GLYPHS.length, 143);

    const seenPaths = new Set();
    const validPointIds = new Set(Object.keys(GLYPH_POINTS));

    for (const glyph of GLYPHS) {
      assert.equal(glyph.path.length % 2, 0, `Even length expected: ${glyph.path}`);
      assert.ok(glyph.path.length >= 2, `Non-empty path expected: ${glyph.path}`);
      assert.ok(glyph.names.length >= 1, `Names required: ${glyph.path}`);
      assert.ok(!seenPaths.has(glyph.path), `Duplicate path: ${glyph.path}`);
      seenPaths.add(glyph.path);

      for (const ch of glyph.path) {
        assert.ok(validPointIds.has(ch), `Invalid point ID '${ch}' in ${glyph.path}`);
      }

      assert.equal(parseEdges(glyph.path).join(''), glyph.path);
    }
  });
});

describe('glyph core functions', () => {
  it('canonicalizeEdge sorts endpoints lexicographically', () => {
    assert.equal(canonicalizeEdge('0', '9'), '09');
    assert.equal(canonicalizeEdge('9', '0'), '09');
    assert.equal(canonicalizeEdge('a', '6'), '6a');
  });

  it('normalizePath deduplicates and sorts traversed edges regardless of direction', () => {
    assert.equal(normalizePath(['0', '9', '4']), '0949');
    assert.equal(normalizePath(['4', '9', '0']), '0949');
    assert.equal(normalizePath(['0', '9', '0', '9', '4']), '0949');
    assert.equal(normalizePath(['0']), '');
    assert.equal(normalizePath([]), '');
    assert.equal(normalizePath(['0', '0']), '');
  });

  it('findGlyphByPath resolves existing glyphs and returns null for unknown paths', () => {
    const advance = findGlyphByPath('0949');
    assert.deepEqual(advance, { path: '0949', names: ['advance'] });
    assert.deepEqual(findGlyphByPath('1216274548596a7a8a9a'), {
      path: '1216274548596a7a8a9a',
      names: ['refresh'],
    });
    assert.deepEqual(findGlyphByPath('060937387a9a'), {
      path: '060937387a9a',
      names: ['speed'],
    });
    assert.equal(findGlyphByPath('0123'), null);
    assert.equal(findGlyphByPath(''), null);
  });

  it('findMatchedEdges computes unique sorted intersection of edges', () => {
    assert.deepEqual(findMatchedEdges('0949', '09'), ['09']);
    assert.deepEqual(findMatchedEdges('0949', ['90', '90', '89']), ['09']);
    assert.deepEqual(findMatchedEdges('0949', '1223'), []);
  });

  it('edgesToSegments converts edges into board coordinates', () => {
    const segments = edgesToSegments(['0a'], 500, 500);
    assert.deepEqual(segments, [
      {
        from: { x: 250, y: 34 },
        to: { x: 250, y: 250 },
      },
    ]);
  });
});
