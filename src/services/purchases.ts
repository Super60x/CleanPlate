import type { CustomerInfo } from 'react-native-purchases';
import { RC_APPLE_KEY, RC_GOOGLE_KEY } from './config';

export const ENTITLEMENT_ID = 'Clean Plate Premium';

export interface SubscriptionStatus {
  isPremium: boolean;
  isTrialing: boolean;
  expirationDate?: string;
}

export type PaywallOutcome = 'purchased' | 'restored' | 'cancelled' | 'error';

const APPLE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';
const GOOGLE_SUBSCRIPTIONS_URL = 'https://play.google.com/store/account/subscriptions';

let initPromise: Promise<boolean> | null = null;

async function getPurchasesModule() {
  const mod = await import('react-native-purchases');
  return mod.default;
}

async function getPurchasesUIModule() {
  return import('react-native-purchases-ui');
}

async function getReactNativeModule() {
  return import('react-native');
}

function getPlatformApiKey(os: string): string {
  if (os === 'ios') return RC_APPLE_KEY;
  if (os === 'android') return RC_GOOGLE_KEY;
  return '';
}

function parseSubscriptionStatus(customerInfo: CustomerInfo): SubscriptionStatus {
  const entitlement = customerInfo.entitlements?.active?.[ENTITLEMENT_ID];
  const isPremium = Boolean(entitlement?.isActive);
  const isTrialing =
    isPremium && String(entitlement?.periodType ?? '').toUpperCase() === 'TRIAL';
  const expirationDate = entitlement?.expirationDate ?? undefined;

  return {
    isPremium,
    isTrialing,
    ...(expirationDate ? { expirationDate } : {}),
  };
}

/**
 * Initializes the RevenueCat SDK once in anonymous-first mode.
 * Returns false if running without a platform key or native module.
 */
export async function initializePurchases(): Promise<boolean> {
  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      const [{ Platform }, Purchases] = await Promise.all([
        getReactNativeModule(),
        getPurchasesModule(),
      ]);

      const apiKey = getPlatformApiKey(Platform.OS);
      if (!apiKey) {
        initPromise = null;
        return false;
      }

      const alreadyConfigured = await Purchases.isConfigured().catch(() => false);
      if (!alreadyConfigured) {
        Purchases.configure({ apiKey });
      }
      return true;
    } catch {
      initPromise = null;
      return false;
    }
  })();

  return initPromise;
}

/**
 * Returns the active anonymous or identified RevenueCat App User ID, or '' if unavailable.
 */
export async function getAppUserId(): Promise<string> {
  try {
    const initialized = await initializePurchases();
    if (!initialized) {
      return '';
    }
    const Purchases = await getPurchasesModule();
    return (await Purchases.getAppUserID()) ?? '';
  } catch {
    return '';
  }
}

/**
 * Checks whether the current subscriber has an active Clean Plate Premium entitlement.
 */
export async function checkSubscription(): Promise<SubscriptionStatus> {
  try {
    const initialized = await initializePurchases();
    if (!initialized) {
      return { isPremium: false, isTrialing: false };
    }
    const Purchases = await getPurchasesModule();
    const customerInfo = await Purchases.getCustomerInfo();
    return parseSubscriptionStatus(customerInfo);
  } catch {
    return { isPremium: false, isTrialing: false };
  }
}

/**
 * Presents the RevenueCat Paywall v2 sheet when Clean Plate Premium is needed.
 */
export async function presentPaywall(): Promise<PaywallOutcome> {
  try {
    const initialized = await initializePurchases();
    if (!initialized) {
      return 'error';
    }

    const { default: RevenueCatUI, PAYWALL_RESULT } = await getPurchasesUIModule();

    let result = await RevenueCatUI.presentPaywallIfNeeded({
      requiredEntitlementIdentifier: ENTITLEMENT_ID,
      displayCloseButton: true,
    });

    if (result === PAYWALL_RESULT.NOT_PRESENTED) {
      result = await RevenueCatUI.presentPaywall({ displayCloseButton: true });
    }

    switch (result) {
      case PAYWALL_RESULT.PURCHASED:
        return 'purchased';
      case PAYWALL_RESULT.RESTORED:
        return 'restored';
      case PAYWALL_RESULT.CANCELLED:
        return 'cancelled';
      default:
        return 'error';
    }
  } catch {
    return 'error';
  }
}

/**
 * Opens RevenueCat Customer Center with a store subscription URL fallback.
 */
export async function presentCustomerCenter(): Promise<void> {
  try {
    const initialized = await initializePurchases();
    if (initialized) {
      const { default: RevenueCatUI } = await getPurchasesUIModule();
      await RevenueCatUI.presentCustomerCenter();
      return;
    }
  } catch {
    // Fall through to native store subscription management URL.
  }

  try {
    const { Linking, Platform } = await getReactNativeModule();
    const fallbackUrl =
      Platform.OS === 'android' ? GOOGLE_SUBSCRIPTIONS_URL : APPLE_SUBSCRIPTIONS_URL;
    await Linking.openURL(fallbackUrl);
  } catch {
    // Ignore if Linking is unavailable in non-UI environments.
  }
}

/**
 * Restores previous App Store / Play Store purchases and returns updated status.
 */
export async function restorePurchases(): Promise<{ isPremium: boolean; isTrialing: boolean }> {
  try {
    const initialized = await initializePurchases();
    if (!initialized) {
      return { isPremium: false, isTrialing: false };
    }
    const Purchases = await getPurchasesModule();
    const customerInfo = await Purchases.restorePurchases();
    const status = parseSubscriptionStatus(customerInfo);
    return { isPremium: status.isPremium, isTrialing: status.isTrialing };
  } catch {
    return { isPremium: false, isTrialing: false };
  }
}

/**
 * Subscribes to live RevenueCat customer info updates and returns an unsubscribe callback.
 */
export async function subscribeToCustomerInfoUpdates(
  onUpdate: (status: SubscriptionStatus) => void,
): Promise<() => void> {
  try {
    const initialized = await initializePurchases();
    if (!initialized) {
      return () => undefined;
    }
    const Purchases = await getPurchasesModule();
    const listener = (info: CustomerInfo) => {
      onUpdate(parseSubscriptionStatus(info));
    };
    Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(listener);
    };
  } catch {
    return () => undefined;
  }
}
