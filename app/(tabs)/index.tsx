import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { BodyProfile, ScanHistoryItem } from '../../shared/types';
import { APP_IMAGES } from '../../src/assets/media';
import { ModeStrip } from '../../src/components/ModeStrip';
import { useProfile } from '../../src/contexts/ProfileContext';
import { useSubscription } from '../../src/contexts/SubscriptionContext';
import {
  analyzeMenuImages,
  PaymentRequiredError,
  UnreadableMenuError,
} from '../../src/services/api';
import {
  colors,
  getScorePalette,
  radius,
  shadows,
  spacing,
  typography,
} from '../../src/theme/tokens';

const MAX_PAGES = 5;

const LOADING_MESSAGES = [
  'Reading every dish on the menu...',
  'Checking hidden sauces, oils & allergens...',
  'Scoring dishes for your active body modes...',
  'Writing polite waiter hacks...',
];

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

function formatShortDate(iso: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function ScanHubScreen() {
  const router = useRouter();
  const {
    primaryProfile,
    feelingToday,
    scanHistory,
    saveProfile,
    toggleFeelingToday,
    addScanToHistory,
  } = useProfile();
  const { isPremium, isTrialing, presentPaywall } = useSubscription();

  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);

  const activeProfile = primaryProfile ?? createFallbackProfile();
  const displayName = activeProfile.firstName || 'there';
  const recentScans = useMemo(() => scanHistory.slice(0, 3), [scanHistory]);

  useEffect(() => {
    if (!isAnalyzing) {
      setLoadingStep(0);
      return;
    }
    const timer = setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [isAnalyzing]);

  const handleTogglePeriodToday = () => {
    const next: BodyProfile = {
      ...activeProfile,
      periodToday: !activeProfile.periodToday,
    };
    void saveProfile(next);
  };

  const appendImageUris = (uris: string[]) => {
    setSelectedImages((prev) => {
      const merged = [...prev, ...uris];
      return merged.slice(0, MAX_PAGES);
    });
  };

  const handleTakePhoto = async () => {
    if (selectedImages.length >= MAX_PAGES) {
      Alert.alert('Page Limit Reached', `You can scan up to ${MAX_PAGES} menu pages at once.`);
      return;
    }

    void Haptics.selectionAsync();
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Camera Access Needed',
        'Please allow camera access in Settings so you can snap a menu photo, or upload from your photo library.',
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: false,
    });

    if (!result.canceled && result.assets.length > 0) {
      appendImageUris(result.assets.map((asset) => asset.uri));
    }
  };

  const handleUploadFromLibrary = async () => {
    const remaining = MAX_PAGES - selectedImages.length;
    if (remaining <= 0) {
      Alert.alert('Page Limit Reached', `You can scan up to ${MAX_PAGES} menu pages at once.`);
      return;
    }

    void Haptics.selectionAsync();
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Photo Library Access Needed',
        'Please allow photo library access in Settings to upload menu photos.',
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.85,
    });

    if (!result.canceled && result.assets.length > 0) {
      appendImageUris(result.assets.map((asset) => asset.uri));
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    void Haptics.selectionAsync();
    setSelectedImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleAddPagePrompt = () => {
    void Haptics.selectionAsync();
    Alert.alert('Add Another Menu Page', `Up to ${MAX_PAGES} pages per scan.`, [
      { text: 'Take Photo', onPress: () => void handleTakePhoto() },
      { text: 'Choose from Library', onPress: () => void handleUploadFromLibrary() },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const runAnalysis = async (uris: string[], allowPaywallRetry = true) => {
    if (uris.length === 0) return;

    setIsAnalyzing(true);
    try {
      const analysis = await analyzeMenuImages(uris, activeProfile, feelingToday);
      const scanItem: ScanHistoryItem = {
        id: `scan_${Date.now()}`,
        createdAt: new Date().toISOString(),
        profileId: activeProfile.id,
        profileLabel: activeProfile.firstName || activeProfile.label,
        ...(feelingToday ? { feelingToday } : {}),
        analysis,
      };

      await addScanToHistory(scanItem);
      setSelectedImages([]);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      router.push({
        pathname: '/results',
        params: { scanId: scanItem.id },
      });
    } catch (error) {
      if (error instanceof PaymentRequiredError) {
        setIsAnalyzing(false);
        const outcome = await presentPaywall();
        if (allowPaywallRetry && (outcome === 'purchased' || outcome === 'restored')) {
          await runAnalysis(uris, false);
        }
        return;
      }

      if (error instanceof UnreadableMenuError) {
        const msg = 'Try a clearer photo of the menu — your free scan wasn’t used!';
        if (typeof window !== 'undefined' && typeof window.alert === 'function') {
          console.warn('[CleanPlate] UnreadableMenuError:', msg);
        }
        Alert.alert('Couldn’t Read Menu', msg);
        return;
      }

      const message =
        error instanceof Error
          ? error.message
          : 'Something went wrong while analyzing the menu. Please try again.';
      console.error('[CleanPlate] Analysis failed:', message);
      Alert.alert('Analysis Unavailable', message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyzePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    void runAnalysis(selectedImages, true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Editorial Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>CLEAN PLATE</Text>
            <Text style={styles.greeting}>Hi, {displayName}</Text>
          </View>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              if (!isPremium && !isTrialing) {
                void presentPaywall();
              } else {
                router.push('/(tabs)/my-body');
              }
            }}
            style={[
              styles.planBadge,
              (isPremium || isTrialing) && styles.planBadgePremium,
            ]}
            accessibilityRole="button"
          >
            <Ionicons
              name={isPremium || isTrialing ? 'sparkles' : 'flame-outline'}
              size={13}
              color={isPremium || isTrialing ? colors.primaryDark : colors.accentDark}
            />
            <Text
              style={[
                styles.planBadgeText,
                !(isPremium || isTrialing) && styles.planBadgeTextWarm,
              ]}
            >
              {isTrialing
                ? 'Premium Trial'
                : isPremium
                  ? 'Premium'
                  : '1 Free Scan'}
            </Text>
          </Pressable>
        </View>

        {/* Active Modes + 1-Tap "How I Feel Right Now" Strip */}
        <ModeStrip
          profile={activeProfile}
          feelingToday={feelingToday}
          onTogglePeriodToday={handleTogglePeriodToday}
          onToggleFeeling={toggleFeelingToday}
          onPressEditModes={() => router.push('/(tabs)/my-body')}
        />

        {/* Unified 1–5 Page Menu Scan Card */}
        <View style={styles.scanCard}>
          {selectedImages.length === 0 ? (
            <>
              <View style={styles.heroPhotoRow}>
                <View style={styles.heroPhotoMain}>
                  <Image
                    source={APP_IMAGES.menuTable}
                    style={styles.heroPhotoImg}
                    resizeMode="cover"
                    accessibilityIgnoresInvertColors
                  />
                  <View style={styles.heroPhotoBadge}>
                    <View style={styles.heroPhotoBadgeDot} />
                    <Text style={styles.heroPhotoBadgeText}>LIVE MENU AI</Text>
                  </View>
                </View>
                <View style={styles.heroPhotoSide}>
                  <Image
                    source={APP_IMAGES.heroDiningWoman}
                    style={styles.heroPhotoImg}
                    resizeMode="cover"
                    accessibilityIgnoresInvertColors
                  />
                </View>
              </View>
              <Text style={styles.scanTitle}>Scan Any Restaurant Menu</Text>
              <Text style={styles.scanSubtitle}>
                Snap or upload 1–5 menu pages in any language. Get instant 1–10 scores,
                hidden-ingredient flags, and polite waiter hacks.
              </Text>

              <View style={styles.ctaStack}>
                <Pressable
                  onPress={() => void handleTakePhoto()}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    pressed && styles.primaryButtonPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Take menu photo"
                >
                  <Ionicons name="camera-outline" size={20} color={colors.textOnPrimary} />
                  <Text style={styles.primaryButtonText}>Take Menu Photo</Text>
                </Pressable>

                <Pressable
                  onPress={() => void handleUploadFromLibrary()}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    pressed && styles.secondaryButtonPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Upload menu photos from library"
                >
                  <Ionicons name="images-outline" size={19} color={colors.accentDark} />
                  <Text style={styles.secondaryButtonText}>Upload from Library</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <View style={styles.stagedContainer}>
              <View style={styles.stagedHeader}>
                <View>
                  <Text style={styles.stagedTitle}>
                    {selectedImages.length} Menu{' '}
                    {selectedImages.length === 1 ? 'Page' : 'Pages'} Ready
                  </Text>
                  <Text style={styles.stagedSubtitle}>
                    Add up to {MAX_PAGES} pages for multi-page menus
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setSelectedImages([]);
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.clearLink}>Clear</Text>
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.thumbRow}
              >
                {selectedImages.map((uri, index) => (
                  <View key={`${uri}_${index}`} style={styles.thumbWrap}>
                    <Image source={{ uri }} style={styles.thumbImage} />
                    <View style={styles.pageNumberBadge}>
                      <Text style={styles.pageNumberText}>{index + 1}</Text>
                    </View>
                    <Pressable
                      onPress={() => handleRemoveImage(index)}
                      style={styles.removeThumbButton}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove page ${index + 1}`}
                    >
                      <Ionicons name="close" size={14} color={colors.textOnPrimary} />
                    </Pressable>
                  </View>
                ))}

                {selectedImages.length < MAX_PAGES ? (
                  <Pressable
                    onPress={handleAddPagePrompt}
                    style={({ pressed }) => [
                      styles.addPageTile,
                      pressed && styles.secondaryButtonPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Add another menu page"
                  >
                    <Ionicons name="add" size={24} color={colors.primaryDark} />
                    <Text style={styles.addPageText}>Add Page</Text>
                  </Pressable>
                ) : null}
              </ScrollView>

              <Pressable
                onPress={handleAnalyzePress}
                style={({ pressed }) => [
                  styles.primaryButton,
                  pressed && styles.primaryButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Analyze menu"
              >
                <Ionicons name="sparkles" size={18} color={colors.textOnPrimary} />
                <Text style={styles.primaryButtonText}>
                  Analyze Menu ({selectedImages.length}{' '}
                  {selectedImages.length === 1 ? 'Page' : 'Pages'})
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Recent 3 Scans */}
        <View style={styles.recentSection}>
          <View style={styles.recentHeader}>
            <Text style={styles.sectionTitle}>Recent Scans</Text>
            {scanHistory.length > 3 ? (
              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  router.push('/(tabs)/history');
                }}
              >
                <Text style={styles.seeAllLink}>See all</Text>
              </Pressable>
            ) : null}
          </View>

          {recentScans.length === 0 ? (
            <View style={styles.emptyRecentCard}>
              <Ionicons name="book-outline" size={22} color={colors.textMuted} />
              <Text style={styles.emptyRecentText}>
                Your scanned menus will appear here so you can revisit them or switch
                diners with Table Mode.
              </Text>
            </View>
          ) : (
            <View style={styles.recentList}>
              {recentScans.map((item) => {
                const topScore =
                  item.analysis.dishes.length > 0
                    ? Math.max(...item.analysis.dishes.map((d) => d.score))
                    : 0;
                const scorePalette = getScorePalette(topScore);
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      router.push({
                        pathname: '/results',
                        params: { scanId: item.id },
                      });
                    }}
                    style={({ pressed }) => [
                      styles.recentItem,
                      pressed && styles.recentItemPressed,
                    ]}
                  >
                    <View style={styles.recentItemInfo}>
                      <Text style={styles.recentRestaurant} numberOfLines={1}>
                        {item.analysis.restaurantName}
                      </Text>
                      <Text style={styles.recentMeta}>
                        {formatShortDate(item.createdAt)} • {item.profileLabel} •{' '}
                        {item.analysis.dishes.length} dishes
                      </Text>
                    </View>

                    {topScore > 0 ? (
                      <View
                        style={[
                          styles.recentScorePill,
                          { backgroundColor: scorePalette.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.recentScoreText,
                            { color: scorePalette.color },
                          ]}
                        >
                          Top {topScore}/10
                        </Text>
                      </View>
                    ) : null}

                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textMuted}
                    />
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Engaging Loading Overlay */}
      <Modal visible={isAnalyzing} transparent animationType="fade">
        <View style={styles.loadingBackdrop}>
          <View style={styles.loadingCard}>
            <View style={styles.loadingSpinnerWrap}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
            <Text style={styles.loadingEyebrow}>ANALYZING MENU</Text>
            <Text style={styles.loadingMessage}>
              {LOADING_MESSAGES[loadingStep]}
            </Text>
            <Text style={styles.loadingSub}>
              Single-shot analysis for {activeProfile.firstName || activeProfile.label}
              {feelingToday ? ` • ${feelingToday.replace('_', ' ')}` : ''}
            </Text>
          </View>
        </View>
      </Modal>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  eyebrow: {
    ...typography.micro,
    color: colors.accentDark,
    letterSpacing: 1.1,
    marginBottom: 2,
  },
  greeting: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  planBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  planBadgePremium: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryMuted,
  },
  planBadgeText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  planBadgeTextWarm: {
    color: colors.accentDark,
  },
  scanCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
    ...shadows.elevated,
  },
  heroPhotoRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
    height: 128,
  },
  heroPhotoMain: {
    flex: 58,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    position: 'relative',
  },
  heroPhotoSide: {
    flex: 42,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  heroPhotoImg: {
    width: '100%',
    height: '100%',
  },
  heroPhotoBadge: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(30, 27, 24, 0.78)',
    borderRadius: radius.pill,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  heroPhotoBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
  heroPhotoBadgeText: {
    ...typography.micro,
    color: colors.textOnPrimary,
    letterSpacing: 0.6,
  },
  scanTitle: {
    ...typography.h2,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  scanSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  ctaStack: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  primaryButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    paddingVertical: 15,
    paddingHorizontal: spacing.lg,
    ...shadows.card,
  },
  primaryButtonPressed: {
    backgroundColor: colors.accentDark,
  },
  primaryButtonText: {
    ...typography.bodyLarge,
    color: colors.textOnPrimary,
    fontWeight: '700',
  },
  secondaryButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentMuted,
    borderRadius: radius.lg,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
  },
  secondaryButtonPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  secondaryButtonText: {
    ...typography.bodyLarge,
    color: colors.accentDark,
    fontWeight: '600',
  },
  stagedContainer: {
    width: '100%',
    gap: spacing.base,
  },
  stagedHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  stagedTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  stagedSubtitle: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  clearLink: {
    ...typography.label,
    color: colors.textMuted,
  },
  thumbRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  thumbWrap: {
    width: 84,
    height: 108,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  pageNumberBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(22, 32, 25, 0.78)',
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  pageNumberText: {
    ...typography.micro,
    color: colors.textOnPrimary,
  },
  removeThumbButton: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(22, 32, 25, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPageTile: {
    width: 84,
    height: 108,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primaryMuted,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addPageText: {
    ...typography.micro,
    color: colors.primaryDark,
  },
  recentSection: {
    gap: spacing.md,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  seeAllLink: {
    ...typography.label,
    color: colors.primaryDark,
  },
  emptyRecentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
  },
  emptyRecentText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    flex: 1,
  },
  recentList: {
    gap: spacing.sm,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    ...shadows.card,
  },
  recentItemPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  recentItemInfo: {
    flex: 1,
    gap: 2,
  },
  recentRestaurant: {
    ...typography.label,
    fontSize: 15,
    color: colors.textPrimary,
  },
  recentMeta: {
    ...typography.caption,
    color: colors.textMuted,
  },
  recentScorePill: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  recentScoreText: {
    ...typography.micro,
  },
  loadingBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(22, 32, 25, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  loadingCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    ...shadows.floating,
  },
  loadingSpinnerWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  loadingEyebrow: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 1,
  },
  loadingMessage: {
    ...typography.h3,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  loadingSub: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
