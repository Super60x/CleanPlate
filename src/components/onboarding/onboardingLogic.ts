import {
  validateBodyProfile,
  type BodyMode,
  type BodyProfile,
  type DietaryStyle,
  type OnboardingFrustration,
  type PeriodSymptom,
  type SafetyStatus,
  type Trimester,
} from '../../../shared/types';

export const TOTAL_ONBOARDING_STEPS = 10;

export type BloodSugarFocus = 'low_gi' | 'steady_energy' | 'pcos_balance';
export type FitnessFocus = 'high_protein' | 'whole_foods' | 'post_workout';

export interface OnboardingDraft {
  firstName: string;
  primaryMode: BodyMode | null;
  secondaryMode?: BodyMode;
  trimester?: Trimester;
  periodSymptoms: PeriodSymptom[];
  periodToday: boolean;
  glp1Mode: boolean;
  bloodSugarFocus?: BloodSugarFocus;
  fitnessFocus?: FitnessFocus;
  dietaryStyles: DietaryStyle[];
  allergens: string[];
  avoidIngredients: string[];
  frustration?: OnboardingFrustration;
  disclaimerAccepted: boolean;
}

export interface BodyModeMeta {
  id: BodyMode;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: string;
  tagline: string;
}

export const BODY_MODE_LIST: BodyModeMeta[] = [
  {
    id: 'weight_loss_glp1',
    label: 'Weight Loss & GLP-1',
    shortLabel: 'Weight & GLP-1',
    subtitle: 'Lighter portions, gentle digestion, high satiety without hidden cream or oils.',
    icon: 'leaf-outline',
    tagline: 'Gentle, high-protein portions',
  },
  {
    id: 'pregnancy',
    label: 'Pregnancy & Postpartum',
    shortLabel: 'Pregnancy',
    subtitle: 'Flags raw egg, soft cheeses, high-mercury fish, and unpasteurized ingredients.',
    icon: 'heart-outline',
    tagline: 'Mom & baby safety filters',
  },
  {
    id: 'period_cycle',
    label: 'Period & Cycle Support',
    shortLabel: 'Cycle Support',
    subtitle: 'Prioritizes iron, magnesium, and anti-bloating swaps for every phase.',
    icon: 'moon-outline',
    tagline: 'Anti-bloat & iron-rich picks',
  },
  {
    id: 'blood_sugar_pcos',
    label: 'Blood Sugar & PCOS',
    shortLabel: 'Blood Sugar',
    subtitle: 'Balances protein, fiber, and low-glycemic carbs to avoid energy crashes.',
    icon: 'pulse-outline',
    tagline: 'Steady glucose & low-GI focus',
  },
  {
    id: 'allergies_gut',
    label: 'Allergies & Sensitive Gut',
    shortLabel: 'Allergies & Gut',
    subtitle: 'Strict FDA Top 9 & EU 14 allergen watch plus cross-contact waiter scripts.',
    icon: 'shield-checkmark-outline',
    tagline: 'Zero-guesswork allergen watch',
  },
  {
    id: 'clean_fitness',
    label: 'Clean Eating & Fitness',
    shortLabel: 'Clean Fitness',
    subtitle: 'Whole-food ingredients, lean protein density, and transparent macro estimates.',
    icon: 'barbell-outline',
    tagline: 'High-protein, whole-food clarity',
  },
];

export const BODY_MODE_BY_ID: Record<BodyMode, BodyModeMeta> = BODY_MODE_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BodyMode, BodyModeMeta>,
);

export interface AllergenOption {
  id: string;
  label: string;
  group: 'FDA Top 9' | 'EU 14';
}

export const TOP_ALLERGENS: AllergenOption[] = [
  { id: 'peanuts', label: 'Peanuts', group: 'FDA Top 9' },
  { id: 'tree_nuts', label: 'Tree Nuts', group: 'FDA Top 9' },
  { id: 'milk', label: 'Milk / Dairy', group: 'FDA Top 9' },
  { id: 'eggs', label: 'Eggs', group: 'FDA Top 9' },
  { id: 'shellfish', label: 'Shellfish', group: 'FDA Top 9' },
  { id: 'fish', label: 'Fish', group: 'FDA Top 9' },
  { id: 'wheat', label: 'Wheat / Gluten', group: 'FDA Top 9' },
  { id: 'soy', label: 'Soy', group: 'FDA Top 9' },
  { id: 'sesame', label: 'Sesame', group: 'FDA Top 9' },
  { id: 'celery', label: 'Celery', group: 'EU 14' },
  { id: 'mustard', label: 'Mustard', group: 'EU 14' },
  { id: 'lupin', label: 'Lupin', group: 'EU 14' },
  { id: 'sulfites', label: 'Sulfites', group: 'EU 14' },
  { id: 'molluscs', label: 'Molluscs', group: 'EU 14' },
];

