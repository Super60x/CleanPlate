import { describe, expect, it, vi } from 'vitest';
import type { BodyProfile, ExtractedDish, MenuAnalysisResponse } from '../../shared/types';
import { createHandler } from '../src/index';
import type { Env } from '../src/quota';

class InMemoryKV {
  readonly store = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async put(key: string, value: string, _options?: { expirationTtl?: number }): Promise<void> {
    this.store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async list(): Promise<{ keys: Array<{ name: string }>; list_complete: boolean; cacheStatus: null }> {
    return {
      keys: Array.from(this.store.keys()).map((name) => ({ name })),
      list_complete: true,
      cacheStatus: null,
    };
  }

  async getWithMetadata(): Promise<{ value: string | null; metadata: null; cacheStatus: null }> {
    return { value: null, metadata: null, cacheStatus: null };
  }
}

function makeEnv(kv = new InMemoryKV()): { env: Env; kv: InMemoryKV } {
  return {
    kv,
    env: {
      GEMINI_API_KEY: 'test-gemini-key',
      REVENUECAT_SECRET_KEY: 'sk_test_rc_key',
      APP_CLIENT_TOKEN: 'test-app-token',
      REVENUECAT_PROJECT_ID: 'projeb656298',
      CLEANPLATE_KV: kv as unknown as KVNamespace,
    },
  };
}

function makeProfile(overrides: Partial<BodyProfile> = {}): BodyProfile {
  return {
    id: 'profile-1',
    label: 'Me',
    firstName: 'Alex',
    primaryMode: 'clean_fitness',
    periodToday: false,
    allergens: [],
    dietaryStyles: ['none'],
    avoidIngredients: [],
    ...overrides,
  };
}

function makeGeminiSuccessPayload(analysis: MenuAnalysisResponse): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify(analysis) }],
          },
        },
      ],
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } },
  );
}

function makeSampleAnalysis(overrides: Partial<MenuAnalysisResponse> = {}): MenuAnalysisResponse {
  return {
    restaurantName: 'Bistro Verde',
    detectedLanguage: 'en',
    targetLanguage: 'en',
    rawDishes: [
      { id: 'd1', rawName: 'Grilled Chicken Bowl', rawDescription: 'With quinoa and greens', price: '$16' },
      { id: 'd2', rawName: 'Crispy Fries', rawDescription: 'Sea salt', price: '$7' },
    ],
    topPicks: ['d1'],
    dishes: [
      {
        id: 'd1',
        dishName: 'Grilled Chicken Bowl',
        score: 9,
        safetyStatus: 'safe',
        calories: 480,
        macros: { protein: 42, carbs: 36, fat: 14, sugar: 4, sodium: 540, fiber: 7 },
        modeInsights: ['High-protein balanced meal.'],
        warnings: [],
        benefits: ['Lean protein and fiber'],
      },
      {
        id: 'd2',
        dishName: 'Crispy Fries',
        score: 5,
        safetyStatus: 'caution',
        calories: 510,
        macros: { protein: 6, carbs: 62, fat: 26, sugar: 1, sodium: 890, fiber: 4 },
        modeInsights: ['Higher refined carbs and fried preparation.'],
        warnings: ['Deep-fried side dish'],
        benefits: [],
        waiterHack: {
          userLanguage: 'Could we swap the fries for a side salad?',
          projectedScoreBoost: 3,
        },
      },
    ],
    ...overrides,
  };
}

