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
import type { BodyProfile, FeelingToday } from '../../shared/types';
import { BODY_MODE_BY_ID } from './onboarding/onboardingLogic';
import { colors, radius, shadows, spacing, typography } from '../theme/tokens';

export interface ModeStripProps {
  profile: BodyProfile | null;
  feelingToday: FeelingToday | undefined;
  onTogglePeriodToday: () => void;
  onToggleFeeling: (feeling: FeelingToday) => void;
  onPressEditModes?: () => void;
}

const FEELING_OPTIONS: {
  id: FeelingToday;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { id: 'bloated', label: 'Bloated', icon: 'water-outline' },
  { id: 'itchy', label: 'Itchy', icon: 'alert-circle-outline' },
  { id: 'low_energy', label: 'Low Energy', icon: 'battery-half-outline' },
  { id: 'post_workout', label: 'Post-Workout', icon: 'barbell-outline' },
  { id: 'light_appetite', label: 'Light Appetite', icon: 'leaf-outline' },
];

export function ModeStrip({
  profile,
  feelingToday,
  onTogglePeriodToday,
  onToggleFeeling,
  onPressEditModes,
}: ModeStripProps) {
  const primaryMeta = profile ? BODY_MODE_BY_ID[profile.primaryMode] : undefined;
  const secondaryMeta = profile?.secondaryMode
    ? BODY_MODE_BY_ID[profile.secondaryMode]
    : undefined;
  const periodToday = profile?.periodToday ?? false;

  return (
    <View style={styles.container}>
      {/* Active Body & Life Mode Row */}
      <View style={styles.sectionHeader}>
        <Text style={styles.eyebrow}>ACTIVE BODY MODES</Text>
        {onPressEditModes ? (
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              onPressEditModes();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Edit body modes"
          >
            <Text style={styles.editLink}>Edit</Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}
      >
        {primaryMeta ? (
          <View style={styles.modePill}>
            <View
              style={[
                styles.modeDot,
                { backgroundColor: colors.modes[primaryMeta.id] },
              ]}
            />
            <Text style={styles.modePillText}>{primaryMeta.shortLabel}</Text>
          </View>
        ) : null}

        {secondaryMeta ? (
          <View style={styles.modePill}>
            <View
              style={[
                styles.modeDot,
                { backgroundColor: colors.modes[secondaryMeta.id] },
              ]}
            />
            <Text style={styles.modePillText}>{secondaryMeta.shortLabel}</Text>
          </View>
        ) : null}

        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            onTogglePeriodToday();
          }}
          style={({ pressed }) => [
            styles.periodPill,
            periodToday && styles.periodPillActive,
            pressed && styles.pressed,
          ]}
          accessibilityRole="switch"
          accessibilityState={{ checked: periodToday }}
          accessibilityLabel="On My Period Today"
        >
          <Ionicons
            name={periodToday ? 'moon' : 'moon-outline'}
            size={14}
            color={periodToday ? colors.textOnPrimary : colors.modes.period_cycle}
          />
          <Text
            style={[
              styles.periodPillText,
              periodToday && styles.periodPillTextActive,
            ]}
          >
            On My Period Today
          </Text>
        </Pressable>
      </ScrollView>

      {/* 1-Tap "How I Feel Right Now" Strip */}
      <View style={styles.feelingHeader}>
        <Text style={styles.feelingTitle}>How I Feel Right Now</Text>
        <Text style={styles.feelingHint}>
          {feelingToday ? '1-tap active' : 'Optional 1-tap tuning'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}
      >
        {FEELING_OPTIONS.map((item) => {
          const active = feelingToday === item.id;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                void Haptics.selectionAsync();
                onToggleFeeling(item.id);
              }}
              style={({ pressed }) => [
                styles.feelingChip,
                active && styles.feelingChipActive,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Feeling ${item.label}`}
            >
              <Ionicons
                name={item.icon}
                size={14}
                color={active ? colors.textOnPrimary : colors.textSecondary}
              />
              <Text
                style={[
                  styles.feelingChipText,
                  active && styles.feelingChipTextActive,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    gap: spacing.sm,
    ...shadows.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
  },
  eyebrow: {
    ...typography.micro,
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  editLink: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  pillRow: {
    paddingHorizontal: spacing.base,
    gap: spacing.sm,
    alignItems: 'center',
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  modeDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
  },
  modePillText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  periodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FAF2F7',
    borderWidth: 1,
    borderColor: '#E8CBE0',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  periodPillActive: {
    backgroundColor: colors.modes.period_cycle,
    borderColor: colors.modes.period_cycle,
  },
  periodPillText: {
    ...typography.caption,
    color: colors.modes.period_cycle,
    fontWeight: '600',
  },
  periodPillTextActive: {
    color: colors.textOnPrimary,
  },
  feelingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  feelingTitle: {
    ...typography.label,
    color: colors.textPrimary,
  },
  feelingHint: {
    ...typography.caption,
    color: colors.textMuted,
  },
  feelingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  feelingChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  feelingChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  feelingChipTextActive: {
    color: colors.textOnPrimary,
  },
  pressed: {
    opacity: 0.85,
  },
});