export const DIETARY_STYLE_OPTIONS: { id: DietaryStyle; label: string }[] = [
  { id: 'none', label: 'No strict style' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'pescatarian', label: 'Pescatarian' },
  { id: 'halal', label: 'Halal' },
  { id: 'kosher', label: 'Kosher' },
  { id: 'gluten_free', label: 'Gluten-Free' },
  { id: 'dairy_free', label: 'Dairy-Free' },
];

export interface FrustrationOption {
  id: OnboardingFrustration;
  title: string;
  subtitle: string;
  icon: string;
  empathyLine: string;
}

export const FRUSTRATION_OPTIONS: FrustrationOption[] = [
  {
    id: 'hidden_calories',
    title: 'Hidden oils, sauces & heavy portions',
    subtitle: 'Ordering something that sounds light, then feeling overly full or off-track.',
    icon: 'eye-off-outline',
    empathyLine: 'Restaurant menus hide butter, seed oils, and sugar in almost every sauce — you shouldn’t need a magnifying glass just to enjoy dinner.',
  },
  {
    id: 'ingredient_safety',
    title: 'Wondering what’s actually safe to eat',
    subtitle: 'Decoding unpasteurized cheeses, raw dressings, or hidden allergens at the table.',
    icon: 'shield-outline',
    empathyLine: 'Playing ingredient detective in front of friends or a server is exhausting. You deserve clear flags in seconds.',
  },
  {
    id: 'bloating_fatigue',
    title: 'Bloating, crashes, or feeling awful after',
    subtitle: 'Eating out should feel energizing, not leave you sluggish for the next 12 hours.',
    icon: 'battery-half-outline',
    empathyLine: 'Your body changes day to day — a meal that feels great one week can trigger bloating or fatigue the next.',
  },
  {
    id: 'foreign_menus',
    title: 'Foreign or untranslated menus while traveling',
    subtitle: 'Guessing what a dish is and hoping the kitchen understands your request.',
    icon: 'globe-outline',
    empathyLine: 'Traveling should be about tasting great food, not translating menus word by word or worrying about language barriers.',
  },
];

export type BranchStepKind =
  | 'trimester'
  | 'period_symptoms'
  | 'glp1_toggle'
  | 'blood_sugar_focus'
  | 'allergens_select'
  | 'fitness_focus';

export interface BranchOption {
  id: string;
  label: string;
  description: string;
  badge?: string;
}

export interface BranchStepConfig {
  mode: BodyMode;
  kind: BranchStepKind;
  eyebrow: string;
  title: string;
  subtitle: string;
  options: BranchOption[];
  previewChecklist?: string[];
  multiSelect: boolean;
}

export interface SampleDishPreview {
  dishName: string;
  subtitle: string;
  beforeScore: number;
  afterScore: number;
  safetyStatus: SafetyStatus;
  afterSafetyStatus: SafetyStatus;
  calories: number;
  afterCalories: number;
  flaggedReason: string;
  modeNote: string;
  waiterHackUser: string;
  waiterHackTip: string;
  sourceTags: string[];
}

export function createInitialOnboardingDraft(): OnboardingDraft {
  return {
    firstName: '',
    primaryMode: null,
    secondaryMode: undefined,
    trimester: undefined,
    periodSymptoms: [],
    periodToday: false,
    glp1Mode: false,
    bloodSugarFocus: 'low_gi',
    fitnessFocus: 'high_protein',
    dietaryStyles: [],
    allergens: [],
    avoidIngredients: [],
    frustration: undefined,
    disclaimerAccepted: false,
  };
}

