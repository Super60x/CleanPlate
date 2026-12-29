import type { MealReaction, PostMealSymptom } from '../../shared/types';

export interface PatternInsight {
  id: string;
  triggerLabel: string;
  symptom: PostMealSymptom;
  count: number;
  headline: string;
  advice: string;
  severity: 'avoid' | 'caution' | 'positive';
}

export interface ReactionDateGroup {
  dateKey: string;
  label: string;
  items: MealReaction[];
}

interface TriggerCategory {
  id: string;
  label: string;
  headlineGroup: string;
  keywords: string[];
  advice: string;
}

const SYMPTOM_DISPLAY: Record<PostMealSymptom, string> = {
  bloated: 'Bloated',
  itchy: 'Itchy',
  fatigue: 'Fatigue',
  nausea: 'Nausea',
  felt_great: 'Great',
};

const TRIGGER_CATEGORIES: TriggerCategory[] = [
  {
    id: 'dairy',
    label: 'Creamy / Dairy',
    headlineGroup: 'creamy/dairy dishes',
    keywords: [
      'dairy',
      'cream',
      'creamy',
      'cheese',
      'cheesy',
      'alfredo',
      'butter',
      'buttery',
      'burrata',
      'ricotta',
      'mozzarella',
      'parmesan',
      'cheddar',
      'brie',
      'milk',
      'yogurt',
      'gelato',
      'latte',
      'caesar',
      'ranch',
      'carbonara',
      'queso',
      'bechamel',
    ],
    advice: 'Consider skipping heavy dairy or asking for sauce on the side.',
  },
  {
    id: 'fried',
    label: 'Fried / Heavy',
    headlineGroup: 'fried & heavy dishes',
    keywords: [
      'fried',
      'deep-fried',
      'crispy',
      'burger',
      'burgers',
      'cheeseburger',
      'cheeseburgers',
      'fries',
      'tempura',
      'katsu',
      'schnitzel',
      'nuggets',
      'wings',
      'onion rings',
      'breaded',
      'battered',
      'hash brown',
      'loaded',
    ],
    advice: 'Look for grilled, baked, or steamed swaps to keep digestion light.',
  },
  {
    id: 'gluten',
    label: 'Gluten / Pasta & Bread',
    headlineGroup: 'gluten, pasta & bread dishes',
    keywords: [
      'gluten',
      'pasta',
      'bread',
      'fettuccine',
      'spaghetti',
      'penne',
      'lasagna',
      'ravioli',
      'gnocchi',
      'noodle',
      'noodles',
      'ramen',
      'udon',
      'bagel',
      'croissant',
      'toast',
      'pizza',
      'flatbread',
      'wrap',
      'tortilla',
      'panini',
      'sandwich',
      'sourdough',
      'crouton',
      'croutons',
      'pita',
    ],
    advice: 'Consider greens-based bowls, lettuce wraps, or gluten-free alternatives.',
  },
  {
    id: 'shellfish',
    label: 'Shellfish / Seafood',
    headlineGroup: 'shellfish & seafood dishes',
    keywords: [
      'shellfish',
      'seafood',
      'shrimp',
      'prawn',
      'prawns',
      'crab',
      'lobster',
      'scallop',
      'scallops',
      'clam',
      'clams',
      'mussel',
      'mussels',
      'oyster',
      'oysters',
      'calamari',
      'squid',
      'octopus',
      'ceviche',
      'langoustine',
    ],
    advice: 'Clean Plate will flag shellfish and cross-contact risks on future menus.',
  },
  {
    id: 'nuts_sesame',
    label: 'Peanuts / Nuts & Sesame',
    headlineGroup: 'peanut, nut & sesame dishes',
    keywords: [
      'peanut',
      'peanuts',
      'nut',
      'nuts',
      'almond',
      'almonds',
      'cashew',
      'cashews',
      'walnut',
      'walnuts',
      'pecan',
      'pecans',
      'pistachio',
      'pistachios',
      'hazelnut',
      'hazelnuts',
      'satay',
      'pad thai',
      'tahini',
      'sesame',
      'pesto',
      'praline',
    ],
    advice: 'Clean Plate will flag hidden nuts, nut oils, and sesame on future menus.',
  },
  {
    id: 'spicy_sauce',
    label: 'Spicy / Heavy Sauce',
    headlineGroup: 'spicy or sauced dishes',
    keywords: [
      'spicy',
      'chili',
      'chilli',
      'hot sauce',
      'sriracha',
      'buffalo',
      'curry',
      'vindaloo',
      'szechuan',
      'sichuan',
      'jalapeno',
      'habanero',
      'kimchi',
      'sauce',
      'sauces',
      'saucy',
      'glaze',
      'aioli',
      'mayo',
      'dressing',
    ],
    advice: 'Ask for sauces on the side or milder preparation on future orders.',
  },
  {
    id: 'white_rice_sugar',
    label: 'White Rice / Sugar',
    headlineGroup: 'white rice & sugary dishes',
    keywords: [
      'white rice',
      'rice bowl',
      'sushi rice',
      'risotto',
      'sugar',
      'sugary',
      'sweet',
      'teriyaki',
      'glaze',
      'dessert',
      'cake',
      'pastry',
      'donut',
      'cookie',
      'brownie',
      'pancake',
      'waffle',
      'syrup',
      'soda',
      'boba',
    ],
    advice: 'Pair carbs with lean protein and fiber or swap white rice for extra greens.',
  },
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const CATEGORY_PATTERNS: { category: TriggerCategory; regexes: RegExp[] }[] =
  TRIGGER_CATEGORIES.map((category) => ({
    category,
    regexes: category.keywords.map(
      (kw) => new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'i'),
    ),
  }));

