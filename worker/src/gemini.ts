import type {
  BodyProfile,
  DishScore,
  ExtractedDish,
  FeelingToday,
  Macros,
  MenuAnalysisResponse,
  SafetyStatus,
  WaiterHack,
} from '../../shared/types';
import {
  buildAnalyzeUserPrompt,
  buildRescoreUserPrompt,
  buildSystemPrompt,
} from './prompt';

export const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

export class GeminiApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'GeminiApiError';
    this.status = status;
  }
}

interface GeminiInlineDataPart {
  inlineData: {
    mimeType: string;
    data: string;
  };
}

interface GeminiTextPart {
  text: string;
}

type GeminiContentPart = GeminiInlineDataPart | GeminiTextPart;

const MENU_ANALYSIS_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    restaurantName: { type: 'STRING' },
    detectedLanguage: { type: 'STRING' },
    targetLanguage: { type: 'STRING' },
    rawDishes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          rawName: { type: 'STRING' },
          rawDescription: { type: 'STRING' },
          price: { type: 'STRING' },
        },
        required: ['id', 'rawName'],
      },
    },
    topPicks: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    dishes: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          dishName: { type: 'STRING' },
          translatedName: { type: 'STRING' },
          score: { type: 'INTEGER' },
          safetyStatus: {
            type: 'STRING',
            enum: ['safe', 'caution', 'avoid'],
          },
          calories: { type: 'INTEGER' },
          macros: {
            type: 'OBJECT',
            properties: {
              protein: { type: 'NUMBER' },
              carbs: { type: 'NUMBER' },
              fat: { type: 'NUMBER' },
              sugar: { type: 'NUMBER' },
              sodium: { type: 'NUMBER' },
              fiber: { type: 'NUMBER' },
            },
            required: ['protein', 'carbs', 'fat'],
          },
          modeInsights: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          warnings: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          benefits: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          waiterHack: {
            type: 'OBJECT',
            properties: {
              userLanguage: { type: 'STRING' },
              localLanguage: { type: 'STRING' },
              projectedScoreBoost: { type: 'INTEGER' },
            },
            required: ['userLanguage'],
          },
          sourceCitations: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
        },
        required: [
          'id',
          'dishName',
          'score',
          'safetyStatus',
          'calories',
          'macros',
          'modeInsights',
          'warnings',
          'benefits',
        ],
      },
    },
  },
  required: [
    'restaurantName',
    'detectedLanguage',
    'targetLanguage',
    'rawDishes',
    'topPicks',
    'dishes',
  ],
} as const;

function detectMimeTypeFromBase64(data: string): string {
  if (data.startsWith('iVBOR')) return 'image/png';
  if (data.startsWith('UklGR')) return 'image/webp';
  if (data.startsWith('R0lGOD')) return 'image/gif';
  return 'image/jpeg';
}

function parseImagePart(rawImage: string): GeminiInlineDataPart {
  const trimmed = rawImage.trim();
  const dataUriMatch = /^data:([^;]+);base64,(.+)$/is.exec(trimmed);
  if (dataUriMatch) {
    return {
      inlineData: {
        mimeType: dataUriMatch[1].trim(),
        data: dataUriMatch[2].trim(),
      },
    };
  }
  return {
    inlineData: {
      mimeType: detectMimeTypeFromBase64(trimmed),
      data: trimmed,
    },
  };
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : fallback;
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeSafetyStatus(value: unknown): SafetyStatus {
  if (value === 'safe' || value === 'caution' || value === 'avoid') {
    return value;
  }
  return 'caution';
}

function normalizeMacros(raw: unknown): Macros {
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const macros: Macros = {
    protein: toFiniteNumber(obj.protein),
    carbs: toFiniteNumber(obj.carbs),
    fat: toFiniteNumber(obj.fat),
  };
  if (obj.sugar !== undefined) macros.sugar = toFiniteNumber(obj.sugar);
  if (obj.sodium !== undefined) macros.sodium = toFiniteNumber(obj.sodium);
  if (obj.fiber !== undefined) macros.fiber = toFiniteNumber(obj.fiber);
  return macros;
}

function normalizeWaiterHack(raw: unknown): WaiterHack | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.userLanguage !== 'string' || obj.userLanguage.trim().length === 0) {
    return undefined;
  }
  const hack: WaiterHack = {
    userLanguage: obj.userLanguage.trim(),
  };
  if (typeof obj.localLanguage === 'string' && obj.localLanguage.trim().length > 0) {
    hack.localLanguage = obj.localLanguage.trim();
  }
  if (typeof obj.projectedScoreBoost === 'number' && Number.isFinite(obj.projectedScoreBoost)) {
    hack.projectedScoreBoost = Math.max(1, Math.min(9, Math.round(obj.projectedScoreBoost)));
  }
  return hack;
}

function normalizeDish(raw: unknown, index: number): DishScore | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  const dishName = typeof obj.dishName === 'string' ? obj.dishName.trim() : '';
  if (!dishName) return null;

  const id =
    typeof obj.id === 'string' && obj.id.trim().length > 0
      ? obj.id.trim()
      : `dish-${index + 1}`;
  const rawScore = typeof obj.score === 'number' && Number.isFinite(obj.score) ? obj.score : 5;
  const score = Math.max(1, Math.min(10, Math.round(rawScore)));

  const dish: DishScore = {
    id,
    dishName,
    score,
    safetyStatus: normalizeSafetyStatus(obj.safetyStatus),
    calories: Math.round(toFiniteNumber(obj.calories)),
    macros: normalizeMacros(obj.macros),
    modeInsights: toStringArray(obj.modeInsights),
    warnings: toStringArray(obj.warnings),
    benefits: toStringArray(obj.benefits),
  };

  if (typeof obj.translatedName === 'string' && obj.translatedName.trim().length > 0) {
    dish.translatedName = obj.translatedName.trim();
  }

  const waiterHack = normalizeWaiterHack(obj.waiterHack);
  if (waiterHack) {
    dish.waiterHack = waiterHack;
  }

  const sourceCitations = toStringArray(obj.sourceCitations);
  if (sourceCitations.length > 0) {
    dish.sourceCitations = sourceCitations;
  }

  return dish;
}

