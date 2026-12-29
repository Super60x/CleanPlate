import {
  FEELING_TODAY_OPTIONS,
  validateBodyProfile,
  type BodyProfile,
  type ExtractedDish,
  type FeelingToday,
  type MenuAnalysisResponse,
} from '../../shared/types';
import { analyzeMenuWithGemini, rescoreDishesWithGemini } from './gemini';
import { checkEntitlement, consumeFreeScan, hasFreeScanRemaining, type Env } from './quota';
import { applySafetyPostCheck, computeTopPicks } from './safetyCheck';

const WORKER_VERSION = '2.0.0';
const MAX_IMAGES = 5;

export interface WorkerDependencies {
  fetchFn?: typeof fetch;
}

export interface WorkerHandler {
  fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response>;
}

interface AnalyzeMenuRequest {
  images: string[];
  profile: BodyProfile;
  deviceId: string;
  rcAppUserId: string;
  targetLanguage: string;
  feelingToday?: FeelingToday;
}

interface RescoreMenuRequest {
  rawDishes: ExtractedDish[];
  profile: BodyProfile;
  rcAppUserId: string;
  targetLanguage: string;
  feelingToday?: FeelingToday;
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-App-Token',
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...CORS_HEADERS,
    },
  });
}

function errorResponse(status: number, error: string, message: string): Response {
  return jsonResponse({ error, message }, status);
}

function timingSafeEquals(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  if (bytesA.length !== bytesB.length) return false;
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0;
}

function isAuthorized(request: Request, env: Env): boolean {
  const expected = env.APP_CLIENT_TOKEN?.trim();
  const provided = request.headers.get('X-App-Token')?.trim();
  if (!expected || !provided) return false;
  return timingSafeEquals(provided, expected);
}

function parseOptionalFeelingToday(value: unknown): FeelingToday | undefined {
  if (value === undefined) return undefined;
  if (
    typeof value === 'string' &&
    (FEELING_TODAY_OPTIONS as readonly string[]).includes(value)
  ) {
    return value as FeelingToday;
  }
  throw new Error(
    `Invalid "feelingToday": must be one of ${FEELING_TODAY_OPTIONS.join(', ')}.`,
  );
}

function parseTargetLanguage(value: unknown): string {
  if (value === undefined) return 'en';
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error('Invalid "targetLanguage": must be a non-empty string.');
  }
  return value.trim();
}

function parseRcAppUserId(value: unknown): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    throw new Error('Invalid "rcAppUserId": must be a string.');
  }
  return value.trim();
}

function validateAnalyzeRequest(raw: unknown): AnalyzeMenuRequest {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('Invalid request body: expected a JSON object.');
  }
  const body = raw as Record<string, unknown>;

  if (!Array.isArray(body.images) || body.images.length < 1 || body.images.length > MAX_IMAGES) {
    throw new Error(`Invalid "images": expected an array of 1 to ${MAX_IMAGES} base64 strings.`);
  }
  const images = body.images.map((img, index) => {
    if (typeof img !== 'string' || img.trim().length === 0) {
      throw new Error(`Invalid "images[${index}]": expected a non-empty base64 string.`);
    }
    return img.trim();
  });

  if (typeof body.deviceId !== 'string' || body.deviceId.trim().length === 0) {
    throw new Error('Invalid "deviceId": must be a non-empty string.');
  }

  return {
    images,
    profile: validateBodyProfile(body.profile),
    deviceId: body.deviceId.trim(),
    rcAppUserId: parseRcAppUserId(body.rcAppUserId),
    targetLanguage: parseTargetLanguage(body.targetLanguage),
    feelingToday: parseOptionalFeelingToday(body.feelingToday),
  };
}

function validateRescoreRequest(raw: unknown): RescoreMenuRequest {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('Invalid request body: expected a JSON object.');
  }
  const body = raw as Record<string, unknown>;

  if (!Array.isArray(body.rawDishes) || body.rawDishes.length === 0) {
    throw new Error('Invalid "rawDishes": expected a non-empty array of extracted dishes.');
  }

  const rawDishes: ExtractedDish[] = body.rawDishes.map((item, index) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new Error(`Invalid "rawDishes[${index}]": expected an object.`);
    }
    const obj = item as Record<string, unknown>;
    if (typeof obj.id !== 'string' || obj.id.trim().length === 0) {
      throw new Error(`Invalid "rawDishes[${index}].id": must be a non-empty string.`);
    }
    if (typeof obj.rawName !== 'string' || obj.rawName.trim().length === 0) {
      throw new Error(`Invalid "rawDishes[${index}].rawName": must be a non-empty string.`);
    }
    const dish: ExtractedDish = {
      id: obj.id.trim(),
      rawName: obj.rawName.trim(),
    };
    if (typeof obj.rawDescription === 'string' && obj.rawDescription.trim().length > 0) {
      dish.rawDescription = obj.rawDescription.trim();
    }
    if (typeof obj.price === 'string' && obj.price.trim().length > 0) {
      dish.price = obj.price.trim();
    }
    return dish;
  });

  return {
    rawDishes,
    profile: validateBodyProfile(body.profile),
    rcAppUserId: parseRcAppUserId(body.rcAppUserId),
    targetLanguage: parseTargetLanguage(body.targetLanguage),
    feelingToday: parseOptionalFeelingToday(body.feelingToday),
  };
}

