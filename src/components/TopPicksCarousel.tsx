import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { DishScore } from '../../shared/types';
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

export interface TopPicksCarouselProps {
  profileName: string;
  dishes: DishScore[];
  onSelectDish: (dish: DishScore) => void;
}

const RANK_LABELS = ['#1 BEST MATCH', '#2 GREAT PICK', '#3 SMART PICK'];

export function TopPicksCarousel({
  profileName,
  dishes,
  onSelectDish,
}: TopPicksCarouselProps) {
  if (dishes.length === 0) {
    return null;
  }

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.eyebrow}>PERSONALIZED HIGHLIGHTS</Text>
          <Text style={styles.title}>Top {dishes.length} Picks for {profileName}</Text>
        </View>
        <View style={styles.countBadge}>
          <Ionicons name="sparkles" size={13} color={colors.primaryDark} />
          <Text style={styles.countText}>Best fits</Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.carouselContent}
        decelerationRate="fast"
        snapToInterval={284 + spacing.md}
        snapToAlignment="start"
      >
        {dishes.map((dish, index) => {
          const scorePalette = getScorePalette(dish.score);
          const safetyPalette = getSafetyPalette(dish.safetyStatus);
          const insight =
            dish.modeInsights[0] ??
            dish.benefits[0] ??
            'Balanced match for your active body modes.';
          const showTranslated =
            Boolean(dish.translatedName) &&
            dish.translatedName?.trim().toLowerCase() !==
              dish.dishName.trim().toLowerCase();
          const hasBilingual = hasBilingualWaiterHack(dish);

          return (
            <Pressable
              key={dish.id}
              onPress={() => {
                void Haptics.selectionAsync();
                onSelectDish(dish);
              }}
              style={({ pressed }) => [
                styles.card,
                index === 0 && styles.cardPrimary,
                pressed && styles.cardPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Top pick ${index + 1}: ${dish.dishName}, score ${dish.score} out of 10`}
            >
              <View style={styles.cardTopRow}>
                <View style={styles.rankBadge}>
                  <Text style={styles.rankText}>
                    {RANK_LABELS[index] ?? `#${index + 1} PICK`}
                  </Text>
                </View>

                <View
                  style={[
                    styles.scorePill,
                    { backgroundColor: scorePalette.bg },
                  ]}
                >
                  <Text
                    style={[styles.scoreValue, { color: scorePalette.color }]}
                  >
                    {dish.score}
                  </Text>
                  <Text
                    style={[styles.scoreOutOf, { color: scorePalette.color }]}
                  >
                    /10
                  </Text>
                </View>
              </View>

              <View style={styles.nameBlock}>
                <Text style={styles.dishName} numberOfLines={2}>
                  {showTranslated ? dish.translatedName : dish.dishName}
                </Text>
                {showTranslated ? (
                  <Text style={styles.originalName} numberOfLines={1}>
                    {dish.dishName}
                  </Text>
                ) : null}
              </View>

              <Text style={styles.insight} numberOfLines={2}>
                {insight}
              </Text>

              <View style={styles.metricsRow}>
                <View style={styles.metricChip}>
                  <Text style={styles.metricText}>{dish.calories} kcal</Text>
                </View>
                <View style={styles.metricChip}>
                  <Text style={styles.metricText}>{dish.macros.protein}g protein</Text>
                </View>
                <View
                  style={[
                    styles.safetyChip,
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
                  <Text
                    style={[styles.safetyText, { color: safetyPalette.text }]}
                  >
                    {dish.safetyStatus === 'safe' ? 'Safe' : 'Caution'}
                  </Text>
                </View>
              </View>

              {dish.waiterHack ? (
                <View style={styles.hackPreview}>
                  <Ionicons
                    name={hasBilingual ? 'language-outline' : 'sparkles-outline'}
                    size={13}
                    color={colors.primaryDark}
                  />
                  <Text style={styles.hackPreviewText} numberOfLines={1}>
                    {dish.waiterHack.userLanguage}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  eyebrow: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 0.9,
    marginBottom: 2,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  countText: {
    ...typography.micro,
    color: colors.primaryDark,
  },
  carouselContent: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  card: {
    width: 284,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.sm,
    ...shadows.elevated,
  },
  cardPrimary: {
    borderColor: colors.primaryMuted,
  },
  cardPressed: {
    transform: [{ scale: 0.985 }],
    backgroundColor: colors.surfaceElevated,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rankBadge: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  rankText: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 0.6,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  scoreValue: {
    fontSize: 16,
    fontWeight: '700',
  },
  scoreOutOf: {
    fontSize: 11,
    fontWeight: '600',
  },
  nameBlock: {
    gap: 2,
  },
  dishName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  originalName: {
    ...typography.caption,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  insight: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    minHeight: 38,
  },
  metricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  metricChip: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  metricText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  safetyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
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
  hackPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    marginTop: 2,
  },
  hackPreviewText: {
    ...typography.caption,
    color: colors.primaryDark,
    flex: 1,
  },
});
