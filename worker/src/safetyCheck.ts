import type {
  BodyMode,
  BodyProfile,
  DietaryStyle,
  DishScore,
  FeelingToday,
  SafetyStatus,
} from '../../shared/types';
import allergensData from './guidelines/allergens.json';
import glp1Data from './guidelines/glp1.json';
import medicalData from './guidelines/medical.json';
import periodData from './guidelines/period.json';
import pregnancyData from './guidelines/pregnancy.json';
import sourcesData from './guidelines/sources.json';

export interface OfficialSource {
  id: string;
  authority: string;
  topic: string;
  url: string;
}

export const OFFICIAL_SOURCES: OfficialSource[] = sourcesData;

const SEVERITY_RANK: Record<SafetyStatus, number> = {
  safe: 0,
  caution: 1,
  avoid: 2,
};

const NEGATION_PREFIXES = [
  'no ',
  'without ',
  'free of ',
  'non-',
  'non ',
  'virgin ',
  'zero-proof ',
];

const NEGATION_SUFFIXES = ['-free', ' free'];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildKeywordRegex(keyword: string): RegExp {
  const escaped = escapeRegex(keyword.trim());
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'giu');
}

function isNegatedMatch(text: string, index: number, matchLength: number): boolean {
  const before = text.slice(Math.max(0, index - 20), index).toLowerCase();
  const after = text.slice(index + matchLength, index + matchLength + 12).toLowerCase();

  if (NEGATION_PREFIXES.some((prefix) => before.endsWith(prefix))) {
    return true;
  }
  if (NEGATION_SUFFIXES.some((suffix) => after.startsWith(suffix))) {
    return true;
  }
  return false;
}

function matchesAnyKeyword(text: string, keywords: readonly string[]): string | null {
  for (const keyword of keywords) {
    const trimmed = keyword.trim();
    if (!trimmed) continue;
    const regex = buildKeywordRegex(trimmed);
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      if (!isNegatedMatch(text, match.index, match[0].length)) {
        return trimmed;
      }
    }
  }
  return null;
}

function buildDishSearchText(dish: DishScore): string {
  return [dish.dishName, dish.translatedName ?? ''].filter(Boolean).join(' ');
}

function hasMode(profile: BodyProfile, mode: BodyMode): boolean {
  return profile.primaryMode === mode || profile.secondaryMode === mode;
}

function dedupeStrings(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const trimmed = item.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 5;
  return Math.max(1, Math.min(10, Math.round(score)));
}

interface CheckContext {
  severity: SafetyStatus;
  score: number;
  warnings: string[];
  modeInsights: string[];
  benefits: string[];
  citations: Set<string>;
}

function escalate(ctx: CheckContext, target: SafetyStatus, scoreCap?: number): void {
  if (SEVERITY_RANK[target] > SEVERITY_RANK[ctx.severity]) {
    ctx.severity = target;
  }
  if (scoreCap !== undefined) {
    ctx.score = Math.min(ctx.score, scoreCap);
  }
}

function addCitations(ctx: CheckContext, authorities: readonly string[]): void {
  for (const auth of authorities) {
    if (auth.trim()) {
      ctx.citations.add(auth.trim());
    }
  }
}

function isExplicitlyLabeledSafeFor(
  dishText: string,
  ruleId: string,
  context: 'allergen' | 'dietary',
): boolean {
  const lower = dishText.toLowerCase();
  if (ruleId === 'wheat_gluten') {
    return /\bgluten[-\s]?free\b/.test(lower);
  }
  if (ruleId === 'milk') {
    // Lactose-free dairy still contains milk proteins (casein/whey), so it must never bypass a milk allergy check.
    return context === 'dietary'
      ? /\b(dairy[-\s]?free|lactose[-\s]?free|vegan|plant[-\s]?based)\b/.test(lower)
      : /\b(dairy[-\s]?free|vegan|plant[-\s]?based)\b/.test(lower);
  }
  if (ruleId === 'vegan') {
    return /\bvegan\b/.test(lower);
  }
  if (ruleId === 'vegetarian') {
    return /\b(vegetarian|vegan)\b/.test(lower);
  }
  return false;
}