function finalizeAnalysis(
  analysis: MenuAnalysisResponse,
  profile: BodyProfile,
  targetLanguage: string,
  feelingToday?: FeelingToday,
): MenuAnalysisResponse {
  const checkedDishes = applySafetyPostCheck(analysis.dishes, profile, feelingToday);
  const topPicks = computeTopPicks(checkedDishes);

  return {
    ...analysis,
    targetLanguage,
    dishes: checkedDishes,
    topPicks,
  };
}

async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new Error('Malformed JSON request body.');
  }
}

/**
 * Creates a Cloudflare Worker fetch handler with optional dependency overrides for unit testing.
 */
export function createHandler(deps: WorkerDependencies = {}): WorkerHandler {
  const fetchFn = deps.fetchFn ?? fetch;

  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      const url = new URL(request.url);

      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      if (request.method === 'GET' && url.pathname === '/health') {
        return jsonResponse({ ok: true, version: WORKER_VERSION });
      }

      if (!isAuthorized(request, env)) {
        return errorResponse(401, 'UNAUTHORIZED', 'Missing or invalid X-App-Token header.');
      }

      if (request.method === 'POST' && url.pathname === '/v1/analyze-menu') {
        let payload: AnalyzeMenuRequest;
        try {
          const rawBody = await readJsonBody(request);
          payload = validateAnalyzeRequest(rawBody);
        } catch (err) {
          return errorResponse(
            400,
            'INVALID_REQUEST',
            err instanceof Error ? err.message : 'Invalid request payload.',
          );
        }

        const isPremium = await checkEntitlement(payload.rcAppUserId, env, fetchFn);
        if (!isPremium) {
          const hasFree = await hasFreeScanRemaining(payload.deviceId, env.CLEANPLATE_KV);
          if (!hasFree) {
            return errorResponse(
              402,
              'PAYMENT_REQUIRED',
              'Your complimentary menu scan has been used. Upgrade to Clean Plate Premium for unlimited scans.',
            );
          }
        }

        let analysis: MenuAnalysisResponse;
        try {
          analysis = await analyzeMenuWithGemini(
            payload.images,
            payload.profile,
            payload.targetLanguage,
            env.GEMINI_API_KEY,
            payload.feelingToday,
            fetchFn,
          );
        } catch (err) {
          return errorResponse(
            422,
            'UNREADABLE_MENU',
            err instanceof Error
              ? `Could not analyze menu: ${err.message}`
              : 'Could not read menu from the provided image(s).',
          );
        }

        if (analysis.dishes.length === 0) {
          return errorResponse(
            422,
            'UNREADABLE_MENU',
            'No dishes could be read from this photo. Please try again with a clearer picture of the menu.',
          );
        }

        const finalized = finalizeAnalysis(
          analysis,
          payload.profile,
          payload.targetLanguage,
          payload.feelingToday,
        );

        if (!isPremium) {
          await consumeFreeScan(payload.deviceId, env.CLEANPLATE_KV);
        }

        return jsonResponse(finalized, 200);
      }

      if (request.method === 'POST' && url.pathname === '/v1/rescore-menu') {
        let payload: RescoreMenuRequest;
        try {
          const rawBody = await readJsonBody(request);
          payload = validateRescoreRequest(rawBody);
        } catch (err) {
          return errorResponse(
            400,
            'INVALID_REQUEST',
            err instanceof Error ? err.message : 'Invalid request payload.',
          );
        }

        const isPremium = await checkEntitlement(payload.rcAppUserId, env, fetchFn);
        if (!isPremium) {
          return errorResponse(
            402,
            'PAYMENT_REQUIRED',
            'Table Mode menu rescoring requires an active Clean Plate Premium subscription.',
          );
        }

        let analysis: MenuAnalysisResponse;
        try {
          analysis = await rescoreDishesWithGemini(
            payload.rawDishes,
            payload.profile,
            payload.targetLanguage,
            env.GEMINI_API_KEY,
            payload.feelingToday,
            fetchFn,
          );
        } catch (err) {
          return errorResponse(
            422,
            'UNREADABLE_MENU',
            err instanceof Error
              ? `Could not rescore menu: ${err.message}`
              : 'Could not rescore the provided dishes.',
          );
        }

        if (analysis.dishes.length === 0) {
          return errorResponse(
            422,
            'UNREADABLE_MENU',
            'No rescored dishes returned for this menu.',
          );
        }

        const finalized = finalizeAnalysis(
          analysis,
          payload.profile,
          payload.targetLanguage,
          payload.feelingToday,
        );

        return jsonResponse(finalized, 200);
      }

      return errorResponse(404, 'NOT_FOUND', `Route ${request.method} ${url.pathname} not found.`);
    },
  };
}

export default createHandler();