export function getBranchStepConfig(primaryMode: BodyMode): BranchStepConfig {
  switch (primaryMode) {
    case 'pregnancy':
      return {
        mode: 'pregnancy',
        kind: 'trimester',
        eyebrow: 'PREGNANCY CALIBRATION',
        title: 'Which trimester are you in?',
        subtitle:
          'We tune ingredient cautions, seafood mercury flags, and nutrient highlights to your current stage.',
        multiSelect: false,
        options: [
          {
            id: 'first',
            label: 'First Trimester',
            description: 'Weeks 1–12 • Extra focus on gentle meals, folate & strict raw-food flags.',
            badge: 'Wks 1–12',
          },
          {
            id: 'second',
            label: 'Second Trimester',
            description: 'Weeks 13–27 • Iron, calcium & low-mercury omega-3 highlights.',
            badge: 'Wks 13–27',
          },
          {
            id: 'third',
            label: 'Third Trimester',
            description: 'Weeks 28–40 • Smaller reflux-friendly meals & steady protein.',
            badge: 'Wks 28–40',
          },
        ],
        previewChecklist: [
          'Unpasteurized soft cheeses (brie, queso fresco, gorgonzola)',
          'Raw or undercooked eggs (classic Caesar, aioli, tiramisu)',
          'High-mercury fish & raw seafood (swordfish, bigeye tuna, sushi)',
          'Deli meats, cold smoked fish & hidden cooking alcohol',
        ],
      };

    case 'period_cycle':
      return {
        mode: 'period_cycle',
        kind: 'period_symptoms',
        eyebrow: 'CYCLE SUPPORT',
        title: 'What hits you hardest around your period?',
        subtitle:
          'Pick all that apply. We will down-rank trigger dishes and surface comforting, nutrient-dense swaps.',
        multiSelect: true,
        options: [
          {
            id: 'cramps',
            label: 'Cramps & Inflammation',
            description: 'Highlights omega-3s, magnesium & warm anti-inflammatory meals.',
          },
          {
            id: 'bloating',
            label: 'Bloating & Water Retention',
            description: 'Flags high-sodium broths, heavy dairy & carbonated/ultra-salty dishes.',
          },
          {
            id: 'fatigue',
            label: 'Low Energy & Fatigue',
            description: 'Boosts iron + vitamin C pairings and steady complex carbs.',
          },
          {
            id: 'cravings',
            label: 'Sugar & Salt Cravings',
            description: 'Finds satisfying, balanced picks that won’t trigger a crash.',
          },
        ],
      };

    case 'weight_loss_glp1':
      return {
        mode: 'weight_loss_glp1',
        kind: 'glp1_toggle',
        eyebrow: 'PORTION & DIGESTION',
        title: 'Are you on a GLP-1 or preferring smaller, gentle portions?',
        subtitle:
          'Activating GLP-1 mode prioritizes lean protein first, flags greasy/heavy cream dishes, and suggests half-portion waiter hacks.',
        multiSelect: false,
        options: [
          {
            id: 'glp1_on',
            label: 'Yes — enable GLP-1 gentle portions',
            description: 'Prioritize protein-first, low-grease, nausea-friendly restaurant picks.',
            badge: 'Gentle',
          },
          {
            id: 'glp1_off',
            label: 'No — standard light & balanced weight loss',
            description: 'Focus on calorie clarity, hidden sauces, and high-satiety whole meals.',
          },
        ],
      };

    case 'blood_sugar_pcos':
      return {
        mode: 'blood_sugar_pcos',
        kind: 'blood_sugar_focus',
        eyebrow: 'GLYCEMIC BALANCE',
        title: 'Confirm your blood sugar & PCOS focus',
        subtitle:
          'We score every dish for protein + fiber pairing and warn you about hidden glazes or refined-carb spikes.',
        multiSelect: false,
        options: [
          {
            id: 'low_gi',
            label: 'Low-GI + Protein & Fiber First',
            description: 'Flag sweet sauces, white rice spikes & bread-heavy starters.',
            badge: 'Recommended',
          },
          {
            id: 'pcos_balance',
            label: 'PCOS Anti-Inflammatory Balance',
            description: 'Lean protein, healthy fats & slower carbs for steady hormones.',
          },
          {
            id: 'steady_energy',
            label: 'No Afternoon Energy Crashes',
            description: 'Keep lunch & dinner balanced so you stay sharp afterward.',
          },
        ],
      };

    case 'allergies_gut':
      return {
        mode: 'allergies_gut',
        kind: 'allergens_select',
        eyebrow: 'ALLERGEN GUARDRAILS',
        title: 'Which allergens should we always watch for?',
        subtitle:
          'Covers FDA Top 9 and EU 14 allergens. Anything you tap gets strict Avoid / Caution flags and waiter scripts.',
        multiSelect: true,
        options: TOP_ALLERGENS.map((item) => ({
          id: item.id,
          label: item.label,
          description: `${item.group} allergen watch`,
          badge: item.group,
        })),
      };

    case 'clean_fitness':
      return {
        mode: 'clean_fitness',
        kind: 'fitness_focus',
        eyebrow: 'PERFORMANCE NUTRITION',
        title: 'What matters most when you dine out?',
        subtitle:
          'We rank dishes by protein density, ingredient quality, and simple swaps that keep meals clean.',
        multiSelect: false,
        options: [
          {
            id: 'high_protein',
            label: 'High-Protein Density',
            description: 'Spot 35g+ lean protein plates without excess saturated fat.',
            badge: 'Popular',
          },
          {
            id: 'whole_foods',
            label: 'Minimally Processed Whole Foods',
            description: 'Flag deep-fried batters, sugary glazes & ultra-processed sides.',
          },
          {
            id: 'post_workout',
            label: 'Recovery & Smart Carbs',
            description: 'Balanced protein + clean complex carbs after training.',
          },
        ],
      };
  }
}