function applyAllergenAndDietaryTier(
  ctx: CheckContext,
  dishText: string,
  profile: BodyProfile,
): void {
  for (const rawAllergen of profile.allergens) {
    const normalized = rawAllergen.trim().toLowerCase();
    if (!normalized) continue;

    const matchedRule = allergensData.allergens.find(
      (entry) =>
        entry.id.toLowerCase() === normalized ||
        entry.label.toLowerCase() === normalized ||
        entry.aliases.some((alias) => alias.toLowerCase() === normalized),
    );

    if (matchedRule) {
      if (isExplicitlyLabeledSafeFor(dishText, matchedRule.id, 'allergen')) {
        continue;
      }
      const hit = matchesAnyKeyword(dishText, [rawAllergen, ...matchedRule.keywords]);
      if (hit) {
        escalate(ctx, 'avoid', 2);
        ctx.warnings.push(matchedRule.warning);
        addCitations(ctx, matchedRule.authorities);
      }
    } else if (matchesAnyKeyword(dishText, [rawAllergen])) {
      escalate(ctx, 'avoid', 2);
      ctx.warnings.push(
        `Potential "${rawAllergen.trim()}" allergen detected. Confirm ingredients with your server (FDA / EU 1169/2011).`,
      );
      addCitations(ctx, ['FDA', 'EU 1169/2011']);
    }
  }

  for (const style of profile.dietaryStyles) {
    if (style === 'none') continue;

    if (style === 'gluten_free') {
      if (isExplicitlyLabeledSafeFor(dishText, 'wheat_gluten', 'dietary')) continue;
      const glutenRule = allergensData.allergens.find((a) => a.id === 'wheat_gluten');
      if (glutenRule && matchesAnyKeyword(dishText, glutenRule.keywords)) {
        escalate(ctx, 'avoid', 2);
        ctx.warnings.push(glutenRule.warning);
        addCitations(ctx, glutenRule.authorities);
      }
      continue;
    }

    if (style === 'dairy_free') {
      if (isExplicitlyLabeledSafeFor(dishText, 'milk', 'dietary')) continue;
      const dairyRule = allergensData.allergens.find((a) => a.id === 'milk');
      if (dairyRule && matchesAnyKeyword(dishText, dairyRule.keywords)) {
        escalate(ctx, 'avoid', 2);
        ctx.warnings.push(dairyRule.warning);
        addCitations(ctx, dairyRule.authorities);
      }
      continue;
    }

    if (isExplicitlyLabeledSafeFor(dishText, style, 'dietary')) continue;
    const dietaryRule =
      allergensData.dietaryRules[style as Exclude<DietaryStyle, 'none' | 'gluten_free' | 'dairy_free'>];
    if (dietaryRule && matchesAnyKeyword(dishText, dietaryRule.disallowedKeywords)) {
      escalate(ctx, 'avoid', 2);
      ctx.warnings.push(dietaryRule.warning);
    }
  }

  for (const avoided of profile.avoidIngredients) {
    const trimmed = avoided.trim();
    if (!trimmed) continue;
    if (matchesAnyKeyword(dishText, [trimmed])) {
      escalate(ctx, 'avoid', 2);
      ctx.warnings.push(
        `Contains avoided ingredient "${trimmed}". Confirm preparation with your server.`,
      );
    }
  }
}

function applyPregnancyTier(
  ctx: CheckContext,
  dishText: string,
  profile: BodyProfile,
): void {
  if (!hasMode(profile, 'pregnancy')) return;

  for (const rule of pregnancyData.rules) {
    const hit = matchesAnyKeyword(dishText, rule.keywords);
    if (!hit) continue;

    const severity = rule.severity as SafetyStatus;
    escalate(ctx, severity, rule.scoreCap);
    ctx.warnings.push(rule.warning);
    addCitations(ctx, rule.authorities);
  }
}

