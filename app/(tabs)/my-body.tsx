import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MAX_TABLE_PROFILES,
  type BodyMode,
  type BodyProfile,
  type DietaryStyle,
  type Trimester,
} from '../../shared/types';
import {
  BODY_MODE_BY_ID,
  BODY_MODE_LIST,
  DIETARY_STYLE_OPTIONS,
  TOP_ALLERGENS,
} from '../../src/components/onboarding/onboardingLogic';
import { APP_IMAGES } from '../../src/assets/media';
import { EditorialPhotoBanner } from '../../src/components/FoodCollageHero';
import { SourcesModal } from '../../src/components/SourcesModal';
import { useProfile } from '../../src/contexts/ProfileContext';
import { useSubscription } from '../../src/contexts/SubscriptionContext';
import { colors, radius, shadows, spacing, typography } from '../../src/theme/tokens';

const PRIVACY_URL = 'https://cleanplateai.com/privacy';
const TERMS_URL = 'https://cleanplateai.com/terms';
const SUPPORT_MAILTO = 'mailto:support@cleanplateai.com';

const TRIMESTER_OPTIONS: { id: Trimester; label: string }[] = [
  { id: 'first', label: '1st Trimester' },
  { id: 'second', label: '2nd Trimester' },
  { id: 'third', label: '3rd Trimester' },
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

interface TableDraft {
  id?: string;
  label: string;
  primaryMode: BodyMode;
  secondaryMode?: BodyMode;
  allergens: string[];
  dietaryStyles: DietaryStyle[];
  avoidIngredients: string[];
}

function createEmptyTableDraft(): TableDraft {
  return {
    label: '',
    primaryMode: 'clean_fitness',
    secondaryMode: undefined,
    allergens: [],
    dietaryStyles: ['none'],
    avoidIngredients: [],
  };
}

export default function MyBodyScreen() {
  const router = useRouter();
  const {
    primaryProfile,
    tableProfiles,
    saveProfile,
    updateTableProfiles,
    completeOnboarding,
    clearAllData,
  } = useProfile();
  const {
    isPremium,
    isTrialing,
    expirationDate,
    presentPaywall,
    presentCustomerCenter,
    restorePurchases,
  } = useSubscription();

  const profile = primaryProfile ?? createFallbackProfile();
  const [customAvoidInput, setCustomAvoidInput] = useState('');
  const [sourcesVisible, setSourcesVisible] = useState(false);

  // Table Mode editor modal state
  const [tableModalVisible, setTableModalVisible] = useState(false);
  const [tableDraft, setTableDraft] = useState<TableDraft>(createEmptyTableDraft());
  const [tableAvoidInput, setTableAvoidInput] = useState('');

  const persistProfile = (patch: Partial<BodyProfile>) => {
    const next: BodyProfile = {
      ...profile,
      ...patch,
    };
    if (next.secondaryMode === next.primaryMode) {
      next.secondaryMode = undefined;
    }
    void saveProfile(next);
  };

  const handleSelectPrimaryMode = (mode: BodyMode) => {
    void Haptics.selectionAsync();
    persistProfile({
      primaryMode: mode,
      secondaryMode: profile.secondaryMode === mode ? undefined : profile.secondaryMode,
    });
  };

  const handleSelectSecondaryMode = (mode: BodyMode | undefined) => {
    void Haptics.selectionAsync();
    persistProfile({ secondaryMode: mode });
  };

  const handleToggleAllergen = (allergenId: string) => {
    void Haptics.selectionAsync();
    const exists = profile.allergens.includes(allergenId);
    const nextAllergens = exists
      ? profile.allergens.filter((id) => id !== allergenId)
      : [...profile.allergens, allergenId];
    persistProfile({ allergens: nextAllergens });
  };

  const handleToggleDietaryStyle = (style: DietaryStyle) => {
    void Haptics.selectionAsync();
    if (style === 'none') {
      persistProfile({ dietaryStyles: ['none'] });
      return;
    }
    const withoutNone = profile.dietaryStyles.filter((s) => s !== 'none');
    const exists = withoutNone.includes(style);
    const updated = exists
      ? withoutNone.filter((s) => s !== style)
      : [...withoutNone, style];
    persistProfile({ dietaryStyles: updated.length > 0 ? updated : ['none'] });
  };

  const handleAddAvoidIngredient = () => {
    const trimmed = customAvoidInput.trim();
    if (!trimmed) return;
    void Haptics.selectionAsync();
    if (!profile.avoidIngredients.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      persistProfile({ avoidIngredients: [...profile.avoidIngredients, trimmed] });
    }
    setCustomAvoidInput('');
  };

  const handleRemoveAvoidIngredient = (item: string) => {
    void Haptics.selectionAsync();
    persistProfile({
      avoidIngredients: profile.avoidIngredients.filter((entry) => entry !== item),
    });
  };

  // Table Mode handlers
  const handleOpenAddTableProfile = () => {
    if (tableProfiles.length >= MAX_TABLE_PROFILES) {
      Alert.alert(
        'Table Mode Limit',
        `You can save up to ${MAX_TABLE_PROFILES} dining companion profiles.`,
      );
      return;
    }
    void Haptics.selectionAsync();
    setTableDraft(createEmptyTableDraft());
    setTableAvoidInput('');
    setTableModalVisible(true);
  };

  const handleOpenEditTableProfile = (guest: BodyProfile) => {
    void Haptics.selectionAsync();
    setTableDraft({
      id: guest.id,
      label: guest.label,
      primaryMode: guest.primaryMode,
      secondaryMode: guest.secondaryMode,
      allergens: [...guest.allergens],
      dietaryStyles: [...guest.dietaryStyles],
      avoidIngredients: [...guest.avoidIngredients],
    });
    setTableAvoidInput('');
    setTableModalVisible(true);
  };

  const handleSaveTableProfile = async () => {
    const label = tableDraft.label.trim();
    if (!label) {
      Alert.alert('Name Required', 'Please enter a label like Partner, Kid, or Mom.');
      return;
    }

    const savedProfile: BodyProfile = {
      id: tableDraft.id ?? `guest_${Date.now()}`,
      label,
      firstName: label,
      primaryMode: tableDraft.primaryMode,
      ...(tableDraft.secondaryMode && tableDraft.secondaryMode !== tableDraft.primaryMode
        ? { secondaryMode: tableDraft.secondaryMode }
        : {}),
      periodToday: false,
      allergens: tableDraft.allergens,
      dietaryStyles:
        tableDraft.dietaryStyles.length > 0 ? tableDraft.dietaryStyles : ['none'],
      avoidIngredients: tableDraft.avoidIngredients,
    };

    const updatedList = tableDraft.id
      ? tableProfiles.map((p) => (p.id === tableDraft.id ? savedProfile : p))
      : [...tableProfiles, savedProfile];

    await updateTableProfiles(updatedList);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTableModalVisible(false);
  };

  const handleDeleteTableProfile = (guest: BodyProfile) => {
    void Haptics.selectionAsync();
    Alert.alert(
      'Remove Diner Profile?',
      `Remove "${guest.label}" from Table Mode?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            void updateTableProfiles(tableProfiles.filter((p) => p.id !== guest.id));
          },
        },
      ],
    );
  };

  const handleRestorePurchases = async () => {
    void Haptics.selectionAsync();
    try {
      const result = await restorePurchases();
      if (result.isPremium || result.isTrialing) {
        Alert.alert('Purchases Restored', 'Your Clean Plate Premium access is active.');
      } else {
        Alert.alert(
          'No Active Subscription Found',
          'We couldn’t find an active Clean Plate Premium subscription on this store account.',
        );
      }
    } catch {
      Alert.alert('Restore Failed', 'Could not restore purchases right now. Please try again.');
    }
  };

  const handleOpenExternalUrl = async (url: string) => {
    void Haptics.selectionAsync();
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Unable to Open Link', url);
    }
  };

  const handleReplayOnboarding = async () => {
    void Haptics.selectionAsync();
    await completeOnboarding(false);
    router.replace('/(onboarding)');
  };

  const handleConfirmClearLocalData = () => {
    void Haptics.selectionAsync();
    if (Platform.OS === 'web') {
      void clearAllData();
      return;
    }
    Alert.alert(
      'Clear Local Data?',
      'This deletes your Body Profile, Table Mode profiles, and local scan history from this device and returns you to setup.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear Everything',
          style: 'destructive',
          onPress: () => {
            void clearAllData();
          },
        },
      ],
    );
  };

  const isPregnancyActive =
    profile.primaryMode === 'pregnancy' || profile.secondaryMode === 'pregnancy';
  const isWeightLossActive =
    profile.primaryMode === 'weight_loss_glp1' ||
    profile.secondaryMode === 'weight_loss_glp1';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.eyebrow}>PERSONAL PROFILE</Text>
          <Text style={styles.title}>
            {profile.firstName ? `${profile.firstName}’s Body` : 'My Body'}
          </Text>
          <Text style={styles.subtitle}>
            Changes apply immediately to your next menu scan.
          </Text>
        </View>

        <EditorialPhotoBanner
          source={APP_IMAGES.coupleDining}
          eyebrow="DINING PROFILE"
          title="Tailored to your body, every table."
          height={124}
        />

        {/* Prominent Replay Onboarding Action */}
        <Pressable
          onPress={() => void handleReplayOnboarding()}
          style={({ pressed }) => [
            styles.replayRow,
            pressed && styles.replayRowPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Replay Onboarding"
        >
          <View style={styles.replayIconWrap}>
            <Ionicons name="refresh-outline" size={20} color={colors.accent} />
          </View>
          <View style={styles.replayTextWrap}>
            <Text style={styles.replayTitle}>Replay Onboarding</Text>
            <Text style={styles.replaySubtitle}>
              Restart the guided body setup from Screen 1
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.accentDark} />
        </Pressable>

        {/* Body & Life Modes Card */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>BODY & LIFE MODES</Text>
          <Text style={styles.cardTitle}>Primary Mode</Text>
          <View style={styles.chipGrid}>
            {BODY_MODE_LIST.map((mode) => {
              const selected = profile.primaryMode === mode.id;
              const modeAccent = colors.modes[mode.id];
              return (
                <Pressable
                  key={mode.id}
                  onPress={() => handleSelectPrimaryMode(mode.id)}
                  style={[
                    styles.modeChip,
                    selected && {
                      backgroundColor: modeAccent,
                      borderColor: modeAccent,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.modeDot,
                      {
                        backgroundColor: selected
                          ? colors.textOnPrimary
                          : modeAccent,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.modeChipText,
                      selected && styles.modeChipTextActive,
                    ]}
                  >
                    {mode.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.cardTitle, styles.subHeadingSpace]}>
            Secondary Mode (Optional)
          </Text>
          <View style={styles.chipGrid}>
            <Pressable
              onPress={() => handleSelectSecondaryMode(undefined)}
              style={[
                styles.chip,
                !profile.secondaryMode && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  !profile.secondaryMode && styles.chipTextActive,
                ]}
              >
                None
              </Text>
            </Pressable>
            {BODY_MODE_LIST.filter((m) => m.id !== profile.primaryMode).map(
              (mode) => {
                const selected = profile.secondaryMode === mode.id;
                return (
                  <Pressable
                    key={mode.id}
                    onPress={() => handleSelectSecondaryMode(mode.id)}
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextActive,
                      ]}
                    >
                      {mode.shortLabel}
                    </Text>
                  </Pressable>
                );
              },
            )}
          </View>

          {/* Daily On My Period Today Toggle */}
          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={styles.switchTitle}>On My Period Today</Text>
              <Text style={styles.switchSubtitle}>
                Boosts iron, magnesium & anti-bloating picks today
              </Text>
            </View>
            <Switch
              value={profile.periodToday}
              onValueChange={(value) => {
                void Haptics.selectionAsync();
                persistProfile({ periodToday: value });
              }}
              trackColor={{ false: colors.border, true: colors.modes.period_cycle }}
              thumbColor={colors.surface}
            />
          </View>

          {/* Conditional Pregnancy Trimester */}
          {isPregnancyActive ? (
            <View style={styles.conditionalBlock}>
              <Text style={styles.cardTitle}>Trimester</Text>
              <View style={styles.chipGrid}>
                {TRIMESTER_OPTIONS.map((opt) => {
                  const selected = profile.trimester === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => {
                        void Haptics.selectionAsync();
                        persistProfile({ trimester: opt.id });
                      }}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Conditional GLP-1 Toggle */}
          {isWeightLossActive ? (
            <View style={styles.switchRow}>
              <View style={styles.switchTextWrap}>
                <Text style={styles.switchTitle}>GLP-1 Gentle Portions</Text>
                <Text style={styles.switchSubtitle}>
                  Prioritize protein-first, low-grease, nausea-friendly meals
                </Text>
              </View>
              <Switch
                value={Boolean(profile.glp1Mode)}
                onValueChange={(value) => {
                  void Haptics.selectionAsync();
                  persistProfile({ glp1Mode: value });
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.surface}
              />
            </View>
          ) : null}
        </View>

        {/* Allergens, Dietary Styles & Custom Avoid List */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>GUARDRAILS</Text>
          <Text style={styles.cardTitle}>Allergens (FDA Top 9 & EU 14)</Text>
          <View style={styles.chipGrid}>
            {TOP_ALLERGENS.map((allergen) => {
              const selected = profile.allergens.includes(allergen.id);
              return (
                <Pressable
                  key={allergen.id}
                  onPress={() => handleToggleAllergen(allergen.id)}
                  style={[styles.chip, selected && styles.chipDangerActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.chipDangerTextActive,
                    ]}
                  >
                    {allergen.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.cardTitle, styles.subHeadingSpace]}>
            Dietary Styles
          </Text>
          <View style={styles.chipGrid}>
            {DIETARY_STYLE_OPTIONS.map((style) => {
              const selected = profile.dietaryStyles.includes(style.id);
              return (
                <Pressable
                  key={style.id}
                  onPress={() => handleToggleDietaryStyle(style.id)}
                  style={[styles.chip, selected && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.chipTextActive,
                    ]}
                  >
                    {style.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.cardTitle, styles.subHeadingSpace]}>
            Custom Avoid List
          </Text>
          <View style={styles.addRow}>
            <TextInput
              value={customAvoidInput}
              onChangeText={setCustomAvoidInput}
              placeholder="e.g., cilantro, seed oils, garlic..."
              placeholderTextColor={colors.textMuted}
              style={styles.textInput}
              returnKeyType="done"
              onSubmitEditing={handleAddAvoidIngredient}
            />
            <Pressable
              onPress={handleAddAvoidIngredient}
              style={styles.addSmallButton}
            >
              <Text style={styles.addSmallButtonText}>Add</Text>
            </Pressable>
          </View>

          {profile.avoidIngredients.length > 0 ? (
            <View style={styles.chipGrid}>
              {profile.avoidIngredients.map((item) => (
                <Pressable
                  key={item}
                  onPress={() => handleRemoveAvoidIngredient(item)}
                  style={styles.removableChip}
                >
                  <Text style={styles.removableChipText}>{item}</Text>
                  <Ionicons name="close" size={13} color={colors.textSecondary} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>

        {/* Table Mode Profiles (up to 3) */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardEyebrow}>TABLE MODE</Text>
              <Text style={styles.cardTitle}>
                Dining Companions ({tableProfiles.length}/{MAX_TABLE_PROFILES})
              </Text>
            </View>
            {tableProfiles.length < MAX_TABLE_PROFILES ? (
              <Pressable
                onPress={handleOpenAddTableProfile}
                style={styles.addDinerBtn}
              >
                <Ionicons name="add" size={15} color={colors.primaryDark} />
                <Text style={styles.addDinerBtnText}>Add Diner</Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.cardBody}>
            Save up to {MAX_TABLE_PROFILES} full profiles (like Partner —
            Pregnancy or Kid — Nut Allergy) to rescore any scanned menu in one
            tap.
          </Text>

          {tableProfiles.length === 0 ? (
            <View style={styles.emptyTableBox}>
              <Text style={styles.emptyTableText}>
                No companion profiles saved yet.
              </Text>
            </View>
          ) : (
            <View style={styles.tableList}>
              {tableProfiles.map((guest) => (
                <View key={guest.id} style={styles.tableRow}>
                  <View style={styles.tableRowInfo}>
                    <Text style={styles.tableName}>{guest.label}</Text>
                    <Text style={styles.tableMeta}>
                      {BODY_MODE_BY_ID[guest.primaryMode].shortLabel}
                      {guest.allergens.length > 0
                        ? ` • ${guest.allergens.length} allergen${guest.allergens.length > 1 ? 's' : ''}`
                        : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => handleOpenEditTableProfile(guest)}
                    style={styles.tableIconBtn}
                    accessibilityLabel={`Edit ${guest.label}`}
                  >
                    <Ionicons
                      name="pencil-outline"
                      size={16}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => handleDeleteTableProfile(guest)}
                    style={styles.tableIconBtn}
                    accessibilityLabel={`Delete ${guest.label}`}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={colors.safety.avoid.text}
                    />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Subscription Status Card */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>SUBSCRIPTION</Text>
          <View style={styles.subStatusRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>
                {isTrialing
                  ? 'Clean Plate Premium (Free Trial)'
                  : isPremium
                    ? 'Clean Plate Premium'
                    : 'Free Plan'}
              </Text>
              <Text style={styles.cardBody}>
                {isPremium || isTrialing
                  ? expirationDate
                    ? `Active through ${new Date(expirationDate).toLocaleDateString()}`
                    : 'Unlimited menu scans & Table Mode active.'
                  : 'Includes 1 free menu scan. Upgrade for unlimited scans and Table Mode.'}
              </Text>
            </View>
            <View
              style={[
                styles.statusPill,
                (isPremium || isTrialing) && styles.statusPillActive,
              ]}
            >
              <Text
                style={[
                  styles.statusPillText,
                  (isPremium || isTrialing) && styles.statusPillTextActive,
                ]}
              >
                {isPremium || isTrialing ? 'Active' : 'Free'}
              </Text>
            </View>
          </View>

          {!isPremium && !isTrialing ? (
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                void presentPaywall();
              }}
              style={styles.upgradeButton}
            >
              <Ionicons name="sparkles" size={16} color={colors.textOnPrimary} />
              <Text style={styles.upgradeButtonText}>
                Unlock Clean Plate Premium
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.subActionRow}>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                void presentCustomerCenter();
              }}
              style={styles.outlineButton}
            >
              <Text style={styles.outlineButtonText}>Manage Subscription</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleRestorePurchases()}
              style={styles.outlineButton}
            >
              <Text style={styles.outlineButtonText}>Restore Purchases</Text>
            </Pressable>
          </View>
        </View>

        {/* Official Sources, Legal & Local Data */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>TRUST, SOURCES & PRIVACY</Text>
          <Text style={styles.disclaimerNote}>
            Clean Plate provides informational food safety and nutrition
            guidance grounded in public guidelines (FDA, EU 1169/2011, NHS, CDC,
            ACOG, ADA, NIH). It is not medical advice.
          </Text>

          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              setSourcesVisible(true);
            }}
            style={styles.linkRow}
          >
            <Ionicons
              name="document-text-outline"
              size={18}
              color={colors.primaryDark}
            />
            <Text style={styles.linkRowText}>
              Official Guidelines & Sources
            </Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>

          <Pressable
            onPress={() => void handleOpenExternalUrl(PRIVACY_URL)}
            style={styles.linkRow}
          >
            <Ionicons
              name="shield-checkmark-outline"
              size={18}
              color={colors.textSecondary}
            />
            <Text style={styles.linkRowText}>Privacy Policy</Text>
            <Ionicons name="open-outline" size={15} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => void handleOpenExternalUrl(TERMS_URL)}
            style={styles.linkRow}
          >
            <Ionicons
              name="reader-outline"
              size={18}
              color={colors.textSecondary}
            />
            <Text style={styles.linkRowText}>Terms of Use</Text>
            <Ionicons name="open-outline" size={15} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={() => void handleOpenExternalUrl(SUPPORT_MAILTO)}
            style={styles.linkRow}
          >
            <Ionicons
              name="mail-outline"
              size={18}
              color={colors.textSecondary}
            />
            <Text style={styles.linkRowText}>Contact Support</Text>
            <Ionicons name="open-outline" size={15} color={colors.textMuted} />
          </Pressable>

          <Pressable
            onPress={handleConfirmClearLocalData}
            style={[styles.linkRow, styles.linkRowLast]}
          >
            <Ionicons
              name="trash-outline"
              size={18}
              color={colors.safety.avoid.text}
            />
            <Text style={styles.destructiveLinkText}>Clear Local Data</Text>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={colors.safety.avoid.text}
            />
          </Pressable>
        </View>
      </ScrollView>

      {/* Official Sources Modal */}
      <SourcesModal
        visible={sourcesVisible}
        onClose={() => setSourcesVisible(false)}
      />

      {/* Table Mode Profile Add/Edit Sheet */}
      <Modal
        visible={tableModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setTableModalVisible(false)}
      >
        <SafeAreaView style={styles.modalSafeArea} edges={['top', 'bottom']}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalHeaderTitle}>
              {tableDraft.id ? 'Edit Diner Profile' : 'Add Table Mode Diner'}
            </Text>
            <Pressable
              onPress={() => setTableModalVisible(false)}
              style={styles.modalCloseBtn}
            >
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.modalScroll}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.cardTitle}>Name or Label</Text>
            <TextInput
              value={tableDraft.label}
              onChangeText={(label) =>
                setTableDraft((prev) => ({ ...prev, label }))
              }
              placeholder="e.g., Partner, Kid, Mom"
              placeholderTextColor={colors.textMuted}
              style={styles.textInput}
            />

            <Text style={[styles.cardTitle, styles.subHeadingSpace]}>
              Primary Body Mode
            </Text>
            <View style={styles.chipGrid}>
              {BODY_MODE_LIST.map((mode) => {
                const selected = tableDraft.primaryMode === mode.id;
                return (
                  <Pressable
                    key={mode.id}
                    onPress={() =>
                      setTableDraft((prev) => ({
                        ...prev,
                        primaryMode: mode.id,
                        secondaryMode:
                          prev.secondaryMode === mode.id
                            ? undefined
                            : prev.secondaryMode,
                      }))
                    }
                    style={[styles.modeChip, selected && styles.modeChipActive]}
                  >
                    <Text
                      style={[
                        styles.modeChipText,
                        selected && styles.modeChipTextActive,
                      ]}
                    >
                      {mode.shortLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.cardTitle, styles.subHeadingSpace]}>
              Allergens
            </Text>
            <View style={styles.chipGrid}>
              {TOP_ALLERGENS.map((allergen) => {
                const selected = tableDraft.allergens.includes(allergen.id);
                return (
                  <Pressable
                    key={allergen.id}
                    onPress={() =>
                      setTableDraft((prev) => ({
                        ...prev,
                        allergens: selected
                          ? prev.allergens.filter((id) => id !== allergen.id)
                          : [...prev.allergens, allergen.id],
                      }))
                    }
                    style={[styles.chip, selected && styles.chipDangerActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipDangerTextActive,
                      ]}
                    >
                      {allergen.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.cardTitle, styles.subHeadingSpace]}>
              Dietary Styles
            </Text>
            <View style={styles.chipGrid}>
              {DIETARY_STYLE_OPTIONS.map((style) => {
                const selected = tableDraft.dietaryStyles.includes(style.id);
                return (
                  <Pressable
                    key={style.id}
                    onPress={() =>
                      setTableDraft((prev) => {
                        if (style.id === 'none') {
                          return { ...prev, dietaryStyles: ['none'] };
                        }
                        const filtered = prev.dietaryStyles.filter(
                          (s) => s !== 'none',
                        );
                        const next = filtered.includes(style.id)
                          ? filtered.filter((s) => s !== style.id)
                          : [...filtered, style.id];
                        return {
                          ...prev,
                          dietaryStyles: next.length > 0 ? next : ['none'],
                        };
                      })
                    }
                    style={[styles.chip, selected && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextActive,
                      ]}
                    >
                      {style.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.cardTitle, styles.subHeadingSpace]}>
              Custom Avoid Ingredients
            </Text>
            <View style={styles.addRow}>
              <TextInput
                value={tableAvoidInput}
                onChangeText={setTableAvoidInput}
                placeholder="e.g., peanuts, raw cheese..."
                placeholderTextColor={colors.textMuted}
                style={styles.textInput}
                returnKeyType="done"
                onSubmitEditing={() => {
                  const trimmed = tableAvoidInput.trim();
                  if (!trimmed) return;
                  setTableDraft((prev) => ({
                    ...prev,
                    avoidIngredients: prev.avoidIngredients.includes(trimmed)
                      ? prev.avoidIngredients
                      : [...prev.avoidIngredients, trimmed],
                  }));
                  setTableAvoidInput('');
                }}
              />
              <Pressable
                onPress={() => {
                  const trimmed = tableAvoidInput.trim();
                  if (!trimmed) return;
                  setTableDraft((prev) => ({
                    ...prev,
                    avoidIngredients: prev.avoidIngredients.includes(trimmed)
                      ? prev.avoidIngredients
                      : [...prev.avoidIngredients, trimmed],
                  }));
                  setTableAvoidInput('');
                }}
                style={styles.addSmallButton}
              >
                <Text style={styles.addSmallButtonText}>Add</Text>
              </Pressable>
            </View>

            {tableDraft.avoidIngredients.length > 0 ? (
              <View style={styles.chipGrid}>
                {tableDraft.avoidIngredients.map((item) => (
                  <Pressable
                    key={item}
                    onPress={() =>
                      setTableDraft((prev) => ({
                        ...prev,
                        avoidIngredients: prev.avoidIngredients.filter(
                          (entry) => entry !== item,
                        ),
                      }))
                    }
                    style={styles.removableChip}
                  >
                    <Text style={styles.removableChipText}>{item}</Text>
                    <Ionicons
                      name="close"
                      size={13}
                      color={colors.textSecondary}
                    />
                  </Pressable>
                ))}
              </View>
            ) : null}

            <Pressable
              onPress={() => void handleSaveTableProfile()}
              style={[styles.upgradeButton, { marginTop: spacing.lg }]}
            >
              <Text style={styles.upgradeButtonText}>Save Diner Profile</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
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
  replayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.accentMuted,
    paddingHorizontal: spacing.base,
    paddingVertical: 14,
    ...shadows.card,
  },
  replayRowPressed: {
    opacity: 0.88,
  },
  replayIconWrap: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replayTextWrap: {
    flex: 1,
    gap: 2,
  },
  replayTitle: {
    ...typography.label,
    fontSize: 15,
    color: colors.accentDark,
  },
  replaySubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.sm,
    ...shadows.card,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardEyebrow: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 0.9,
  },
  cardTitle: {
    ...typography.h3,
    fontSize: 16,
    color: colors.textPrimary,
  },
  cardBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  subHeadingSpace: {
    marginTop: spacing.sm,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  modeChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  modeDot: {
    width: 7,
    height: 7,
    borderRadius: radius.pill,
  },
  modeChipText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  modeChipTextActive: {
    color: colors.textOnPrimary,
  },
  chip: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  chipDangerActive: {
    backgroundColor: colors.safety.avoid.bg,
    borderColor: colors.safety.avoid.border,
  },
  chipText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.primaryDark,
  },
  chipDangerTextActive: {
    color: colors.safety.avoid.text,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  switchTextWrap: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    ...typography.label,
    fontSize: 15,
    color: colors.textPrimary,
  },
  switchSubtitle: {
    ...typography.caption,
    color: colors.textMuted,
  },
  conditionalBlock: {
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  textInput: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    ...typography.body,
    color: colors.textPrimary,
  },
  addSmallButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.base,
    paddingVertical: 11,
  },
  addSmallButtonText: {
    ...typography.label,
    color: colors.textOnPrimary,
  },
  removableChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  removableChipText: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  addDinerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  addDinerBtnText: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  emptyTableBox: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
  },
  emptyTableText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  tableList: {
    gap: spacing.sm,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.md,
  },
  tableRowInfo: {
    flex: 1,
    gap: 2,
  },
  tableName: {
    ...typography.label,
    fontSize: 15,
    color: colors.textPrimary,
  },
  tableMeta: {
    ...typography.caption,
    color: colors.textMuted,
  },
  tableIconBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subStatusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  statusPill: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  statusPillActive: {
    backgroundColor: colors.primarySoft,
  },
  statusPillText: {
    ...typography.micro,
    color: colors.textSecondary,
  },
  statusPillTextActive: {
    color: colors.primaryDark,
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: 14,
    marginTop: spacing.xs,
  },
  upgradeButtonText: {
    ...typography.label,
    fontSize: 15,
    color: colors.textOnPrimary,
  },
  subActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  outlineButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
  },
  outlineButtonText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  disclaimerNote: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  linkRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 4,
  },
  linkRowText: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '500',
    flex: 1,
  },
  destructiveLinkText: {
    ...typography.body,
    color: colors.safety.avoid.text,
    fontWeight: '600',
    flex: 1,
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  modalHeaderTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.sm,
  },
});
