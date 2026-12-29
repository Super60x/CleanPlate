import type {
  BodyMode,
  BodyProfile,
  DietaryStyle,
  ExtractedDish,
  FeelingToday,
} from '../../shared/types';
import allergensData from './guidelines/allergens.json';
import glp1Data from './guidelines/glp1.json';
import medicalData from './guidelines/medical.json';
import periodData from './guidelines/period.json';
import pregnancyData from './guidelines/pregnancy.json';

function hasMode(profile: BodyProfile, mode: BodyMode): boolean {
  return profile.primaryMode === mode || profile.secondaryMode === mode;
}

function buildAllergenAndDietarySection(profile: BodyProfile): string {
  const lines: string[] = [];

  if (profile.allergens.length > 0) {
    const allergenDetails = profile.allergens.map((raw) => {
      const normalized = raw.trim().toLowerCase();
      const matched = allergensData.allergens.find(
        (a) =>
          a.id.toLowerCase() === normalized ||
          a.label.toLowerCase() === normalized ||
          a.aliases.some((alias) => alias.toLowerCase() === normalized),
      );
      if (!matched) {
        return `- ${raw}: treat any mention or hidden derivative as safetyStatus "avoid", score <= 2 (FDA / EU 1169/2011).`;
      }
      return `- ${matched.label} (${matched.authorities.join(', ')}): watch keywords [${matched.keywords.join(', ')}]. Flag as safetyStatus "avoid", score <= 2.`;
    });
    lines.push('Declared Allergens:', ...allergenDetails);
  } else {
    lines.push('Declared Allergens: None specified.');
  }

  const activeStyles = profile.dietaryStyles.filter((s): s is Exclude<DietaryStyle, 'none'> => s !== 'none');
  if (activeStyles.length > 0) {
    const styleLines = activeStyles.map((style) => {
      if (style === 'gluten_free') {
        const rule = allergensData.allergens.find((a) => a.id === 'wheat_gluten');
        return `- Gluten-Free: flag wheat/gluten keywords [${rule?.keywords.join(', ') ?? 'wheat, gluten, bread, pasta'}] as "avoid" (score <= 2) unless explicitly labeled gluten-free.`;
      }
      if (style === 'dairy_free') {
        const rule = allergensData.allergens.find((a) => a.id === 'milk');
        return `- Dairy-Free: flag milk/dairy keywords [${rule?.keywords.join(', ') ?? 'milk, cheese, cream, butter'}] as "avoid" (score <= 2) unless explicitly labeled dairy-free/vegan.`;
      }
      const rule = allergensData.dietaryRules[style];
      return `- ${rule.label}: flag [${rule.disallowedKeywords.join(', ')}] as "avoid" (score <= 2).`;
    });
    lines.push('Dietary Styles:', ...styleLines);
  }

  if (profile.avoidIngredients.length > 0) {
    lines.push(
      `Custom Avoid Ingredients: [${profile.avoidIngredients.join(', ')}] -> mark any containing dish as "avoid", score <= 2.`,
    );
  }

  return lines.join('\n');
}

function buildPregnancySection(profile: BodyProfile): string {
  if (!hasMode(profile, 'pregnancy')) {
    return 'Pregnancy Safety: Not active.';
  }

  const ruleLines = pregnancyData.rules.map(
    (rule) =>
      `- [${rule.severity.toUpperCase()}, max score ${rule.scoreCap}] (${rule.authorities.join('/')}): ${rule.warning} Keywords: [${rule.keywords.join(', ')}]`,
  );

  return [
    `Pregnancy Safety: ACTIVE${profile.trimester ? ` (trimester: ${profile.trimester})` : ''}.`,
    'Enforce FDA, CDC, NHS, and ACOG pregnancy food safety rules strictly:',
    ...ruleLines,
  ].join('\n');
}

function buildMedicalSection(profile: BodyProfile): string {
  if (!hasMode(profile, 'blood_sugar_pcos')) {
    return 'Medical (PCOS / Blood Sugar): Not active.';
  }

  const { thresholds, highGlycemicKeywords, authorities } = medicalData;
  return [
    `Medical (PCOS / Blood Sugar): ACTIVE (${authorities.join(', ')}).`,
    `- Flag sugar > ${thresholds.highSugarGrams}g (especially > ${thresholds.veryHighSugarGrams}g), carbs > ${thresholds.highCarbGrams}g with fiber < ${thresholds.lowFiberGrams}g, or high-glycemic keywords [${highGlycemicKeywords.join(', ')}] as "caution" (score <= 5, or <= 4 if sugar > ${thresholds.veryHighSugarGrams}g).`,
    `- Reward balanced meals with protein >= ${thresholds.balancedMinProteinGrams}g, fiber >= ${thresholds.balancedMinFiberGrams}g, and sugar <= ${thresholds.balancedMaxSugarGrams}g.`,
  ].join('\n');
}

