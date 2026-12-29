import { describe, expect, it } from 'vitest';
import type { DishScore, MenuAnalysisResponse } from '../shared/types';
import {
  filterAndSortDishes,
  getTopPickDishes,
  hasBilingualWaiterHack,
} from '../src/utils/resultsHelpers';

function makeDish(overrides: Partial<DishScore> & { id: string; dishName: string }): DishScore {
  return {
    score: 7,
    safetyStatus: 'safe',
    calories: 500,
    macros: {
      protein: 30,
      carbs: 40,
      fat: 18,
      sodium: 500,
    },
    modeInsights: [],
    warnings: [],
    benefits: [],
    ...overrides,
  };
}

describe('resultsHelpers', () => {
  it('test_filter_safe_only_excludes_avoid_and_caution', () => {
    const dishes: DishScore[] = [
      makeDish({ id: 'd1', dishName: 'Grilled Sea Bass', safetyStatus: 'safe', score: 9 }),
      makeDish({ id: 'd2', dishName: 'Caesar Salad', safetyStatus: 'caution', score: 5 }),
      makeDish({ id: 'd3', dishName: 'Raw Oysters', safetyStatus: 'avoid', score: 1 }),
      makeDish({ id: 'd4', dishName: 'Herb Chicken Bowl', safetyStatus: 'safe', score: 8 }),
    ];

    const filtered = filterAndSortDishes(dishes, 'safe_only');
    expect(filtered.map((d) => d.id)).toEqual(['d1', 'd4']);
    expect(filtered.every((d) => d.safetyStatus === 'safe')).toBe(true);
  });

  it('test_filter_high_protein_and_lowest_cal_sort_correctly', () => {
    const dishes: DishScore[] = [
      makeDish({
        id: 'd1',
        dishName: 'Garden Salad',
        calories: 280,
        macros: { protein: 12, carbs: 22, fat: 14 },
        score: 8,
      }),
      makeDish({
        id: 'd2',
        dishName: 'Double Grilled Chicken',
        calories: 620,
        macros: { protein: 58, carbs: 18, fat: 20 },
        score: 9,
      }),
      makeDish({
        id: 'd3',
        dishName: 'Salmon & Quinoa',
        calories: 510,
        macros: { protein: 42, carbs: 36, fat: 22 },
        score: 9,
      }),
    ];

    const byProtein = filterAndSortDishes(dishes, 'high_protein');
    expect(byProtein.map((d) => d.id)).toEqual(['d2', 'd3', 'd1']);

    const byCalories = filterAndSortDishes(dishes, 'lowest_cal');
    expect(byCalories.map((d) => d.id)).toEqual(['d1', 'd3', 'd2']);
  });

  it('test_filter_gentle_low_bloat_prioritizes_low_sodium_safe_dishes', () => {
    const dishes: DishScore[] = [
      makeDish({
        id: 'avoid-low-na',
        dishName: 'Raw Tuna Tartare',
        safetyStatus: 'avoid',
        score: 2,
        macros: { protein: 28, carbs: 4, fat: 8, sodium: 180 },
      }),
      makeDish({
        id: 'caution-low-na',
        dishName: 'Creamy Risotto',
        safetyStatus: 'caution',
        score: 5,
        macros: { protein: 14, carbs: 64, fat: 24, sodium: 320 },
      }),
      makeDish({
        id: 'safe-high-na',
        dishName: 'Miso Ramen Bowl',
        safetyStatus: 'safe',
        score: 8,
        macros: { protein: 26, carbs: 55, fat: 14, sodium: 1450 },
      }),
      makeDish({
        id: 'safe-low-na',
        dishName: 'Steamed Cod & Greens',
        safetyStatus: 'safe',
        score: 9,
        macros: { protein: 36, carbs: 18, fat: 10, sodium: 260 },
      }),
    ];

    const gentle = filterAndSortDishes(dishes, 'gentle_low_bloat');
    expect(gentle.map((d) => d.id)).toEqual([
      'safe-low-na',
      'safe-high-na',
      'caution-low-na',
    ]);
    expect(gentle.some((d) => d.safetyStatus === 'avoid')).toBe(false);
  });

  it('test_top_picks_never_includes_avoid_dishes', () => {
    const analysis: MenuAnalysisResponse = {
      restaurantName: 'Bistro Verde',
      detectedLanguage: 'fr',
      targetLanguage: 'en',
      rawDishes: [],
      topPicks: ['avoid-1', 'safe-1', 'caution-1', 'missing-id'],
      dishes: [
        makeDish({ id: 'avoid-1', dishName: 'Steak Tartare', safetyStatus: 'avoid', score: 2 }),
        makeDish({ id: 'safe-1', dishName: 'Grilled Dorade', safetyStatus: 'safe', score: 9 }),
        makeDish({ id: 'caution-1', dishName: 'Duck Confit', safetyStatus: 'caution', score: 6 }),
      ],
    };

    const picks = getTopPickDishes(analysis);
    expect(picks.map((d) => d.id)).toEqual(['safe-1', 'caution-1']);
    expect(picks.some((d) => d.safetyStatus === 'avoid')).toBe(false);
  });

  it('test_bilingual_waiter_hack_detection', () => {
    const withLocal = makeDish({
      id: 'd-fr',
      dishName: 'Salade César',
      waiterHack: {
        userLanguage: 'Could I have the dressing on the side?',
        localLanguage: 'Pourrais-je avoir la sauce à part, s’il vous plaît ?',
        projectedScoreBoost: 3,
      },
    });

    const englishOnly = makeDish({
      id: 'd-en',
      dishName: 'Grilled Chicken',
      waiterHack: {
        userLanguage: 'Please grill with olive oil instead of butter.',
        localLanguage: '   ',
      },
    });

    const noHack = makeDish({
      id: 'd-none',
      dishName: 'Steamed Vegetables',
    });

    expect(hasBilingualWaiterHack(withLocal)).toBe(true);
    expect(hasBilingualWaiterHack(englishOnly)).toBe(false);
    expect(hasBilingualWaiterHack(noHack)).toBe(false);
  });
});
