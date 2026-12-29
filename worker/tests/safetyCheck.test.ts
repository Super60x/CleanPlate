import { describe, expect, it } from 'vitest';
import type { BodyProfile, DishScore } from '../../shared/types';
import { OFFICIAL_SOURCES as SHARED_OFFICIAL_SOURCES } from '../../shared/sources';
import {
  OFFICIAL_SOURCES,
  applySafetyPostCheck,
  computeTopPicks,
} from '../src/safetyCheck';

function makeProfile(overrides: Partial<BodyProfile> = {}): BodyProfile {
  return {
    id: 'profile-1',
    label: 'Me',
    primaryMode: 'clean_fitness',
    periodToday: false,
    allergens: [],
    dietaryStyles: ['none'],
    avoidIngredients: [],
    ...overrides,
  };
}

function makeDish(overrides: Partial<DishScore> = {}): DishScore {
  return {
    id: 'dish-1',
    dishName: 'Grilled Chicken & Greens',
    score: 8,
    safetyStatus: 'safe',
    calories: 450,
    macros: {
      protein: 40,
      carbs: 20,
      fat: 16,
      sugar: 4,
      sodium: 520,
      fiber: 6,
    },
    modeInsights: [],
    warnings: [],
    benefits: ['High lean protein'],
    ...overrides,
  };
}

