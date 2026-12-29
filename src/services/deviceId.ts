import * as SecureStore from 'expo-secure-store';

export const DEVICE_ID_KEY = 'cleanplate_device_id';

function generateUuidV4(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

let inflightDeviceIdPromise: Promise<string> | null = null;

/**
 * Returns a stable device UUID persisted in Keychain (`expo-secure-store`)
 * so the 1-free-scan quota survives app reinstalls.
 */
export async function getOrCreateDeviceId(): Promise<string> {
  if (inflightDeviceIdPromise) {
    return inflightDeviceIdPromise;
  }

  inflightDeviceIdPromise = (async () => {
    try {
      if (typeof SecureStore.getItemAsync === 'function') {
        const existing = await SecureStore.getItemAsync(DEVICE_ID_KEY);
        if (typeof existing === 'string' && existing.trim().length > 0) {
          return existing.trim();
        }

        const created = generateUuidV4();
        await SecureStore.setItemAsync(DEVICE_ID_KEY, created);
        return created;
      }
    } catch {
      // Fall through to web localStorage fallback when SecureStore is unavailable (e.g. Expo Web).
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = window.localStorage.getItem(DEVICE_ID_KEY);
      if (existing && existing.trim().length > 0) {
        return existing.trim();
      }
      const created = generateUuidV4();
      window.localStorage.setItem(DEVICE_ID_KEY, created);
      return created;
    }

    return generateUuidV4();
  })().finally(() => {
    inflightDeviceIdPromise = null;
  });

  return inflightDeviceIdPromise;
}
