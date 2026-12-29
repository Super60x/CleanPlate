import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { DishScore, SafetyStatus } from '../../shared/types';
import { hasBilingualWaiterHack } from '../utils/resultsHelpers';
import {
  colors,
  getSafetyPalette,
  getScorePalette,
  radius,
  shadows,
  spacing,
  typography,
} from '../theme/tokens';

export interface DishCardProps {
  dish: DishScore;
  onPress: () => void;
}

const SAFETY_LABELS: Record<SafetyStatus, string> = {
  safe: 'Safe',
  caution: 'Caution',
  avoid: 'Avoid',
};

export function DishCard({ dish, onPress }: DishCardProps) {
  const scorePalette = getScorePalette(dish.score);
  const safetyPalette = getSafetyPalette(dish.safetyStatus);
  const showTranslated =
    Boolean(dish.translatedName) &&
    dish.translatedName?.trim().toLowerCase() !==
      dish.dishName.trim().toLowerCase();

  const hasWarning =
    (dish.safetyStatus === 'avoid' || dish.safetyStatus === 'caution') &&
    dish.warnings.length > 0;
  const highlightText = hasWarning
    ? dish.warnings[0]
    : dish.benefits[0] ?? dish.modeInsights[0] ?? dish.warnings[0];
  const isWarningPill = hasWarning || (!dish.benefits[0] && !dish.modeInsights[0] && Boolean(dish.warnings[0]));

  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${dish.dishName}, score ${dish.score} out of 10, ${SAFETY_LABELS[dish.safetyStatus]}`}
    >
      {/* Score Ring */}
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
        <Text style={[styles.scoreSub, { color: scorePalette.color }]}>/10</Text>
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        <View style={styles.topRow}>
          <View style={styles.nameWrap}>
            <Text style={styles.dishName} numberOfLines={2}>
              {showTranslated ? dish.translatedName : dish.dishName}
            </Text>
            {showTranslated ? (
              <Text style={styles.originalName} numberOfLines={1}>
                {dish.dishName}
              </Text>
            ) : null}
          </View>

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
              style={[styles.safetyDot, { backgroundColor: safetyPalette.dot }]}
            />
            <Text style={[styles.safetyText, { color: safetyPalette.text }]}>
              {SAFETY_LABELS[dish.safetyStatus]}
            </Text>
          </View>
        </View>

        {/* Calories & Macros */}
        <View style={styles.macroRow}>
          <Text style={styles.calText}>{dish.calories} kcal</Text>
          <Text style={styles.macroDivider}>•</Text>
          <Text style={styles.macroText}>P {dish.macros.protein}g</Text>
          <Text style={styles.macroText}>C {dish.macros.carbs}g</Text>
          <Text style={styles.macroText}>F {dish.macros.fat}g</Text>
        </View>

        {/* Top Benefit / Warning Pill + Waiter Hack Indicator */}
        <View style={styles.footerRow}>
          {highlightText ? (
            <View
              style={[
                styles.highlightPill,
                isWarningPill ? styles.warningPill : styles.benefitPill,
              ]}
            >
              <Ionicons
                name={
                  isWarningPill
                    ? 'alert-circle-outline'
                    : 'checkmark-circle-outline'
                }
                size={13}
                color={
                  isWarningPill
                    ? colors.safety.caution.text
                    : colors.primaryDark
                }
              />
              <Text
                style={[
                  styles.highlightText,
                  isWarningPill ? styles.warningText : styles.benefitText,
                ]}
                numberOfLines={1}
              >
                {highlightText}
              </Text>
            </View>
          ) : null}

          {dish.waiterHack ? (
            <View style={styles.hackChip}>
              <Ionicons
                name={
                  hasBilingualWaiterHack(dish)
                    ? 'language-outline'
                    : 'sparkles-outline'
                }
                size={12}
                color={colors.primaryDark}
              />
              <Text style={styles.hackChipText}>Hack</Text>
            </View>
          ) : null}
        </View>
      </View>

      <Ionicons
        name="chevron-forward"
        size={18}
        color={colors.textMuted}
        style={styles.chevron}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.md,
    ...shadows.card,
  },
  cardPressed: {
    backgroundColor: colors.surfaceElevated,
    transform: [{ scale: 0.99 }],
  },
  scoreRing: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreNumber: {
    fontSize: 18,
    lineHeight: 20,
    fontWeight: '700',
  },
  scoreSub: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    gap: 6,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  nameWrap: {
    flex: 1,
    gap: 1,
  },
  dishName: {
    ...typography.h3,
    fontSize: 16,
    lineHeight: 21,
    color: colors.textPrimary,
  },
  originalName: {
    ...typography.caption,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  safetyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  safetyDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
  },
  safetyText: {
    ...typography.micro,
  },
  macroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  calText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '700',
  },
  macroDivider: {
    ...typography.caption,
    color: colors.textMuted,
  },
  macroText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  highlightPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  benefitPill: {
    backgroundColor: colors.primarySoft,
  },
  warningPill: {
    backgroundColor: colors.safety.caution.bg,
  },
  highlightText: {
    ...typography.caption,
    flex: 1,
  },
  benefitText: {
    color: colors.primaryDark,
  },
  warningText: {
    color: colors.safety.caution.text,
  },
  hackChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  hackChipText: {
    ...typography.micro,
    color: colors.primaryDark,
  },
  chevron: {
    marginLeft: -4,
  },
});
