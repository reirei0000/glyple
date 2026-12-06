import { buildShareText, buildXIntentUrl } from '../core/shareText.js';
import { createShareCardAsset } from './shareCard.js';

async function copyImageBlobToClipboard(blob) {
  if (
    typeof ClipboardItem === 'undefined' ||
    !navigator.clipboard?.write
  ) {
    return false;
  }

  try {
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob }),
    ]);
    return true;
  } catch {
    return false;
  }
}

async function copyTextToClipboard(text, doc = document) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // フォールバックへ進む
    }
  }

  const textarea = doc.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  doc.body.appendChild(textarea);

  try {
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return Boolean(doc.execCommand?.('copy'));
  } catch {
    return false;
  } finally {
    doc.body.removeChild(textarea);
  }
}

function downloadBlob(blob, filename, doc = document) {
  const url = URL.createObjectURL(blob);
  const link = doc.createElement('a');
  link.href = url;
  link.download = filename;
  doc.body.appendChild(link);
  link.click();
  doc.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function canShareFile(file) {
  if (!file || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export class ShareModal {
  constructor({ doc = document, onReplay = null } = {}) {
    this._doc = doc;
    this._onReplay = onReplay;

    this._modalEl = doc.getElementById('share-modal');
    this._backdropEl = doc.getElementById('share-backdrop');
    this._closeBtn = doc.getElementById('share-close-btn');
    this._previewImg = doc.getElementById('share-preview');
    this._statusEl = doc.getElementById('share-status');
    this._primaryBtn = doc.getElementById('share-primary-btn');
    this._downloadBtn = doc.getElementById('share-download-btn');
    this._copyTextBtn = doc.getElementById('share-copy-text-btn');
    this._replayBtn = doc.getElementById('share-replay-btn');

    this._currentAsset = null;
    this._currentText = '';
    this._previewUrl = null;
    this._supportsFileShare = false;

    this._bindEvents();
  }

  _bindEvents() {
    this._closeBtn?.addEventListener('click', () => this.close());
    this._backdropEl?.addEventListener('click', () => this.close());
    this._doc.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });

    this._primaryBtn?.addEventListener('click', () => this._handlePrimaryShare());
    this._downloadBtn?.addEventListener('click', () => this._handleDownload());
    this._copyTextBtn?.addEventListener('click', () => this._handleCopyText());
    this._replayBtn?.addEventListener('click', () => {
      this.close();
      this._onReplay?.();
    });
  }

  get isOpen() {
    return Boolean(this._modalEl && !this._modalEl.hidden);
  }

  async open({ gameState, colorMode, boardRenderer }) {
    if (!this._modalEl) {
      return;
    }

    this._setStatus('');
    this._currentText = buildShareText(gameState);

    try {
      const asset = await createShareCardAsset({
        gameState,
        colorMode,
        boardRenderer,
      });
      this._replaceAsset(asset);
      this._supportsFileShare = canShareFile(asset.file);
      if (this._primaryBtn) {
        this._primaryBtn.textContent = this._supportsFileShare
          ? '📤 X / アプリで画像シェア'
          : '𝕏 画像をコピーして X でポスト';
      }
    } catch {
      this._setStatus('リザルト画像の生成に失敗しました');
    }

    this._modalEl.hidden = false;
  }

  close() {
    if (!this._modalEl) {
      return;
    }
    this._modalEl.hidden = true;
    this._setStatus('');
  }

  _replaceAsset(asset) {
    if (this._previewUrl) {
      URL.revokeObjectURL(this._previewUrl);
      this._previewUrl = null;
    }
    this._currentAsset = asset;
    this._previewUrl = URL.createObjectURL(asset.blob);
    if (this._previewImg) {
      this._previewImg.src = this._previewUrl;
    }
  }

  _setStatus(message) {
    if (this._statusEl) {
      this._statusEl.textContent = message;
    }
  }

  async _handlePrimaryShare() {
    if (!this._currentAsset) {
      return;
    }

    if (this._supportsFileShare && this._currentAsset.file) {
      try {
        await navigator.share({
          files: [this._currentAsset.file],
          text: this._currentText,
        });
        this._setStatus('シェアを開きました');
        return;
      } catch (err) {
        if (err?.name === 'AbortError') {
          return;
        }
      }
    }

    const copied = await copyImageBlobToClipboard(this._currentAsset.blob);
    if (copied) {
      this._setStatus(
        '画像をコピーしました。X の投稿画面で貼り付け（Ctrl+V / Cmd+V）してください',
      );
    } else {
      downloadBlob(
        this._currentAsset.blob,
        this._currentAsset.filename,
        this._doc,
      );
      this._setStatus(
        '画像を保存しました。X の投稿画面に画像を添付してポストしてください',
      );
    }

    window.open(
      buildXIntentUrl(this._currentText),
      '_blank',
      'noopener,noreferrer',
    );
  }

  _handleDownload() {
    if (!this._currentAsset) {
      return;
    }
    downloadBlob(
      this._currentAsset.blob,
      this._currentAsset.filename,
      this._doc,
    );
    this._setStatus('画像を保存しました');
  }

  async _handleCopyText() {
    if (!this._currentText) {
      return;
    }
    const ok = await copyTextToClipboard(this._currentText, this._doc);
    this._setStatus(
      ok ? 'テキストをコピーしました' : 'コピーに失敗しました',
    );
  }
}
