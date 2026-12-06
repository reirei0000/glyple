export const COLOR_MODES = Object.freeze({
  COLOR: 'color',
  MONO: 'mono',
});

const STORAGE_KEY = 'glyple.colormode';
const LEGACY_COOKIE_KEY = 'colormode';
const HOW_TO_PLAY_SEEN_KEY = 'glyple.howtoplay.seen';

function isValidMode(value) {
  return value === COLOR_MODES.COLOR || value === COLOR_MODES.MONO;
}

function readLegacyCookie(cookieString) {
  if (!cookieString) {
    return null;
  }

  for (const part of cookieString.split(';')) {
    const [rawKey, ...rawValueParts] = part.split('=');
    if (rawKey && rawKey.trim() === LEGACY_COOKIE_KEY) {
      const value = rawValueParts.join('=').trim();
      if (isValidMode(value)) {
        return value;
      }
    }
  }
  return null;
}

export function loadColorMode({
  storage = globalThis.localStorage,
  cookieString = globalThis.document?.cookie ?? '',
} = {}) {
  try {
    const saved = storage?.getItem(STORAGE_KEY);
    if (isValidMode(saved)) {
      return saved;
    }
  } catch {
    // ストレージ利用不可環境ではフォールバックする
  }

  const fromCookie = readLegacyCookie(cookieString);
  if (fromCookie) {
    saveColorMode(fromCookie, { storage });
    return fromCookie;
  }

  return COLOR_MODES.COLOR;
}

export function saveColorMode(
  mode,
  { storage = globalThis.localStorage } = {},
) {
  if (!isValidMode(mode)) {
    return;
  }
  try {
    storage?.setItem(STORAGE_KEY, mode);
  } catch {
    // プライベートモード等の例外を無視する
  }
}

export function toggleColorMode(currentMode) {
  return currentMode === COLOR_MODES.COLOR
    ? COLOR_MODES.MONO
    : COLOR_MODES.COLOR;
}

export function hasSeenHowToPlay({
  storage = globalThis.localStorage,
} = {}) {
  try {
    return storage?.getItem(HOW_TO_PLAY_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markHowToPlaySeen({
  storage = globalThis.localStorage,
} = {}) {
  try {
    storage?.setItem(HOW_TO_PLAY_SEEN_KEY, '1');
  } catch {
    // プライベートモード等の例外を無視する
  }
}