function makeRequest(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {},
): Request {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (options.token !== null) {
    headers.set('X-App-Token', options.token ?? 'test-app-token');
  }
  return new Request(`https://worker.cleanplate.test${path}`, {
    method: options.method ?? 'POST',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe('CleanPlate Worker AI Proxy & Quota Engine', () => {
  it('GET /health returns 200 ok without requiring app token', async () => {
    const { env } = makeEnv();
    const handler = createHandler();
    const res = await handler.fetch(makeRequest('/health', { method: 'GET', token: null }), env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, version: '2.0.0' });
  });

  it('test_rejects_missing_or_wrong_app_token', async () => {
    const { env } = makeEnv();
    const fetchMock = vi.fn();
    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });

    const missingRes = await handler.fetch(
      makeRequest('/v1/analyze-menu', {
        token: null,
        body: {
          images: ['ZmFrZS1pbWFnZQ=='],
          profile: makeProfile(),
          deviceId: 'dev-1',
          rcAppUserId: '$RCAnonymousID:dev-1',
          targetLanguage: 'en',
        },
      }),
      env,
    );
    expect(missingRes.status).toBe(401);

    const wrongRes = await handler.fetch(
      makeRequest('/v1/rescore-menu', {
        token: 'wrong-token',
        body: {
          rawDishes: [{ id: 'd1', rawName: 'Salad' }],
          profile: makeProfile(),
          rcAppUserId: '$RCAnonymousID:dev-1',
          targetLanguage: 'en',
        },
      }),
      env,
    );
    expect(wrongRes.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('test_free_user_gets_one_scan_then_402', async () => {
    const { env, kv } = makeEnv();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.revenuecat.com')) {
        return new Response(JSON.stringify({ active_entitlements: { items: [] } }), { status: 200 });
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        return makeGeminiSuccessPayload(makeSampleAnalysis());
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });
    const payload = {
      images: ['ZmFrZS1pbWFnZQ=='],
      profile: makeProfile(),
      deviceId: 'dev-1',
      rcAppUserId: '$RCAnonymousID:dev-1',
      targetLanguage: 'en',
    };

    const firstRes = await handler.fetch(makeRequest('/v1/analyze-menu', { body: payload }), env);
    expect(firstRes.status).toBe(200);
    const firstJson = (await firstRes.json()) as MenuAnalysisResponse;
    expect(firstJson.dishes).toHaveLength(2);
    expect(firstJson.topPicks).toEqual(['d1']);
    expect(await kv.get('free_scans:dev-1')).toBe('1');

    const secondRes = await handler.fetch(makeRequest('/v1/analyze-menu', { body: payload }), env);
    expect(secondRes.status).toBe(402);
    const secondJson = (await secondRes.json()) as { error: string; message: string };
    expect(secondJson.error).toBe('PAYMENT_REQUIRED');
  });

  it('test_unreadable_menu_does_not_burn_free_scan', async () => {
    const { env, kv } = makeEnv();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.revenuecat.com')) {
        return new Response(JSON.stringify({ active_entitlements: { items: [] } }), { status: 200 });
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        return makeGeminiSuccessPayload(
          makeSampleAnalysis({
            restaurantName: 'Unknown',
            rawDishes: [],
            topPicks: [],
            dishes: [],
          }),
        );
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });
    const res = await handler.fetch(
      makeRequest('/v1/analyze-menu', {
        body: {
          images: ['Ymx1cnJ5'],
          profile: makeProfile(),
          deviceId: 'dev-blur',
          rcAppUserId: '$RCAnonymousID:dev-blur',
          targetLanguage: 'en',
        },
      }),
      env,
    );

    expect(res.status).toBe(422);
    const json = (await res.json()) as { error: string; message: string };
    expect(json.error).toBe('UNREADABLE_MENU');
    expect(await kv.get('free_scans:dev-blur')).toBeNull();
  });

  it('test_premium_user_bypasses_free_limit', async () => {
    const { env, kv } = makeEnv();
    let rcCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('api.revenuecat.com')) {
        rcCalls += 1;
        expect((init?.headers as Record<string, string>)?.Authorization ?? new Headers(init?.headers).get('Authorization')).toBe(
          'Bearer sk_test_rc_key',
        );
        return new Response(
          JSON.stringify({
            active_entitlements: {
              items: [
                {
                  entitlement_id: 'Clean Plate Premium',
                  expires_at: Date.now() + 86_400_000,
                },
              ],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        return makeGeminiSuccessPayload(makeSampleAnalysis());
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });
    const payload = {
      images: ['ZmFrZS1pbWFnZQ=='],
      profile: makeProfile(),
      deviceId: 'dev-prem',
      rcAppUserId: 'rc-user-prem',
      targetLanguage: 'en',
    };

    const res1 = await handler.fetch(makeRequest('/v1/analyze-menu', { body: payload }), env);
    const res2 = await handler.fetch(makeRequest('/v1/analyze-menu', { body: payload }), env);
    const res3 = await handler.fetch(makeRequest('/v1/analyze-menu', { body: payload }), env);

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(res3.status).toBe(200);
    expect(await kv.get('free_scans:dev-prem')).toBeNull();
    // Subsequent calls hit KV cache instead of calling RevenueCat every time
    expect(rcCalls).toBe(1);
  });

  it('test_rescore_menu_gated_to_premium', async () => {
    const { env } = makeEnv();
    const rawDishes: ExtractedDish[] = [
      { id: 'swordfish', rawName: 'Grilled Swordfish Steak', rawDescription: 'Lemon herb butter', price: '$28' },
      { id: 'chicken', rawName: 'Grilled Chicken Breast', rawDescription: 'Steamed greens', price: '$20' },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('customers/free-user')) {
        return new Response(JSON.stringify({ active_entitlements: { items: [] } }), { status: 200 });
      }
      if (url.includes('customers/prem-user')) {
        return new Response(
          JSON.stringify({
            active_entitlements: {
              items: [{ lookup_key: 'Clean Plate Premium', expires_at: null }],
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        // Optimistic LLM marks swordfish as safe score 9 — deterministic post-check must override!
        return makeGeminiSuccessPayload({
          restaurantName: 'Harbor Grill',
          detectedLanguage: 'en',
          targetLanguage: 'en',
          rawDishes,
          topPicks: ['swordfish', 'chicken'],
          dishes: [
            {
              id: 'swordfish',
              dishName: 'Grilled Swordfish Steak',
              score: 9,
              safetyStatus: 'safe',
              calories: 410,
              macros: { protein: 44, carbs: 4, fat: 22, sodium: 430, fiber: 1 },
              modeInsights: ['Lean seafood'],
              warnings: [],
              benefits: ['High protein'],
            },
            {
              id: 'chicken',
              dishName: 'Grilled Chicken Breast',
              score: 8,
              safetyStatus: 'safe',
              calories: 380,
              macros: { protein: 42, carbs: 8, fat: 12, sodium: 390, fiber: 4 },
              modeInsights: ['Balanced protein'],
              warnings: [],
              benefits: ['High protein'],
            },
          ],
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });

    const freeRes = await handler.fetch(
      makeRequest('/v1/rescore-menu', {
        body: {
          rawDishes,
          profile: makeProfile({ primaryMode: 'pregnancy', trimester: 'second' }),
          rcAppUserId: 'free-user',
          targetLanguage: 'en',
        },
      }),
      env,
    );
    expect(freeRes.status).toBe(402);

    const premRes = await handler.fetch(
      makeRequest('/v1/rescore-menu', {
        body: {
          rawDishes,
          profile: makeProfile({ primaryMode: 'pregnancy', trimester: 'second' }),
          rcAppUserId: 'prem-user',
          targetLanguage: 'en',
        },
      }),
      env,
    );
    expect(premRes.status).toBe(200);
    const premJson = (await premRes.json()) as MenuAnalysisResponse;
    const swordfish = premJson.dishes.find((d) => d.id === 'swordfish')!;
    expect(swordfish.safetyStatus).toBe('avoid');
    expect(swordfish.score).toBeLessThanOrEqual(2);
    expect(premJson.topPicks).toEqual(['chicken']);
  });

  it('test_foreign_menu_returns_bilingual_waiter_hack', async () => {
    const { env } = makeEnv();
    let capturedGeminiBody: Record<string, unknown> | undefined;

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('api.revenuecat.com')) {
        return new Response(JSON.stringify({ active_entitlements: { items: [] } }), { status: 200 });
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        capturedGeminiBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return makeGeminiSuccessPayload({
          restaurantName: 'Casa Tapas',
          detectedLanguage: 'es',
          targetLanguage: 'en',
          rawDishes: [
            {
              id: 'es-1',
              rawName: 'Pollo a la Plancha con Patatas Fritas',
              rawDescription: 'Con salsa alioli',
              price: '€14',
            },
          ],
          topPicks: ['es-1'],
          dishes: [
            {
              id: 'es-1',
              dishName: 'Pollo a la Plancha con Patatas Fritas',
              translatedName: 'Grilled Chicken with French Fries',
              score: 6,
              safetyStatus: 'caution',
              calories: 640,
              macros: { protein: 38, carbs: 54, fat: 28, sugar: 3, sodium: 760, fiber: 4 },
              modeInsights: ['Grilled chicken is lean; swap fries and ask for aioli on the side.'],
              warnings: [],
              benefits: ['Good lean protein base'],
              waiterHack: {
                userLanguage: 'Could I have steamed vegetables instead of fries, with sauce on the side?',
                localLanguage: '¿Podría cambiar las patatas fritas por verduras al vapor y la salsa aparte, por favor?',
                projectedScoreBoost: 3,
              },
            },
          ],
        });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });
    const res = await handler.fetch(
      makeRequest('/v1/analyze-menu', {
        body: {
          images: ['c3BhbmlzaC1tZW51'],
          profile: makeProfile({ primaryMode: 'weight_loss_glp1', glp1Mode: true }),
          deviceId: 'dev-es',
          rcAppUserId: '$RCAnonymousID:dev-es',
          targetLanguage: 'en',
          feelingToday: 'bloated',
        },
      }),
      env,
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as MenuAnalysisResponse;
    expect(json.detectedLanguage).toBe('es');
    expect(json.targetLanguage).toBe('en');
    expect(json.dishes[0].translatedName).toBe('Grilled Chicken with French Fries');
    expect(json.dishes[0].waiterHack?.userLanguage).toBeTruthy();
    expect(json.dishes[0].waiterHack?.localLanguage).toBeTruthy();

    // Verify prompt injected active modes & bilingual waiter-hack instruction
    const systemText = JSON.stringify(capturedGeminiBody?.systemInstruction ?? '');
    expect(systemText).toContain('weight_loss_glp1');
    expect(systemText).toContain('bloated');
    expect(systemText).toContain('localLanguage');
  });

  it('Gemini upstream error returns 422 UNREADABLE_MENU without consuming free scan', async () => {
    const { env, kv } = makeEnv();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('api.revenuecat.com')) {
        return new Response(JSON.stringify({ active_entitlements: { items: [] } }), { status: 200 });
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response('Upstream error', { status: 503 });
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });
    const res = await handler.fetch(
      makeRequest('/v1/analyze-menu', {
        body: {
          images: ['ZmFrZQ=='],
          profile: makeProfile(),
          deviceId: 'dev-err',
          rcAppUserId: '$RCAnonymousID:dev-err',
          targetLanguage: 'en',
        },
      }),
      env,
    );

    expect(res.status).toBe(422);
    const json = (await res.json()) as { error: string };
    expect(json.error).toBe('UNREADABLE_MENU');
    expect(await kv.get('free_scans:dev-err')).toBeNull();
  });

  it('validates images count and BodyProfile before checking quota', async () => {
    const { env, kv } = makeEnv();
    const fetchMock = vi.fn();
    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });

    const res = await handler.fetch(
      makeRequest('/v1/analyze-menu', {
        body: {
          images: [],
          profile: makeProfile(),
          deviceId: 'dev-bad',
          rcAppUserId: '$RCAnonymousID:dev-bad',
          targetLanguage: 'en',
        },
      }),
      env,
    );

    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await kv.get('free_scans:dev-bad')).toBeNull();
  });

  it('resolves opaque RevenueCat v2 entitlement_id via project entitlements endpoint', async () => {
    const { env } = makeEnv();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/customers/')) {
        return new Response(
          JSON.stringify({
            active_entitlements: {
              items: [{ entitlement_id: 'entl12345', expires_at: Date.now() + 60_000 }],
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/entitlements')) {
        return new Response(
          JSON.stringify({
            items: [{ id: 'entl12345', lookup_key: 'Clean Plate Premium' }],
          }),
          { status: 200 },
        );
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        return makeGeminiSuccessPayload(makeSampleAnalysis());
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });
    const res = await handler.fetch(
      makeRequest('/v1/analyze-menu', {
        body: {
          images: ['ZmFrZQ=='],
          profile: makeProfile(),
          deviceId: 'dev-opaque',
          rcAppUserId: 'rc-opaque',
          targetLanguage: 'en',
        },
      }),
      env,
    );

    expect(res.status).toBe(200);
  });

  it('injects LEARNED POST-MEAL REACTIONS into Gemini prompt when recentReactions is provided', async () => {
    const { env } = makeEnv();
    let capturedGeminiBody: Record<string, unknown> | undefined;

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('api.revenuecat.com')) {
        return new Response(JSON.stringify({ active_entitlements: { items: [] } }), { status: 200 });
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        capturedGeminiBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return makeGeminiSuccessPayload(makeSampleAnalysis());
      }
      throw new Error(`Unexpected URL: ${url}`);
    });

    const handler = createHandler({ fetchFn: fetchMock as unknown as typeof fetch });
    const res = await handler.fetch(
      makeRequest('/v1/analyze-menu', {
        body: {
          images: ['ZmFrZQ=='],
          profile: makeProfile({
            recentReactions: [
              {
                id: 'rx-1',
                dishName: 'Garlic Cream Carbonara',
                restaurantName: 'Osteria Luna',
                symptom: 'bloated',
                createdAt: '2026-12-08T19:30:00.000Z',
              },
              {
                id: 'rx-2',
                dishName: 'Spicy Peanut Noodles',
                restaurantName: 'Wok House',
                symptom: 'itchy',
                createdAt: '2026-12-09T12:15:00.000Z',
              },
            ],
          }),
          deviceId: 'dev-learn',
          rcAppUserId: '$RCAnonymousID:dev-learn',
          targetLanguage: 'en',
        },
      }),
      env,
    );

    expect(res.status).toBe(200);
    const systemText = JSON.stringify(capturedGeminiBody?.systemInstruction ?? '');
    expect(systemText).toContain('LEARNED POST-MEAL REACTIONS');
    expect(systemText).toContain('Garlic Cream Carbonara (Osteria Luna): bloated');
    expect(systemText).toContain('Spicy Peanut Noodles (Wok House): itchy');
    expect(systemText).toContain('Matches past reaction');
  });
});
