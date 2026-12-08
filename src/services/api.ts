import * as Localization from 'expo-localization';
import type {
  BodyProfile,
  ExtractedDish,
  FeelingToday,
  MenuAnalysisResponse,
} from '../../shared/types';
import { API_BASE_URL, APP_CLIENT_TOKEN } from './config';
import { getOrCreateDeviceId } from './deviceId';

const MAX_MENU_IMAGES = 5;
const TARGET_IMAGE_WIDTH = 1280;
const JPEG_COMPRESS_QUALITY = 0.75;

/**
 * Thrown when the Worker returns HTTP 402 (free scan exhausted or Premium required).
 */
export class PaymentRequiredError extends Error {
  constructor(message = 'Clean Plate Premium is required to continue.') {
    super(message);
    this.name = 'PaymentRequiredError';
  }
}

/**
 * Thrown when the Worker returns HTTP 422 (blurry or unreadable menu photo).
 */
export class UnreadableMenuError extends Error {
  constructor(message = 'Could not read dishes from this menu. Please try a clearer photo.') {
    super(message);
    this.name = 'UnreadableMenuError';
  }
}

export interface AnalyzeMenuDeps {
  fetchFn?: typeof fetch;
  prepareImages?: (uris: string[]) => Promise<string[]>;
  getDeviceId?: () => Promise<string>;
  getAppUserId?: () => Promise<string>;
  targetLanguage?: string;
}

export interface RescoreMenuDeps {
  fetchFn?: typeof fetch;
  getAppUserId?: () => Promise<string>;
  targetLanguage?: string;
}

/**
 * Returns the device OS primary language code (e.g. 'en', 'nl', 'es'), defaulting to 'en'.
 */
export function getDefaultTargetLanguage(): string {
  try {
    const locales = Localization.getLocales();
    const primary = locales?.[0];
    const fromCode = primary?.languageCode?.trim().toLowerCase();
    if (fromCode) return fromCode;

    const fromTag = primary?.languageTag?.split(/[-_]/)[0]?.trim().toLowerCase();
    if (fromTag) return fromTag;
  } catch {
    // Fall back to English if localization is unavailable.
  }
  return 'en';
}

/**
 * Resizes up to 5 menu image URIs to 1280px width JPEG (quality 0.75) and returns base64 payloads.
 */
export async function prepareMenuImages(uris: string[]): Promise<string[]> {
  const bounded = uris.slice(0, MAX_MENU_IMAGES);
  if (bounded.length === 0) {
    throw new Error('At least one menu image is required.');
  }

  const { manipulateAsync, SaveFormat } = await import('expo-image-manipulator');

  return Promise.all(
    bounded.map(async (uri) => {
      const result = await manipulateAsync(
        uri,
        [{ resize: { width: TARGET_IMAGE_WIDTH } }],
        {
          compress: JPEG_COMPRESS_QUALITY,
          format: SaveFormat.JPEG,
          base64: true,
        },
      );
      if (!result.base64) {
        throw new Error('Failed to encode menu image as base64.');
      }
      return result.base64;
    }),
  );
}

async function safeGetAppUserId(): Promise<string> {
  try {
    const { getAppUserId } = await import('./purchases');
    return await getAppUserId();
  } catch {
    return '';
  }
}

function getResolvedBaseUrl(): string {
  const baseUrl = (API_BASE_URL || (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim()).replace(
    /\/+$/,
    '',
  );
  if (!baseUrl) {
    throw new Error('Missing EXPO_PUBLIC_API_BASE_URL configuration.');
  }
  return baseUrl;
}

function getResolvedAppToken(): string {
  return APP_CLIENT_TOKEN || (process.env.EXPO_PUBLIC_APP_CLIENT_TOKEN ?? '').trim();
}

async function readErrorMessage(response: Response): Promise<string | undefined> {
  try {
    const data = (await response.json()) as { message?: unknown; error?: unknown };
    if (typeof data.message === 'string' && data.message.trim().length > 0) {
      return data.message.trim();
    }
    if (typeof data.error === 'string' && data.error.trim().length > 0) {
      return data.error.trim();
    }
  } catch {
    // Ignore non-JSON error payloads.
  }
  return undefined;
}

async function postWorkerJson<T>(
  path: string,
  payload: unknown,
  fetchFn: typeof fetch,
): Promise<T> {
  const url = `${getResolvedBaseUrl()}${path}`;
  const response = await fetchFn(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Token': getResolvedAppToken(),
    },
    body: JSON.stringify(payload),
  });

  if (response.status === 402) {
    throw new PaymentRequiredError(await readErrorMessage(response));
  }

  if (response.status === 422) {
    throw new UnreadableMenuError(await readErrorMessage(response));
  }

  if (!response.ok) {
    const message = await readErrorMessage(response);
    throw new Error(message ?? `Request failed with HTTP ${response.status}.`);
  }

  return (await response.json()) as T;
}

/**
 * Prepares menu photos and sends a single-shot analysis request to the Cloudflare Worker.
 */
export async function analyzeMenuImages(
  imageUris: string[],
  profile: BodyProfile,
  feelingToday?: FeelingToday,
  deps?: AnalyzeMenuDeps,
): Promise<MenuAnalysisResponse> {
  const fetchFn = deps?.fetchFn ?? fetch;
  const prepareImages = deps?.prepareImages ?? prepareMenuImages;
  const getDeviceIdFn = deps?.getDeviceId ?? getOrCreateDeviceId;
  const getAppUserIdFn = deps?.getAppUserId ?? safeGetAppUserId;
  const targetLanguage = (deps?.targetLanguage ?? getDefaultTargetLanguage()).trim() || 'en';

  const [images, deviceId, rcAppUserId] = await Promise.all([
    prepareImages(imageUris),
    getDeviceIdFn(),
    getAppUserIdFn(),
  ]);

  return postWorkerJson<MenuAnalysisResponse>(
    '/v1/analyze-menu',
    {
      images,
      profile,
      deviceId,
      rcAppUserId,
      targetLanguage,
      ...(feelingToday !== undefined ? { feelingToday } : {}),
    },
    fetchFn,
  );
}

/**
 * Rescores previously extracted dishes for a different Table Mode profile or daily state (Premium).
 */
export async function rescoreMenu(
  rawDishes: ExtractedDish[],
  profile: BodyProfile,
  feelingToday?: FeelingToday,
  deps?: RescoreMenuDeps,
): Promise<MenuAnalysisResponse> {
  const fetchFn = deps?.fetchFn ?? fetch;
  const getAppUserIdFn = deps?.getAppUserId ?? safeGetAppUserId;
  const targetLanguage = (deps?.targetLanguage ?? getDefaultTargetLanguage()).trim() || 'en';
  const rcAppUserId = await getAppUserIdFn();

  return postWorkerJson<MenuAnalysisResponse>(
    '/v1/rescore-menu',
    {
      rawDishes,
      profile,
      rcAppUserId,
      targetLanguage,
      ...(feelingToday !== undefined ? { feelingToday } : {}),
    },
    fetchFn,
  );
}
