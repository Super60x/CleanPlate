import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  checkSubscription,
  initializePurchases,
  presentCustomerCenter as openCustomerCenter,
  presentPaywall as openPaywall,
  restorePurchases as restoreStorePurchases,
  subscribeToCustomerInfoUpdates,
  type PaywallOutcome,
  type SubscriptionStatus,
} from '../services/purchases';

export interface SubscriptionContextValue {
  isPremium: boolean;
  isTrialing: boolean;
  expirationDate?: string;
  isLoading: boolean;
  refreshSubscription: () => Promise<SubscriptionStatus>;
  presentPaywall: () => Promise<PaywallOutcome>;
  presentCustomerCenter: () => Promise<void>;
  restorePurchases: () => Promise<{ isPremium: boolean; isTrialing: boolean }>;
}

const SubscriptionContext = createContext<SubscriptionContextValue | undefined>(undefined);

/**
 * Provides reactive RevenueCat subscription status (`Clean Plate Premium`),
 * Paywall v2 presentation, Customer Center, and Restore Purchases actions.
 */
export function SubscriptionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SubscriptionStatus>({
    isPremium: false,
    isTrialing: false,
  });
  const [isLoading, setIsLoading] = useState(true);

  const refreshSubscription = useCallback(async () => {
    const next = await checkSubscription();
    setStatus(next);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        await initializePurchases();
        const next = await checkSubscription();
        if (active) {
          setStatus(next);
        }
        const unsub = await subscribeToCustomerInfoUpdates((updated) => {
          if (active) {
            setStatus(updated);
          }
        });
        if (active) {
          unsubscribe = unsub;
        } else {
          unsub();
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const presentPaywall = useCallback(async (): Promise<PaywallOutcome> => {
    const outcome = await openPaywall();
    if (outcome === 'purchased' || outcome === 'restored') {
      await refreshSubscription();
    }
    return outcome;
  }, [refreshSubscription]);

  const presentCustomerCenter = useCallback(async () => {
    await openCustomerCenter();
    await refreshSubscription();
  }, [refreshSubscription]);

  const restorePurchases = useCallback(async () => {
    const restored = await restoreStorePurchases();
    await refreshSubscription();
    return restored;
  }, [refreshSubscription]);

  const value = useMemo<SubscriptionContextValue>(
    () => ({
      isPremium: status.isPremium,
      isTrialing: status.isTrialing,
      expirationDate: status.expirationDate,
      isLoading,
      refreshSubscription,
      presentPaywall,
      presentCustomerCenter,
      restorePurchases,
    }),
    [
      status,
      isLoading,
      refreshSubscription,
      presentPaywall,
      presentCustomerCenter,
      restorePurchases,
    ],
  );

  return (
    <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>
  );
}

/**
 * Returns the current SubscriptionContext value. Must be called inside `<SubscriptionProvider>`.
 */
export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used within a SubscriptionProvider.');
  }
  return ctx;
}
