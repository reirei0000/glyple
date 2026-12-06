import { GLYPHS, GLYPH_POINTS } from '../data/glyphs.js';

const DEFAULT_GLYPH_MAP = new Map(GLYPHS.map((glyph) => [glyph.path, glyph]));

/**
 * 2頂点からなる辺を辞書順の正規表現（2文字文字列）へ変換する。
 */
export function canonicalizeEdge(a, b) {
  return a <= b ? `${a}${b}` : `${b}${a}`;
}

/**
 * 通過した頂点ID配列を、重複排除・ソート済みの正規化パス文字列に変換する。
 */
export function normalizePath(pointIds) {
  if (!Array.isArray(pointIds) || pointIds.length < 2) {
    return '';
  }

  const edges = new Set();
  for (let i = 0; i < pointIds.length - 1; i += 1) {
    const from = pointIds[i];
    const to = pointIds[i + 1];
    if (from === to) {
      continue;
    }
    edges.add(canonicalizeEdge(from, to));
  }

  if (edges.size === 0) {
    return '';
  }

  return [...edges].sort().join('');
}

/**
 * 正規化パス文字列を正規化済み辺の配列に分解する（重複除去・ソート済み）。
 */
export function parseEdges(path) {
  if (typeof path !== 'string' || path.length < 2) {
    return [];
  }

  const edges = new Set();
  for (let i = 0; i + 1 < path.length; i += 2) {
    edges.add(canonicalizeEdge(path[i], path[i + 1]));
  }
  return [...edges].sort();
}

/**
 * 正規化パス文字列から対応するグリフを検索する。
 */
export function findGlyphByPath(normalizedPath, glyphs = GLYPHS) {
  if (!normalizedPath) {
    return null;
  }

  if (glyphs === GLYPHS) {
    return DEFAULT_GLYPH_MAP.get(normalizedPath) ?? null;
  }

  return glyphs.find((glyph) => glyph.path === normalizedPath) ?? null;
}

/**
 * targetPath と候補辺集合（パス文字列または辺の反復可能オブジェクト）の共通辺を返す。
 */
export function findMatchedEdges(targetPath, candidate) {
  const targetEdges = new Set(parseEdges(targetPath));
  const candidateEdges =
    typeof candidate === 'string'
      ? parseEdges(candidate)
      : [...candidate].map((edge) => canonicalizeEdge(edge[0], edge[1]));

  const matched = new Set();
  for (const edge of candidateEdges) {
    if (targetEdges.has(edge)) {
      matched.add(edge);
    }
  }
  return [...matched].sort();
}

/**
 * 頂点IDをキャンバス座標へ変換する。
 */
export function pointIdToCoord(pointId, width, height, points = GLYPH_POINTS) {
  const pt = points[pointId];
  return {
    x: pt[0] * width,
    y: pt[1] * height,
  };
}

/**
 * 辺の反復可能オブジェクトを線分座標の配列へ変換する。
 */
export function edgesToSegments(edges, width, height, points = GLYPH_POINTS) {
  const segments = [];
  for (const edge of edges) {
    segments.push({
      from: pointIdToCoord(edge[0], width, height, points),
      to: pointIdToCoord(edge[1], width, height, points),
    });
  }
  return segments;
}