function buildPeriodAndFeelingSection(profile: BodyProfile, feelingToday?: FeelingToday): string {
  const isPeriodActive = hasMode(profile, 'period_cycle') || profile.periodToday;
  const symptoms = profile.periodSymptoms?.length ? profile.periodSymptoms.join(', ') : 'none reported';

  if (!isPeriodActive && !feelingToday) {
    return 'Daily Toggle (Period / Cycle & Feeling Today): Not active.';
  }

  const lines: string[] = [
    `Daily Toggle: Period/Cycle=${isPeriodActive ? 'ACTIVE' : 'off'} (symptoms: ${symptoms}), feelingToday=${feelingToday ?? 'none'}.`,
  ];

  if (isPeriodActive || feelingToday === 'bloated' || feelingToday === 'low_energy') {
    const { thresholds, caffeineKeywords, nutrientBoostKeywords } = periodData;
    lines.push(
      `- Guidance (${periodData.authorities.join(', ')}): flag sodium > ${thresholds.highSodiumMg}mg (bloating/fluid retention) and sugar > ${thresholds.highSugarGrams}g as "caution".`,
    );
    if (isPeriodActive) {
      lines.push(
        `- Flag high-caffeine drinks [${caffeineKeywords.join(', ')}] as "caution" during menstruation.`,
      );
    }
    lines.push(
      `- Highlight iron, magnesium, and omega-3 rich foods [${nutrientBoostKeywords.join(', ')}] as supportive benefits.`,
    );
  }

  if (feelingToday === 'itchy') {
    lines.push(
      '- Feeling Itchy: flag common histamine-rich or cross-reactive triggers (aged cheeses, fermented sauces, shellfish, cured meats, wine/vinegar, nuts) as "caution" and advise confirming ingredients.',
    );
  }
  if (feelingToday === 'post_workout') {
    lines.push('- Feeling Post-Workout: prioritize lean protein (>= 30g) and complex carbs for recovery.');
  }
  if (feelingToday === 'light_appetite') {
    lines.push('- Feeling Light Appetite: favor lighter, easy-to-digest, protein-forward portions and flag heavy/greasy meals.');
  }

  return lines.join('\n');
}

function buildLearnedReactionsSection(profile: BodyProfile): string | null {
  const reactions = profile.recentReactions;
  if (!reactions || reactions.length === 0) {
    return null;
  }

  const lines = reactions.map(
    (reaction) =>
      `- ${reaction.dishName} (${reaction.restaurantName}): ${reaction.symptom}`,
  );

  return [
    'LEARNED POST-MEAL REACTIONS:',
    ...lines,
    '- Flag any menu dish sharing likely ingredients, sauces, or preparation triggers with past "bloated", "itchy", "fatigue", or "nausea" reactions (set safetyStatus="caution", or "avoid" for repeated/severe matches, and note "Matches past reaction" in modeInsights).',
    '- Favor dishes similar to "felt_great" entries when safe under Tiers 1-4.',
  ].join('\n');
}

function buildGlp1AndFitnessSection(profile: BodyProfile, feelingToday?: FeelingToday): string {
  const isGlp1 =
    hasMode(profile, 'weight_loss_glp1') || Boolean(profile.glp1Mode) || feelingToday === 'light_appetite';
  const isFitness = hasMode(profile, 'clean_fitness') || feelingToday === 'post_workout';

  if (!isGlp1 && !isFitness) {
    return 'Weight Loss / GLP-1 / Clean Fitness: Not active.';
  }

  const lines: string[] = [];
  if (isGlp1) {
    const { thresholds, heavyGreasyKeywords } = glp1Data;
    lines.push(
      `Weight Loss / GLP-1: ACTIVE. Flag heavy/greasy keywords [${heavyGreasyKeywords.join(', ')}], fat > ${thresholds.highFatGrams}g, or calories > ${thresholds.heavyCalories} as "caution" (max score 6).`,
      `Prioritize protein-first lighter meals (protein >= ${thresholds.proteinFirstMinGrams}g, calories <= ${thresholds.lightCaloriesMax}, fat <= ${thresholds.gentleMaxFatGrams}g).`,
    );
  }
  if (isFitness) {
    lines.push('Clean Fitness: ACTIVE. Reward high-protein (>= 30g), minimally processed, nutrient-dense dishes.');
  }
  return lines.join('\n');
}

/**
 * Builds the dynamic system prompt injecting active Body & Life Modes,
 * feelingToday, official guideline rulesets, 5-tier precedence, and
 * bilingual waiter-hack rules.
 */
