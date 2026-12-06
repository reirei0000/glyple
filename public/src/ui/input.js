import { BOARD_SIZE, GLYPH_POINTS } from '../data/glyphs.js';
import { pointIdToCoord } from '../core/glyph.js';

const DEFAULT_HIT_RADIUS = 25;

export class PointerInputController {
  constructor({
    element,
    width = BOARD_SIZE,
    height = BOARD_SIZE,
    points = GLYPH_POINTS,
    hitRadius = DEFAULT_HIT_RADIUS,
    isEnabled = () => true,
    onStart = null,
    onMove = null,
    onParticle = null,
    onHitPoint = null,
    onComplete = null,
    onCancel = null,
  }) {
    this._element = element;
    this._width = width;
    this._height = height;
    this._points = points;
    this._hitRadius = hitRadius;
    this._isEnabled = isEnabled;
    this._onStart = onStart;
    this._onMove = onMove;
    this._onParticle = onParticle;
    this._onHitPoint = onHitPoint;
    this._onComplete = onComplete;
    this._onCancel = onCancel;

    this._activePointerId = null;
    this._passes = [];
    this._pointerPos = null;

    this._handlePointerDown = this._handlePointerDown.bind(this);
    this._handlePointerMove = this._handlePointerMove.bind(this);
    this._handlePointerUp = this._handlePointerUp.bind(this);
    this._handlePointerCancel = this._handlePointerCancel.bind(this);
  }

  get isDrawing() {
    return this._activePointerId !== null;
  }

  get passes() {
    return [...this._passes];
  }

  get pointerPos() {
    return this._pointerPos ? { ...this._pointerPos } : null;
  }

  attach() {
    this._element.addEventListener('pointerdown', this._handlePointerDown);
    this._element.addEventListener('pointermove', this._handlePointerMove);
    this._element.addEventListener('pointerup', this._handlePointerUp);
    this._element.addEventListener('pointercancel', this._handlePointerCancel);
  }

  detach() {
    this._element.removeEventListener('pointerdown', this._handlePointerDown);
    this._element.removeEventListener('pointermove', this._handlePointerMove);
    this._element.removeEventListener('pointerup', this._handlePointerUp);
    this._element.removeEventListener('pointercancel', this._handlePointerCancel);
  }

  _toBoardCoord(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return null;
    }
    return {
      x: ((event.clientX - rect.left) * this._width) / rect.width,
      y: ((event.clientY - rect.top) * this._height) / rect.height,
    };
  }

  _findHitPoint(x, y) {
    for (const pointId of Object.keys(this._points)) {
      const coord = pointIdToCoord(pointId, this._width, this._height, this._points);
      if (Math.hypot(x - coord.x, y - coord.y) < this._hitRadius) {
        return { pointId, coord };
      }
    }
    return null;
  }

  _recordPosition(event) {
    const pos = this._toBoardCoord(event);
    if (!pos) {
      return;
    }

    this._pointerPos = pos;
    this._onMove?.(pos.x, pos.y);
    this._onParticle?.(pos.x, pos.y);

    const hit = this._findHitPoint(pos.x, pos.y);
    if (!hit) {
      return;
    }

    if (
      this._passes.length > 0 &&
      this._passes[this._passes.length - 1] === hit.pointId
    ) {
      return;
    }

    this._passes.push(hit.pointId);
    this._onHitPoint?.(hit.pointId, hit.coord);
  }

  _handlePointerDown(event) {
    if (!this._isEnabled() || this._activePointerId !== null) {
      return;
    }
    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }

    this._activePointerId = event.pointerId;
    this._passes = [];

    try {
      this._element.setPointerCapture?.(event.pointerId);
    } catch {
      // キャプチャ非対応または不要な環境を許容する
    }

    this._onStart?.();
    this._recordPosition(event);
  }

  _handlePointerMove(event) {
    if (this._activePointerId !== event.pointerId) {
      return;
    }
    this._recordPosition(event);
  }

  _handlePointerUp(event) {
    if (this._activePointerId !== event.pointerId) {
      return;
    }

    const completedPasses = [...this._passes];
    this._resetPointer(event.pointerId);
    this._onComplete?.(completedPasses);
  }

  _handlePointerCancel(event) {
    if (this._activePointerId !== event.pointerId) {
      return;
    }

    this._resetPointer(event.pointerId);
    this._onCancel?.();
  }

  _resetPointer(pointerId) {
    this._activePointerId = null;
    this._passes = [];
    this._pointerPos = null;
    try {
      if (this._element.hasPointerCapture?.(pointerId)) {
        this._element.releasePointerCapture(pointerId);
      }
    } catch {
      // 解放済みの場合を無視する
    }
  }
}
