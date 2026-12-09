import { describe, expect, it } from 'vitest';
import {
  BODY_MODES,
  DIETARY_STYLES,
  FEELING_TODAY_OPTIONS,
  SAFETY_STATUSES,
  TRIMESTERS,
  clampTableProfiles,
  validateBodyProfile,
  type BodyProfile,
  type FeelingToday,
  type MenuAnalysisResponse,
  type ScanHistoryItem,
} from '../shared/types';

describe('shared/types domain contract', () => {
  it('exposes the exact canonical domain enums', () => {
    expect(BODY_MODES).toEqual([
      'weight_loss_glp1',
      'pregnancy',
      'period_cycle',
      'blood_sugar_pcos',
      'allergies_gut',
      'clean_fitness',
    ]);
    expect(FEELING_TODAY_OPTIONS).toEqual([
      'bloated',
      'itchy',
      'low_energy',
      'post_workout',
      'light_appetite',
    ]);
    expect(SAFETY_STATUSES).toEqual(['safe', 'caution', 'avoid']);
    expect(DIETARY_STYLES).toEqual([
      'none',
      'vegetarian',
      'vegan',
      'pescatarian',
      'halal',
      'kosher',
      'gluten_free',
      'dairy_free',
    ]);
    expect(TRIMESTERS).toEqual(['first', 'second', 'third']);
  });

  it('validateBodyProfile accepts stacked modes, trims strings, and preserves optional fields', () => {
    const profile = validateBodyProfile({
      id: '  profile-1  ',
      label: '  Me  ',
      firstName: '  Sofia  ',
      primaryMode: 'pregnancy',
      secondaryMode: 'weight_loss_glp1',
      periodToday: true,
      trimester: 'second',
      periodSymptoms: ['bloating', 'fatigue'],
      glp1Mode: false,
      allergens: ['  peanuts ', '', 'shellfish'],
      dietaryStyles: ['gluten_free', 'pescatarian'],
      avoidIngredients: [' msg ', '  '],
      frustration: 'ingredient_safety',
      recentReactions: [
        {
          id: 'rx-1',
          dishName: '  Creamy Pasta  ',
          restaurantName: '  Trattoria Roma  ',
          symptom: 'bloated',
          createdAt: '2026-12-09T12:00:00.000Z',
        },
      ],
    });

    expect(profile).toEqual({
      id: 'profile-1',
      label: 'Me',
      firstName: 'Sofia',
      primaryMode: 'pregnancy',
      secondaryMode: 'weight_loss_glp1',
      periodToday: true,
      trimester: 'second',
      periodSymptoms: ['bloating', 'fatigue'],
      glp1Mode: false,
      allergens: ['peanuts', 'shellfish'],
      dietaryStyles: ['gluten_free', 'pescatarian'],
      avoidIngredients: ['msg'],
      frustration: 'ingredient_safety',
      recentReactions: [
        {
          id: 'rx-1',
          dishName: 'Creamy Pasta',
          restaurantName: 'Trattoria Roma',
          symptom: 'bloated',
          createdAt: '2026-12-09T12:00:00.000Z',
        },
      ],
    });
  });

  it('validateBodyProfile works alongside FeelingToday in ScanHistoryItem', () => {
    const profile = validateBodyProfile({
      id: 'me',
      label: 'Me',
      primaryMode: 'period_cycle',
      periodToday: true,
      allergens: [],
      dietaryStyles: ['none'],
      avoidIngredients: [],
    });

    const feelingToday: FeelingToday = 'bloated';
    const analysis: MenuAnalysisResponse = {
      restaurantName: 'Bistro Verde',
      detectedLanguage: 'es',
      targetLanguage: 'en',
      rawDishes: [
        {
          id: 'dish-1',
          rawName: 'Salmón a la plancha',
          rawDescription: 'Con verduras al vapor',
          price: '€18',
        },
      ],
      topPicks: ['dish-1'],
      dishes: [
        {
          id: 'dish-1',
          dishName: 'Salmón a la plancha',
          translatedName: 'Grilled Salmon',
          score: 9,
          safetyStatus: 'safe',
          calories: 480,
          macros: { protein: 38, carbs: 14, fat: 26, sodium: 420, fiber: 5 },
          modeInsights: ['High omega-3 and gentle on digestion'],
          warnings: [],
          benefits: ['Lean protein', 'Anti-inflammatory'],
          waiterHack: {
            userLanguage: 'Please ask for olive oil on the side.',
            localLanguage: 'Por favor, ¿puede servir el aceite aparte?',
            projectedScoreBoost: 1,
          },
          sourceCitations: ['NHS', 'FDA'],
        },
      ],
    };

    const historyItem: ScanHistoryItem = {
      id: 'scan-1',
      createdAt: '2026-12-08T20:00:00.000Z',
      profileId: profile.id,
      profileLabel: profile.label,
      feelingToday,
      analysis,
    };

    expect(historyItem.feelingToday).toBe('bloated');
    expect(historyItem.analysis.dishes[0].waiterHack?.localLanguage).toBeTruthy();
  });

  it('validateBodyProfile throws descriptive errors on invalid mode or missing required fields', () => {
    expect(() => validateBodyProfile(null)).toThrow(/object/i);
    expect(() =>
      validateBodyProfile({ label: 'Me', primaryMode: 'clean_fitness' }),
    ).toThrow(/id/i);
    expect(() =>
      validateBodyProfile({ id: '   ', label: 'Me', primaryMode: 'clean_fitness' }),
    ).toThrow(/id/i);
    expect(() =>
      validateBodyProfile({ id: 'me', label: '  ', primaryMode: 'clean_fitness' }),
    ).toThrow(/label/i);
    expect(() =>
      validateBodyProfile({ id: 'me', label: 'Me' }),
    ).toThrow(/primaryMode/i);
    expect(() =>
      validateBodyProfile({ id: 'me', label: 'Me', primaryMode: 'keto_magic' }),
    ).toThrow(/primaryMode.*keto_magic/i);
    expect(() =>
      validateBodyProfile({
        id: 'me',
        label: 'Me',
        primaryMode: 'clean_fitness',
        secondaryMode: 'invalid_mode',
      }),
    ).toThrow(/secondaryMode.*invalid_mode/i);
    expect(() =>
      validateBodyProfile({
        id: 'me',
        label: 'Me',
        primaryMode: 'pregnancy',
        trimester: 'fourth',
      }),
    ).toThrow(/trimester/i);
    expect(() =>
      validateBodyProfile({
        id: 'me',
        label: 'Me',
        primaryMode: 'clean_fitness',
        dietaryStyles: ['paleo'],
      }),
    ).toThrow(/dietaryStyles/i);
  });

  it('clampTableProfiles enforces max 3 profiles', () => {
    const makeProfile = (n: number): BodyProfile =>
      validateBodyProfile({
        id: `p-${n}`,
        label: `Guest ${n}`,
        primaryMode: 'clean_fitness',
        periodToday: false,
        allergens: [],
        dietaryStyles: ['none'],
        avoidIngredients: [],
      });

    const two = [makeProfile(1), makeProfile(2)];
    expect(clampTableProfiles(two)).toHaveLength(2);

    const four = [makeProfile(1), makeProfile(2), makeProfile(3), makeProfile(4)];
    const clamped = clampTableProfiles(four);
    expect(clamped).toHaveLength(3);
    expect(clamped.map((p) => p.id)).toEqual(['p-1', 'p-2', 'p-3']);
  });
});