function matchTriggerCategories(dishName: string): TriggerCategory[] {
  const normalized = dishName.trim().toLowerCase();
  if (!normalized) return [];
  const matched: TriggerCategory[] = [];
  for (const entry of CATEGORY_PATTERNS) {
    if (entry.regexes.some((rx) => rx.test(normalized))) {
      matched.push(entry.category);
    }
  }
  return matched;
}

function normalizeDishName(dishName: string): string {
  return dishName.trim().toLowerCase().replace(/\s+/g, ' ');
}

function getLatestTimestamp(items: MealReaction[]): number {
  let latest = 0;
  for (const item of items) {
    const ms = Date.parse(item.createdAt);
    if (!Number.isNaN(ms) && ms > latest) {
      latest = ms;
    }
  }
  return latest;
}

function getNegativeSeverity(
  symptom: PostMealSymptom,
  count: number,
): 'avoid' | 'caution' {
  if (symptom === 'itchy') return 'avoid';
  if (symptom === 'nausea' && count >= 2) return 'avoid';
  if (count >= 3) return 'avoid';
  return 'caution';
}

interface RankedInsight {
  insight: PatternInsight;
  latestMs: number;
}

/**
 * Analyzes logged post-meal reactions to surface recurring food-trigger warnings
 * and positive dish boosts, sorted negative-first (highest count first), then positive.
 */
