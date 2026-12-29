import type { DishScore, MenuAnalysisResponse, SafetyStatus } from '../../shared/types';

export type DishFilter =
  | 'all'
  | 'safe_only'
  | 'high_protein'
  | 'lowest_cal'
  | 'gentle_low_bloat';

const SAFETY_RANK: Record<SafetyStatus, number> = {
  safe: 0,
  caution: 1,
  avoid: 2,
};

const UNKNOWN_SODIUM_FALLBACK = 9999;

/**
 * Filters and sorts analyzed dishes according to the selected filter pill.
 * Always returns a fresh array without mutating the input.
 */
export function filterAndSortDishes(
  dishes: DishScore[],
  filter: DishFilter,
): DishScore[] {
  const copy = [...dishes];

  switch (filter) {
    case 'all':
      return copy.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return SAFETY_RANK[a.safetyStatus] - SAFETY_RANK[b.safetyStatus];
      });

    case 'safe_only':
      return copy
        .filter((dish) => dish.safetyStatus === 'safe')
        .sort((a, b) => b.score - a.score);

    case 'high_protein':
      return copy.sort((a, b) => {
        if (b.macros.protein !== a.macros.protein) {
          return b.macros.protein - a.macros.protein;
        }
        return b.score - a.score;
      });

    case 'lowest_cal':
      return copy.sort((a, b) => {
        if (a.calories !== b.calories) {
          return a.calories - b.calories;
        }
        return b.score - a.score;
      });

    case 'gentle_low_bloat':
      return copy
        .filter((dish) => dish.safetyStatus !== 'avoid')
        .sort((a, b) => {
          const safetyDiff = SAFETY_RANK[a.safetyStatus] - SAFETY_RANK[b.safetyStatus];
          if (safetyDiff !== 0) return safetyDiff;

          const sodiumA = a.macros.sodium ?? UNKNOWN_SODIUM_FALLBACK;
          const sodiumB = b.macros.sodium ?? UNKNOWN_SODIUM_FALLBACK;
          if (sodiumA !== sodiumB) return sodiumA - sodiumB;

          return b.score - a.score;
        });
  }
}

/**
 * Maps `analysis.topPicks` dish IDs to their `DishScore` objects in order,
 * deduplicating IDs and never returning any dish with `safetyStatus === 'avoid'`.
 */
export function getTopPickDishes(analysis: MenuAnalysisResponse): DishScore[] {
  const byId = new Map<string, DishScore>();
  for (const dish of analysis.dishes) {
    byId.set(dish.id, dish);
  }

  const seen = new Set<string>();
  const picks: DishScore[] = [];

  for (const id of analysis.topPicks) {
    if (seen.has(id)) continue;
    seen.add(id);

    const dish = byId.get(id);
    if (!dish || dish.safetyStatus === 'avoid') continue;

    picks.push(dish);
    if (picks.length >= 3) break;
  }

  return picks;
}

/**
 * Returns `true` when the dish includes a non-empty local-language waiter script
 * suitable for the bilingual "Show to Waiter" card.
 */
export function hasBilingualWaiterHack(dish: DishScore): boolean {
  return (
    typeof dish.waiterHack?.localLanguage === 'string' &&
    dish.waiterHack.localLanguage.trim().length > 0
  );
}
