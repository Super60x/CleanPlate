import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { colors, radius, shadows, spacing, typography } from '../../theme/tokens';
import {
  BODY_MODE_BY_ID,
  getCalibrationMilestones,
  type OnboardingDraft,
} from './onboardingLogic';

export interface CalibrationStepProps {
  draft: OnboardingDraft;
  onComplete: () => void;
}

const CALIBRATION_DURATION_MS = 3500;

export function CalibrationStep({ draft, onComplete }: CalibrationStepProps) {
  const milestones = useMemo(() => getCalibrationMilestones(draft), [draft]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [percent, setPercent] = useState(12);

  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.09,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    pulseLoop.start();

    Animated.timing(progressAnim, {
      toValue: 1,
      duration: CALIBRATION_DURATION_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    }).start();

    const listenerId = progressAnim.addListener(({ value }) => {
      setPercent(Math.max(8, Math.min(100, Math.round(value * 100))));
    });

    const timers: ReturnType<typeof setTimeout>[] = [
      setTimeout(() => {
        setActiveIndex(1);
        void Haptics.selectionAsync();
      }, 850),
      setTimeout(() => {
        setActiveIndex(2);
        void Haptics.selectionAsync();
      }, 1750),
      setTimeout(() => {
        setActiveIndex(3);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }, 2650),
      setTimeout(() => {
        onCompleteRef.current();
      }, CALIBRATION_DURATION_MS),
    ];

    void Haptics.selectionAsync();

    return () => {
      pulseLoop.stop();
      progressAnim.stopAnimation();
      progressAnim.removeListener(listenerId);
      timers.forEach((t) => clearTimeout(t));
    };
  }, [progressAnim, pulseAnim]);

  const modeColor = draft.primaryMode
    ? colors.modes[draft.primaryMode]
    : colors.primary;
  const modeLabel = draft.primaryMode
    ? BODY_MODE_BY_ID[draft.primaryMode].label
    : 'Personal';
  const trimmedName = draft.firstName.trim();

  const barWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['6%', '100%'],
  });

  return (
    <View style={styles.container}>
      <View style={styles.heroWrap}>
        <Animated.View
          style={[
            styles.haloOuter,
            {
              backgroundColor: colors.primarySoft,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <View style={[styles.haloInner, { backgroundColor: modeColor }]}>
            <Ionicons name="sparkles" size={32} color={colors.textOnPrimary} />
          </View>
        </Animated.View>

        <Text style={styles.percentText}>{percent}%</Text>
        <Text style={styles.title}>
          {trimmedName
            ? `Building ${trimmedName}’s CleanPlate engine`
            : 'Building your CleanPlate engine'}
        </Text>
        <Text style={styles.subtitle}>
          Calibrating for {modeLabel}
        </Text>

        <View style={styles.barTrack}>
          <Animated.View style={[styles.barFill, { width: barWidth }]} />
        </View>
      </View>

      <View style={styles.milestoneCard}>
        {milestones.map((label, idx) => {
          const isDone = idx < activeIndex || (idx === 3 && activeIndex === 3);
          const isCurrent = idx === activeIndex && idx < 3;

          return (
            <View key={label} style={styles.milestoneRow}>
              <View
                style={[
                  styles.statusDot,
                  isDone && styles.statusDotDone,
                  isCurrent && styles.statusDotActive,
                ]}
              >
                {isDone ? (
                  <Ionicons
                    name="checkmark"
                    size={13}
                    color={colors.textOnPrimary}
                  />
                ) : (
                  <View
                    style={[
                      styles.innerPip,
                      isCurrent && styles.innerPipActive,
                    ]}
                  />
                )}
              </View>
              <Text
                style={[
                  styles.milestoneText,
                  isDone && styles.milestoneTextDone,
                  isCurrent && styles.milestoneTextActive,
                ]}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xxl,
    paddingVertical: spacing.lg,
  },
  heroWrap: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  haloOuter: {
    width: 108,
    height: 108,
    borderRadius: 54,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  haloInner: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.elevated,
  },
  percentText: {
    ...typography.display,
    color: colors.primaryDark,
    fontVariant: ['tabular-nums'],
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  barTrack: {
    width: '100%',
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
    marginTop: spacing.md,
  },
  barFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  milestoneCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.base,
    ...shadows.card,
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  statusDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDotActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  statusDotDone: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  innerPip: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  innerPipActive: {
    backgroundColor: colors.primary,
  },
  milestoneText: {
    ...typography.body,
    color: colors.textMuted,
    flex: 1,
  },
  milestoneTextActive: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  milestoneTextDone: {
    color: colors.textPrimary,
  },
});