export function analyzeSymptomPatterns(
  reactions: MealReaction[],
): PatternInsight[] {
  if (reactions.length === 0) return [];

  const negativeReactions = reactions.filter((r) => r.symptom !== 'felt_great');
  const positiveReactions = reactions.filter((r) => r.symptom === 'felt_great');

  const negativeRanked: RankedInsight[] = [];
  const coveredReactionIds = new Set<string>();

  // 1. Recurring category + negative symptom patterns (count >= 2)
  const categoryBuckets = new Map<
    string,
    { category: TriggerCategory; symptom: PostMealSymptom; items: MealReaction[] }
  >();

  for (const reaction of negativeReactions) {
    const categories = matchTriggerCategories(reaction.dishName);
    for (const category of categories) {
      const key = `${category.id}::${reaction.symptom}`;
      const existing = categoryBuckets.get(key);
      if (existing) {
        existing.items.push(reaction);
      } else {
        categoryBuckets.set(key, {
          category,
          symptom: reaction.symptom,
          items: [reaction],
        });
      }
    }
  }

  const recurringCategories = Array.from(categoryBuckets.values())
    .filter((bucket) => bucket.items.length >= 2)
    .sort((a, b) => b.items.length - a.items.length);

  for (const bucket of recurringCategories) {
    const count = bucket.items.length;
    const symptomLabel = SYMPTOM_DISPLAY[bucket.symptom];
    const distinctDishes = new Set(
      bucket.items.map((item) => normalizeDishName(item.dishName)),
    );
    const sameDishOnly = distinctDishes.size === 1;
    const sampleDishName = bucket.items[0].dishName.trim();

    const targetPhrase =
      sameDishOnly && bucket.symptom === 'itchy'
        ? sampleDishName
        : bucket.category.headlineGroup;

    const triggerLabel =
      sameDishOnly && bucket.symptom === 'itchy'
        ? sampleDishName
        : bucket.category.label;

    const advice =
      bucket.symptom === 'itchy'
        ? `Clean Plate will flag ${bucket.category.headlineGroup} and similar ingredients on future menus.`
        : bucket.category.advice;

    negativeRanked.push({
      insight: {
        id: `cat_${bucket.category.id}_${bucket.symptom}`,
        triggerLabel,
        symptom: bucket.symptom,
        count,
        headline: `You felt ${symptomLabel} after ${targetPhrase} (${count}×)`,
        advice,
        severity: getNegativeSeverity(bucket.symptom, count),
      },
      latestMs: getLatestTimestamp(bucket.items),
    });

    for (const item of bucket.items) {
      coveredReactionIds.add(item.id);
    }
  }

  // 2. Remaining exact dish + negative symptom patterns not already captured by a 2×+ category
  const dishBuckets = new Map<
    string,
    { dishName: string; symptom: PostMealSymptom; items: MealReaction[] }
  >();

  for (const reaction of negativeReactions) {
    if (coveredReactionIds.has(reaction.id)) continue;
    const norm = normalizeDishName(reaction.dishName);
    if (!norm) continue;
    const key = `${norm}::${reaction.symptom}`;
    const existing = dishBuckets.get(key);
    if (existing) {
      existing.items.push(reaction);
    } else {
      dishBuckets.set(key, {
        dishName: reaction.dishName.trim(),
        symptom: reaction.symptom,
        items: [reaction],
      });
    }
  }

  for (const [key, bucket] of dishBuckets.entries()) {
    const count = bucket.items.length;
    const symptomLabel = SYMPTOM_DISPLAY[bucket.symptom];
    const matchedCats = matchTriggerCategories(bucket.dishName);
    const primaryCat = matchedCats[0];
    const countSuffix = count > 1 ? ` (${count}×)` : '';

    let advice: string;
    if (bucket.symptom === 'itchy') {
      advice = primaryCat
        ? `Clean Plate will flag similar ingredients (${primaryCat.label.toLowerCase()}) on future menus.`
        : 'Clean Plate will flag similar ingredients on future menus.';
    } else if (primaryCat) {
      advice = primaryCat.advice;
    } else {
      advice = 'Clean Plate will note this reaction when scoring similar dishes.';
    }

    negativeRanked.push({
      insight: {
        id: `dish_${key}`,
        triggerLabel: bucket.dishName,
        symptom: bucket.symptom,
        count,
        headline: `You felt ${symptomLabel} after ${bucket.dishName}${countSuffix}`,
        advice,
        severity: getNegativeSeverity(bucket.symptom, count),
      },
      latestMs: getLatestTimestamp(bucket.items),
    });
  }

  // Sort negative insights: count desc, avoid before caution, latest timestamp desc
  negativeRanked.sort((a, b) => {
    if (b.insight.count !== a.insight.count) {
      return b.insight.count - a.insight.count;
    }
    if (a.insight.severity !== b.insight.severity) {
      return a.insight.severity === 'avoid' ? -1 : 1;
    }
    return b.latestMs - a.latestMs;
  });

  // 3. Positive patterns (`felt_great`) grouped by exact dish name
  const positiveBuckets = new Map<
    string,
    { dishName: string; items: MealReaction[] }
  >();

  for (const reaction of positiveReactions) {
    const norm = normalizeDishName(reaction.dishName);
    if (!norm) continue;
    const existing = positiveBuckets.get(norm);
    if (existing) {
      existing.items.push(reaction);
    } else {
      positiveBuckets.set(norm, {
        dishName: reaction.dishName.trim(),
        items: [reaction],
      });
    }
  }

  const positiveRanked: RankedInsight[] = [];
  for (const [norm, bucket] of positiveBuckets.entries()) {
    const count = bucket.items.length;
    const countSuffix = count > 1 ? ` (${count}×)` : '';
    positiveRanked.push({
      insight: {
        id: `pos_${norm}`,
        triggerLabel: bucket.dishName,
        symptom: 'felt_great',
        count,
        headline: `You felt Great after ${bucket.dishName}${countSuffix}`,
        advice: 'Boosted in future Top Picks.',
        severity: 'positive',
      },
      latestMs: getLatestTimestamp(bucket.items),
    });
  }

  positiveRanked.sort((a, b) => {
    if (b.insight.count !== a.insight.count) {
      return b.insight.count - a.insight.count;
    }
    return b.latestMs - a.latestMs;
  });

  return [
    ...negativeRanked.map((entry) => entry.insight),
    ...positiveRanked.map((entry) => entry.insight),
  ];
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function extractDateKeyAndDate(createdAt: string): {
  dateKey: string;
  localDate: Date;
} {
  const trimmed = createdAt.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const y = Number(dateOnlyMatch[1]);
    const m = Number(dateOnlyMatch[2]);
    const d = Number(dateOnlyMatch[3]);
    return {
      dateKey: trimmed,
      localDate: new Date(y, m - 1, d, 12, 0, 0),
    };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date();
    return {
      dateKey: toLocalDateKey(fallback),
      localDate: fallback,
    };
  }
  return {
    dateKey: toLocalDateKey(parsed),
    localDate: parsed,
  };
}