function applyMedicalTier(
  ctx: CheckContext,
  dishText: string,
  dish: DishScore,
  profile: BodyProfile,
): void {
  if (!hasMode(profile, 'blood_sugar_pcos')) return;

  const { thresholds, highGlycemicKeywords, warnings, benefits, authorities } = medicalData;
  const sugar = dish.macros.sugar ?? 0;
  const carbs = dish.macros.carbs;
  const fiber = dish.macros.fiber ?? 0;
  const protein = dish.macros.protein;

  let flagged = false;

  if (sugar > thresholds.veryHighSugarGrams) {
    escalate(ctx, 'caution', 4);
    ctx.warnings.push(warnings.highSugar);
    flagged = true;
  } else if (sugar > thresholds.highSugarGrams) {
    escalate(ctx, 'caution', 5);
    ctx.warnings.push(warnings.highSugar);
    flagged = true;
  }

  if (carbs > thresholds.highCarbGrams && fiber < thresholds.lowFiberGrams) {
    escalate(ctx, 'caution', 5);
    ctx.warnings.push(warnings.highGlycemicLoad);
    flagged = true;
  }

  if (matchesAnyKeyword(dishText, highGlycemicKeywords)) {
    escalate(ctx, 'caution', 5);
    ctx.warnings.push(warnings.keywordMatch);
    flagged = true;
  }

  if (flagged) {
    addCitations(ctx, authorities);
  } else if (
    ctx.severity === 'safe' &&
    protein >= thresholds.balancedMinProteinGrams &&
    fiber >= thresholds.balancedMinFiberGrams &&
    sugar <= thresholds.balancedMaxSugarGrams
  ) {
    ctx.benefits.push(benefits.balanced);
    ctx.modeInsights.push(benefits.balanced);
    addCitations(ctx, authorities);
  }
}

function applyPeriodAndFeelingTier(
  ctx: CheckContext,
  dishText: string,
  dish: DishScore,
  profile: BodyProfile,
  feelingToday?: FeelingToday,
): void {
  const isPeriodActive = hasMode(profile, 'period_cycle') || profile.periodToday;
  const isBloated =
    feelingToday === 'bloated' || (profile.periodSymptoms?.includes('bloating') ?? false);
  const isLowEnergy =
    feelingToday === 'low_energy' || (profile.periodSymptoms?.includes('fatigue') ?? false);

  if (!isPeriodActive && !isBloated && !isLowEnergy) return;

  const { thresholds, caffeineKeywords, nutrientBoostKeywords, warnings, benefits } = periodData;
  const sodium = dish.macros.sodium ?? 0;
  const sugar = dish.macros.sugar ?? 0;

  if ((isPeriodActive || isBloated) && sodium > thresholds.highSodiumMg) {
    escalate(ctx, 'caution', 6);
    ctx.warnings.push(warnings.highSodiumBloat);
    addCitations(ctx, ['NHS']);
  }

  if (isPeriodActive && sugar > thresholds.highSugarGrams) {
    escalate(ctx, 'caution', 6);
    ctx.warnings.push(warnings.highSugar);
    addCitations(ctx, ['NHS', 'NIH']);
  }

  if (isPeriodActive && matchesAnyKeyword(dishText, caffeineKeywords)) {
    escalate(ctx, 'caution', 6);
    ctx.warnings.push(warnings.caffeine);
    addCitations(ctx, ['NHS']);
  }

  if (
    (isPeriodActive || isLowEnergy) &&
    ctx.severity === 'safe' &&
    matchesAnyKeyword(dishText, nutrientBoostKeywords)
  ) {
    ctx.benefits.push(benefits.nutrientSupport);
    ctx.modeInsights.push(benefits.nutrientSupport);
    addCitations(ctx, ['NIH', 'NHS']);
  }
}

