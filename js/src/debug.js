/** debug usage levels 0..3
**** In Chrome DevTools Console, you can turn debugging on with setItransDebug:
  Make sure the console severity filter includes Info (it is on by default)

  // Turn on level 3 (most verbose) for the current tab/session only
  setItransDebug(3)

  // Turn on level 2 and persist across page reloads
  setItransDebug(2, true)

  // Check the active level
  getItransDebug()

  // Turn it back off (and clear persistence)
  setItransDebug(0, true)

**** In code:
  import { createLogger } from './debug.js';
  const log = createLogger('Itrans');

  log.level1('bad row', i);
  log.level2('loaded', rows.length);
  if (log.at(3)) log.level3('match', { pos, matched });
 */

const STORAGE_KEY = 'itransDebugLevel';
const GLOBAL_KEY = '__itransDebugLevel';

const toLevel = (v) => (v === 0 || v === 1 || v === 2 || v === 3 ? v : 0);

export function getDebugLevel() {
  if (typeof globalThis[GLOBAL_KEY] === 'number') {
    return toLevel(globalThis[GLOBAL_KEY]);
  }
  try {
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (saved !== null) {
      const parsed = Number(saved);
      if (Number.isInteger(parsed)) {
        return (globalThis[GLOBAL_KEY] = toLevel(parsed));
      }
    }
  } catch {}
  return (globalThis[GLOBAL_KEY] = 0);
}

export function setDebugLevel(level, persist = false) {
  const n = toLevel(level);
  globalThis[GLOBAL_KEY] = n;
  if (persist) {
    try { globalThis.localStorage?.setItem(STORAGE_KEY, String(n)); } catch {}
  }
  return n;
}

globalThis.setItransDebug = setDebugLevel;
globalThis.getItransDebug = getDebugLevel;

export function createLogger(scope) {
  const tag = `[${scope}]`;
  const at = (min) => getDebugLevel() >= min;
  return {
    at,
    level1: (...a) => at(1) && console.info(tag, 'level1', ...a),
    level2: (...a) => at(2) && console.info(tag, 'level2', ...a),
    level3: (...a) => at(3) && console.info(tag, 'level3', ...a),
  };
}

