import type { BodyMode, SafetyStatus } from '../../shared/types';

export const colors = {
  // Brand & Primary (Fresh Herb Green)
  primary: '#1E8E4E',
  primaryDark: '#146B39',
  primarySoft: '#EAF6EE',
  primaryMuted: '#C5E6D1',

  // Warm Culinary Accents (Heirloom Carrot / Terracotta / Apricot / Saffron)
  accent: '#E06B38',
  accentDark: '#BC5022',
  accentSoft: '#FFF2EA',
  accentMuted: '#FAD5BE',
  saffron: '#E29B22',
  saffronSoft: '#FEF6E4',
  berry: '#C45374',
  berrySoft: '#FCEEF2',

  // Editorial Warm Paper Surfaces
  background: '#FBF8F3',
  surface: '#FFFFFF',
  surfaceElevated: '#F6F1E9',
  surfaceMuted: '#EFE8DC',

  // Borders & Dividers
  border: '#E7DFD3',
  borderSubtle: '#F1EAE0',

  // Ink & Typography (Warm Charcoal)
  textPrimary: '#1E1B18',
  textSecondary: '#544C44',
  textMuted: '#81776D',
  textOnPrimary: '#FFFFFF',

  // Semantic Safety Tokens
  safety: {
    safe: {
      bg: '#E8F7EE',
      border: '#A7DFBE',
      text: '#147A40',
      dot: '#22B35E',
    },
    caution: {
      bg: '#FEF6E7',
      border: '#F6D58E',
      text: '#9A6208',
      dot: '#E59A1A',
    },
    avoid: {
      bg: '#FDECEC',
      border: '#F5B5B5',
      text: '#A82424',
      dot: '#DC3B3B',
    },
  },

  // Score Ring & Pill Semantics
  score: {
    high: '#22B35E',
    highBg: '#E8F7EE',
    medium: '#E59A1A',
    mediumBg: '#FEF6E7',
    low: '#DC3B3B',
    lowBg: '#FDECEC',
  },

  // Body & Life Mode Accents (vibrant culinary spectrum — not all green)
  modes: {
    weight_loss_glp1: '#E06B38',
    pregnancy: '#D45B7A',
    period_cycle: '#9E5490',
    blood_sugar_pcos: '#2E7FA8',
    allergies_gut: '#D9822B',
    clean_fitness: '#1E8E4E',
  } satisfies Record<BodyMode, string>,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 9999,
} as const;

export const typography = {
  display: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700' as const,
    letterSpacing: -0.6,
  },
  h1: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
  },
  h2: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
  },
  h3: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '600' as const,
    letterSpacing: -0.1,
  },
  bodyLarge: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400' as const,
    letterSpacing: 0,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '400' as const,
    letterSpacing: 0,
  },
  bodySmall: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '400' as const,
    letterSpacing: 0,
  },
  label: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600' as const,
    letterSpacing: 0.1,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500' as const,
    letterSpacing: 0.2,
  },
  micro: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600' as const,
    letterSpacing: 0.4,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: '#162019',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#162019',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  floating: {
    shadowColor: '#162019',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
} as const;

export function getScorePalette(score: number): { color: string; bg: string } {
  if (score >= 8) {
    return { color: colors.score.high, bg: colors.score.highBg };
  }
  if (score >= 5) {
    return { color: colors.score.medium, bg: colors.score.mediumBg };
  }
  return { color: colors.score.low, bg: colors.score.lowBg };
}

export function getSafetyPalette(status: SafetyStatus) {
  return colors.safety[status];
}

export const tokens = {
  colors,
  spacing,
  radius,
  typography,
  shadows,
} as const;
