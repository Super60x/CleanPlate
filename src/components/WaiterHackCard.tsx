import React, { useState } from 'react';
import {
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { WaiterHack } from '../../shared/types';
import { colors, radius, shadows, spacing, typography } from '../theme/tokens';

export interface WaiterHackCardProps {
  currentScore: number;
  waiterHack: WaiterHack;
  detectedLanguage?: string;
}

export function WaiterHackCard({
  currentScore,
  waiterHack,
  detectedLanguage,
}: WaiterHackCardProps) {
  const [showToWaiter, setShowToWaiter] = useState(false);

  const hasLocalScript =
    typeof waiterHack.localLanguage === 'string' &&
    waiterHack.localLanguage.trim().length > 0;

  const boost = waiterHack.projectedScoreBoost ?? 0;
  const projectedScore = Math.min(10, Math.max(currentScore, currentScore + boost));
  const showBoost = boost > 0 && projectedScore > currentScore;

  const activeScript =
    showToWaiter && hasLocalScript
      ? waiterHack.localLanguage!.trim()
      : waiterHack.userLanguage;

  const handleShareScript = async () => {
    void Haptics.selectionAsync();
    try {
      await Share.share({
        message: activeScript,
      });
    } catch {
      // User dismissed share sheet.
    }
  };

  return (
    <View style={[styles.card, showToWaiter && styles.cardWaiterMode]}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View style={styles.iconBadge}>
            <Ionicons name="sparkles" size={16} color={colors.primaryDark} />
          </View>
          <View>
            <Text style={styles.eyebrow}>MAKE IT CLEANER</Text>
            <Text style={styles.title}>Waiter Hack Script</Text>
          </View>
        </View>

        {showBoost ? (
          <View style={styles.boostPill}>
            <Text style={styles.boostText}>
              {currentScore}/10 → {projectedScore}/10
            </Text>
          </View>
        ) : null}
      </View>

      {/* Bilingual Toggle */}
      {hasLocalScript ? (
        <View style={styles.toggleRow}>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setShowToWaiter(false);
            }}
            style={[
              styles.toggleButton,
              !showToWaiter && styles.toggleButtonActive,
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: !showToWaiter }}
          >
            <Text
              style={[
                styles.toggleText,
                !showToWaiter && styles.toggleTextActive,
              ]}
            >
              Read Yourself
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowToWaiter(true);
            }}
            style={[
              styles.toggleButton,
              showToWaiter && styles.toggleButtonActive,
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected: showToWaiter }}
          >
            <Ionicons
              name="language-outline"
              size={14}
              color={showToWaiter ? colors.textOnPrimary : colors.primaryDark}
            />
            <Text
              style={[
                styles.toggleText,
                showToWaiter && styles.toggleTextActive,
              ]}
            >
              Show to Waiter
            </Text>
          </Pressable>
        </View>
      ) : null}

      {/* Script Display */}
      <View
        style={[
          styles.scriptBox,
          showToWaiter && styles.scriptBoxLarge,
        ]}
      >
        {showToWaiter && hasLocalScript ? (
          <Text style={styles.waiterInstruction}>
            SHOW THIS SCREEN TO YOUR SERVER
            {detectedLanguage ? ` (${detectedLanguage.toUpperCase()})` : ''}
          </Text>
        ) : null}

        <Text
          style={[
            styles.scriptText,
            showToWaiter && styles.scriptTextLarge,
          ]}
          selectable
        >
          “{activeScript}”
        </Text>

        {showToWaiter && hasLocalScript ? (
          <Text style={styles.translationSubtext}>
            Meaning: “{waiterHack.userLanguage}”
          </Text>
        ) : null}
      </View>

      {/* Action Footer */}
      <View style={styles.footerRow}>
        <Text style={styles.footerHint}>
          Polite, kitchen-friendly phrasing you can read or hand over.
        </Text>
        <Pressable
          onPress={() => {
            void handleShareScript();
          }}
          style={({ pressed }) => [
            styles.shareButton,
            pressed && styles.shareButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Copy or share waiter script"
        >
          <Ionicons name="share-outline" size={15} color={colors.primaryDark} />
          <Text style={styles.shareText}>Share / Copy</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    padding: spacing.base,
    gap: spacing.md,
    ...shadows.card,
  },
  cardWaiterMode: {
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primaryMuted,
  },
  eyebrow: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 0.9,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  boostPill: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  boostText: {
    ...typography.micro,
    color: colors.textOnPrimary,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  toggleButtonActive: {
    backgroundColor: colors.primary,
  },
  toggleText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  toggleTextActive: {
    color: colors.textOnPrimary,
  },
  scriptBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.sm,
  },
  scriptBoxLarge: {
    backgroundColor: colors.background,
    borderColor: colors.primaryMuted,
    padding: spacing.lg,
  },
  waiterInstruction: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 1,
  },
  scriptText: {
    ...typography.bodyLarge,
    color: colors.textPrimary,
    fontWeight: '500',
    lineHeight: 24,
  },
  scriptTextLarge: {
    fontSize: 23,
    lineHeight: 32,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  translationSubtext: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: spacing.sm,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  footerHint: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  shareButtonPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  shareText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
  },
});