export function canAdvanceStep(stepIndex: number, draft: OnboardingDraft): boolean {
  switch (stepIndex) {
    case 2: // Screen 3: Primary Body & Life Mode
      return draft.primaryMode !== null;
    case 3: // Screen 4: Branching Follow-Up
      return draft.primaryMode !== null;
    case 6: // Screen 7: Empathy, Official Sources & Guideline 1.4.1 acknowledgment
      return draft.disclaimerAccepted === true;
    default:
      return true;
  }
}

export function getSampleDishForProfile(draft: OnboardingDraft): SampleDishPreview {
  const mode: BodyMode = draft.primaryMode ?? 'clean_fitness';

  switch (mode) {
    case 'pregnancy':
      return {
        dishName: 'Classic Caesar Salad with Chicken',
        subtitle: 'Romaine, house Caesar dressing, shaved parmesan, garlic croutons',
        beforeScore: 4,
        afterScore: 9,
        safetyStatus: 'caution',
        afterSafetyStatus: 'safe',
        calories: 640,
        afterCalories: 490,
        flaggedReason: 'Traditional Caesar dressing often uses raw egg yolk and anchovy paste.',
        modeNote: 'Flagged under Pregnancy Safety (raw egg & unpasteurized dairy check).',
        waiterHackUser:
          '“Could I have grilled chicken over romaine with pasteurized dressing on the side and aged hard parmesan instead of house Caesar?”',
        waiterHackTip: 'Eliminates raw-egg risk while keeping 41g lean protein and folate.',
        sourceTags: ['FDA', 'NHS', 'CDC', 'ACOG'],
      };

    case 'period_cycle':
      return {
        dishName: 'Loaded Tonkotsu Pork Ramen',
        subtitle: 'Rich pork bone broth, chashu pork belly, noodles, bamboo shoots',
        beforeScore: 4,
        afterScore: 8,
        safetyStatus: 'caution',
        afterSafetyStatus: 'safe',
        calories: 890,
        afterCalories: 610,
        flaggedReason: 'Very high sodium (~1,750mg) can intensify bloating and period cramps.',
        modeNote: 'Flagged for Cycle Support (high sodium + low iron-to-fat ratio).',
        waiterHackUser:
          '“Could you make this with light-sodium broth, extra bok choy, spinach, and a soft-boiled egg instead of extra pork belly?”',
        waiterHackTip: 'Cuts sodium in half while boosting iron, magnesium, and soothing warmth.',
        sourceTags: ['NHS', 'NIH'],
      };

    case 'weight_loss_glp1':
      return {
        dishName: 'Creamy Chicken Fettuccine Alfredo',
        subtitle: 'Heavy cream parmesan sauce, fettuccine pasta, sautéed chicken',
        beforeScore: 3,
        afterScore: 8,
        safetyStatus: 'caution',
        afterSafetyStatus: 'safe',
        calories: 1120,
        afterCalories: 460,
        flaggedReason: draft.glp1Mode
          ? 'Heavy cream sauce and large refined-pasta portion can trigger GLP-1 nausea and sluggish digestion.'
          : 'Hidden heavy cream and oversized refined-carb portion push calories over 1,100.',
        modeNote: draft.glp1Mode
          ? 'Flagged for GLP-1 Gentle Portions (high grease + heavy cream).'
          : 'Flagged for Weight Loss (hidden cream & high calorie density).',
        waiterHackUser:
          '“Could I do a half-portion of grilled chicken over sautéed spinach and zucchini with lemon and light olive oil instead of Alfredo?”',
        waiterHackTip: 'Saves ~660 kcal, gentle on digestion, and delivers 38g clean protein.',
        sourceTags: ['FDA', 'NIH'],
      };

    case 'blood_sugar_pcos':
      return {
        dishName: 'Glazed Teriyaki Salmon Bowl',
        subtitle: 'Sweet teriyaki glaze over steamed white rice and sesame carrots',
        beforeScore: 5,
        afterScore: 9,
        safetyStatus: 'caution',
        afterSafetyStatus: 'safe',
        calories: 780,
        afterCalories: 560,
        flaggedReason: 'Sweet teriyaki glaze + white rice base can cause a rapid glucose spike.',
        modeNote: 'Flagged for Blood Sugar & PCOS (high added sugar + refined carb load).',
        waiterHackUser:
          '“Could I get the salmon grilled plain with teriyaki on the side, double steamed broccoli, and half a scoop of brown rice?”',
        waiterHackTip: 'Pairs omega-3 protein with high fiber for a smooth, steady glucose curve.',
        sourceTags: ['ADA', 'NIH'],
      };

    case 'allergies_gut': {
      const topAllergen = draft.allergens[0]
        ? TOP_ALLERGENS.find((a) => a.id === draft.allergens[0])?.label ?? draft.allergens[0]
        : 'Peanuts';
      return {
        dishName: 'Street-Style Chicken Pad Thai',
        subtitle: 'Rice noodles, tamarind glaze, bean sprouts, crushed peanuts, egg',
        beforeScore: 2,
        afterScore: 9,
        safetyStatus: 'avoid',
        afterSafetyStatus: 'safe',
        calories: 820,
        afterCalories: 620,
        flaggedReason: `Contains crushed peanuts and high wok cross-contact risk (watching: ${topAllergen}).`,
        modeNote: 'Flagged under Strict Allergen Watch (FDA Top 9 & EU 14).',
        waiterHackUser:
          '“I have a strict peanut allergy — can the kitchen prepare this in a clean pan with no peanuts, no peanut oil, and fresh lime?”',
        waiterHackTip: 'Clear, polite cross-contact script you can show directly to your server.',
        sourceTags: ['FDA', 'EU 1169/2011'],
      };
    }

    case 'clean_fitness':
      return {
        dishName: 'Crispy Buffalo Chicken Wrap',
        subtitle: 'Breaded fried chicken, buffalo ranch, cheddar, white flour tortilla',
        beforeScore: 5,
        afterScore: 9,
        safetyStatus: 'caution',
        afterSafetyStatus: 'safe',
        calories: 860,
        afterCalories: 540,
        flaggedReason: 'Deep-fried breading, ranch dressing, and refined tortilla dilute protein quality.',
        modeNote: 'Flagged for Clean Fitness (low protein-to-calorie ratio).',
        waiterHackUser:
          '“Could I swap to grilled chicken in a greens bowl with hot sauce on the side, skip the ranch, and add sliced avocado?”',
        waiterHackTip: 'Jumps to 44g lean protein with clean fats and zero deep-fried oils.',
        sourceTags: ['FDA', 'NIH'],
      };
  }
}

