import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BodyProfile, ExtractedDish, MenuAnalysisResponse, ScanHistoryItem } from '../shared/types';

const secureStoreData = new Map<string, string>();
const asyncStorageData = new Map<string, string>();

const getItemAsyncMock = vi.fn(async (key: string) => secureStoreData.get(key) ?? null);
const setItemAsyncMock = vi.fn(async (key: string, value: string) => {
  secureStoreData.set(key, value);
});

vi.mock('expo-secure-store', () => ({
  getItemAsync: getItemAsyncMock,
  setItemAsync: setItemAsyncMock,
}));

const asyncStorageMock = {
  getItem: vi.fn(async (key: string) => asyncStorageData.get(key) ?? null),
  setItem: vi.fn(async (key: string, value: string) => {
    asyncStorageData.set(key, value);
  }),
  removeItem: vi.fn(async (key: string) => {
    asyncStorageData.delete(key);
  }),
  multiRemove: vi.fn(async (keys: readonly string[]) => {
    for (const key of keys) {
      asyncStorageData.delete(key);
    }
  }),
};

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: asyncStorageMock,
}));

const getLocalesMock = vi.fn(() => [
  {
    languageTag: 'nl-NL',
    languageCode: 'nl',
  },
]);

vi.mock('expo-localization', () => ({
  getLocales: getLocalesMock,
}));

const manipulateAsyncMock = vi.fn(async (uri: string) => ({
  uri: `${uri}.resized.jpg`,
  width: 1280,
  height: 960,
  base64: `b64:${uri}`,
}));

vi.mock('expo-image-manipulator', () => ({
  manipulateAsync: manipulateAsyncMock,
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
}));

function makeProfile(id: string, label = 'Me'): BodyProfile {
  return {
    id,
    label,
    primaryMode: 'clean_fitness',
    periodToday: false,
    allergens: [],
    dietaryStyles: ['none'],
    avoidIngredients: [],
  };
}