function applyGlp1AndFitnessTier(
  ctx: CheckContext,
  dishText: string,
  dish: DishScore,
  profile: BodyProfile,
  feelingToday?: FeelingToday,
): void {
  const isGlp1OrWeightLoss =
    hasMode(profile, 'weight_loss_glp1') ||
    Boolean(profile.glp1Mode) ||
    feelingToday === 'light_appetite';
  const isFitness = hasMode(profile, 'clean_fitness') || feelingToday === 'post_workout';

  if (isGlp1OrWeightLoss) {
    const { thresholds, heavyGreasyKeywords, warnings, benefits } = glp1Data;
    if (matchesAnyKeyword(dishText, heavyGreasyKeywords)) {
      escalate(ctx, 'caution', 6);
      ctx.warnings.push(warnings.heavyGreasy);
    } else if (
      dish.macros.fat > thresholds.highFatGrams ||
      dish.calories > thresholds.heavyCalories
    ) {
      escalate(ctx, 'caution', 6);
      ctx.warnings.push(warnings.highFatCalories);
    } else if (
      ctx.severity === 'safe' &&
      dish.macros.protein >= thresholds.proteinFirstMinGrams &&
      dish.calories <= thresholds.lightCaloriesMax &&
      dish.macros.fat <= thresholds.gentleMaxFatGrams
    ) {
      ctx.modeInsights.push(benefits.proteinFirstLight);
    }
  }

  if (isFitness && ctx.severity === 'safe' && dish.macros.protein >= 30) {
    ctx.modeInsights.push(
      'High-protein option supporting recovery and lean muscle maintenance.',
    );
  }
}

/**
 * Deterministically enforces CleanPlate's 5-tier safety precedence over LLM dish output:
 * 1. Hard Allergens & Dietary Restrictions
 * 2. Pregnancy Safety
 * 3. Medical (PCOS / Blood Sugar)
 * 4. Daily Toggle (Period / Cycle & Feeling Today)
 * 5. Weight Loss / GLP-1 / Fitness
 */
export function applySafetyPostCheck(
  dishes: DishScore[],
  profile: BodyProfile,
  feelingToday?: FeelingToday,
): DishScore[] {
  return dishes.map((dish) => {
    const dishText = buildDishSearchText(dish);
    const ctx: CheckContext = {
      severity: dish.safetyStatus,
      score: clampScore(dish.score),
      warnings: [...dish.warnings],
      modeInsights: [...dish.modeInsights],
      benefits: [...dish.benefits],
      citations: new Set<string>(dish.sourceCitations ?? []),
    };

    // Strict 5-tier precedence execution
    applyAllergenAndDietaryTier(ctx, dishText, profile);
    applyPregnancyTier(ctx, dishText, profile);
    applyMedicalTier(ctx, dishText, dish, profile);
    applyPeriodAndFeelingTier(ctx, dishText, dish, profile, feelingToday);
    applyGlp1AndFitnessTier(ctx, dishText, dish, profile, feelingToday);

    // Ensure consistency if LLM returned avoid with a high score
    if (ctx.severity === 'avoid') {
      ctx.score = Math.min(ctx.score, 2);
    }

    const result: DishScore = {
      ...dish,
      score: ctx.score,
      safetyStatus: ctx.severity,
      warnings: dedupeStrings(ctx.warnings),
      modeInsights: dedupeStrings(ctx.modeInsights),
      benefits: dedupeStrings(ctx.benefits),
    };

    if (ctx.citations.size > 0) {
      result.sourceCitations = Array.from(ctx.citations);
    }

    return result;
  });
}

/**
 * Selects up to `limit` (default 3) top dish IDs strictly from `safe` dishes,
 * sorted by `score` descending. Never includes `avoid` or `caution` dishes.
 */
export function computeTopPicks(dishes: DishScore[], limit = 3): string[] {
  if (limit <= 0) return [];
  return dishes
    .filter((dish) => dish.safetyStatus === 'safe')
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((dish) => dish.id);
}
