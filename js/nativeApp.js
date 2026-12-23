// 휴대폰 앱(Capacitor)에서만 쓰는 연결부(§124). 웹에서는 플러그인이 없어 아무것도 바꾸지 않는다.
import { GAME_KEYS } from './platform.js';
import { SAVE_KEY } from './storage.js';

const TIMEOUT_MS = 5000;

// 기록을 앱 전용 저장소(Preferences)에 둔다. 게임은 바로 읽고 써야 하므로 켤 때 한 번 읽어 메모리에 두고, 쓸 때는 두 곳에 함께 쓴다.
// 앱 저장소에 기록이 있으면 그것이 기준이고, 없으면(처음, 읽기 실패) 브라우저 저장소의 기록을 옮겨 담는다.
export async function appStore(prefs, local, timeoutMs = TIMEOUT_MS) {
  if (!prefs?.get) return null;
  const quiet = (fn) => { try { return fn(); } catch { return null; } };
  const send = (method, arg) => { quiet(() => prefs[method](arg)?.catch?.(() => {})); };
  const data = new Map();
  const store = {
    getItem: (k) => data.get(k) ?? null,
    setItem(k, v) {
      data.set(k, String(v));
      send('set', { key: k, value: String(v) });
      quiet(() => local.setItem(k, String(v)));
    },
    removeItem(k) {
      data.delete(k);
      send('remove', { key: k });
      quiet(() => local.removeItem(k));
    },
  };
  const read = Promise.all(GAME_KEYS.map(async (k) => [k, (await prefs.get({ key: k }))?.value ?? null])).then(Object.fromEntries);
  const saved = await Promise.race([read, new Promise((resolve) => setTimeout(resolve, timeoutMs, null))]).catch(() => null);
  const useApp = typeof saved?.[SAVE_KEY] === 'string';
  for (const k of GAME_KEYS) {
    const v = useApp ? saved[k] : quiet(() => local.getItem(k));
    if (typeof v === 'string') store.setItem(k, v);
    else if (useApp) store.removeItem(k);
  }
  return store;
}

// 전투 중에는 휴대폰 화면이 저절로 꺼지지 않게 한다. 바뀔 때만 부른다
export function createAwake(plugin) {
  let on = false;
  return (want) => {
    if (!plugin || want === on) return;
    on = want;
    try { (want ? plugin.keepAwake() : plugin.allowSleep())?.catch?.(() => {}); } catch { /* 못 켜 둬도 게임은 된다 */ }
  };
}
