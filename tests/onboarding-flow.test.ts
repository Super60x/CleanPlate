import { describe, expect, it } from 'vitest';
import { validateBodyProfile } from '../shared/types';
import {
  buildProfileFromDraft,
  canAdvanceStep,
  createInitialOnboardingDraft,
  getBranchStepConfig,
  getSampleDishForProfile,
  type OnboardingDraft,
} from '../src/components/onboarding/onboardingLogic';

describe('onboardingLogic — branching, compliance, preview, and profile builder', () => {
  it('test_branch_config_adapts_to_each_primary_mode', () => {
    const pregnancy = getBranchStepConfig('pregnancy');
    expect(pregnancy.kind).toBe('trimester');
    expect(pregnancy.options.map((o) => o.id)).toEqual(['first', 'second', 'third']);
    expect(pregnancy.previewChecklist && pregnancy.previewChecklist.length).toBeGreaterThanOrEqual(3);

    const period = getBranchStepConfig('period_cycle');
    expect(period.kind).toBe('period_symptoms');
    expect(period.multiSelect).toBe(true);
    expect(period.options.map((o) => o.id)).toEqual(['cramps', 'bloating', 'fatigue', 'cravings']);

    const weightLoss = getBranchStepConfig('weight_loss_glp1');
    expect(weightLoss.kind).toBe('glp1_toggle');
    expect(weightLoss.title.toLowerCase()).toContain('glp-1');

    const bloodSugar = getBranchStepConfig('blood_sugar_pcos');
    expect(bloodSugar.kind).toBe('blood_sugar_focus');
    expect(bloodSugar.options.length).toBeGreaterThanOrEqual(2);

    const allergies = getBranchStepConfig('allergies_gut');
    expect(allergies.kind).toBe('allergens_select');
    expect(allergies.multiSelect).toBe(true);
    expect(allergies.options.length).toBeGreaterThanOrEqual(14); // FDA Top 9 + EU 14

    const fitness = getBranchStepConfig('clean_fitness');
    expect(fitness.kind).toBe('fitness_focus');
    expect(fitness.options.length).toBeGreaterThanOrEqual(2);
  });

  it('test_screen_7_blocks_advance_until_guideline_disclaimer_accepted', () => {
    const draft: OnboardingDraft = {
      ...createInitialOnboardingDraft(),
      primaryMode: 'pregnancy',
      trimester: 'second',
      disclaimerAccepted: false,
    };

    // Step index 6 is Screen 7 (Official Sources & Guideline 1.4.1 acknowledgment)
    expect(canAdvanceStep(6, draft)).toBe(false);

    const acceptedDraft: OnboardingDraft = {
      ...draft,
      disclaimerAccepted: true,
    };
    expect(canAdvanceStep(6, acceptedDraft)).toBe(true);

    // Step index 2 (Screen 3: Primary Mode) also requires a mode selection
    expect(canAdvanceStep(2, createInitialOnboardingDraft())).toBe(false);
    expect(canAdvanceStep(2, draft)).toBe(true);
  });

  it('test_sample_dish_preview_matches_user_mode_and_has_waiter_hack', () => {
    const pregnancySample = getSampleDishForProfile({
      ...createInitialOnboardingDraft(),
      primaryMode: 'pregnancy',
      trimester: 'first',
    });
    expect(pregnancySample.dishName.toLowerCase()).toMatch(/caesar|cheese/);
    expect(pregnancySample.waiterHackUser.length).toBeGreaterThan(10);
    expect(pregnancySample.afterScore).toBeGreaterThan(pregnancySample.beforeScore);
    expect(pregnancySample.sourceTags).toEqual(expect.arrayContaining(['FDA', 'NHS']));

    const periodSample = getSampleDishForProfile({
      ...createInitialOnboardingDraft(),
      primaryMode: 'period_cycle',
      periodSymptoms: ['bloating', 'cramps'],
    });
    expect(periodSample.flaggedReason.toLowerCase()).toMatch(/sodium|bloat/);
    expect(periodSample.waiterHackUser.toLowerCase()).toMatch(/iron|broth|sodium|greens|bok choy/);
    expect(periodSample.afterScore).toBeGreaterThan(periodSample.beforeScore);

    const glp1Sample = getSampleDishForProfile({
      ...createInitialOnboardingDraft(),
      primaryMode: 'weight_loss_glp1',
      glp1Mode: true,
    });
    expect(glp1Sample.flaggedReason.toLowerCase()).toMatch(/cream|portion|heavy|glp-1/);
    expect(glp1Sample.waiterHackUser.length).toBeGreaterThan(10);
    expect(glp1Sample.afterCalories).toBeLessThan(glp1Sample.calories);
    expect(glp1Sample.afterScore).toBeGreaterThan(glp1Sample.beforeScore);

    const allergySample = getSampleDishForProfile({
      ...createInitialOnboardingDraft(),
      primaryMode: 'allergies_gut',
      allergens: ['peanuts'],
    });
    expect(allergySample.dishName.toLowerCase()).toContain('pad thai');
    expect(allergySample.safetyStatus).toBe('avoid');
    expect(allergySample.waiterHackUser.toLowerCase()).toContain('peanut');
  });

  it('test_build_profile_from_draft_produces_valid_body_profile', () => {
    const draft: OnboardingDraft = {
      ...createInitialOnboardingDraft(),
      firstName: '  Maya  ',
      primaryMode: 'pregnancy',
      secondaryMode: 'allergies_gut',
      trimester: 'second',
      allergens: ['peanuts', 'shellfish', 'peanuts'],
      dietaryStyles: ['gluten_free'],
      avoidIngredients: ['  msg  ', ''],
      frustration: 'ingredient_safety',
      disclaimerAccepted: true,
    };

    const profile = buildProfileFromDraft(draft);
    const validated = validateBodyProfile(profile);

    expect(validated.id).toBe('me');
    expect(validated.label).toBe('Me');
    expect(validated.firstName).toBe('Maya');
    expect(validated.primaryMode).toBe('pregnancy');
    expect(validated.secondaryMode).toBe('allergies_gut');
    expect(validated.trimester).toBe('second');
    expect(validated.allergens).toEqual(['peanuts', 'shellfish']);
    expect(validated.dietaryStyles).toEqual(['gluten_free']);
    expect(validated.avoidIngredients).toEqual(['msg']);
    expect(validated.frustration).toBe('ingredient_safety');
    expect(validated.periodToday).toBe(false);
  });
});
