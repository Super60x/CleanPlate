import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import type {
  BodyProfile,
  MealReaction,
  PostMealSymptom,
} from '../../shared/types';
import { APP_IMAGES } from '../../src/assets/media';
import { EditorialPhotoBanner } from '../../src/components/FoodCollageHero';
import { useProfile } from '../../src/contexts/ProfileContext';
import {
  colors,
  radius,
  shadows,
  spacing,
  typography,
} from '../../src/theme/tokens';
import {
  analyzeSymptomPatterns,
  groupReactionsByDate,
  type PatternInsight,
} from '../../src/utils/patternInsights';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const SYMPTOM_OPTIONS: {
  id: PostMealSymptom;
  label: string;
  icon: IoniconName;
  tone: 'positive' | 'caution' | 'avoid';
}[] = [
  {
    id: 'felt_great',
    label: 'Felt Great',
    icon: 'checkmark-circle-outline',
    tone: 'positive',
  },
  {
    id: 'bloated',
    label: 'Bloated',
    icon: 'water-outline',
    tone: 'caution',
  },
  {
    id: 'itchy',
    label: 'Itchy',
    icon: 'alert-circle-outline',
    tone: 'avoid',
  },
  {
    id: 'fatigue',
    label: 'Fatigue',
    icon: 'battery-half-outline',
    tone: 'caution',
  },
  {
    id: 'nausea',
    label: 'Nausea',
    icon: 'medkit-outline',
    tone: 'avoid',
  },
];

const SYMPTOM_META: Record<
  PostMealSymptom,
  { label: string; bg: string; border: string; text: string }
> = {
  felt_great: {
    label: 'Felt Great',
    bg: colors.safety.safe.bg,
    border: colors.safety.safe.border,
    text: colors.safety.safe.text,
  },
  bloated: {
    label: 'Bloated',
    bg: colors.safety.caution.bg,
    border: colors.safety.caution.border,
    text: colors.safety.caution.text,
  },
  itchy: {
    label: 'Itchy',
    bg: colors.safety.avoid.bg,
    border: colors.safety.avoid.border,
    text: colors.safety.avoid.text,
  },
  fatigue: {
    label: 'Fatigue',
    bg: colors.safety.caution.bg,
    border: colors.safety.caution.border,
    text: colors.safety.caution.text,
  },
  nausea: {
    label: 'Nausea',
    bg: colors.safety.avoid.bg,
    border: colors.safety.avoid.border,
    text: colors.safety.avoid.text,
  },
};

function createFallbackProfile(): BodyProfile {
  return {
    id: 'me',
    label: 'Me',
    primaryMode: 'clean_fitness',
    periodToday: false,
    allergens: [],
    dietaryStyles: ['none'],
    avoidIngredients: [],
  };
}

function buildSampleWeekReactions(): MealReaction[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000).toISOString();
  const daysAgo = (d: number, hour = 19) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(hour, 15, 0, 0);
    return dt.toISOString();
  };

  return [
    {
      id: `sample_${now}_1`,
      dishName: 'Creamy Chicken Alfredo',
      restaurantName: 'Trattoria Verde',
      symptom: 'bloated',
      createdAt: hoursAgo(3),
    },
    {
      id: `sample_${now}_2`,
      dishName: 'Herb-Roasted Salmon',
      restaurantName: 'Harbor Kitchen',
      symptom: 'felt_great',
      createdAt: daysAgo(1, 19),
    },
    {
      id: `sample_${now}_3`,
      dishName: 'Burrata & Cream Flatbread',
      restaurantName: 'Osteria Luna',
      symptom: 'bloated',
      createdAt: daysAgo(1, 13),
    },
    {
      id: `sample_${now}_4`,
      dishName: 'Chicken Pad Thai',
      restaurantName: 'Siam Street',
      symptom: 'itchy',
      createdAt: daysAgo(2, 20),
    },
    {
      id: `sample_${now}_5`,
      dishName: 'Double Cheeseburger & Fries',
      restaurantName: 'Oak & Grill',
      symptom: 'fatigue',
      createdAt: daysAgo(4, 18),
    },
    {
      id: `sample_${now}_6`,
      dishName: 'Herb-Roasted Salmon',
      restaurantName: 'Bluefin Bistro',
      symptom: 'felt_great',
      createdAt: daysAgo(5, 19),
    },
  ];
}

