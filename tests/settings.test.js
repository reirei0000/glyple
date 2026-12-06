import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  COLOR_MODES,
  hasSeenHowToPlay,
  loadColorMode,
  markHowToPlaySeen,
  saveColorMode,
  toggleColorMode,
} from '../public/src/storage/settings.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

describe('settings storage', () => {
  it('defaults to color mode when storage and cookie are empty', () => {
    const storage = createMemoryStorage();
    assert.equal(loadColorMode({ storage, cookieString: '' }), COLOR_MODES.COLOR);
  });

  it('saves and loads color mode via storage', () => {
    const storage = createMemoryStorage();
    saveColorMode(COLOR_MODES.MONO, { storage });
    assert.equal(loadColorMode({ storage, cookieString: '' }), COLOR_MODES.MONO);
  });

  it('migrates legacy cookie value when storage is empty', () => {
    const storage = createMemoryStorage();
    const mode = loadColorMode({
      storage,
      cookieString: 'foo=bar; colormode=mono; baz=1',
    });
    assert.equal(mode, COLOR_MODES.MONO);
    assert.equal(storage.getItem('glyple.colormode'), COLOR_MODES.MONO);
  });

  it('falls back safely when storage throws', () => {
    const brokenStorage = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('denied');
      },
    };
    assert.equal(
      loadColorMode({ storage: brokenStorage, cookieString: '' }),
      COLOR_MODES.COLOR,
    );
    assert.doesNotThrow(() =>
      saveColorMode(COLOR_MODES.MONO, { storage: brokenStorage }),
    );
  });

  it('toggles between color and mono', () => {
    assert.equal(toggleColorMode(COLOR_MODES.COLOR), COLOR_MODES.MONO);
    assert.equal(toggleColorMode(COLOR_MODES.MONO), COLOR_MODES.COLOR);
  });

  it('tracks How To Play seen flag safely in storage', () => {
    const storage = createMemoryStorage();
    assert.equal(hasSeenHowToPlay({ storage }), false);
    markHowToPlaySeen({ storage });
    assert.equal(hasSeenHowToPlay({ storage }), true);

    const brokenStorage = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('denied');
      },
    };
    assert.equal(hasSeenHowToPlay({ storage: brokenStorage }), false);
    assert.doesNotThrow(() => markHowToPlaySeen({ storage: brokenStorage }));
  });
});