export function getCalibrationMilestones(draft: OnboardingDraft): string[] {
  const modeLabel = draft.primaryMode ? BODY_MODE_BY_ID[draft.primaryMode].shortLabel : 'Personal';
  const trimmedName = draft.firstName.trim();
  return [
    `Configuring your ${modeLabel} safety filters...`,
    'Tuning macro & ingredient guardrails...',
    'Generating your waiter-hack rules...',
    `Your CleanPlate profile is ready${trimmedName ? `, ${trimmedName}` : ''}!`,
  ];
}

export function getPersonalGuardrailSummary(draft: OnboardingDraft): {
  headline: string;
  modeLabel: string;
  secondaryLabel?: string;
  pills: string[];
} {
  const trimmedName = draft.firstName.trim();
  const modeMeta = BODY_MODE_BY_ID[draft.primaryMode ?? 'clean_fitness'];
  const secondaryMeta = draft.secondaryMode ? BODY_MODE_BY_ID[draft.secondaryMode] : undefined;

  const pills: string[] = [modeMeta.tagline];

  if (draft.primaryMode === 'pregnancy' && draft.trimester) {
    const labelMap: Record<Trimester, string> = {
      first: '1st Trimester Safety',
      second: '2nd Trimester Safety',
      third: '3rd Trimester Safety',
    };
    pills.push(labelMap[draft.trimester]);
  }

  if (draft.primaryMode === 'weight_loss_glp1' && draft.glp1Mode) {
    pills.push('GLP-1 Gentle Portions');
  }

  if (draft.primaryMode === 'period_cycle' && draft.periodSymptoms.length > 0) {
    pills.push(`${draft.periodSymptoms.length} Cycle Focus Filters`);
  }

  if (draft.allergens.length > 0) {
    pills.push(`${draft.allergens.length} Allergen${draft.allergens.length > 1 ? 's' : ''} Watched`);
  }

  const activeStyles = draft.dietaryStyles.filter((s) => s !== 'none');
  if (activeStyles.length > 0) {
    const firstStyle = DIETARY_STYLE_OPTIONS.find((s) => s.id === activeStyles[0])?.label;
    if (firstStyle) {
      pills.push(activeStyles.length > 1 ? `${firstStyle} +${activeStyles.length - 1}` : firstStyle);
    }
  }

  return {
    headline: trimmedName ? `${trimmedName}’s CleanPlate Profile` : 'Your CleanPlate Profile',
    modeLabel: modeMeta.label,
    secondaryLabel: secondaryMeta?.label,
    pills: pills.slice(0, 4),
  };
}

