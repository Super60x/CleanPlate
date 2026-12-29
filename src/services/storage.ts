import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clampTableProfiles,
  validateBodyProfile,
  type BodyProfile,
  type MealReaction,
  type ScanHistoryItem,
} from '../../shared/types';

export const MAX_RECENT_REACTIONS = 20;

export const PRIMARY_PROFILE_KEY = 'cleanplate_primary_profile';
export const TABLE_PROFILES_KEY = 'cleanplate_table_profiles';
export const SCAN_HISTORY_KEY = 'cleanplate_scan_history';
export const ONBOARDING_COMPLETED_KEY = 'cleanplate_onboarding_completed';

async function readJson<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

function isScanHistoryItem(value: unknown): value is ScanHistoryItem {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.createdAt === 'string' &&
    typeof item.profileId === 'string' &&
    typeof item.profileLabel === 'string' &&
    typeof item.analysis === 'object' &&
    item.analysis !== null
  );
}

/**
 * Loads and validates the user's primary BodyProfile from AsyncStorage.
 */
export async function loadPrimaryProfile(): Promise<BodyProfile | null> {
  const raw = await readJson<unknown>(PRIMARY_PROFILE_KEY);
  if (!raw) return null;
  try {
    return validateBodyProfile(raw);
  } catch {
    return null;
  }
}

/**
 * Validates and persists the user's primary BodyProfile to AsyncStorage.
 */
export async function savePrimaryProfile(profile: BodyProfile): Promise<void> {
  const validated = validateBodyProfile(profile);
  await writeJson(PRIMARY_PROFILE_KEY, validated);
}

/**
 * Appends a post-meal reaction to the primary BodyProfile (keeping the most recent 20)
 * and persists the updated profile to AsyncStorage.
 */
export async function logMealReaction(
  reaction: Omit<MealReaction, 'id' | 'createdAt'>,
): Promise<BodyProfile | null> {
  const profile = await loadPrimaryProfile();
  if (!profile) return null;

  const entry: MealReaction = {
    id: `reaction_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    dishName: reaction.dishName.trim(),
    restaurantName: reaction.restaurantName.trim() || 'Menu Dish',
    symptom: reaction.symptom,
    createdAt: new Date().toISOString(),
  };

  const existing = profile.recentReactions ?? [];
  const updatedReactions = [...existing, entry].slice(-MAX_RECENT_REACTIONS);
  const updatedProfile = validateBodyProfile({
    ...profile,
    recentReactions: updatedReactions,
  });

  await savePrimaryProfile(updatedProfile);
  return updatedProfile;
}

/**
 * Removes a post-meal reaction by ID from the primary BodyProfile and persists to AsyncStorage.
 */
export async function deleteMealReaction(id: string): Promise<BodyProfile | null> {
  const profile = await loadPrimaryProfile();
  if (!profile) return null;

  const existing = profile.recentReactions ?? [];
  const updatedReactions = existing.filter((entry) => entry.id !== id);
  const updatedProfile = validateBodyProfile({
    ...profile,
    recentReactions: updatedReactions,
  });

  await savePrimaryProfile(updatedProfile);
  return updatedProfile;
}

/**
 * Loads saved Table Mode guest profiles, clamped to at most 3 profiles.
 */
export async function loadTableProfiles(): Promise<BodyProfile[]> {
  const raw = await readJson<unknown>(TABLE_PROFILES_KEY);
  if (!Array.isArray(raw)) return [];

  const valid: BodyProfile[] = [];
  for (const entry of raw) {
    try {
      valid.push(validateBodyProfile(entry));
    } catch {
      // Skip corrupted entries rather than failing the whole list.
    }
  }
  return clampTableProfiles(valid);
}

/**
 * Validates, clamps to at most 3 profiles, and persists Table Mode profiles.
 */
export async function saveTableProfiles(profiles: BodyProfile[]): Promise<BodyProfile[]> {
  const validated = profiles.map((profile) => validateBodyProfile(profile));
  const clamped = clampTableProfiles(validated);
  await writeJson(TABLE_PROFILES_KEY, clamped);
  return clamped;
}

/**
 * Loads local menu scan history items from AsyncStorage.
 */
export async function loadScanHistory(): Promise<ScanHistoryItem[]> {
  const raw = await readJson<unknown>(SCAN_HISTORY_KEY);
  if (!Array.isArray(raw)) return [];
  return raw.filter(isScanHistoryItem);
}

/**
 * Prepends (or updates by ID) a menu scan in local history and persists it.
 */
export async function saveScanHistoryItem(item: ScanHistoryItem): Promise<ScanHistoryItem[]> {
  const existing = await loadScanHistory();
  const updated = [item, ...existing.filter((entry) => entry.id !== item.id)];
  await writeJson(SCAN_HISTORY_KEY, updated);
  return updated;
}

/**
 * Updates the restaurant name of a saved scan history item.
 */
export async function renameScanHistoryItem(
  id: string,
  restaurantName: string,
): Promise<ScanHistoryItem[]> {
  const trimmed = restaurantName.trim();
  const existing = await loadScanHistory();
  if (trimmed.length === 0) return existing;

  const updated = existing.map((entry) =>
    entry.id === id
      ? {
          ...entry,
          analysis: {
            ...entry.analysis,
            restaurantName: trimmed,
          },
        }
      : entry,
  );
  await writeJson(SCAN_HISTORY_KEY, updated);
  return updated;
}

/**
 * Removes a scan history item by ID and persists the updated list.
 */
export async function deleteScanHistoryItem(id: string): Promise<ScanHistoryItem[]> {
  const existing = await loadScanHistory();
  const updated = existing.filter((entry) => entry.id !== id);
  await writeJson(SCAN_HISTORY_KEY, updated);
  return updated;
}

/**
 * Returns whether the user has completed the initial onboarding flow.
 */
export async function isOnboardingCompleted(): Promise<boolean> {
  const value = await AsyncStorage.getItem(ONBOARDING_COMPLETED_KEY);
  return value === 'true';
}

/**
 * Persists the onboarding completion state.
 */
export async function setOnboardingCompleted(completed: boolean): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, completed ? 'true' : 'false');
}

/**
 * Clears all local AsyncStorage user data (profiles, history, onboarding flag)
 * while intentionally preserving the Keychain `deviceId` used for quota integrity.
 */
export async function clearAllLocalData(): Promise<void> {
  await AsyncStorage.multiRemove([
    PRIMARY_PROFILE_KEY,
    TABLE_PROFILES_KEY,
    SCAN_HISTORY_KEY,
    ONBOARDING_COMPLETED_KEY,
  ]);
}