function normalizeRawDishes(raw: unknown): ExtractedDish[] {
  if (!Array.isArray(raw)) return [];
  const result: ExtractedDish[] = [];
  raw.forEach((item, index) => {
    if (typeof item !== 'object' || item === null) return;
    const obj = item as Record<string, unknown>;
    const rawName = typeof obj.rawName === 'string' ? obj.rawName.trim() : '';
    if (!rawName) return;
    const entry: ExtractedDish = {
      id:
        typeof obj.id === 'string' && obj.id.trim().length > 0
          ? obj.id.trim()
          : `dish-${index + 1}`,
      rawName,
    };
    if (typeof obj.rawDescription === 'string' && obj.rawDescription.trim().length > 0) {
      entry.rawDescription = obj.rawDescription.trim();
    }
    if (typeof obj.price === 'string' && obj.price.trim().length > 0) {
      entry.price = obj.price.trim();
    }
    result.push(entry);
  });
  return result;
}

function normalizeResponse(
  raw: unknown,
  targetLanguage: string,
  fallbackRawDishes?: ExtractedDish[],
): MenuAnalysisResponse {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new GeminiApiError('Gemini returned a non-object JSON payload.');
  }

  const obj = raw as Record<string, unknown>;
  const dishes = Array.isArray(obj.dishes)
    ? obj.dishes
        .map((item, idx) => normalizeDish(item, idx))
        .filter((d): d is DishScore => d !== null)
    : [];

  let rawDishes = normalizeRawDishes(obj.rawDishes);
  if (rawDishes.length === 0 && fallbackRawDishes && fallbackRawDishes.length > 0 && dishes.length > 0) {
    rawDishes = fallbackRawDishes;
  } else if (rawDishes.length === 0 && dishes.length > 0) {
    rawDishes = dishes.map((dish) => ({ id: dish.id, rawName: dish.dishName }));
  }

  const restaurantName =
    typeof obj.restaurantName === 'string' && obj.restaurantName.trim().length > 0
      ? obj.restaurantName.trim()
      : 'Restaurant Menu';

  const detectedLanguage =
    typeof obj.detectedLanguage === 'string' && obj.detectedLanguage.trim().length > 0
      ? obj.detectedLanguage.trim().toLowerCase()
      : targetLanguage.toLowerCase();

  return {
    restaurantName,
    detectedLanguage,
    targetLanguage,
    rawDishes,
    topPicks: toStringArray(obj.topPicks),
    dishes,
  };
}

async function callGeminiStructured(
  parts: GeminiContentPart[],
  systemPrompt: string,
  targetLanguage: string,
  apiKey: string,
  fetchFn: typeof fetch,
  fallbackRawDishes?: ExtractedDish[],
): Promise<MenuAnalysisResponse> {
  if (!apiKey || !apiKey.trim()) {
    throw new GeminiApiError('Missing GEMINI_API_KEY configuration.');
  }

  const response = await fetchFn(GEMINI_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts,
        },
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
        responseSchema: MENU_ANALYSIS_RESPONSE_SCHEMA,
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new GeminiApiError(
      `Gemini API error (${response.status}): ${errorText || response.statusText}`,
      response.status,
    );
  }

  let body: {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };
  try {
    body = (await response.json()) as typeof body;
  } catch {
    throw new GeminiApiError('Failed to parse Gemini HTTP response as JSON.');
  }

  const text = body.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? '')
    .join('')
    .trim();

  if (!text) {
    throw new GeminiApiError('Gemini returned an empty response.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new GeminiApiError('Gemini returned invalid structured JSON.');
  }

  return normalizeResponse(parsed, targetLanguage, fallbackRawDishes);
}

/**
 * Analyzes 1-5 menu images in a single multimodal call to Gemini 2.5 Flash
 * using structured JSON output tailored to the diner's BodyProfile.
 */
export async function analyzeMenuWithGemini(
  images: string[],
  profile: BodyProfile,
  targetLanguage: string,
  apiKey: string,
  feelingToday?: FeelingToday,
  fetchFn: typeof fetch = fetch,
): Promise<MenuAnalysisResponse> {
  const systemPrompt = buildSystemPrompt(profile, targetLanguage, feelingToday);
  const imageParts = images.map(parseImagePart);
  const userPrompt = buildAnalyzeUserPrompt(targetLanguage, images.length);

  return callGeminiStructured(
    [...imageParts, { text: userPrompt }],
    systemPrompt,
    targetLanguage,
    apiKey,
    fetchFn,
  );
}

/**
 * Rescores previously extracted dishes for another diner's BodyProfile (Table Mode)
 * using text-only Gemini 2.5 Flash inference.
 */
export async function rescoreDishesWithGemini(
  rawDishes: ExtractedDish[],
  profile: BodyProfile,
  targetLanguage: string,
  apiKey: string,
  feelingToday?: FeelingToday,
  fetchFn: typeof fetch = fetch,
): Promise<MenuAnalysisResponse> {
  const systemPrompt = buildSystemPrompt(profile, targetLanguage, feelingToday);
  const userPrompt = buildRescoreUserPrompt(rawDishes, targetLanguage);

  return callGeminiStructured(
    [{ text: userPrompt }],
    systemPrompt,
    targetLanguage,
    apiKey,
    fetchFn,
    rawDishes,
  );
}
