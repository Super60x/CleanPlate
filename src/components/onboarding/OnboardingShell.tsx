import React, { useEffect, useRef, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, shadows, spacing, typography } from '../../theme/tokens';

export interface OnboardingShellProps {
  stepIndex: number;
  totalSteps: number;
  canGoBack?: boolean;
  onBack?: () => void;
  rightActionLabel?: string;
  onRightAction?: () => void;
  hideProgress?: boolean;
  hideFooter?: boolean;
  primaryCtaLabel?: string;
  onPrimaryCta?: () => void;
  primaryCtaDisabled?: boolean;
  primaryCtaLoading?: boolean;
  primaryCtaTone?: 'charcoal' | 'accent';
  secondaryCtaLabel?: string;
  onSecondaryCta?: () => void;
  scrollable?: boolean;
  children: ReactNode;
}

export function OnboardingShell({
  stepIndex,
  totalSteps,
  canGoBack = false,
  onBack,
  rightActionLabel,
  onRightAction,
  hideProgress = false,
  hideFooter = false,
  primaryCtaLabel = 'Continue',
  onPrimaryCta,
  primaryCtaDisabled = false,
  primaryCtaLoading = false,
  primaryCtaTone = 'charcoal',
  secondaryCtaLabel,
  onSecondaryCta,
  scrollable = true,
  children,
}: OnboardingShellProps) {
  const progressAnim = useRef(
    new Animated.Value((stepIndex + 1) / Math.max(totalSteps, 1)),
  ).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const contentTranslateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: (stepIndex + 1) / Math.max(totalSteps, 1),
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    contentOpacity.setValue(0);
    contentTranslateY.setValue(10);
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [stepIndex, totalSteps, progressAnim, contentOpacity, contentTranslateY]);

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const handleBack = () => {
    void Haptics.selectionAsync();
    onBack?.();
  };

  const handlePrimary = () => {
    if (primaryCtaDisabled || primaryCtaLoading) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPrimaryCta?.();
  };

  const handleSecondary = () => {
    void Haptics.selectionAsync();
    onSecondaryCta?.();
  };

  const body = (
    <Animated.View
      style={[
        styles.animatedBody,
        {
          opacity: contentOpacity,
          transform: [{ translateY: contentTranslateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {!hideProgress ? (
          <View style={styles.topBar}>
            <View style={styles.topBarSide}>
              {canGoBack && onBack ? (
                <Pressable
                  onPress={handleBack}
                  style={({ pressed }) => [
                    styles.backButton,
                    pressed && styles.backButtonPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Go back"
                >
                  <Ionicons
                    name="chevron-back"
                    size={20}
                    color={colors.textPrimary}
                  />
                </Pressable>
              ) : (
                <View style={styles.backPlaceholder} />
              )}
            </View>

            <View style={styles.progressTrack}>
              <Animated.View
                style={[styles.progressFill, { width: progressWidth }]}
              />
            </View>

            <View style={[styles.topBarSide, styles.topBarRight]}>
              {rightActionLabel && onRightAction ? (
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    onRightAction();
                  }}
                  hitSlop={10}
                  accessibilityRole="button"
                >
                  <Text style={styles.rightActionText}>{rightActionLabel}</Text>
                </Pressable>
              ) : (
                <View style={styles.stepCounterPill}>
                  <Text style={styles.stepCounter}>
                    {stepIndex + 1}/{totalSteps}
                  </Text>
                </View>
              )}
            </View>
          </View>
        ) : null}

        {scrollable ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {body}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.nonScrollContent]}>{body}</View>
        )}

        {!hideFooter && onPrimaryCta ? (
          <View style={styles.footer}>
            <Pressable
              onPress={handlePrimary}
              disabled={primaryCtaDisabled || primaryCtaLoading}
              style={({ pressed }) => [
                styles.primaryButton,
                primaryCtaTone === 'accent' && styles.primaryButtonAccent,
                (primaryCtaDisabled || primaryCtaLoading) &&
                  styles.primaryButtonDisabled,
                pressed &&
                  !primaryCtaDisabled &&
                  (primaryCtaTone === 'accent'
                    ? styles.primaryButtonAccentPressed
                    : styles.primaryButtonPressed),
              ]}
              accessibilityRole="button"
              accessibilityState={{ disabled: primaryCtaDisabled || primaryCtaLoading }}
            >
              <Text
                style={[
                  styles.primaryButtonText,
                  primaryCtaDisabled && styles.primaryButtonTextDisabled,
                ]}
              >
                {primaryCtaLoading ? 'Please wait...' : primaryCtaLabel}
              </Text>
              {!primaryCtaLoading ? (
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color={
                    primaryCtaDisabled ? colors.textMuted : colors.textOnPrimary
                  }
                />
              ) : null}
            </Pressable>

            {secondaryCtaLabel && onSecondaryCta ? (
              <Pressable
                onPress={handleSecondary}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed && styles.secondaryButtonPressed,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryButtonText}>
                  {secondaryCtaLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  topBarSide: {
    minWidth: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  topBarRight: {
    alignItems: 'flex-end',
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  backPlaceholder: {
    width: 36,
    height: 36,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  stepCounterPill: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stepCounter: {
    ...typography.micro,
    color: colors.accentDark,
    fontVariant: ['tabular-nums'],
  },
  rightActionText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  nonScrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
  },
  animatedBody: {
    flex: 1,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.base,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    gap: spacing.sm,
  },
  primaryButton: {
    backgroundColor: colors.textPrimary,
    borderRadius: radius.pill,
    paddingVertical: 16,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    ...shadows.elevated,
  },
  primaryButtonAccent: {
    backgroundColor: colors.accent,
  },
  primaryButtonPressed: {
    backgroundColor: '#332D27',
    transform: [{ scale: 0.99 }],
  },
  primaryButtonAccentPressed: {
    backgroundColor: colors.accentDark,
    transform: [{ scale: 0.99 }],
  },
  primaryButtonDisabled: {
    backgroundColor: colors.surfaceMuted,
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryButtonText: {
    ...typography.h3,
    color: colors.textOnPrimary,
  },
  primaryButtonTextDisabled: {
    color: colors.textMuted,
  },
  secondaryButton: {
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonPressed: {
    opacity: 0.65,
  },
  secondaryButtonText: {
    ...typography.label,
    color: colors.textSecondary,
  },
});
