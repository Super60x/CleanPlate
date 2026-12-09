export const BODY_MODES = [
  'weight_loss_glp1',
  'pregnancy',
  'period_cycle',
  'blood_sugar_pcos',
  'allergies_gut',
  'clean_fitness',
] as const;

export type BodyMode = (typeof BODY_MODES)[number];

export const FEELING_TODAY_OPTIONS = [
  'bloated',
  'itchy',
  'low_energy',
  'post_workout',
  'light_appetite',
] as const;

export type FeelingToday = (typeof FEELING_TODAY_OPTIONS)[number];

export const POST_MEAL_SYMPTOMS = [
  'bloated',
  'itchy',
  'fatigue',
  'nausea',
  'felt_great',
] as const;

export type PostMealSymptom = (typeof POST_MEAL_SYMPTOMS)[number];

export interface MealReaction {
  id: string;
  dishName: string;
  restaurantName: string;
  symptom: PostMealSymptom;
  createdAt: string;
}

export const SAFETY_STATUSES = ['safe', 'caution', 'avoid'] as const;

export type SafetyStatus = (typeof SAFETY_STATUSES)[number];

export const DIETARY_STYLES = [
  'none',
  'vegetarian',
  'vegan',
  'pescatarian',
  'halal',
  'kosher',
  'gluten_free',
  'dairy_free',
] as const;

export type DietaryStyle = (typeof DIETARY_STYLES)[number];

export const TRIMESTERS = ['first', 'second', 'third'] as const;

export type Trimester = (typeof TRIMESTERS)[number];

export const PERIOD_SYMPTOMS = [
  'cramps',
  'bloating',
  'fatigue',
  'cravings',
] as const;

export type PeriodSymptom = (typeof PERIOD_SYMPTOMS)[number];

export const FRUSTRATIONS = [
  'hidden_calories',
  'ingredient_safety',
  'bloating_fatigue',
  'foreign_menus',
] as const;

export type OnboardingFrustration = (typeof FRUSTRATIONS)[number];

export const MAX_TABLE_PROFILES = 3;

export interface BodyProfile {
  id: string;
  label: string; // e.g. "Me", "Partner"
  firstName?: string;
  primaryMode: BodyMode;
  secondaryMode?: BodyMode;
  periodToday: boolean;
  trimester?: Trimester;
  periodSymptoms?: PeriodSymptom[];
  glp1Mode?: boolean;
  allergens: string[];
  dietaryStyles: DietaryStyle[];
  avoidIngredients: string[];
  frustration?: OnboardingFrustration;
  recentReactions?: MealReaction[];
}

export interface ExtractedDish {
  id: string;
  rawName: string;
  rawDescription?: string;
  price?: string;
}

export interface WaiterHack {
  userLanguage: string;
  localLanguage?: string;
  projectedScoreBoost?: number;
}

export interface Macros {
  protein: number;
  carbs: number;
  fat: number;
  sugar?: number;
  sodium?: number;
  fiber?: number;
}

export interface DishScore {
  id: string;
  dishName: string;
  translatedName?: string;
  score: number; // 1-10
  safetyStatus: SafetyStatus;
  calories: number;
  macros: Macros;
  modeInsights: string[];
  warnings: string[];
  benefits: string[];
  waiterHack?: WaiterHack;
  sourceCitations?: string[]; // e.g. ["FDA", "NHS", "CDC"]
}

export interface MenuAnalysisResponse {
  restaurantName: string;
  detectedLanguage: string;
  targetLanguage: string;
  rawDishes: ExtractedDish[];
  topPicks: string[]; // dish IDs (up to 3)
  dishes: DishScore[];
}

export interface ScanHistoryItem {
  id: string;
  createdAt: string;
  profileId: string;
  profileLabel: string;
  feelingToday?: FeelingToday;
  analysis: MenuAnalysisResponse;
}

function isBodyMode(value: unknown): value is BodyMode {
  return typeof value === 'string' && (BODY_MODES as readonly string[]).includes(value);
}

function isTrimester(value: unknown): value is Trimester {
  return typeof value === 'string' && (TRIMESTERS as readonly string[]).includes(value);
}