function formatReactionTime(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function getInsightPalette(severity: PatternInsight['severity']) {
  if (severity === 'avoid') return colors.safety.avoid;
  if (severity === 'caution') return colors.safety.caution;
  return colors.safety.safe;
}

function getInsightSeverityLabel(severity: PatternInsight['severity']): string {
  if (severity === 'avoid') return 'Avoid Trigger';
  if (severity === 'caution') return 'Watch Out';
  return 'Works Well';
}

export default function CheckInScreen() {
  const {
    primaryProfile,
    scanHistory,
    saveProfile,
    logMealReaction,
    deleteMealReaction,
  } = useProfile();

  const [selectedSymptom, setSelectedSymptom] =
    useState<PostMealSymptom | null>(null);
  const [dishName, setDishName] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [justLoggedBanner, setJustLoggedBanner] = useState<string | null>(null);

  const reactions = primaryProfile?.recentReactions ?? [];

  const recentScannedDishes = useMemo(() => {
    const seen = new Set<string>();
    const chips: { dishName: string; restaurantName: string }[] = [];
    for (const scan of scanHistory) {
      const restName = scan.analysis.restaurantName || 'Menu Scan';
      for (const dish of scan.analysis.dishes) {
        const label = (dish.translatedName || dish.dishName).trim();
        const key = label.toLowerCase();
        if (!label || seen.has(key)) continue;
        seen.add(key);
        chips.push({ dishName: label, restaurantName: restName });
        if (chips.length >= 8) return chips;
      }
    }
    return chips;
  }, [scanHistory]);

  const patternInsights = useMemo(
    () => analyzeSymptomPatterns(reactions),
    [reactions],
  );

  const dateGroups = useMemo(
    () => groupReactionsByDate(reactions),
    [reactions],
  );

  const canSubmit = selectedSymptom !== null && dishName.trim().length > 0 && !isSaving;

  const handleLogCheckIn = async () => {
    const trimmedDish = dishName.trim();
    if (!selectedSymptom || !trimmedDish || isSaving) return;

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setIsSaving(true);
    try {
      if (!primaryProfile) {
        await saveProfile(createFallbackProfile());
      }
      await logMealReaction({
        dishName: trimmedDish,
        restaurantName: restaurantName.trim() || 'Personal Log',
        symptom: selectedSymptom,
      });
      setJustLoggedBanner(
        `Logged "${trimmedDish}" (${SYMPTOM_META[selectedSymptom].label})`,
      );
      setDishName('');
      setRestaurantName('');
      setSelectedSymptom(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadSampleWeek = async () => {
    if (isSaving) return;
    void Haptics.selectionAsync();
    setIsSaving(true);
    try {
      const base = primaryProfile ?? createFallbackProfile();
      await saveProfile({
        ...base,
        recentReactions: buildSampleWeekReactions(),
      });
      setJustLoggedBanner(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteReaction = async (id: string) => {
    void Haptics.selectionAsync();
    await deleteMealReaction(id);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>POST-MEAL CHECK-IN</Text>
          <Text style={styles.title}>Body Check-In</Text>
          <Text style={styles.subtitle}>
            Log how meals make you feel so Clean Plate learns your personal
            triggers and safe favorites.
          </Text>
        </View>

        <EditorialPhotoBanner
          source={APP_IMAGES.freshProduceCollage}
          eyebrow="BODY & FOOD JOURNAL"
          title="Track how meals make you feel."
        />

        {/* Section 1: "How Do You Feel Right Now?" Quick Logger */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>QUICK LOGGER</Text>
          <Text style={styles.cardTitle}>How Do You Feel Right Now?</Text>

          <View style={styles.symptomGrid}>
            {SYMPTOM_OPTIONS.map((option) => {
              const selected = selectedSymptom === option.id;
              const palette =
                option.tone === 'avoid'
                  ? colors.safety.avoid
                  : option.tone === 'caution'
                    ? colors.safety.caution
                    : colors.safety.safe;

              return (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setSelectedSymptom(option.id);
                    setJustLoggedBanner(null);
                  }}
                  style={({ pressed }) => [
                    styles.symptomTile,
                    selected && {
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                    },
                    pressed && styles.pressedFade,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={option.label}
                >
                  <Ionicons
                    name={option.icon}
                    size={18}
                    color={selected ? palette.text : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.symptomTileText,
                      selected && { color: palette.text, fontWeight: '700' },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>What did you eat?</Text>
            <TextInput
              value={dishName}
              onChangeText={(text) => {
                setDishName(text);
                if (justLoggedBanner) setJustLoggedBanner(null);
              }}
              placeholder='e.g. "Double Cheeseburger" or "Caesar Salad"'
              placeholderTextColor={colors.textMuted}
              style={styles.textInput}
              returnKeyType="next"
            />
          </View>

          {recentScannedDishes.length > 0 ? (
            <View style={styles.quickPickBlock}>
              <Text style={styles.quickPickLabel}>RECENT SCANNED DISHES</Text>
              <View style={styles.chipWrap}>
                {recentScannedDishes.map((chip) => {
                  const active =
                    dishName.trim().toLowerCase() === chip.dishName.toLowerCase();
                  return (
                    <Pressable
                      key={`${chip.dishName}-${chip.restaurantName}`}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        setDishName(chip.dishName);
                        if (!restaurantName.trim()) {
                          setRestaurantName(chip.restaurantName);
                        }
                      }}
                      style={[styles.quickChip, active && styles.quickChipActive]}
                    >
                      <Text
                        style={[
                          styles.quickChipText,
                          active && styles.quickChipTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {chip.dishName}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Restaurant (optional)</Text>
            <TextInput
              value={restaurantName}
              onChangeText={setRestaurantName}
              placeholder="e.g. Trattoria Verde, Home, Cafe..."
              placeholderTextColor={colors.textMuted}
              style={styles.textInput}
              returnKeyType="done"
              onSubmitEditing={() => {
                if (canSubmit) void handleLogCheckIn();
              }}
            />
          </View>

          <Pressable
            onPress={() => void handleLogCheckIn()}
            disabled={!canSubmit}
            style={({ pressed }) => [
              styles.logButton,
              !canSubmit && styles.logButtonDisabled,
              pressed && canSubmit && styles.pressedFade,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Log Check-In"
          >
            <Ionicons name="add-circle-outline" size={18} color={colors.textOnPrimary} />
            <Text style={styles.logButtonText}>
              {isSaving ? 'Saving...' : 'Log Check-In'}
            </Text>
          </Pressable>

          {justLoggedBanner ? (
            <View style={styles.savedBanner}>
              <Ionicons
                name="checkmark-circle"
                size={16}
                color={colors.primaryDark}
              />
              <Text style={styles.savedBannerText}>{justLoggedBanner}</Text>
            </View>
          ) : null}
        </View>

        {/* Section 2: "Smart Pattern Analysis" ("What Your Body Is Telling You") */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeading}>
            <Text style={styles.cardEyebrow}>SMART PATTERN ANALYSIS</Text>
            <Text style={styles.sectionTitle}>What Your Body Is Telling You</Text>
          </View>

          {reactions.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons
                  name="pulse-outline"
                  size={26}
                  color={colors.primaryDark}
                />
              </View>
              <Text style={styles.emptyTitle}>No Check-Ins Yet</Text>
              <Text style={styles.emptyBody}>
                Log how you feel after a meal above. After a few check-ins,
                Clean Plate surfaces trigger patterns like heavy dairy, fried
                foods, or dishes that leave you feeling great.
              </Text>
              <Pressable
                onPress={() => void handleLoadSampleWeek()}
                disabled={isSaving}
                style={({ pressed }) => [
                  styles.sampleButton,
                  pressed && styles.pressedFade,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Load Sample Week"
              >
                <Ionicons
                  name="sparkles-outline"
                  size={16}
                  color={colors.primaryDark}
                />
                <Text style={styles.sampleButtonText}>Load Sample Week</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.insightList}>
              {patternInsights.map((insight) => {
                const palette = getInsightPalette(insight.severity);
                return (
                  <View
                    key={insight.id}
                    style={[
                      styles.insightCard,
                      {
                        borderColor: palette.border,
                        backgroundColor: colors.surface,
                      },
                    ]}
                  >
                    <View style={styles.insightTopRow}>
                      <View
                        style={[
                          styles.severityBadge,
                          {
                            backgroundColor: palette.bg,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.severityDot,
                            { backgroundColor: palette.dot },
                          ]}
                        />
                        <Text
                          style={[
                            styles.severityText,
                            { color: palette.text },
                          ]}
                        >
                          {getInsightSeverityLabel(insight.severity)}
                        </Text>
                      </View>

                      <View style={styles.countPill}>
                        <Text style={styles.countPillText}>{insight.count}×</Text>
                      </View>
                    </View>

                    <Text style={styles.insightHeadline}>{insight.headline}</Text>
                    <Text style={styles.insightAdvice}>{insight.advice}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Section 3: "Follow-Up By Date" Timeline */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeading}>
            <Text style={styles.cardEyebrow}>FOLLOW-UP BY DATE</Text>
            <Text style={styles.sectionTitle}>Daily Reaction Timeline</Text>
          </View>

          {dateGroups.length === 0 ? (
            <View style={styles.quietTimelineCard}>
              <Text style={styles.quietTimelineText}>
                Your check-ins will appear here grouped by date.
              </Text>
            </View>
          ) : (
            <View style={styles.timelineList}>
              {dateGroups.map((group) => (
                <View key={group.dateKey} style={styles.dateGroup}>
                  <View style={styles.dateHeaderRow}>
                    <Text style={styles.dateHeaderText}>{group.label}</Text>
                    <Text style={styles.dateCountText}>
                      {group.items.length}{' '}
                      {group.items.length === 1 ? 'entry' : 'entries'}
                    </Text>
                  </View>

                  <View style={styles.dateGroupCard}>
                    {group.items.map((item, idx) => {
                      const sym = SYMPTOM_META[item.symptom];
                      const timeStr = formatReactionTime(item.createdAt);
                      const isLast = idx === group.items.length - 1;
                      return (
                        <View
                          key={item.id}
                          style={[
                            styles.timelineRow,
                            isLast && styles.timelineRowLast,
                          ]}
                        >
                          <View style={styles.timelineInfo}>
                            <Text style={styles.timelineDish} numberOfLines={1}>
                              {item.dishName}
                            </Text>
                            <Text style={styles.timelineMeta} numberOfLines={1}>
                              {item.restaurantName}
                              {timeStr ? ` • ${timeStr}` : ''}
                            </Text>
                          </View>

                          <View
                            style={[
                              styles.symptomBadge,
                              {
                                backgroundColor: sym.bg,
                                borderColor: sym.border,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.symptomBadgeText,
                                { color: sym.text },
                              ]}
                            >
                              {sym.label}
                            </Text>
                          </View>

                          <Pressable
                            onPress={() => void handleDeleteReaction(item.id)}
                            style={styles.deleteBtn}
                            accessibilityRole="button"
                            accessibilityLabel={`Delete check-in for ${item.dishName}`}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={16}
                              color={colors.safety.avoid.text}
                            />
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  header: {
    gap: 3,
  },
  eyebrow: {
    ...typography.micro,
    color: colors.accentDark,
    letterSpacing: 1,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.md,
    ...shadows.card,
  },
  cardEyebrow: {
    ...typography.micro,
    color: colors.accentDark,
    letterSpacing: 0.9,
  },
  cardTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  symptomGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  symptomTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
  },
  symptomTileText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  pressedFade: {
    opacity: 0.85,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    ...typography.label,
    fontSize: 13,
    color: colors.textSecondary,
  },
  textInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    ...typography.body,
    color: colors.textPrimary,
  },
  quickPickBlock: {
    gap: 6,
  },
  quickPickLabel: {
    ...typography.micro,
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  quickChip: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    maxWidth: '100%',
  },
  quickChipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  quickChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  quickChipTextActive: {
    color: colors.primaryDark,
  },
  logButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    paddingVertical: 14,
  },
  logButtonDisabled: {
    opacity: 0.45,
  },
  logButtonText: {
    ...typography.label,
    fontSize: 15,
    color: colors.textOnPrimary,
  },
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  savedBannerText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
    flex: 1,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  sectionHeading: {
    gap: 2,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
    ...shadows.card,
  },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  emptyBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  sampleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.base,
    paddingVertical: 9,
    marginTop: spacing.xs,
  },
  sampleButtonText: {
    ...typography.label,
    color: colors.primaryDark,
  },
  insightList: {
    gap: spacing.sm,
  },
  insightCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.base,
    gap: 6,
    ...shadows.card,
  },
  insightTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  severityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  severityDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
  },
  severityText: {
    ...typography.micro,
  },
  countPill: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  countPillText: {
    ...typography.micro,
    color: colors.textSecondary,
  },
  insightHeadline: {
    ...typography.label,
    fontSize: 15,
    color: colors.textPrimary,
  },
  insightAdvice: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  quietTimelineCard: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.base,
    alignItems: 'center',
  },
  quietTimelineText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  timelineList: {
    gap: spacing.md,
  },
  dateGroup: {
    gap: 6,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  dateHeaderText: {
    ...typography.label,
    color: colors.textPrimary,
  },
  dateCountText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  dateGroupCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.card,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  timelineRowLast: {
    borderBottomWidth: 0,
  },
  timelineInfo: {
    flex: 1,
    gap: 2,
  },
  timelineDish: {
    ...typography.label,
    fontSize: 14,
    color: colors.textPrimary,
  },
  timelineMeta: {
    ...typography.caption,
    color: colors.textMuted,
  },
  symptomBadge: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  symptomBadgeText: {
    ...typography.micro,
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
