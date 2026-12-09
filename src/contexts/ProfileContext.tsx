import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  BodyProfile,
  FeelingToday,
  MealReaction,
  ScanHistoryItem,
} from '../../shared/types';
import {
  clearAllLocalData,
  deleteMealReaction as deleteMealReactionInStorage,
  deleteScanHistoryItem,
  isOnboardingCompleted,
  loadPrimaryProfile,
  loadScanHistory,
  loadTableProfiles,
  logMealReaction as logMealReactionInStorage,
  renameScanHistoryItem,
  savePrimaryProfile,
  saveScanHistoryItem,
  saveTableProfiles,
  setOnboardingCompleted,
} from '../services/storage';

export interface ProfileContextValue {
  primaryProfile: BodyProfile | null;
  tableProfiles: BodyProfile[];
  feelingToday: FeelingToday | undefined;
  scanHistory: ScanHistoryItem[];
  onboardingCompleted: boolean;
  isLoading: boolean;
  saveProfile: (profile: BodyProfile) => Promise<void>;
  updateTableProfiles: (profiles: BodyProfile[]) => Promise<BodyProfile[]>;
  logMealReaction: (reaction: Omit<MealReaction, 'id' | 'createdAt'>) => Promise<BodyProfile | null>;
  deleteMealReaction: (id: string) => Promise<BodyProfile | null>;
  setFeelingToday: (feeling: FeelingToday | undefined) => void;
  toggleFeelingToday: (feeling: FeelingToday) => void;
  addScanToHistory: (item: ScanHistoryItem) => Promise<ScanHistoryItem[]>;
  renameScan: (id: string, restaurantName: string) => Promise<ScanHistoryItem[]>;
  deleteScan: (id: string) => Promise<ScanHistoryItem[]>;
  completeOnboarding: (completed?: boolean) => Promise<void>;
  clearAllData: () => Promise<void>;
  refreshFromStorage: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue | undefined>(undefined);

/**
 * Provides active Body & Life Mode profile, Table Mode guest profiles (max 3),
 * daily `feelingToday` toggle, onboarding gate state, and local scan history.
 */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const [primaryProfile, setPrimaryProfile] = useState<BodyProfile | null>(null);
  const [tableProfiles, setTableProfiles] = useState<BodyProfile[]>([]);
  const [feelingToday, setFeelingToday] = useState<FeelingToday | undefined>(undefined);
  const [scanHistory, setScanHistory] = useState<ScanHistoryItem[]>([]);
  const [onboardingCompleted, setOnboardingState] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const refreshFromStorage = useCallback(async () => {
    setIsLoading(true);
    try {
      const [profile, tables, history, completed] = await Promise.all([
        loadPrimaryProfile(),
        loadTableProfiles(),
        loadScanHistory(),
        isOnboardingCompleted(),
      ]);
      setPrimaryProfile(profile);
      setTableProfiles(tables);
      setScanHistory(history);
      setOnboardingState(completed);
    } catch (error) {
      console.warn('Failed to load profile data from storage:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshFromStorage();
  }, [refreshFromStorage]);

  const saveProfile = useCallback(async (profile: BodyProfile) => {
    await savePrimaryProfile(profile);
    setPrimaryProfile(profile);
  }, []);

  const updateTableProfiles = useCallback(async (profiles: BodyProfile[]) => {
    const clamped = await saveTableProfiles(profiles);
    setTableProfiles(clamped);
    return clamped;
  }, []);

  const logMealReaction = useCallback(
    async (reaction: Omit<MealReaction, 'id' | 'createdAt'>) => {
      const updated = await logMealReactionInStorage(reaction);
      if (updated) {
        setPrimaryProfile(updated);
      }
      return updated;
    },
    [],
  );

  const deleteMealReaction = useCallback(async (id: string) => {
    const updated = await deleteMealReactionInStorage(id);
    if (updated) {
      setPrimaryProfile(updated);
    }
    return updated;
  }, []);

  const toggleFeelingToday = useCallback((feeling: FeelingToday) => {
    setFeelingToday((current) => (current === feeling ? undefined : feeling));
  }, []);

  const addScanToHistory = useCallback(async (item: ScanHistoryItem) => {
    const updated = await saveScanHistoryItem(item);
    setScanHistory(updated);
    return updated;
  }, []);

  const renameScan = useCallback(async (id: string, restaurantName: string) => {
    const updated = await renameScanHistoryItem(id, restaurantName);
    setScanHistory(updated);
    return updated;
  }, []);

  const deleteScan = useCallback(async (id: string) => {
    const updated = await deleteScanHistoryItem(id);
    setScanHistory(updated);
    return updated;
  }, []);

  const completeOnboarding = useCallback(async (completed = true) => {
    await setOnboardingCompleted(completed);
    setOnboardingState(completed);
  }, []);

  const clearAllData = useCallback(async () => {
    await clearAllLocalData();
    setPrimaryProfile(null);
    setTableProfiles([]);
    setFeelingToday(undefined);
    setScanHistory([]);
    setOnboardingState(false);
  }, []);

  const value = useMemo<ProfileContextValue>(
    () => ({
      primaryProfile,
      tableProfiles,
      feelingToday,
      scanHistory,
      onboardingCompleted,
      isLoading,
      saveProfile,
      updateTableProfiles,
      logMealReaction,
      deleteMealReaction,
      setFeelingToday,
      toggleFeelingToday,
      addScanToHistory,
      renameScan,
      deleteScan,
      completeOnboarding,
      clearAllData,
      refreshFromStorage,
    }),
    [
      primaryProfile,
      tableProfiles,
      feelingToday,
      scanHistory,
      onboardingCompleted,
      isLoading,
      saveProfile,
      updateTableProfiles,
      logMealReaction,
      deleteMealReaction,
      toggleFeelingToday,
      addScanToHistory,
      renameScan,
      deleteScan,
      completeOnboarding,
      clearAllData,
      refreshFromStorage,
    ],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

/**
 * Returns the current ProfileContext value. Must be called inside `<ProfileProvider>`.
 */
export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) {
    throw new Error('useProfile must be used within a ProfileProvider.');
  }
  return ctx;
}