describe('safetyCheck deterministic post-check & guidelines', () => {
  it('test_allergen_overrides_high_protein_score', () => {
    const profile = makeProfile({
      primaryMode: 'clean_fitness',
      allergens: ['peanuts'],
    });
    const llmDish = makeDish({
      id: 'salmon-peanut',
      dishName: 'Peanut Crusted Salmon',
      score: 9,
      safetyStatus: 'safe',
      macros: { protein: 42, carbs: 14, fat: 24, sodium: 480, fiber: 3 },
    });

    const [checked] = applySafetyPostCheck([llmDish], profile);

    expect(checked.safetyStatus).toBe('avoid');
    expect(checked.score).toBeLessThanOrEqual(2);
    expect(checked.warnings.some((w) => /peanut/i.test(w))).toBe(true);
    expect(
      checked.sourceCitations?.some((c) => c === 'FDA' || c === 'EU 1169/2011'),
    ).toBe(true);
  });

  it('test_pregnancy_flags_caesar_brie_swordfish_tartare', () => {
    const profile = makeProfile({
      primaryMode: 'pregnancy',
      trimester: 'second',
    });

    const dishes: DishScore[] = [
      makeDish({ id: 'brie', dishName: 'Warm Brie & Fig Tartine', score: 8, safetyStatus: 'safe' }),
      makeDish({ id: 'swordfish', dishName: 'Grilled Swordfish Steak', score: 9, safetyStatus: 'safe' }),
      makeDish({ id: 'tartare', dishName: 'Yellowfin Tuna Tartare', score: 9, safetyStatus: 'safe' }),
      makeDish({ id: 'caesar', dishName: 'Classic Caesar Salad', score: 8, safetyStatus: 'safe' }),
    ];

    const checked = applySafetyPostCheck(dishes, profile);

    for (const dish of checked) {
      expect(['avoid', 'caution']).toContain(dish.safetyStatus);
      expect(dish.safetyStatus).not.toBe('safe');
      expect(dish.warnings.length).toBeGreaterThan(0);
      expect(
        dish.sourceCitations?.some((c) => ['FDA', 'CDC', 'NHS', 'ACOG'].includes(c)),
      ).toBe(true);
    }

    // Swordfish (high-mercury) and Tuna Tartare (raw fish) and Brie (unpasteurized soft cheese) must be avoid
    expect(checked.find((d) => d.id === 'swordfish')?.safetyStatus).toBe('avoid');
    expect(checked.find((d) => d.id === 'tartare')?.safetyStatus).toBe('avoid');
    expect(checked.find((d) => d.id === 'brie')?.safetyStatus).toBe('avoid');
  });

  it('test_pregnancy_overrides_weight_loss_conflict', () => {
    const profile = makeProfile({
      primaryMode: 'pregnancy',
      secondaryMode: 'weight_loss_glp1',
      glp1Mode: true,
    });

    const dishes: DishScore[] = [
      makeDish({
        id: 'unsafe-swordfish',
        dishName: 'Light Grilled Swordfish with Lemon',
        score: 10,
        safetyStatus: 'safe',
        calories: 320,
        macros: { protein: 45, carbs: 4, fat: 12, sodium: 380, fiber: 1 },
      }),
      makeDish({
        id: 'unsafe-tartare',
        dishName: 'Low-Calorie Salmon Tartare',
        score: 9,
        safetyStatus: 'safe',
        calories: 280,
        macros: { protein: 34, carbs: 6, fat: 11, sodium: 410, fiber: 1 },
      }),
      makeDish({
        id: 'safe-salmon',
        dishName: 'Fully Cooked Herb Baked Salmon & Quinoa',
        score: 8,
        safetyStatus: 'safe',
        calories: 460,
        macros: { protein: 38, carbs: 32, fat: 18, sodium: 450, fiber: 5 },
      }),
      makeDish({
        id: 'safe-chicken',
        dishName: 'Grilled Chicken Breast & Steamed Broccoli',
        score: 7,
        safetyStatus: 'safe',
        calories: 390,
        macros: { protein: 42, carbs: 14, fat: 14, sodium: 430, fiber: 6 },
      }),
    ];

    const checked = applySafetyPostCheck(dishes, profile);
    const topPicks = computeTopPicks(checked);

    expect(topPicks).not.toContain('unsafe-swordfish');
    expect(topPicks).not.toContain('unsafe-tartare');
    expect(topPicks).toEqual(['safe-salmon', 'safe-chicken']);
  });

  it('test_period_and_feeling_bloated_flags_high_sodium', () => {
    const periodProfile = makeProfile({
      primaryMode: 'clean_fitness',
      periodToday: true,
    });
    const bloatedProfile = makeProfile({
      primaryMode: 'clean_fitness',
      periodToday: false,
    });

    const saltyDish = makeDish({
      id: 'ramen',
      dishName: 'Tonkotsu Ramen Bowl',
      score: 8,
      safetyStatus: 'safe',
      macros: { protein: 28, carbs: 62, fat: 24, sodium: 1850, fiber: 3 },
    });

    const [periodChecked] = applySafetyPostCheck([saltyDish], periodProfile);
    expect(periodChecked.safetyStatus).toBe('caution');
    expect(
      [...periodChecked.warnings, ...periodChecked.modeInsights].some((t) =>
        /sodium|bloat/i.test(t),
      ),
    ).toBe(true);
    expect(periodChecked.sourceCitations).toContain('NHS');

    const [bloatedChecked] = applySafetyPostCheck([saltyDish], bloatedProfile, 'bloated');
    expect(bloatedChecked.safetyStatus).toBe('caution');
    expect(
      [...bloatedChecked.warnings, ...bloatedChecked.modeInsights].some((t) =>
        /sodium|bloat/i.test(t),
      ),
    ).toBe(true);
    expect(bloatedChecked.sourceCitations).toContain('NHS');
  });

  it('test_glp1_flags_deep_fried_greasy', () => {
    const profile = makeProfile({
      primaryMode: 'weight_loss_glp1',
      glp1Mode: true,
    });

    const greasyDish = makeDish({
      id: 'nachos',
      dishName: 'Deep Fried Loaded Nachos',
      score: 7,
      safetyStatus: 'safe',
      calories: 1120,
      macros: { protein: 24, carbs: 88, fat: 68, sodium: 1620, fiber: 6 },
    });

    const [checked] = applySafetyPostCheck([greasyDish], profile);

    expect(['caution', 'avoid']).toContain(checked.safetyStatus);
    expect(
      [...checked.warnings, ...checked.modeInsights].some((t) =>
        /fried|greasy|heavy|nausea|fat/i.test(t),
      ),
    ).toBe(true);
  });

  it('computeTopPicks returns only safe dishes sorted by score descending up to limit', () => {
    const dishes: DishScore[] = [
      makeDish({ id: 'avoid-high', score: 10, safetyStatus: 'avoid' }),
      makeDish({ id: 'caution-high', score: 9, safetyStatus: 'caution' }),
      makeDish({ id: 'safe-7', score: 7, safetyStatus: 'safe' }),
      makeDish({ id: 'safe-9', score: 9, safetyStatus: 'safe' }),
      makeDish({ id: 'safe-8', score: 8, safetyStatus: 'safe' }),
      makeDish({ id: 'safe-6', score: 6, safetyStatus: 'safe' }),
    ];

    expect(computeTopPicks(dishes)).toEqual(['safe-9', 'safe-8', 'safe-7']);
    expect(computeTopPicks(dishes, 2)).toEqual(['safe-9', 'safe-8']);
  });

  it('exports official sources consistently in worker and shared/sources.ts with compliant copy', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(7);
    expect(OFFICIAL_SOURCES).toEqual(SHARED_OFFICIAL_SOURCES);

    const authorities = OFFICIAL_SOURCES.map((s) => s.authority);
    for (const expected of ['FDA', 'EU 1169/2011', 'NHS', 'CDC', 'ACOG', 'ADA', 'NIH']) {
      expect(authorities).toContain(expected);
    }

    for (const source of OFFICIAL_SOURCES) {
      expect(source.url).toMatch(/^https:\/\//);
      expect(source.topic).not.toMatch(/medically approved|FDA approved/i);
    }
  });

  it('flags blood_sugar_pcos high sugar and glycemic load with ADA citation', () => {
    const profile = makeProfile({
      primaryMode: 'blood_sugar_pcos',
    });

    const sweetDish = makeDish({
      id: 'sweet-glaze',
      dishName: 'Caramel Glazed Waffles',
      score: 7,
      safetyStatus: 'safe',
      calories: 720,
      macros: { protein: 10, carbs: 94, fat: 26, sugar: 46, sodium: 480, fiber: 2 },
    });

    const [checked] = applySafetyPostCheck([sweetDish], profile);
    expect(checked.safetyStatus).toBe('caution');
    expect(checked.score).toBeLessThanOrEqual(4);
    expect(checked.sourceCitations).toContain('ADA');
    expect(checked.warnings.some((w) => /ADA|glucose|sugar/i.test(w))).toBe(true);
  });

  it('enforces EU 1169/2011 allergens and avoidIngredients while respecting explicit -free labels', () => {
    const profile = makeProfile({
      allergens: ['mustard', 'peanuts'],
      dietaryStyles: ['gluten_free'],
      avoidIngredients: ['cilantro'],
    });

    const dishes: DishScore[] = [
      makeDish({
        id: 'dijon-chicken',
        dishName: 'Honey Dijon Chicken',
        score: 8,
        safetyStatus: 'safe',
      }),
      makeDish({
        id: 'gf-pasta',
        dishName: 'Gluten-Free Pasta Primavera',
        score: 8,
        safetyStatus: 'safe',
      }),
      makeDish({
        id: 'cilantro-bowl',
        dishName: 'Cilantro Lime Rice Bowl',
        score: 8,
        safetyStatus: 'safe',
      }),
    ];

    const checked = applySafetyPostCheck(dishes, profile);

    const dijon = checked.find((d) => d.id === 'dijon-chicken')!;
    expect(dijon.safetyStatus).toBe('avoid');
    expect(dijon.score).toBeLessThanOrEqual(2);
    expect(dijon.sourceCitations).toContain('EU 1169/2011');

    const gfPasta = checked.find((d) => d.id === 'gf-pasta')!;
    expect(gfPasta.safetyStatus).toBe('safe');

    const cilantro = checked.find((d) => d.id === 'cilantro-bowl')!;
    expect(cilantro.safetyStatus).toBe('avoid');
    expect(cilantro.score).toBeLessThanOrEqual(2);
  });

  it('does not let lactose-free bypass milk allergy check', () => {
    const milkAllergyProfile = makeProfile({
      allergens: ['milk'],
    });
    const lactoseFreeYogurt = makeDish({
      id: 'lf-yogurt',
      dishName: 'Lactose-Free Greek Yogurt Parfait',
      score: 8,
      safetyStatus: 'safe',
    });

    const [checkedAllergy] = applySafetyPostCheck([lactoseFreeYogurt], milkAllergyProfile);
    expect(checkedAllergy.safetyStatus).toBe('avoid');
    expect(checkedAllergy.score).toBeLessThanOrEqual(2);
    expect(checkedAllergy.sourceCitations).toContain('FDA');

    const dairyFreeDietaryProfile = makeProfile({
      dietaryStyles: ['dairy_free'],
    });
    const [checkedDietary] = applySafetyPostCheck([lactoseFreeYogurt], dairyFreeDietaryProfile);
    expect(checkedDietary.safetyStatus).toBe('safe');
  });

  it('matches hazards and safe labels only against dish identity, not LLM benefits or modeInsights', () => {
    const wheatAllergyProfile = makeProfile({
      allergens: ['wheat'],
    });
    const gfDietaryProfile = makeProfile({
      dietaryStyles: ['gluten_free'],
    });
    const fettuccine = makeDish({
      id: 'wheat-fettuccine',
      dishName: 'Wheat Fettuccine Alfredo',
      score: 7,
      safetyStatus: 'safe',
      modeInsights: ['Ask for gluten-free pasta substitution'],
    });

    const [checkedWheat] = applySafetyPostCheck([fettuccine], wheatAllergyProfile);
    expect(checkedWheat.safetyStatus).toBe('avoid');
    expect(checkedWheat.score).toBeLessThanOrEqual(2);

    const [checkedGf] = applySafetyPostCheck([fettuccine], gfDietaryProfile);
    expect(checkedGf.safetyStatus).toBe('avoid');
    expect(checkedGf.score).toBeLessThanOrEqual(2);

    const glp1Profile = makeProfile({
      primaryMode: 'weight_loss_glp1',
      glp1Mode: true,
    });
    const steamedCod = makeDish({
      id: 'steamed-cod',
      dishName: 'Steamed Lemon Cod & Greens',
      score: 9,
      safetyStatus: 'safe',
      calories: 360,
      macros: { protein: 36, carbs: 8, fat: 12, sodium: 410, fiber: 4 },
      modeInsights: ['Lighter than deep fried alternatives'],
      benefits: ['High lean protein without heavy sauces'],
    });

    const [checkedCod] = applySafetyPostCheck([steamedCod], glp1Profile);
    expect(checkedCod.safetyStatus).toBe('safe');
    expect(checkedCod.warnings).toHaveLength(0);
  });
});