function isDietaryStyle(value: unknown): value is DietaryStyle {
  return typeof value === 'string' && (DIETARY_STYLES as readonly string[]).includes(value);
}

function isPeriodSymptom(value: unknown): value is PeriodSymptom {
  return typeof value === 'string' && (PERIOD_SYMPTOMS as readonly string[]).includes(value);
}

function isFrustration(value: unknown): value is OnboardingFrustration {
  return typeof value === 'string' && (FRUSTRATIONS as readonly string[]).includes(value);
}

function isPostMealSymptom(value: unknown): value is PostMealSymptom {
  return typeof value === 'string' && (POST_MEAL_SYMPTOMS as readonly string[]).includes(value);
}

function sanitizeMealReactions(value: unknown): MealReaction[] {
  if (!Array.isArray(value)) {
    throw new Error('Invalid BodyProfile: "recentReactions" must be an array.');
  }
  return value.map((entry, index) => {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      throw new Error(`Invalid BodyProfile: "recentReactions[${index}]" must be an object.`);
    }
    const item = entry as Record<string, unknown>;
    if (typeof item.id !== 'string' || item.id.trim().length === 0) {
      throw new Error(`Invalid BodyProfile: "recentReactions[${index}].id" must be a non-empty string.`);
    }
    if (typeof item.dishName !== 'string' || item.dishName.trim().length === 0) {
      throw new Error(`Invalid BodyProfile: "recentReactions[${index}].dishName" must be a non-empty string.`);
    }
    if (typeof item.restaurantName !== 'string' || item.restaurantName.trim().length === 0) {
      throw new Error(
        `Invalid BodyProfile: "recentReactions[${index}].restaurantName" must be a non-empty string.`,
      );
    }
    if (!isPostMealSymptom(item.symptom)) {
      throw new Error(
        `Invalid BodyProfile: "recentReactions[${index}].symptom" (${String(item.symptom)}) must be one of ${POST_MEAL_SYMPTOMS.join(', ')}.`,
      );
    }
    if (typeof item.createdAt !== 'string' || item.createdAt.trim().length === 0) {
      throw new Error(
        `Invalid BodyProfile: "recentReactions[${index}].createdAt" must be a non-empty string.`,
      );
    }
    return {
      id: item.id.trim(),
      dishName: item.dishName.trim(),
      restaurantName: item.restaurantName.trim(),
      symptom: item.symptom,
      createdAt: item.createdAt.trim(),
    };
  });
}

function sanitizeStringArray(value: unknown, fieldName: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new Error(`Invalid BodyProfile: "${fieldName}" must be an array of strings.`);
  }
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') {
      throw new Error(`Invalid BodyProfile: "${fieldName}" entries must be strings.`);
    }
    const trimmed = item.trim();
    if (trimmed.length > 0) {
      result.push(trimmed);
    }
  }
  return result;
}

/**
 * Validates and normalizes an untrusted BodyProfile payload.
 * Trims string fields and throws descriptive errors on invalid modes or missing required fields.
 */