describe('CleanPlate 2.0 client services', () => {
  beforeEach(() => {
    secureStoreData.clear();
    asyncStorageData.clear();
    vi.clearAllMocks();
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://cleanplate-worker.example.com';
    getLocalesMock.mockReturnValue([{ languageTag: 'nl-NL', languageCode: 'nl' }]);
  });

  it('test_device_id_persists_in_secure_store', async () => {
    const { getOrCreateDeviceId } = await import('../src/services/deviceId');

    const [concurrentA, concurrentB] = await Promise.all([
      getOrCreateDeviceId(),
      getOrCreateDeviceId(),
    ]);
    expect(concurrentA).toBe(concurrentB);
    expect(concurrentA).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(setItemAsyncMock).toHaveBeenCalledTimes(1);
    expect(setItemAsyncMock).toHaveBeenCalledWith('cleanplate_device_id', concurrentA);

    const nextId = await getOrCreateDeviceId();
    expect(nextId).toBe(concurrentA);
    expect(setItemAsyncMock).toHaveBeenCalledTimes(1);
  });

  it('test_table_profiles_capped_at_three', async () => {
    const { loadTableProfiles, saveTableProfiles } = await import('../src/services/storage');

    const fourProfiles = [
      makeProfile('p1', 'Me'),
      makeProfile('p2', 'Partner'),
      makeProfile('p3', 'Mom'),
      makeProfile('p4', 'Friend'),
    ];

    const saved = await saveTableProfiles(fourProfiles);
    expect(saved).toHaveLength(3);
    expect(saved.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);

    const loaded = await loadTableProfiles();
    expect(loaded).toHaveLength(3);
    expect(loaded.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
  });

  it('test_api_maps_402_and_422_to_typed_errors', async () => {
    const { analyzeMenuImages, PaymentRequiredError, UnreadableMenuError } = await import(
      '../src/services/api'
    );
    const profile = makeProfile('p1');

    const fetch402 = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          error: 'PAYMENT_REQUIRED',
          message: 'Complimentary scan already used.',
        }),
        { status: 402, headers: { 'Content-Type': 'application/json' } },
      );
    });

    await expect(
      analyzeMenuImages(['file:///menu.jpg'], profile, undefined, {
        fetchFn: fetch402 as unknown as typeof fetch,
        prepareImages: async () => ['base64-image'],
        getDeviceId: async () => 'device-uuid-123',
        getAppUserId: async () => 'rc-user-123',
      }),
    ).rejects.toBeInstanceOf(PaymentRequiredError);

    const fetch422 = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          error: 'UNREADABLE_MENU',
          message: 'No dishes could be read from this photo.',
        }),
        { status: 422, headers: { 'Content-Type': 'application/json' } },
      );
    });

    await expect(
      analyzeMenuImages(['file:///blurry.jpg'], profile, 'bloated', {
        fetchFn: fetch422 as unknown as typeof fetch,
        prepareImages: async () => ['base64-image'],
        getDeviceId: async () => 'device-uuid-123',
        getAppUserId: async () => 'rc-user-123',
      }),
    ).rejects.toBeInstanceOf(UnreadableMenuError);
  });

  it('test_api_sends_locale_target_language_and_app_token', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://cleanplate-worker.example.com';
    process.env.EXPO_PUBLIC_APP_CLIENT_TOKEN = 'client-secret-token-xyz';
    vi.resetModules();

    const { analyzeMenuImages, getDefaultTargetLanguage } = await import('../src/services/api');
    expect(getDefaultTargetLanguage()).toBe('nl');

    getLocalesMock.mockReturnValueOnce([]);
    expect(getDefaultTargetLanguage()).toBe('en');

    const mockAnalysis: MenuAnalysisResponse = {
      restaurantName: 'La Casa',
      detectedLanguage: 'es',
      targetLanguage: 'nl',
      rawDishes: [{ id: 'd1', rawName: 'Pollo a la plancha' }],
      topPicks: ['d1'],
      dishes: [
        {
          id: 'd1',
          dishName: 'Pollo a la plancha',
          translatedName: 'Gegrilde kip',
          score: 9,
          safetyStatus: 'safe',
          calories: 410,
          macros: { protein: 42, carbs: 8, fat: 18 },
          modeInsights: ['High lean protein'],
          warnings: [],
          benefits: ['Clean preparation'],
        },
      ],
    };

    const fetchOk = vi.fn(async () => {
      return new Response(JSON.stringify(mockAnalysis), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const profile = makeProfile('p1');
    const result = await analyzeMenuImages(['file:///menu1.jpg'], profile, 'post_workout', {
      fetchFn: fetchOk as unknown as typeof fetch,
      prepareImages: async () => ['img-b64-1'],
      getDeviceId: async () => 'device-uuid-999',
      getAppUserId: async () => 'rc-app-user-999',
    });

    expect(result.restaurantName).toBe('La Casa');
    expect(fetchOk).toHaveBeenCalledTimes(1);

    const [url, init] = fetchOk.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://cleanplate-worker.example.com/v1/analyze-menu');
    expect(init.method).toBe('POST');

    const headers = init.headers as Record<string, string>;
    expect(headers['X-App-Token']).toBe('client-secret-token-xyz');

    const sentBody = JSON.parse(String(init.body));
    expect(sentBody.targetLanguage).toBe('nl');
    expect(sentBody.deviceId).toBe('device-uuid-999');
    expect(sentBody.rcAppUserId).toBe('rc-app-user-999');
    expect(sentBody.feelingToday).toBe('post_workout');
    expect(sentBody.images).toEqual(['img-b64-1']);
  });

  it('test_rescore_menu_throws_payment_required_on_402', async () => {
    process.env.EXPO_PUBLIC_API_BASE_URL = 'https://cleanplate-worker.example.com';
    process.env.EXPO_PUBLIC_APP_CLIENT_TOKEN = 'client-secret-token-xyz';

    const { rescoreMenu, PaymentRequiredError } = await import('../src/services/api');
    const rawDishes: ExtractedDish[] = [{ id: 'd1', rawName: 'Caesar Salad' }];
    const profile = makeProfile('p2', 'Partner');

    const fetch402 = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          error: 'PAYMENT_REQUIRED',
          message: 'Table Mode rescoring requires Clean Plate Premium.',
        }),
        { status: 402, headers: { 'Content-Type': 'application/json' } },
      );
    });

    await expect(
      rescoreMenu(rawDishes, profile, undefined, {
        fetchFn: fetch402 as unknown as typeof fetch,
        getAppUserId: async () => 'rc-free-user',
      }),
    ).rejects.toBeInstanceOf(PaymentRequiredError);

    expect(fetch402).toHaveBeenCalledTimes(1);
    const [url] = fetch402.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://cleanplate-worker.example.com/v1/rescore-menu');
  });

  it('prepares up to 5 menu images at 1280px JPEG 0.75 and manages scan history/local reset safely', async () => {
    const { prepareMenuImages } = await import('../src/services/api');
    const { getOrCreateDeviceId } = await import('../src/services/deviceId');
    const {
      savePrimaryProfile,
      loadPrimaryProfile,
      saveScanHistoryItem,
      renameScanHistoryItem,
      deleteScanHistoryItem,
      loadScanHistory,
      setOnboardingCompleted,
      isOnboardingCompleted,
      clearAllLocalData,
    } = await import('../src/services/storage');

    const prepared = await prepareMenuImages([
      'file:///1.jpg',
      'file:///2.jpg',
      'file:///3.jpg',
      'file:///4.jpg',
      'file:///5.jpg',
      'file:///6.jpg',
    ]);
    expect(prepared).toHaveLength(5);
    expect(manipulateAsyncMock).toHaveBeenCalledTimes(5);
    expect(manipulateAsyncMock).toHaveBeenCalledWith(
      'file:///1.jpg',
      [{ resize: { width: 1280 } }],
      { compress: 0.75, format: 'jpeg', base64: true },
    );

    const deviceId = await getOrCreateDeviceId();
    const profile = makeProfile('me');
    await savePrimaryProfile(profile);
    await setOnboardingCompleted(true);
    expect(await isOnboardingCompleted()).toBe(true);

    const item: ScanHistoryItem = {
      id: 'scan-1',
      createdAt: '2026-12-08T12:00:00.000Z',
      profileId: 'me',
      profileLabel: 'Me',
      analysis: {
        restaurantName: 'Old Bistro',
        detectedLanguage: 'en',
        targetLanguage: 'en',
        rawDishes: [],
        topPicks: [],
        dishes: [],
      },
    };

    await saveScanHistoryItem(item);
    await renameScanHistoryItem('scan-1', 'New Bistro');
    expect((await loadScanHistory())[0].analysis.restaurantName).toBe('New Bistro');

    await deleteScanHistoryItem('scan-1');
    expect(await loadScanHistory()).toEqual([]);

    await clearAllLocalData();
    expect(await loadPrimaryProfile()).toBeNull();
    expect(await isOnboardingCompleted()).toBe(false);
    // Keychain deviceId must survive clearAllLocalData
    expect(await getOrCreateDeviceId()).toBe(deviceId);
  });

  it('configures RevenueCat anonymously, reads Clean Plate Premium entitlement, and falls back for Customer Center', async () => {
    process.env.EXPO_PUBLIC_RC_APPLE_KEY = 'appl_test_key';
    vi.resetModules();

    const configureMock = vi.fn();
    const isConfiguredMock = vi.fn(async () => false);
    const getAppUserIDMock = vi.fn(async () => '$RCAnonymousID:abc123');
    const getCustomerInfoMock = vi.fn(async () => ({
      entitlements: {
        active: {
          'Clean Plate Premium': {
            identifier: 'Clean Plate Premium',
            isActive: true,
            periodType: 'TRIAL',
            expirationDate: '2026-12-16T00:00:00Z',
          },
        },
      },
    }));
    const restorePurchasesMock = vi.fn(async () => ({
      entitlements: { active: {} },
    }));

    const presentPaywallIfNeededMock = vi.fn(async () => 'PURCHASED');
    const presentPaywallMock = vi.fn(async () => 'CANCELLED');
    const presentCustomerCenterMock = vi.fn(async () => {
      throw new Error('Customer center unavailable');
    });
    const openURLMock = vi.fn(async () => true);

    vi.doMock('react-native', () => ({
      Platform: { OS: 'ios' },
      Linking: { openURL: openURLMock },
    }));
    vi.doMock('react-native-purchases', () => ({
      default: {
        configure: configureMock,
        isConfigured: isConfiguredMock,
        getAppUserID: getAppUserIDMock,
        getCustomerInfo: getCustomerInfoMock,
        restorePurchases: restorePurchasesMock,
      },
    }));
    vi.doMock('react-native-purchases-ui', () => ({
      default: {
        presentPaywallIfNeeded: presentPaywallIfNeededMock,
        presentPaywall: presentPaywallMock,
        presentCustomerCenter: presentCustomerCenterMock,
      },
      PAYWALL_RESULT: {
        NOT_PRESENTED: 'NOT_PRESENTED',
        ERROR: 'ERROR',
        CANCELLED: 'CANCELLED',
        PURCHASED: 'PURCHASED',
        RESTORED: 'RESTORED',
      },
    }));

    const purchases = await import('../src/services/purchases');
    expect(purchases.ENTITLEMENT_ID).toBe('Clean Plate Premium');
    expect(await purchases.initializePurchases()).toBe(true);
    expect(await purchases.initializePurchases()).toBe(true);
    expect(configureMock).toHaveBeenCalledTimes(1);
    expect(configureMock).toHaveBeenCalledWith({ apiKey: 'appl_test_key' });

    expect(await purchases.getAppUserId()).toBe('$RCAnonymousID:abc123');
    expect(await purchases.checkSubscription()).toEqual({
      isPremium: true,
      isTrialing: true,
      expirationDate: '2026-12-16T00:00:00Z',
    });

    expect(await purchases.presentPaywall()).toBe('purchased');
    expect(presentPaywallIfNeededMock).toHaveBeenCalledWith({
      requiredEntitlementIdentifier: 'Clean Plate Premium',
      displayCloseButton: true,
    });

    await purchases.presentCustomerCenter();
    expect(openURLMock).toHaveBeenCalledWith('https://apps.apple.com/account/subscriptions');

    expect(await purchases.restorePurchases()).toEqual({
      isPremium: false,
      isTrialing: false,
    });
  });

  it('presentPaywall returns restored and does not call presentPaywall() when presentPaywallIfNeeded returns NOT_PRESENTED', async () => {
    process.env.EXPO_PUBLIC_RC_APPLE_KEY = 'appl_test_key';
    vi.resetModules();

    const presentPaywallIfNeededMock = vi.fn(async () => 'NOT_PRESENTED');
    const presentPaywallMock = vi.fn(async () => 'CANCELLED');

    vi.doMock('react-native', () => ({
      Platform: { OS: 'ios' },
      Linking: { openURL: vi.fn(async () => true) },
    }));
    vi.doMock('react-native-purchases', () => ({
      default: {
        configure: vi.fn(),
        isConfigured: vi.fn(async () => true),
        getAppUserID: vi.fn(async () => '$RCAnonymousID:already-pro'),
        getCustomerInfo: vi.fn(),
        restorePurchases: vi.fn(),
      },
    }));
    vi.doMock('react-native-purchases-ui', () => ({
      default: {
        presentPaywallIfNeeded: presentPaywallIfNeededMock,
        presentPaywall: presentPaywallMock,
        presentCustomerCenter: vi.fn(),
      },
      PAYWALL_RESULT: {
        NOT_PRESENTED: 'NOT_PRESENTED',
        ERROR: 'ERROR',
        CANCELLED: 'CANCELLED',
        PURCHASED: 'PURCHASED',
        RESTORED: 'RESTORED',
      },
    }));

    const purchases = await import('../src/services/purchases');
    const outcome = await purchases.presentPaywall();

    expect(outcome).toBe('restored');
    expect(presentPaywallIfNeededMock).toHaveBeenCalledTimes(1);
    expect(presentPaywallMock).not.toHaveBeenCalled();
  });

  it('throws a clear error when EXPO_PUBLIC_API_BASE_URL is empty', async () => {
    delete process.env.EXPO_PUBLIC_API_BASE_URL;
    vi.resetModules();

    const { analyzeMenuImages } = await import('../src/services/api');
    await expect(
      analyzeMenuImages(['file:///menu.jpg'], makeProfile('p1'), undefined, {
        fetchFn: vi.fn() as unknown as typeof fetch,
        prepareImages: async () => ['base64-image'],
        getDeviceId: async () => 'device-uuid-123',
        getAppUserId: async () => 'rc-user-123',
      }),
    ).rejects.toThrow(/EXPO_PUBLIC_API_BASE_URL/);
  });

  it('logMealReaction appends reactions to primaryProfile, caps at 20, and persists to AsyncStorage', async () => {
    const { savePrimaryProfile, loadPrimaryProfile, logMealReaction } = await import(
      '../src/services/storage'
    );

    expect(
      await logMealReaction({
        dishName: 'Orphan Dish',
        restaurantName: 'No Profile',
        symptom: 'bloated',
      }),
    ).toBeNull();

    await savePrimaryProfile(makeProfile('me'));

    for (let i = 1; i <= 22; i += 1) {
      await logMealReaction({
        dishName: `Dish ${i}`,
        restaurantName: 'Bistro Test',
        symptom: i % 2 === 0 ? 'itchy' : 'bloated',
      });
    }

    const loaded = await loadPrimaryProfile();
    expect(loaded).not.toBeNull();
    expect(loaded?.recentReactions).toHaveLength(20);
    expect(loaded?.recentReactions?.[0].dishName).toBe('Dish 3');
    expect(loaded?.recentReactions?.[19].dishName).toBe('Dish 22');
    expect(loaded?.recentReactions?.[19].symptom).toBe('itchy');
    expect(loaded?.recentReactions?.[19].restaurantName).toBe('Bistro Test');
    expect(loaded?.recentReactions?.[19].id).toBeTruthy();
    expect(loaded?.recentReactions?.[19].createdAt).toBeTruthy();

    const { deleteMealReaction } = await import('../src/services/storage');
    const targetId = loaded!.recentReactions![0].id;
    const afterDelete = await deleteMealReaction(targetId);
    expect(afterDelete?.recentReactions).toHaveLength(19);
    expect(afterDelete?.recentReactions?.some((r) => r.id === targetId)).toBe(false);
  });
});
