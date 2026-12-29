import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import type {
  BodyProfile,
  DishScore,
  MenuAnalysisResponse,
} from '../shared/types';
import { DishCard } from '../src/components/DishCard';
import { TopPicksCarousel } from '../src/components/TopPicksCarousel';
import { useProfile } from '../src/contexts/ProfileContext';
import { useSubscription } from '../src/contexts/SubscriptionContext';
import { PaymentRequiredError, rescoreMenu } from '../src/services/api';
import {
  filterAndSortDishes,
  getTopPickDishes,
  type DishFilter,
} from '../src/utils/resultsHelpers';
import { colors, radius, shadows, spacing, typography } from '../src/theme/tokens';

const FILTER_OPTIONS: { id: DishFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'safe_only', label: 'Safe Only' },
  { id: 'high_protein', label: 'High Protein' },
  { id: 'lowest_cal', label: 'Lowest Cal' },
  { id: 'gentle_low_bloat', label: 'Gentle / Low Bloat' },
];

export default function ResultsScreen() {
  const router = useRouter();
  const { scanId } = useLocalSearchParams<{ scanId?: string }>();
  const { primaryProfile, tableProfiles, feelingToday, scanHistory } = useProfile();
  const { isPremium, isTrialing, presentPaywall } = useSubscription();

  const scanItem = useMemo(
    () => scanHistory.find((item) => item.id === scanId) ?? scanHistory[0],
    [scanHistory, scanId],
  );

  const initialProfileId = scanItem?.profileId ?? primaryProfile?.id ?? 'me';
  const [activeProfileId, setActiveProfileId] = useState<string>(initialProfileId);
  const [analysisByProfile, setAnalysisByProfile] = useState<
    Record<string, MenuAnalysisResponse>
  >(() => (scanItem ? { [initialProfileId]: scanItem.analysis } : {}));
  const [activeFilter, setActiveFilter] = useState<DishFilter>('all');
  const [isRescoring, setIsRescoring] = useState(false);

  const allProfiles = useMemo<BodyProfile[]>(() => {
    const list: BodyProfile[] = [];
    if (primaryProfile) {
      list.push(primaryProfile);
    }
    for (const guest of tableProfiles) {
      if (!list.some((p) => p.id === guest.id)) {
        list.push(guest);
      }
    }
    return list;
  }, [primaryProfile, tableProfiles]);

  const activeProfile = useMemo(
    () => allProfiles.find((p) => p.id === activeProfileId) ?? primaryProfile,
    [allProfiles, activeProfileId, primaryProfile],
  );

  const activeAnalysis =
    analysisByProfile[activeProfileId] ?? scanItem?.analysis;

  const topPicks = useMemo(
    () => (activeAnalysis ? getTopPickDishes(activeAnalysis) : []),
    [activeAnalysis],
  );

  const filteredDishes = useMemo(
    () =>
      activeAnalysis
        ? filterAndSortDishes(activeAnalysis.dishes, activeFilter)
        : [],
    [activeAnalysis, activeFilter],
  );

  const hasPremiumAccess = isPremium || isTrialing;

  const handleSelectProfile = async (target: BodyProfile) => {
    void Haptics.selectionAsync();
    if (target.id === activeProfileId || !scanItem) return;

    // Switching back to a cached profile (including the original scan profile) is free & instant.
    if (analysisByProfile[target.id]) {
      setActiveProfileId(target.id);
      return;
    }

    // Table Mode rescoring is gated to Clean Plate Premium.
    if (!hasPremiumAccess) {
      const outcome = await presentPaywall();
      if (outcome !== 'purchased' && outcome !== 'restored') {
        return;
      }
    }

    setIsRescoring(true);
    try {
      const rescored = await rescoreMenu(
        scanItem.analysis.rawDishes,
        target,
        feelingToday,
      );
      setAnalysisByProfile((prev) => ({
        ...prev,
        [target.id]: rescored,
      }));
      setActiveProfileId(target.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      if (error instanceof PaymentRequiredError) {
        await presentPaywall();
        return;
      }
      const message =
        error instanceof Error
          ? error.message
          : 'Could not rescore this menu right now. Please try again.';
      Alert.alert('Table Mode Unavailable', message);
    } finally {
      setIsRescoring(false);
    }
  };

  const handleSelectDish = (dish: DishScore) => {
    if (!activeAnalysis) return;
    router.push({
      pathname: '/dish-detail',
      params: {
        scanId: scanItem?.id ?? '',
        dishId: dish.id,
        dishJson: JSON.stringify(dish),
        restaurantName: activeAnalysis.restaurantName,
        detectedLanguage: activeAnalysis.detectedLanguage,
      },
    });
  };

  if (!scanItem || !activeAnalysis) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.emptyState}>
          <Ionicons name="document-text-outline" size={40} color={colors.textMuted} />
          <Text style={styles.emptyTitle}>Menu Scan Not Found</Text>
          <Text style={styles.emptySubtitle}>
            This menu scan may have been removed from your local history.
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={styles.backFallbackButton}
          >
            <Text style={styles.backFallbackText}>Go Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const isForeignMenu =
    activeAnalysis.detectedLanguage.trim().toLowerCase() !==
    activeAnalysis.targetLanguage.trim().toLowerCase();

  const profileDisplayName =
    activeProfile?.firstName || activeProfile?.label || scanItem.profileLabel || 'You';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Sticky Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            router.back();
          }}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </Pressable>

        <View style={styles.topBarTitleWrap}>
          <Text style={styles.restaurantTitle} numberOfLines={1}>
            {activeAnalysis.restaurantName}
          </Text>
          <View style={styles.topBarMetaRow}>
            <Text style={styles.topBarSubtitle}>
              {activeAnalysis.dishes.length} dishes scored
            </Text>
            {isForeignMenu ? (
              <View style={styles.langBadge}>
                <Ionicons name="globe-outline" size={12} color={colors.primaryDark} />
                <Text style={styles.langBadgeText}>
                  {activeAnalysis.detectedLanguage.toUpperCase()} →{' '}
                  {activeAnalysis.targetLanguage.toUpperCase()}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Table Mode Switcher */}
        <View style={styles.tableModeSection}>
          <View style={styles.tableModeHeader}>
            <Text style={styles.sectionEyebrow}>TABLE MODE</Text>
            {!hasPremiumAccess ? (
              <View style={styles.proBadge}>
                <Ionicons name="lock-closed" size={10} color={colors.primaryDark} />
                <Text style={styles.proBadgeText}>Premium</Text>
              </View>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            {allProfiles.map((profile) => {
              const selected = profile.id === activeProfileId;
              const isOther = profile.id !== initialProfileId;
              const showLock = isOther && !hasPremiumAccess && !analysisByProfile[profile.id];

              return (
                <Pressable
                  key={profile.id}
                  onPress={() => void handleSelectProfile(profile)}
                  disabled={isRescoring}
                  style={({ pressed }) => [
                    styles.dinerPill,
                    selected && styles.dinerPillActive,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Ionicons
                    name={selected ? 'person' : 'person-outline'}
                    size={14}
                    color={selected ? colors.textOnPrimary : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.dinerPillText,
                      selected && styles.dinerPillTextActive,
                    ]}
                  >
                    {profile.id === 'me'
                      ? profile.firstName || 'Me'
                      : profile.label}
                  </Text>
                  {showLock ? (
                    <Ionicons
                      name="lock-closed"
                      size={11}
                      color={colors.textMuted}
                    />
                  ) : null}
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/(tabs)/my-body');
              }}
              style={({ pressed }) => [
                styles.addDinerPill,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Add diner for Table Mode"
            >
              <Ionicons name="add" size={15} color={colors.primaryDark} />
              <Text style={styles.addDinerText}>Add Diner</Text>
            </Pressable>
          </ScrollView>

          {isRescoring ? (
            <View style={styles.rescoreBanner}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.rescoreText}>
                Rescoring menu for your dining companion...
              </Text>
            </View>
          ) : null}
        </View>

        {/* Top 3 Picks Hero Carousel */}
        <TopPicksCarousel
          profileName={profileDisplayName}
          dishes={topPicks}
          onSelectDish={handleSelectDish}
        />

        {/* Filter Bar */}
        <View style={styles.filterSection}>
          <Text style={styles.allDishesTitle}>All Menu Dishes</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            {FILTER_OPTIONS.map((option) => {
              const selected = activeFilter === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setActiveFilter(option.id);
                  }}
                  style={[
                    styles.filterChip,
                    selected && styles.filterChipActive,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      selected && styles.filterChipTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Full Dish List */}
        <View style={styles.dishList}>
          {filteredDishes.length === 0 ? (
            <View style={styles.emptyFilterCard}>
              <Text style={styles.emptyFilterTitle}>
                No dishes match this filter
              </Text>
              <Text style={styles.emptyFilterSub}>
                Try viewing all dishes to see waiter hacks that can turn Caution items
                into cleaner picks.
              </Text>
              <Pressable
                onPress={() => setActiveFilter('all')}
                style={styles.resetFilterButton}
              >
                <Text style={styles.resetFilterText}>Show All Dishes</Text>
              </Pressable>
            </View>
          ) : (
            filteredDishes.map((dish) => (
              <DishCard
                key={dish.id}
                dish={dish}
                onPress={() => handleSelectDish(dish)}
              />
            ))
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    backgroundColor: colors.background,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitleWrap: {
    flex: 1,
    gap: 2,
  },
  restaurantTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  topBarMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  topBarSubtitle: {
    ...typography.caption,
    color: colors.textMuted,
  },
  langBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  langBadgeText: {
    ...typography.micro,
    color: colors.primaryDark,
  },
  scrollContent: {
    paddingVertical: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.xl,
  },
  tableModeSection: {
    gap: spacing.sm,
  },
  tableModeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  sectionEyebrow: {
    ...typography.micro,
    color: colors.textMuted,
    letterSpacing: 0.9,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  proBadgeText: {
    ...typography.micro,
    color: colors.primaryDark,
  },
  pillRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    alignItems: 'center',
  },
  dinerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    ...shadows.card,
  },
  dinerPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dinerPillText: {
    ...typography.label,
    color: colors.textPrimary,
  },
  dinerPillTextActive: {
    color: colors.textOnPrimary,
  },
  addDinerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  addDinerText: {
    ...typography.label,
    color: colors.primaryDark,
  },
  rescoreBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  rescoreText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  filterSection: {
    gap: spacing.sm,
  },
  allDishesTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
  },
  filterChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  filterChipActive: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary,
  },
  filterChipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: colors.textOnPrimary,
  },
  dishList: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  emptyFilterCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyFilterTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  emptyFilterSub: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  resetFilterButton: {
    marginTop: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.base,
    paddingVertical: 8,
  },
  resetFilterText: {
    ...typography.label,
    color: colors.primaryDark,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  emptySubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  backFallbackButton: {
    marginTop: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: 12,
  },
  backFallbackText: {
    ...typography.label,
    color: colors.textOnPrimary,
  },
  pressed: {
    opacity: 0.85,
  },
});