export function validateBodyProfile(input: unknown): BodyProfile {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new Error('Invalid BodyProfile: expected a non-null object.');
  }

  const raw = input as Record<string, unknown>;

  if (typeof raw.id !== 'string' || raw.id.trim().length === 0) {
    throw new Error('Invalid BodyProfile: "id" is required and must be a non-empty string.');
  }
  const id = raw.id.trim();

  if (typeof raw.label !== 'string' || raw.label.trim().length === 0) {
    throw new Error('Invalid BodyProfile: "label" is required and must be a non-empty string.');
  }
  const label = raw.label.trim();

  if (!isBodyMode(raw.primaryMode)) {
    throw new Error(
      `Invalid BodyProfile: "primaryMode" (${String(raw.primaryMode)}) must be one of ${BODY_MODES.join(', ')}.`,
    );
  }
  const primaryMode = raw.primaryMode;

  let secondaryMode: BodyMode | undefined;
  if (raw.secondaryMode !== undefined) {
    if (!isBodyMode(raw.secondaryMode)) {
      throw new Error(
        `Invalid BodyProfile: "secondaryMode" (${String(raw.secondaryMode)}) must be one of ${BODY_MODES.join(', ')}.`,
      );
    }
    secondaryMode = raw.secondaryMode;
  }

  if (raw.periodToday !== undefined && typeof raw.periodToday !== 'boolean') {
    throw new Error('Invalid BodyProfile: "periodToday" must be a boolean.');
  }
  const periodToday = raw.periodToday ?? false;

  let firstName: string | undefined;
  if (raw.firstName !== undefined) {
    if (typeof raw.firstName !== 'string') {
      throw new Error('Invalid BodyProfile: "firstName" must be a string.');
    }
    const trimmed = raw.firstName.trim();
    if (trimmed.length > 0) {
      firstName = trimmed;
    }
  }

  let trimester: Trimester | undefined;
  if (raw.trimester !== undefined) {
    if (!isTrimester(raw.trimester)) {
      throw new Error(
        `Invalid BodyProfile: "trimester" (${String(raw.trimester)}) must be one of ${TRIMESTERS.join(', ')}.`,
      );
    }
    trimester = raw.trimester;
  }

  let periodSymptoms: PeriodSymptom[] | undefined;
  if (raw.periodSymptoms !== undefined) {
    if (!Array.isArray(raw.periodSymptoms)) {
      throw new Error('Invalid BodyProfile: "periodSymptoms" must be an array.');
    }
    periodSymptoms = raw.periodSymptoms.map((symptom) => {
      if (!isPeriodSymptom(symptom)) {
        throw new Error(
          `Invalid BodyProfile: "periodSymptoms" entry (${String(symptom)}) must be one of ${PERIOD_SYMPTOMS.join(', ')}.`,
        );
      }
      return symptom;
    });
  }

  if (raw.glp1Mode !== undefined && typeof raw.glp1Mode !== 'boolean') {
    throw new Error('Invalid BodyProfile: "glp1Mode" must be a boolean.');
  }

  const allergens = sanitizeStringArray(raw.allergens, 'allergens');
  const avoidIngredients = sanitizeStringArray(raw.avoidIngredients, 'avoidIngredients');

  let dietaryStyles: DietaryStyle[] = [];
  if (raw.dietaryStyles !== undefined) {
    if (!Array.isArray(raw.dietaryStyles)) {
      throw new Error('Invalid BodyProfile: "dietaryStyles" must be an array.');
    }
    dietaryStyles = raw.dietaryStyles.map((style) => {
      if (!isDietaryStyle(style)) {
        throw new Error(
          `Invalid BodyProfile: "dietaryStyles" entry (${String(style)}) must be one of ${DIETARY_STYLES.join(', ')}.`,
        );
      }
      return style;
    });
  }

  let frustration: OnboardingFrustration | undefined;
  if (raw.frustration !== undefined) {
    if (!isFrustration(raw.frustration)) {
      throw new Error(
        `Invalid BodyProfile: "frustration" (${String(raw.frustration)}) must be one of ${FRUSTRATIONS.join(', ')}.`,
      );
    }
    frustration = raw.frustration;
  }

  let recentReactions: MealReaction[] | undefined;
  if (raw.recentReactions !== undefined) {
    recentReactions = sanitizeMealReactions(raw.recentReactions);
  }

  const profile: BodyProfile = {
    id,
    label,
    primaryMode,
    periodToday,
    allergens,
    dietaryStyles,
    avoidIngredients,
  };

  if (firstName !== undefined) profile.firstName = firstName;
  if (secondaryMode !== undefined) profile.secondaryMode = secondaryMode;
  if (trimester !== undefined) profile.trimester = trimester;
  if (periodSymptoms !== undefined) profile.periodSymptoms = periodSymptoms;
  if (raw.glp1Mode !== undefined) profile.glp1Mode = raw.glp1Mode;
  if (frustration !== undefined) profile.frustration = frustration;
  if (recentReactions !== undefined) profile.recentReactions = recentReactions;

  return profile;
}

/**
 * Enforces the Table Mode cap of at most 3 profiles.
 */
export function clampTableProfiles(profiles: BodyProfile[]): BodyProfile[] {
  return profiles.slice(0, MAX_TABLE_PROFILES);
}
