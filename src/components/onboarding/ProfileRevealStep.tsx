import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { getDishPhotoForMode } from '../../assets/media';
import {
  colors,
  getSafetyPalette,
  getScorePalette,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme/tokens';
import {
  getPersonalGuardrailSummary,
  getSampleDishForProfile,
  type OnboardingDraft,
} from './onboardingLogic';

export interface ProfileRevealStepProps {
  draft: OnboardingDraft;
}

export function ProfileRevealStep({ draft }: ProfileRevealStepProps) {
  const [hackApplied, setHackApplied] = useState(false);

  const summary = useMemo(() => getPersonalGuardrailSummary(draft), [draft]);
  const sample = useMemo(() => getSampleDishForProfile(draft), [draft]);

  const activeScore = hackApplied ? sample.afterScore : sample.beforeScore;
  const activeSafety = hackApplied ? sample.afterSafetyStatus : sample.safetyStatus;
  const activeCalories = hackApplied ? sample.afterCalories : sample.calories;

  const scorePalette = getScorePalette(activeScore);
  const safetyPalette = getSafetyPalette(activeSafety);
  const modeAccent = draft.primaryMode
    ? colors.modes[draft.primaryMode]
    : colors.accent;
  const dishPhoto = useMemo(
    () => getDishPhotoForMode(draft.primaryMode ?? undefined),
    [draft.primaryMode],
  );

  const handleToggleHack = () => {
    if (!hackApplied) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      void Haptics.selectionAsync();
    }
    setHackApplied((prev) => !prev);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <View style={styles.readyBadge}>
          <Ionicons name="checkmark-circle" size={15} color={colors.primaryDark} />
          <Text style={styles.readyBadgeText}>PROFILE CALIBRATED</Text>
        </View>
        <Text style={styles.title}>{summary.headline}</Text>
        <Text style={styles.subtitle}>
          Here is how Clean Plate scores a real restaurant dish for you — tap
          “Make It Cleaner” to test your Waiter Hack.
        </Text>
      </View>

      {/* Personal Guardrail Card */}
      <View style={styles.guardrailCard}>
        <View style={styles.guardrailTop}>
          <View style={[styles.modeDot, { backgroundColor: modeAccent }]} />
          <View style={styles.guardrailTitles}>
            <Text style={styles.guardrailMode}>{summary.modeLabel}</Text>
            {summary.secondaryLabel ? (
              <Text style={styles.guardrailSecondary}>
                + Stacked with {summary.secondaryLabel}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.pillWrap}>
          {summary.pills.map((pill) => (
            <View key={pill} style={styles.guardrailPill}>
              <Text style={styles.guardrailPillText}>{pill}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Interactive 1-Tap Sample Dish Preview */}
      <View style={styles.sampleSectionHeader}>
        <View style={styles.livePreviewPill}>
          <View style={styles.livePreviewDot} />
          <Text style={styles.sectionEyebrow}>LIVE MENU PREVIEW</Text>
        </View>
        <Text style={styles.tapHint}>
          {hackApplied ? 'Waiter Hack applied' : 'Tap below to upgrade'}
        </Text>
      </View>

      <View
        style={[
          styles.dishCard,
          hackApplied && styles.dishCardUpgraded,
        ]}
      >
        <View style={styles.dishPhotoWrap}>
          <Image
            source={dishPhoto}
            style={styles.dishPhoto}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
          <View
            style={[
              styles.scoreBadge,
              styles.scoreBadgeOverlay,
              { backgroundColor: scorePalette.bg, borderColor: scorePalette.color },
            ]}
          >
            <Text style={[styles.scoreNumber, { color: scorePalette.color }]}>
              {activeScore}
            </Text>
            <Text style={[styles.scoreDenominator, { color: scorePalette.color }]}>
              /10
            </Text>
          </View>
        </View>

        <View style={styles.dishBody}>
          <View style={styles.dishTopRow}>
            <View style={styles.dishTitleWrap}>
              <Text style={styles.dishName}>{sample.dishName}</Text>
              <Text style={styles.dishSubtitle}>{sample.subtitle}</Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <View
              style={[
                styles.safetyPill,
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
                {activeSafety === 'safe'
                  ? 'Safe for You'
                  : activeSafety === 'avoid'
                    ? 'Avoid As-Is'
                    : 'Caution'}
              </Text>
            </View>

            <Text style={styles.calorieText}>~{activeCalories} kcal</Text>

            <View style={styles.sourcesWrap}>
              {sample.sourceTags.slice(0, 2).map((tag) => (
                <View key={tag} style={styles.sourceChip}>
                  <Text style={styles.sourceChipText}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>

          {!hackApplied ? (
            <View style={styles.flagBox}>
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color={safetyPalette.text}
              />
              <View style={styles.flagTextWrap}>
                <Text style={[styles.flagReason, { color: safetyPalette.text }]}>
                  {sample.flaggedReason}
                </Text>
                <Text style={styles.flagModeNote}>{sample.modeNote}</Text>
              </View>
            </View>
          ) : (
            <View style={styles.hackBox}>
              <View style={styles.hackHeader}>
                <Ionicons name="sparkles" size={16} color={colors.primaryDark} />
                <Text style={styles.hackLabel}>SAY THIS TO YOUR WAITER</Text>
                <View style={styles.boostPill}>
                  <Text style={styles.boostPillText}>
                    +{sample.afterScore - sample.beforeScore} pts
                  </Text>
                </View>
              </View>
              <Text style={styles.hackScript}>{sample.waiterHackUser}</Text>
              <Text style={styles.hackTip}>{sample.waiterHackTip}</Text>
            </View>
          )}

          <Pressable
            onPress={handleToggleHack}
            style={({ pressed }) => [
              styles.hackButton,
              hackApplied && styles.hackButtonActive,
              pressed && styles.hackButtonPressed,
            ]}
            accessibilityRole="button"
          >
            <Ionicons
              name={hackApplied ? 'refresh-outline' : 'sparkles-outline'}
              size={17}
              color={hackApplied ? colors.primaryDark : colors.textOnPrimary}
            />
            <Text
              style={[
                styles.hackButtonText,
                hackApplied && styles.hackButtonTextActive,
              ]}
            >
              {hackApplied ? 'Compare Original Dish' : 'Make It Cleaner'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.base,
  },
  headerBlock: {
    gap: spacing.xs,
  },
  readyBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginBottom: 4,
  },
  readyBadgeText: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 0.8,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  guardrailCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.md,
    ...shadows.card,
  },
  guardrailTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  modeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  guardrailTitles: {
    flex: 1,
  },
  guardrailMode: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  guardrailSecondary: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 1,
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  guardrailPill: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  guardrailPillText: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  sampleSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  livePreviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  livePreviewDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  sectionEyebrow: {
    ...typography.micro,
    color: colors.accentDark,
    letterSpacing: 0.9,
  },
  tapHint: {
    ...typography.caption,
    color: colors.accentDark,
    fontWeight: '600',
  },
  dishCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.elevated,
  },
  dishPhotoWrap: {
    width: '100%',
    height: 140,
    backgroundColor: colors.surfaceMuted,
    position: 'relative',
  },
  dishPhoto: {
    width: '100%',
    height: '100%',
  },
  dishBody: {
    padding: spacing.base,
    gap: spacing.md,
  },
  dishCardUpgraded: {
    borderColor: colors.primary,
  },
  dishTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  dishTitleWrap: {
    flex: 1,
    gap: 3,
  },
  dishName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  dishSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  scoreBadgeOverlay: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    ...shadows.card,
  },
  scoreNumber: {
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  scoreDenominator: {
    fontSize: 12,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  safetyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  safetyDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  safetyText: {
    ...typography.caption,
    fontWeight: '600',
  },
  calorieText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  sourcesWrap: {
    flexDirection: 'row',
    gap: 4,
    marginLeft: 'auto',
  },
  sourceChip: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  sourceChipText: {
    ...typography.micro,
    color: colors.textSecondary,
  },
  flagBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  flagTextWrap: {
    flex: 1,
    gap: 3,
  },
  flagReason: {
    ...typography.bodySmall,
    fontWeight: '600',
  },
  flagModeNote: {
    ...typography.caption,
    color: colors.textMuted,
  },
  hackBox: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  hackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  hackLabel: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 0.7,
    flex: 1,
  },
  boostPill: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  boostPillText: {
    ...typography.micro,
    color: colors.textOnPrimary,
  },
  hackScript: {
    ...typography.body,
    color: colors.textPrimary,
    fontStyle: 'italic',
    fontWeight: '500',
  },
  hackTip: {
    ...typography.caption,
    color: colors.primaryDark,
  },
  hackButton: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingVertical: 12,
    paddingHorizontal: spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  hackButtonActive: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
  },
  hackButtonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  hackButtonText: {
    ...typography.label,
    color: colors.textOnPrimary,
  },
  hackButtonTextActive: {
    color: colors.primaryDark,
  },
});