export function buildProfileFromDraft(draft: OnboardingDraft): BodyProfile {
  if (!draft.primaryMode) {
    throw new Error('Cannot build BodyProfile without a selected primaryMode.');
  }

  const uniqueAllergens = Array.from(
    new Set(draft.allergens.map((a) => a.trim()).filter((a) => a.length > 0)),
  );
  const uniqueAvoid = Array.from(
    new Set(draft.avoidIngredients.map((a) => a.trim()).filter((a) => a.length > 0)),
  );
  const dietaryStyles: DietaryStyle[] =
    draft.dietaryStyles.length > 0 ? Array.from(new Set(draft.dietaryStyles)) : ['none'];

  const secondaryMode =
    draft.secondaryMode && draft.secondaryMode !== draft.primaryMode
      ? draft.secondaryMode
      : undefined;

  const isPregnancy =
    draft.primaryMode === 'pregnancy' || secondaryMode === 'pregnancy';
  const isPeriod =
    draft.primaryMode === 'period_cycle' || secondaryMode === 'period_cycle';
  const isWeightLoss =
    draft.primaryMode === 'weight_loss_glp1' || secondaryMode === 'weight_loss_glp1';

  const rawPayload: Record<string, unknown> = {
    id: 'me',
    label: 'Me',
    firstName: draft.firstName.trim() || undefined,
    primaryMode: draft.primaryMode,
    secondaryMode,
    periodToday: isPeriod ? draft.periodToday : false,
    trimester: isPregnancy ? draft.trimester : undefined,
    periodSymptoms:
      isPeriod && draft.periodSymptoms.length > 0 ? draft.periodSymptoms : undefined,
    glp1Mode: isWeightLoss ? draft.glp1Mode : undefined,
    allergens: uniqueAllergens,
    dietaryStyles,
    avoidIngredients: uniqueAvoid,
    frustration: draft.frustration,
  };

  return validateBodyProfile(rawPayload);
}
