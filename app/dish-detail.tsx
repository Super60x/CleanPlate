import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DishScore, PostMealSymptom, SafetyStatus } from '../shared/types';
import { SourcesModal } from '../src/components/SourcesModal';
import { WaiterHackCard } from '../src/components/WaiterHackCard';
import { useProfile } from '../src/contexts/ProfileContext';
import {
  colors,
  getSafetyPalette,
  getScorePalette,
  radius,
  shadows,
  spacing,
  typography,
} from '../src/theme/tokens';

const SAFETY_LABELS: Record<SafetyStatus, string> = {
  safe: 'Safe Match',
  caution: 'Use Caution',
  avoid: 'Best to Avoid',
};

const SYMPTOM_OPTIONS: {
  id: PostMealSymptom;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'felt_great', label: 'Felt Great', icon: 'checkmark-circle-outline' },
  { id: 'bloated', label: 'Bloated', icon: 'water-outline' },
  { id: 'itchy', label: 'Itchy', icon: 'alert-circle-outline' },
  { id: 'fatigue', label: 'Fatigue', icon: 'battery-half-outline' },
  { id: 'nausea', label: 'Nausea', icon: 'medkit-outline' },
];

export default function DishDetailScreen() {
  const router = useRouter();
  const { scanId, dishId, dishJson, restaurantName, detectedLanguage } =
    useLocalSearchParams<{
      scanId?: string;
      dishId?: string;
      dishJson?: string;
      restaurantName?: string;
      detectedLanguage?: string;
    }>();
  const { scanHistory, logMealReaction } = useProfile();
  const [sourcesVisible, setSourcesVisible] = useState(false);
  const [loggedSymptom, setLoggedSymptom] = useState<PostMealSymptom | null>(null);
  const [isSavingReaction, setIsSavingReaction] = useState(false);

  const dish = useMemo<DishScore | null>(() => {
    if (typeof dishJson === 'string' && dishJson.length > 0) {
      try {
        return JSON.parse(dishJson) as DishScore;
      } catch {
        // Fall through to history lookup.
      }
    }
    if (scanId && dishId) {
      const scan = scanHistory.find((item) => item.id === scanId);
      const found = scan?.analysis.dishes.find((d) => d.id === dishId);
      if (found) return found;
    }
    return null;
  }, [dishJson, scanId, dishId, scanHistory]);

  if (!dish) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.emptyState}>
          <Ionicons name="restaurant-outline" size={40} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>Dish Details Unavailable</Text>
          <Pressable onPress={() => router.back()} style={styles.backButtonFallback}>
            <Text style={styles.backButtonFallbackText}>Back to Results</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const scorePalette = getScorePalette(dish.score);
  const safetyPalette = getSafetyPalette(dish.safetyStatus);
  const showTranslated =
    Boolean(dish.translatedName) &&
    dish.translatedName?.trim().toLowerCase() !==
      dish.dishName.trim().toLowerCase();

  const macroItems: { label: string; value: string }[] = [
    { label: 'Calories', value: `${dish.calories} kcal` },
    { label: 'Protein', value: `${dish.macros.protein}g` },
    { label: 'Carbs', value: `${dish.macros.carbs}g` },
    { label: 'Fat', value: `${dish.macros.fat}g` },
  ];
  if (typeof dish.macros.fiber === 'number') {
    macroItems.push({ label: 'Fiber', value: `${dish.macros.fiber}g` });
  }
  if (typeof dish.macros.sugar === 'number') {
    macroItems.push({ label: 'Sugar', value: `${dish.macros.sugar}g` });
  }
  if (typeof dish.macros.sodium === 'number') {
    macroItems.push({ label: 'Sodium', value: `${dish.macros.sodium}mg` });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            router.back();
          }}
          style={styles.closeButton}
          accessibilityRole="button"
          accessibilityLabel="Back to menu results"
        >
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </Pressable>
        <View style={styles.topBarTextWrap}>
          <Text style={styles.eyebrow} numberOfLines={1}>
            {(restaurantName || 'MENU DISH').toUpperCase()}
          </Text>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            Dish Breakdown
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Score & Name Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View
              style={[
                styles.scoreRing,
                {
                  borderColor: scorePalette.color,
                  backgroundColor: scorePalette.bg,
                },
              ]}
            >
              <Text style={[styles.scoreNumber, { color: scorePalette.color }]}>
                {dish.score}
              </Text>
              <Text style={[styles.scoreSub, { color: scorePalette.color }]}>
                /10
              </Text>
            </View>

            <View style={styles.heroNameCol}>
              <View
                style={[
                  styles.safetyBadge,
                  {
                    backgroundColor: safetyPalette.bg,
                    borderColor: safetyPalette.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.safetyDot,
                    { backgroundColor: safetyPalette.dot },
                  ]}
                />
                <Text style={[styles.safetyText, { color: safetyPalette.text }]}>
                  {SAFETY_LABELS[dish.safetyStatus]}
                </Text>
              </View>

              <Text style={styles.dishTitle}>
                {showTranslated ? dish.translatedName : dish.dishName}
              </Text>
              {showTranslated ? (
                <Text style={styles.originalDishName}>{dish.dishName}</Text>
              ) : null}
            </View>
          </View>

          {/* Calories & Macros Grid */}
          <View style={styles.macroGrid}>
            {macroItems.map((item) => (
              <View key={item.label} style={styles.macroTile}>
                <Text style={styles.macroValue}>{item.value}</Text>
                <Text style={styles.macroLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Bilingual Waiter Hack Card */}
        {dish.waiterHack ? (
          <WaiterHackCard
            currentScore={dish.score}
            waiterHack={dish.waiterHack}
            detectedLanguage={detectedLanguage}
          />
        ) : null}

        {/* Mode-Specific Insights */}
        {dish.modeInsights.length > 0 ? (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons
                name="body-outline"
                size={18}
                color={colors.primaryDark}
              />
              <Text style={styles.sectionTitle}>For Your Body Modes</Text>
            </View>
            <View style={styles.bulletList}>
              {dish.modeInsights.map((insight, idx) => (
                <View key={`insight_${idx}`} style={styles.bulletRow}>
                  <View style={styles.bulletDotEmerald} />
                  <Text style={styles.bulletText}>{insight}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* Warnings / Watch-Outs */}
        {dish.warnings.length > 0 ? (
          <View
            style={[
              styles.sectionCard,
              dish.safetyStatus === 'avoid'
                ? styles.avoidCard
                : styles.cautionCard,
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color={
                  dish.safetyStatus === 'avoid'
                    ? colors.safety.avoid.text
                    : colors.safety.caution.text
                }
              />
              <Text
                style={[
                  styles.sectionTitle,
                  {
                    color:
                      dish.safetyStatus === 'avoid'
                        ? colors.safety.avoid.text
                        : colors.safety.caution.text,
                  },
                ]}
              >
                Watch-Outs & Ingredient Flags
              </Text>
            </View>
            <View style={styles.bulletList}>
              {dish.warnings.map((warning, idx) => (
                <View key={`warn_${idx}`} style={styles.bulletRow}>
                  <View
                    style={[
                      styles.bulletDotWarning,
                      dish.safetyStatus === 'avoid' && styles.bulletDotAvoid,
                    ]}
                  />
                  <Text style={styles.bulletText}>{warning}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* Benefits */}
        {dish.benefits.length > 0 ? (
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <Ionicons
                name="checkmark-circle-outline"
                size={18}
                color={colors.primaryDark}
              />
              <Text style={styles.sectionTitle}>Why It Works Well</Text>
            </View>
            <View style={styles.bulletList}>
              {dish.benefits.map((benefit, idx) => (
                <View key={`ben_${idx}`} style={styles.bulletRow}>
                  <View style={styles.bulletDotEmerald} />
                  <Text style={styles.bulletText}>{benefit}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* Post-Meal Symptom Learning Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Ionicons
              name="sparkles-outline"
              size={18}
              color={colors.primaryDark}
            />
            <Text style={styles.sectionTitle}>
              How did you feel after eating this?
            </Text>
          </View>
          <View style={styles.symptomChipRow}>
            {SYMPTOM_OPTIONS.map((option) => {
              const selected = loggedSymptom === option.id;
              return (
                <Pressable
                  key={option.id}
                  disabled={isSavingReaction}
                  onPress={async () => {
                    void Haptics.selectionAsync();
                    setIsSavingReaction(true);
                    try {
                      await logMealReaction({
                        dishName: dish.dishName,
                        restaurantName: restaurantName?.trim() || 'Menu Scan',
                        symptom: option.id,
                      });
                      setLoggedSymptom(option.id);
                    } finally {
                      setIsSavingReaction(false);
                    }
                  }}
                  style={({ pressed }) => [
                    styles.symptomChip,
                    selected && styles.symptomChipActive,
                    pressed && styles.symptomChipPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Log post-meal symptom: ${option.label}`}
                >
                  <Ionicons
                    name={option.icon}
                    size={15}
                    color={selected ? colors.textOnPrimary : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.symptomChipText,
                      selected && styles.symptomChipTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {loggedSymptom ? (
            <View style={styles.reactionSavedBanner}>
              <Ionicons
                name="checkmark-circle"
                size={16}
                color={colors.primaryDark}
              />
              <Text style={styles.reactionSavedText}>
                Saved — Clean Plate will learn from this for future menus
              </Text>
            </View>
          ) : null}
        </View>

        {/* Source Citations + Calm Guideline 1.4.1 Disclaimer Footer */}
        <View style={styles.disclaimerFooter}>
          {dish.sourceCitations && dish.sourceCitations.length > 0 ? (
            <View style={styles.citationRow}>
              <Text style={styles.citationLabel}>Referenced guidelines:</Text>
              <View style={styles.citationChips}>
                {dish.sourceCitations.map((citation) => (
                  <Pressable
                    key={citation}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setSourcesVisible(true);
                    }}
                    style={styles.citationChip}
                  >
                    <Text style={styles.citationChipText}>{citation}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <Text style={styles.disclaimerText}>
            Estimates are for informational purposes only and do not constitute
            medical advice. Always verify ingredients and cross-contact with your
            server, and consult your healthcare provider for personal medical
            questions.
          </Text>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setSourcesVisible(true);
            }}
            style={({ pressed }) => [
              styles.sourcesButton,
              pressed && styles.sourcesButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="View Official Sources"
          >
            <Ionicons
              name="document-text-outline"
              size={16}
              color={colors.primaryDark}
            />
            <Text style={styles.sourcesButtonText}>View Official Sources</Text>
            <Ionicons
              name="chevron-forward"
              size={15}
              color={colors.primaryDark}
            />
          </Pressable>
        </View>
      </ScrollView>

      <SourcesModal
        visible={sourcesVisible}
        onClose={() => setSourcesVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTextWrap: {
    flex: 1,
  },
  eyebrow: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 0.9,
  },
  topBarTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.base,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.lg,
    ...shadows.elevated,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.base,
  },
  scoreRing: {
    width: 68,
    height: 68,
    borderRadius: radius.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreNumber: {
    fontSize: 24,
    lineHeight: 26,
    fontWeight: '700',
  },
  scoreSub: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '600',
  },
  heroNameCol: {
    flex: 1,
    gap: 5,
    alignItems: 'flex-start',
  },
  safetyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  safetyDot: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
  },
  safetyText: {
    ...typography.micro,
  },
  dishTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  originalDishName: {
    ...typography.bodySmall,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  macroGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  macroTile: {
    minWidth: '22%',
    flexGrow: 1,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  macroValue: {
    ...typography.label,
    fontSize: 15,
    color: colors.textPrimary,
  },
  macroLabel: {
    ...typography.micro,
    color: colors.textMuted,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.sm,
    ...shadows.card,
  },
  cautionCard: {
    backgroundColor: colors.safety.caution.bg,
    borderColor: colors.safety.caution.border,
  },
  avoidCard: {
    backgroundColor: colors.safety.avoid.bg,
    borderColor: colors.safety.avoid.border,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    fontSize: 16,
    color: colors.textPrimary,
  },
  bulletList: {
    gap: spacing.sm,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  bulletDotEmerald: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    marginTop: 7,
  },
  bulletDotWarning: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.safety.caution.dot,
    marginTop: 7,
  },
  bulletDotAvoid: {
    backgroundColor: colors.safety.avoid.dot,
  },
  bulletText: {
    ...typography.body,
    color: colors.textPrimary,
    flex: 1,
  },
  symptomChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  symptomChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  symptomChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  symptomChipPressed: {
    opacity: 0.85,
  },
  symptomChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  symptomChipTextActive: {
    color: colors.textOnPrimary,
  },
  reactionSavedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  reactionSavedText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
    flex: 1,
  },
  disclaimerFooter: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  citationRow: {
    gap: spacing.xs,
  },
  citationLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  citationChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  citationChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  citationChipText: {
    ...typography.micro,
    color: colors.textPrimary,
  },
  disclaimerText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  sourcesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: radius.pill,
    paddingVertical: 10,
    paddingHorizontal: spacing.base,
  },
  sourcesButtonPressed: {
    backgroundColor: colors.primarySoft,
  },
  sourcesButtonText: {
    ...typography.label,
    color: colors.primaryDark,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  emptyTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  backButtonFallback: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: 12,
  },
  backButtonFallbackText: {
    ...typography.label,
    color: colors.textOnPrimary,
  },
});