function formatDateLabel(
  dateKey: string,
  localDate: Date,
  todayKey: string,
  yesterdayKey: string,
): string {
  if (dateKey === todayKey) return 'Today';
  if (dateKey === yesterdayKey) return 'Yesterday';
  return localDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Groups MealReactions by YYYY-MM-DD descending, labeling Today / Yesterday / formatted date.
 */
export function groupReactionsByDate(
  reactions: MealReaction[],
  now: Date = new Date(),
): ReactionDateGroup[] {
  if (reactions.length === 0) return [];

  const todayKey = toLocalDateKey(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  const groupsMap = new Map<
    string,
    { dateKey: string; localDate: Date; items: MealReaction[] }
  >();

  for (const reaction of reactions) {
    const { dateKey, localDate } = extractDateKeyAndDate(reaction.createdAt);
    const existing = groupsMap.get(dateKey);
    if (existing) {
      existing.items.push(reaction);
    } else {
      groupsMap.set(dateKey, {
        dateKey,
        localDate,
        items: [reaction],
      });
    }
  }

  return Array.from(groupsMap.values())
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .map((group) => ({
      dateKey: group.dateKey,
      label: formatDateLabel(
        group.dateKey,
        group.localDate,
        todayKey,
        yesterdayKey,
      ),
      items: [...group.items].sort((a, b) => {
        const msA = Date.parse(a.createdAt);
        const msB = Date.parse(b.createdAt);
        if (!Number.isNaN(msA) && !Number.isNaN(msB) && msB !== msA) {
          return msB - msA;
        }
        return b.createdAt.localeCompare(a.createdAt);
      }),
    }));
}