export function buildSystemPrompt(
  profile: BodyProfile,
  targetLanguage: string,
  feelingToday?: FeelingToday,
): string {
  const activeModes = [profile.primaryMode, profile.secondaryMode].filter(Boolean).join(' + ');
  const userName = profile.firstName ?? profile.label;
  const learnedReactionsSection = buildLearnedReactionsSection(profile);

  const sections = [
    'You are CleanPlate 2.0, a restaurant menu nutrition and ingredient-safety analyzer.',
    'COMPLIANCE RULE (Apple Guideline 1.4.1): Never claim dishes are "medically approved" or "FDA approved". Frame all guidance as informational, grounded in official public health guidelines (FDA, EU 1169/2011, NHS, CDC, ACOG, ADA, NIH), and remind diners to confirm ingredients with their server.',
    '',
    'USER CONTEXT:',
    `- Diner: ${userName} (label: ${profile.label})`,
    `- Active Body & Life Modes: ${activeModes}${profile.glp1Mode ? ' (glp1Mode: true)' : ''}`,
    `- Period Today: ${profile.periodToday ? 'yes' : 'no'}`,
    `- Feeling Today: ${feelingToday ?? 'not set'}`,
    `- Target Output Language: ${targetLanguage}`,
    '',
    'STRICT 5-TIER SAFETY PRECEDENCE (higher tiers ALWAYS override lower tiers):',
    '1. Tier 1 — Hard Allergens & Dietary Restrictions: Must force safetyStatus="avoid" and score <= 2.',
    '2. Tier 2 — Pregnancy Safety: High-mercury fish, raw seafood/eggs, unpasteurized soft cheese, deli meats, liver/pâté, alcohol must force "avoid" (score <= 2); raw-egg classic sauces or high caffeine force "caution". Never let Weight Loss / GLP-1 / Fitness praise override pregnancy hazards.',
    '3. Tier 3 — Medical (PCOS / Blood Sugar): High sugar/glycemic load forces "caution" (score <= 5).',
    '4. Tier 4 — Daily Toggle (Period / Cycle & Feeling Today): High sodium/sugar/caffeine bloat or cramp triggers force "caution".',
    '5. Tier 5 — Weight Loss / GLP-1 / Clean Fitness: Heavy/greasy/high-fat meals force "caution" on GLP-1; lean high-protein dishes score highest when Tiers 1-4 are safe.',
    '',
    'ACTIVE GUIDELINE RULESETS:',
    buildAllergenAndDietarySection(profile),
    '',
    buildPregnancySection(profile),
    '',
    buildMedicalSection(profile),
    '',
    buildPeriodAndFeelingSection(profile, feelingToday),
    '',
    buildGlp1AndFitnessSection(profile, feelingToday),
  ];

  if (learnedReactionsSection) {
    sections.push('', learnedReactionsSection);
  }

  sections.push(
    '',
    'BILINGUAL WAITER HACK & LANGUAGE RULES:',
    `- Detect the menu language as an ISO 639-1 code in "detectedLanguage" (e.g. "en", "es", "fr", "it", "ja", "de").`,
    `- Always set "targetLanguage" to "${targetLanguage}".`,
    `- Write "translatedName" (whenever detectedLanguage !== "${targetLanguage}"), "modeInsights", "warnings", "benefits", and "waiterHack.userLanguage" in "${targetLanguage}".`,
    '- For any dish that has a helpful modification (sauce on side, swap fries for greens, confirm pasteurized eggs, omit allergen, etc.), populate "waiterHack" with "userLanguage" and "projectedScoreBoost" (1-5).',
    `- CRITICAL FOREIGN MENU RULE: Whenever detectedLanguage !== "${targetLanguage}", every dish with a "waiterHack" MUST also include "localLanguage" containing a polite, natural translation of the waiterHack request in the menu\'s detectedLanguage so the user can show their phone directly to the server.`,
    '',
    'OUTPUT COMPLETENESS & UNREADABLE MENUS:',
    '- Extract every legible dish into both "rawDishes" and "dishes" using matching "id" values (e.g. "dish-1", "dish-2").',
    '- Populate "topPicks" with up to 3 dish IDs strictly from "safe" dishes sorted by score descending.',
    '- Include relevant authority codes in "sourceCitations" (e.g. ["FDA", "EU 1169/2011", "NHS", "CDC", "ACOG", "ADA", "NIH"]) whenever a rule from that authority applies.',
    '- If the image(s) are blurry, blank, or not a food/drink menu, return empty arrays: rawDishes: [], dishes: [], topPicks: [].',
  );

  return sections.join('\n');
}

/**
 * Builds the user prompt for multimodal menu image analysis.
 */
export function buildAnalyzeUserPrompt(targetLanguage: string, imageCount: number): string {
  return [
    `Analyze the ${imageCount} attached menu image(s) for this diner profile.`,
    `Extract all dishes into rawDishes and score each dish into dishes according to the 5-tier safety precedence.`,
    `Respond strictly as JSON matching the schema, with explanations in "${targetLanguage}" and bilingual waiterHack.localLanguage whenever the menu language differs from "${targetLanguage}".`,
  ].join(' ');
}

/**
 * Builds the user prompt for text-only Table Mode rescoring of previously extracted dishes.
 */
export function buildRescoreUserPrompt(
  rawDishes: ExtractedDish[],
  targetLanguage: string,
): string {
  return [
    'Rescore the following previously extracted menu dishes for the active diner profile without re-scanning images.',
    `Preserve each dish's id and name, output insights in "${targetLanguage}", and include bilingual waiterHack.localLanguage if the dish names are in a different language from "${targetLanguage}".`,
    '',
    'Extracted dishes JSON:',
    JSON.stringify(rawDishes),
  ].join('\n');
}
