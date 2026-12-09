import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import type {
  BodyMode,
  DietaryStyle,
  OnboardingFrustration,
  PeriodSymptom,
  Trimester,
} from '../../shared/types';
import { APP_IMAGES } from '../../src/assets/media';
import {
  EditorialPhotoBanner,
  FoodCollageHero,
} from '../../src/components/FoodCollageHero';
import { SourcesModal } from '../../src/components/SourcesModal';
import { CalibrationStep } from '../../src/components/onboarding/CalibrationStep';
import { OnboardingShell } from '../../src/components/onboarding/OnboardingShell';
import { ProfileRevealStep } from '../../src/components/onboarding/ProfileRevealStep';
import {
  BODY_MODE_BY_ID,
  BODY_MODE_LIST,
  DIETARY_STYLE_OPTIONS,
  FRUSTRATION_OPTIONS,
  TOP_ALLERGENS,
  TOTAL_ONBOARDING_STEPS,
  buildProfileFromDraft,
  canAdvanceStep,
  createInitialOnboardingDraft,
  getBranchStepConfig,
  type BloodSugarFocus,
  type FitnessFocus,
  type OnboardingDraft,
} from '../../src/components/onboarding/onboardingLogic';
import { useProfile } from '../../src/contexts/ProfileContext';
import { useSubscription } from '../../src/contexts/SubscriptionContext';
import { colors, radius, shadows, spacing, typography } from '../../src/theme/tokens';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

function getBranchBanner(mode: BodyMode | null | undefined) {
  switch (mode) {
    case 'pregnancy':
    case 'period_cycle':
      return {
        source: APP_IMAGES.heroDiningWoman,
        eyebrow: 'YOUR BODY TODAY',
        title: 'Nourishing meals without the second-guessing.',
      };
    case 'weight_loss_glp1':
    case 'blood_sugar_pcos':
      return {
        source: APP_IMAGES.manDiningHealthy,
        eyebrow: 'BALANCED PLATES',
        title: 'Protein-first picks that actually satisfy.',
      };
    case 'allergies_gut':
    case 'clean_fitness':
    default:
      return {
        source: APP_IMAGES.freshProduceCollage,
        eyebrow: 'TAILORED GUARDRAILS',
        title: 'Real ingredients, checked for your body.',
      };
  }
}

export default function OnboardingScreen() {
  const router = useRouter();
  const { primaryProfile, saveProfile, completeOnboarding } = useProfile();
  const { presentPaywall } = useSubscription();

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<OnboardingDraft>(() =>
    createInitialOnboardingDraft(),
  );
  const [showSecondaryPicker, setShowSecondaryPicker] = useState(false);
  const [avoidInput, setAvoidInput] = useState('');
  const [sourcesVisible, setSourcesVisible] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [paywallError, setPaywallError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setStep(0);
      setDraft(createInitialOnboardingDraft());
      setShowSecondaryPicker(false);
      setAvoidInput('');
      setSourcesVisible(false);
      setIsFinishing(false);
      setPaywallError(null);
    }, []),
  );

  const trimmedName = draft.firstName.trim();

  const branchConfig = useMemo(
    () => getBranchStepConfig(draft.primaryMode ?? 'clean_fitness'),
    [draft.primaryMode],
  );

  const selectedFrustration = useMemo(
    () => FRUSTRATION_OPTIONS.find((item) => item.id === draft.frustration),
    [draft.frustration],
  );

  const goNext = useCallback(() => {
    setStep((prev) => Math.min(prev + 1, TOTAL_ONBOARDING_STEPS - 1));
  }, []);

  const goBack = useCallback(() => {
    setStep((prev) => {
      if (prev === 8) return 6; // Skip back over calibration auto-step
      return Math.max(prev - 1, 0);
    });
  }, []);

  const persistAndEnterApp = useCallback(async () => {
    const safeDraft: OnboardingDraft = {
      ...draft,
      primaryMode: draft.primaryMode ?? 'clean_fitness',
    };
    const profile = buildProfileFromDraft(safeDraft);
    const profileToSave = primaryProfile?.recentReactions?.length
      ? { ...profile, recentReactions: primaryProfile.recentReactions }
      : profile;
    await saveProfile(profileToSave);
    await completeOnboarding(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/(tabs)');
  }, [draft, primaryProfile, saveProfile, completeOnboarding, router]);

  const finalizeOnboarding = useCallback(async () => {
    if (isFinishing) return;
    setPaywallError(null);
    setIsFinishing(true);
    try {
      await persistAndEnterApp();
    } catch (error) {
      console.warn('Failed to complete onboarding:', error);
      setIsFinishing(false);
    }
  }, [isFinishing, persistAndEnterApp]);

  const handleOpenPaywall = useCallback(async () => {
    if (isFinishing) return;
    setPaywallError(null);
    setIsFinishing(true);
    try {
      const outcome = await presentPaywall();
      if (outcome === 'purchased' || outcome === 'restored') {
        await persistAndEnterApp();
        return;
      }
      if (outcome === 'error') {
        setPaywallError(
          "Couldn't open subscription plans right now — you can try 1 free scan first or retry.",
        );
      }
      setIsFinishing(false);
    } catch (error) {
      console.warn('Paywall presentation error:', error);
      setPaywallError(
        "Couldn't open subscription plans right now — you can try 1 free scan first or retry.",
      );
      setIsFinishing(false);
    }
  }, [isFinishing, presentPaywall, persistAndEnterApp]);

  const handleSelectPrimaryMode = (mode: BodyMode) => {
    void Haptics.selectionAsync();
    setDraft((prev) => ({
      ...prev,
      primaryMode: mode,
      secondaryMode: prev.secondaryMode === mode ? undefined : prev.secondaryMode,
      trimester: mode === 'pregnancy' ? prev.trimester ?? 'second' : prev.trimester,
      periodToday: mode === 'period_cycle' ? prev.periodToday : false,
    }));
  };

  const handleSelectSecondaryMode = (mode: BodyMode) => {
    void Haptics.selectionAsync();
    setDraft((prev) => ({
      ...prev,
      secondaryMode: prev.secondaryMode === mode ? undefined : mode,
    }));
  };

  const togglePeriodSymptom = (symptom: PeriodSymptom) => {
    void Haptics.selectionAsync();
    setDraft((prev) => {
      const exists = prev.periodSymptoms.includes(symptom);
      return {
        ...prev,
        periodSymptoms: exists
          ? prev.periodSymptoms.filter((s) => s !== symptom)
          : [...prev.periodSymptoms, symptom],
      };
    });
  };

  const toggleAllergen = (allergenId: string) => {
    void Haptics.selectionAsync();
    setDraft((prev) => {
      const exists = prev.allergens.includes(allergenId);
      return {
        ...prev,
        allergens: exists
          ? prev.allergens.filter((a) => a !== allergenId)
          : [...prev.allergens, allergenId],
      };
    });
  };

  const toggleDietaryStyle = (style: DietaryStyle) => {
    void Haptics.selectionAsync();
    setDraft((prev) => {
      if (style === 'none') {
        return { ...prev, dietaryStyles: ['none'] };
      }
      const withoutNone = prev.dietaryStyles.filter((s) => s !== 'none');
      const exists = withoutNone.includes(style);
      const next = exists
        ? withoutNone.filter((s) => s !== style)
        : [...withoutNone, style];
      return { ...prev, dietaryStyles: next };
    });
  };

  const addAvoidIngredient = () => {
    const cleaned = avoidInput.trim();
    if (!cleaned) return;
    void Haptics.selectionAsync();
    setDraft((prev) => ({
      ...prev,
      avoidIngredients: prev.avoidIngredients.includes(cleaned)
        ? prev.avoidIngredients
        : [...prev.avoidIngredients, cleaned],
    }));
    setAvoidInput('');
  };

  const removeAvoidIngredient = (item: string) => {
    void Haptics.selectionAsync();
    setDraft((prev) => ({
      ...prev,
      avoidIngredients: prev.avoidIngredients.filter((x) => x !== item),
    }));
  };

  const handleSelectFrustration = (frustration: OnboardingFrustration) => {
    void Haptics.selectionAsync();
    setDraft((prev) => ({ ...prev, frustration }));
  };

  const renderStepContent = () => {
    switch (step) {
      /* ───────────────────── SCREEN 1: VALUE HOOK ───────────────────── */
      case 0:
        return (
          <View style={styles.stepContainer}>
            <FoodCollageHero
              mainImage={APP_IMAGES.heroDiningWoman}
              topRightImage={APP_IMAGES.freshProduceCollage}
              bottomRightImage={APP_IMAGES.coupleDining}
              caption="Real Menus · Real Food"
              height={184}
            />

            <View style={styles.brandRow}>
              <Text style={styles.brandName}>Clean Plate</Text>
              <View style={styles.versionPill}>
                <Text style={styles.versionPillText}>MENU INTELLIGENCE</Text>
              </View>
            </View>

            <View style={styles.heroCopy}>
              <Text style={styles.displayTitle}>
                Know the best 3 dishes on any menu — for your body today.
              </Text>
              <Text style={styles.leadSubtitle}>
                Snap a menu in any language for instant safety flags, macro
                clarity, and polite Waiter Hacks.
              </Text>
            </View>

            {/* Compact Menu-to-Top-3 Transformation Preview */}
            <View style={styles.transformCard}>
              <View style={styles.transformArrowRow}>
                <View style={styles.transformBadge}>
                  <Ionicons name="sparkles" size={12} color={colors.textOnPrimary} />
                  <Text style={styles.transformBadgeText}>3 SEC SCAN</Text>
                </View>
                <Text style={styles.topPicksLabel}>INSTANT TOP PICKS</Text>
              </View>

              <View style={styles.topPicksBox}>
                <View style={styles.previewPickRow}>
                  <View style={styles.previewScoreHigh}>
                    <Text style={styles.previewScoreHighText}>9.4</Text>
                  </View>
                  <View style={styles.previewPickText}>
                    <Text style={styles.previewDishTitle}>
                      Herb-Grilled Wild Salmon
                    </Text>
                    <Text style={styles.previewDishMeta}>
                      Safe • 41g protein • Low mercury
                    </Text>
                  </View>
                </View>

                <View style={styles.previewPickRow}>
                  <View style={styles.previewScoreHigh}>
                    <Text style={styles.previewScoreHighText}>8.8</Text>
                  </View>
                  <View style={styles.previewPickText}>
                    <Text style={styles.previewDishTitle}>
                      Lemon Chicken + Waiter Hack
                    </Text>
                    <Text style={styles.previewDishMeta}>
                      “Sauce on the side, swap fries for greens”
                    </Text>
                  </View>
                </View>

                <View style={[styles.previewPickRow, styles.previewPickMuted]}>
                  <View style={styles.previewScoreWarn}>
                    <Text style={styles.previewScoreWarnText}>4.2</Text>
                  </View>
                  <View style={styles.previewPickText}>
                    <Text style={styles.previewDishTitle}>
                      Classic Caesar — Flagged
                    </Text>
                    <Text style={styles.previewDishMeta}>
                      Caution • Raw egg dressing • Clean swap ready
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        );

      /* ───────────────────── SCREEN 2: FIRST NAME ───────────────────── */
      case 1:
        return (
          <View style={styles.stepContainer}>
            <EditorialPhotoBanner
              source={APP_IMAGES.coupleDining}
              eyebrow="EAT OUT WITH CONFIDENCE"
              title="Built for real dinners, not spreadsheets."
            />

            <Text style={styles.eyebrow}>PERSONALIZE YOUR GUIDE</Text>
            <Text style={styles.h1Title}>What should we call you?</Text>
            <Text style={styles.subtitle}>
              We use your name to personalize your dining guide and waiter
              scripts. Totally optional.
            </Text>

            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>First name</Text>
              <TextInput
                value={draft.firstName}
                onChangeText={(text) =>
                  setDraft((prev) => ({ ...prev, firstName: text }))
                }
                placeholder="e.g. Maya, Alex, Sam..."
                placeholderTextColor={colors.textMuted}
                autoCapitalize="words"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={goNext}
                style={styles.nameInput}
                maxLength={32}
              />
            </View>

            <View style={styles.privacyNoteRow}>
              <Ionicons
                name="lock-closed-outline"
                size={15}
                color={colors.textMuted}
              />
              <Text style={styles.privacyNoteText}>
                Stored locally on your device — no account required.
              </Text>
            </View>
          </View>
        );

      /* ───────────────────── SCREEN 3: PRIMARY BODY & LIFE MODE ───────────────────── */
      case 2:
        return (
          <View style={styles.stepContainer}>
            <View style={styles.miniPhotoStrip}>
              {[
                APP_IMAGES.heroDiningWoman,
                APP_IMAGES.manDiningHealthy,
                APP_IMAGES.freshProduceCollage,
              ].map((img, idx) => (
                <View key={idx} style={styles.miniPhotoTile}>
                  <Image
                    source={img}
                    style={styles.miniPhotoImg}
                    resizeMode="cover"
                    accessibilityIgnoresInvertColors
                  />
                </View>
              ))}
            </View>

            <Text style={styles.eyebrow}>YOUR BODY RIGHT NOW</Text>
            <Text style={styles.h1Title}>
              {trimmedName
                ? `What matters most to you right now, ${trimmedName}?`
                : 'What matters most to your body right now?'}
            </Text>
            <Text style={styles.subtitle}>
              Pick your primary mode. You can switch anytime or stack a second
              mode below.
            </Text>

            <View style={styles.cardList}>
              {BODY_MODE_LIST.map((mode) => {
                const selected = draft.primaryMode === mode.id;
                const accent = colors.modes[mode.id];
                return (
                  <Pressable
                    key={mode.id}
                    onPress={() => handleSelectPrimaryMode(mode.id)}
                    style={({ pressed }) => [
                      styles.modeCard,
                      selected && {
                        borderColor: accent,
                        backgroundColor: `${accent}12`,
                      },
                      pressed && styles.cardPressed,
                    ]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                  >
                    <View
                      style={[
                        styles.modeIconWrap,
                        {
                          backgroundColor: selected ? accent : `${accent}1A`,
                        },
                      ]}
                    >
                      <Ionicons
                        name={mode.icon as IoniconName}
                        size={20}
                        color={selected ? colors.textOnPrimary : accent}
                      />
                    </View>
                    <View style={styles.modeTextWrap}>
                      <Text style={styles.modeTitle}>{mode.label}</Text>
                      <Text style={styles.modeSubtitle}>{mode.subtitle}</Text>
                    </View>
                    <View
                      style={[
                        styles.radioOuter,
                        selected && { borderColor: accent },
                      ]}
                    >
                      {selected ? (
                        <View
                          style={[
                            styles.radioInner,
                            { backgroundColor: accent },
                          ]}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {draft.primaryMode ? (
              <View style={styles.secondarySection}>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setShowSecondaryPicker((v) => !v);
                  }}
                  style={styles.secondaryToggleRow}
                >
                  <Ionicons
                    name={showSecondaryPicker ? 'remove-circle-outline' : 'add-circle-outline'}
                    size={18}
                    color={colors.primaryDark}
                  />
                  <Text style={styles.secondaryToggleText}>
                    {draft.secondaryMode
                      ? `Stacked with: ${BODY_MODE_BY_ID[draft.secondaryMode].shortLabel}`
                      : 'Optional: Stack a second mode (e.g. Pregnancy + Allergies)'}
                  </Text>
                </Pressable>

                {showSecondaryPicker ? (
                  <View style={styles.chipWrap}>
                    {BODY_MODE_LIST.filter((m) => m.id !== draft.primaryMode).map(
                      (mode) => {
                        const isSec = draft.secondaryMode === mode.id;
                        return (
                          <Pressable
                            key={mode.id}
                            onPress={() => handleSelectSecondaryMode(mode.id)}
                            style={[
                              styles.chip,
                              isSec && styles.chipSelected,
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipText,
                                isSec && styles.chipTextSelected,
                              ]}
                            >
                              {mode.shortLabel}
                            </Text>
                          </Pressable>
                        );
                      },
                    )}
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        );

      /* ───────────────────── SCREEN 4: DYNAMIC BRANCHING FOLLOW-UP ───────────────────── */
      case 3: {
        const branchBanner = getBranchBanner(draft.primaryMode);
        return (
          <View style={styles.stepContainer}>
            <EditorialPhotoBanner
              source={branchBanner.source}
              eyebrow={branchBanner.eyebrow}
              title={branchBanner.title}
              height={120}
            />
            <Text style={styles.eyebrow}>{branchConfig.eyebrow}</Text>
            <Text style={styles.h1Title}>{branchConfig.title}</Text>
            <Text style={styles.subtitle}>{branchConfig.subtitle}</Text>

            {branchConfig.kind === 'allergens_select' ? (
              <View style={styles.chipWrap}>
                {branchConfig.options.map((opt) => {
                  const selected = draft.allergens.includes(opt.id);
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => toggleAllergen(opt.id)}
                      style={[
                        styles.allergenChip,
                        selected && styles.allergenChipSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {opt.badge ? (
                        <Text
                          style={[
                            styles.chipSubBadge,
                            selected && styles.chipSubBadgeSelected,
                          ]}
                        >
                          {opt.badge === 'FDA Top 9' ? 'FDA' : 'EU'}
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <View style={styles.cardList}>
                {branchConfig.options.map((opt) => {
                  let selected = false;
                  if (branchConfig.kind === 'trimester') {
                    selected = draft.trimester === opt.id;
                  } else if (branchConfig.kind === 'period_symptoms') {
                    selected = draft.periodSymptoms.includes(opt.id as PeriodSymptom);
                  } else if (branchConfig.kind === 'glp1_toggle') {
                    selected =
                      (opt.id === 'glp1_on' && draft.glp1Mode) ||
                      (opt.id === 'glp1_off' && !draft.glp1Mode);
                  } else if (branchConfig.kind === 'blood_sugar_focus') {
                    selected = draft.bloodSugarFocus === opt.id;
                  } else if (branchConfig.kind === 'fitness_focus') {
                    selected = draft.fitnessFocus === opt.id;
                  }

                  const onPressOption = () => {
                    void Haptics.selectionAsync();
                    if (branchConfig.kind === 'trimester') {
                      setDraft((prev) => ({
                        ...prev,
                        trimester: opt.id as Trimester,
                      }));
                    } else if (branchConfig.kind === 'period_symptoms') {
                      togglePeriodSymptom(opt.id as PeriodSymptom);
                    } else if (branchConfig.kind === 'glp1_toggle') {
                      setDraft((prev) => ({
                        ...prev,
                        glp1Mode: opt.id === 'glp1_on',
                      }));
                    } else if (branchConfig.kind === 'blood_sugar_focus') {
                      setDraft((prev) => ({
                        ...prev,
                        bloodSugarFocus: opt.id as BloodSugarFocus,
                      }));
                    } else if (branchConfig.kind === 'fitness_focus') {
                      setDraft((prev) => ({
                        ...prev,
                        fitnessFocus: opt.id as FitnessFocus,
                      }));
                    }
                  };

                  return (
                    <Pressable
                      key={opt.id}
                      onPress={onPressOption}
                      style={({ pressed }) => [
                        styles.optionCard,
                        selected && styles.optionCardSelected,
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <View style={styles.optionTextWrap}>
                        <View style={styles.optionTitleRow}>
                          <Text style={styles.optionTitle}>{opt.label}</Text>
                          {opt.badge ? (
                            <View style={styles.optionBadge}>
                              <Text style={styles.optionBadgeText}>
                                {opt.badge}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.optionDescription}>
                          {opt.description}
                        </Text>
                      </View>
                      <Ionicons
                        name={
                          branchConfig.multiSelect
                            ? selected
                              ? 'checkbox'
                              : 'square-outline'
                            : selected
                              ? 'checkmark-circle'
                              : 'ellipse-outline'
                        }
                        size={22}
                        color={selected ? colors.primary : colors.border}
                      />
                    </Pressable>
                  );
                })}
              </View>
            )}

            {branchConfig.kind === 'period_symptoms' ? (
              <View style={styles.switchCard}>
                <View style={styles.switchTextWrap}>
                  <Text style={styles.optionTitle}>On my period today</Text>
                  <Text style={styles.optionDescription}>
                    You can toggle this anytime right on the Scan screen.
                  </Text>
                </View>
                <Switch
                  value={draft.periodToday}
                  onValueChange={(value) => {
                    void Haptics.selectionAsync();
                    setDraft((prev) => ({ ...prev, periodToday: value }));
                  }}
                  trackColor={{
                    false: colors.surfaceMuted,
                    true: colors.primaryMuted,
                  }}
                  thumbColor={
                    draft.periodToday ? colors.primary : colors.surface
                  }
                />
              </View>
            ) : null}

            {branchConfig.previewChecklist ? (
              <View style={styles.checklistCard}>
                <View style={styles.checklistHeader}>
                  <Ionicons
                    name="shield-checkmark"
                    size={16}
                    color={colors.primaryDark}
                  />
                  <Text style={styles.checklistTitle}>
                    Automatic Pregnancy Safety Watch
                  </Text>
                </View>
                {branchConfig.previewChecklist.map((line) => (
                  <View key={line} style={styles.checklistRow}>
                    <View style={styles.checklistDot} />
                    <Text style={styles.checklistItem}>{line}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        );
      }

      /* ───────────────────── SCREEN 5: DIETARY STYLE & HARD "NEVER"S ───────────────────── */
      case 4:
        return (
          <View style={styles.stepContainer}>
            <EditorialPhotoBanner
              source={APP_IMAGES.freshProduceCollage}
              eyebrow="REAL INGREDIENTS"
              title="Carrots to shellfish — we check every dish."
            />
            <Text style={styles.eyebrow}>NON-NEGOTIABLES</Text>
            <Text style={styles.h1Title}>
              {trimmedName
                ? `Any dietary styles or hard “nevers”, ${trimmedName}?`
                : 'Any dietary styles or hard “nevers”?'}
            </Text>
            <Text style={styles.subtitle}>
              Tap any styles or allergens we should always flag across every
              menu.
            </Text>

            <View style={styles.sectionBlock}>
              <Text style={styles.blockLabel}>DIETARY STYLE</Text>
              <View style={styles.chipWrap}>
                {DIETARY_STYLE_OPTIONS.map((opt) => {
                  const selected = draft.dietaryStyles.includes(opt.id);
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => toggleDietaryStyle(opt.id)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.sectionBlock}>
              <Text style={styles.blockLabel}>TOP ALLERGENS (FDA 9 + EU 14)</Text>
              <View style={styles.chipWrap}>
                {TOP_ALLERGENS.map((opt) => {
                  const selected = draft.allergens.includes(opt.id);
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => toggleAllergen(opt.id)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.sectionBlock}>
              <Text style={styles.blockLabel}>CUSTOM “NEVER EAT” INGREDIENTS</Text>
              <View style={styles.addRow}>
                <TextInput
                  value={avoidInput}
                  onChangeText={setAvoidInput}
                  placeholder="e.g. cilantro, seed oils, pork..."
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="done"
                  onSubmitEditing={addAvoidIngredient}
                  style={styles.avoidInput}
                />
                <Pressable
                  onPress={addAvoidIngredient}
                  style={styles.addButton}
                  accessibilityRole="button"
                >
                  <Ionicons name="add" size={20} color={colors.textOnPrimary} />
                </Pressable>
              </View>
              {draft.avoidIngredients.length > 0 ? (
                <View style={styles.chipWrap}>
                  {draft.avoidIngredients.map((item) => (
                    <Pressable
                      key={item}
                      onPress={() => removeAvoidIngredient(item)}
                      style={styles.avoidPill}
                    >
                      <Text style={styles.avoidPillText}>{item}</Text>
                      <Ionicons
                        name="close"
                        size={14}
                        color={colors.safety.avoid.text}
                      />
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        );

      /* ───────────────────── SCREEN 6: BIGGEST FRUSTRATION ───────────────────── */
      case 5:
        return (
          <View style={styles.stepContainer}>
            <EditorialPhotoBanner
              source={APP_IMAGES.friendsTableMode}
              eyebrow="AT THE TABLE"
              title="No more squinting at menus or guessing."
            />
            <Text style={styles.eyebrow}>DINING OUT REALITY</Text>
            <Text style={styles.h1Title}>
              {trimmedName
                ? `What frustrates you most when eating out, ${trimmedName}?`
                : 'What frustrates you most when eating out?'}
            </Text>
            <Text style={styles.subtitle}>
              This tells Clean Plate which warnings and swaps to surface first
              on your scan results.
            </Text>

            <View style={styles.cardList}>
              {FRUSTRATION_OPTIONS.map((item) => {
                const selected = draft.frustration === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handleSelectFrustration(item.id)}
                    style={({ pressed }) => [
                      styles.optionCard,
                      selected && styles.optionCardSelected,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.frustrationIcon,
                        selected && styles.frustrationIconSelected,
                      ]}
                    >
                      <Ionicons
                        name={item.icon as IoniconName}
                        size={20}
                        color={selected ? colors.textOnPrimary : colors.primaryDark}
                      />
                    </View>
                    <View style={styles.optionTextWrap}>
                      <Text style={styles.optionTitle}>{item.title}</Text>
                      <Text style={styles.optionDescription}>
                        {item.subtitle}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );

      /* ───────────────────── SCREEN 7: EMPATHY, OFFICIAL SOURCES & 1.4.1 ───────────────────── */
      case 6:
        return (
          <View style={styles.stepContainer}>
            <EditorialPhotoBanner
              source={APP_IMAGES.menuTable}
              eyebrow="TRANSPARENT STANDARDS"
              title="Grounded in FDA, EU 1169/2011, NHS & ACOG."
            />
            <View style={styles.groundedBadge}>
              <Ionicons
                name="shield-checkmark"
                size={15}
                color={colors.primaryDark}
              />
              <Text style={styles.groundedBadgeText}>
                GROUNDED IN OFFICIAL GUIDELINES
              </Text>
            </View>

            <Text style={styles.h1Title}>
              {trimmedName
                ? `We hear you, ${trimmedName}. You deserve calm clarity at the table.`
                : 'We hear you. You deserve calm clarity at the table.'}
            </Text>

            <Text style={styles.subtitle}>
              {selectedFrustration
                ? selectedFrustration.empathyLine
                : 'Menus are designed to sell dishes, not explain what is inside them. Clean Plate translates every dish against transparent, published guidelines.'}
            </Text>

            <View style={styles.sourcesCard}>
              <Text style={styles.sourcesTitle}>
                Grounded in Official Guidelines
              </Text>
              <Text style={styles.sourcesBody}>
                Our ingredient and safety guardrails cite public food safety and
                nutrition guidance from{' '}
                <Text style={styles.boldText}>
                  FDA, EU 1169/2011, NHS, CDC, ACOG & ADA
                </Text>
                .
              </Text>

              <View style={styles.authorityPillRow}>
                {['FDA', 'EU 1169/2011', 'NHS', 'CDC', 'ACOG', 'ADA'].map(
                  (auth) => (
                    <View key={auth} style={styles.authorityChip}>
                      <Text style={styles.authorityChipText}>{auth}</Text>
                    </View>
                  ),
                )}
              </View>

              <Pressable
                onPress={() => {
                  void Haptics.selectionAsync();
                  setSourcesVisible(true);
                }}
                style={({ pressed }) => [
                  styles.viewSourcesButton,
                  pressed && styles.cardPressed,
                ]}
                accessibilityRole="button"
              >
                <Ionicons
                  name="book-outline"
                  size={16}
                  color={colors.primaryDark}
                />
                <Text style={styles.viewSourcesText}>
                  Inspect All Official Sources & Links
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={colors.primaryDark}
                />
              </Pressable>
            </View>

            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                setDraft((prev) => ({
                  ...prev,
                  disclaimerAccepted: !prev.disclaimerAccepted,
                }));
              }}
              style={[
                styles.ackCard,
                draft.disclaimerAccepted && styles.ackCardAccepted,
              ]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: draft.disclaimerAccepted }}
            >
              <Ionicons
                name={draft.disclaimerAccepted ? 'checkbox' : 'square-outline'}
                size={24}
                color={
                  draft.disclaimerAccepted ? colors.primary : colors.textMuted
                }
              />
              <Text style={styles.ackText}>
                I understand Clean Plate provides informational menu guidance
                only — not medical advice — and I should confirm allergens or
                preparation details with restaurant staff.
              </Text>
            </Pressable>
          </View>
        );

      /* ───────────────────── SCREEN 8: CALIBRATION (3.5s) ───────────────────── */
      case 7:
        return <CalibrationStep draft={draft} onComplete={goNext} />;

      /* ───────────────────── SCREEN 9: PROFILE REVEAL + SAMPLE DISH ───────────────────── */
      case 8:
        return <ProfileRevealStep draft={draft} />;

      /* ───────────────────── SCREEN 10: MONETIZATION MOMENT ───────────────────── */
      case 9:
      default:
        return (
          <View style={styles.stepContainer}>
            <EditorialPhotoBanner
              source={APP_IMAGES.friendsTableMode}
              eyebrow="START TONIGHT"
              title="Your first restaurant menu scan is on us."
            />
            <View style={styles.trialBadge}>
              <Ionicons name="sparkles" size={14} color={colors.accentDark} />
              <Text style={styles.trialBadgeText}>7-DAY FREE TRIAL</Text>
            </View>

            <Text style={styles.h1Title}>
              {trimmedName
                ? `Dine out without guesswork, ${trimmedName}.`
                : 'Dine out without guesswork, every time.'}
            </Text>
            <Text style={styles.subtitle}>
              Start your 7-day free trial of Clean Plate Premium for unlimited
              menu scans, Table Mode for up to 3 people, and bilingual Waiter
              Hacks.
            </Text>

            <View style={styles.pricingCard}>
              <View style={styles.pricingRow}>
                <View style={styles.pricingCol}>
                  <Text style={styles.planLabel}>Annual (Best Value)</Text>
                  <Text style={styles.planPrice}>$49.99 / year</Text>
                  <Text style={styles.planSub}>Just $4.16/mo after trial</Text>
                </View>
                <View style={styles.saveBadge}>
                  <Text style={styles.saveBadgeText}>SAVE 58%</Text>
                </View>
              </View>

              <View style={styles.pricingDivider} />

              <View style={styles.pricingRow}>
                <View style={styles.pricingCol}>
                  <Text style={styles.planLabel}>Monthly Flexible</Text>
                  <Text style={styles.planPrice}>$9.99 / month</Text>
                  <Text style={styles.planSub}>Cancel anytime in 1 tap</Text>
                </View>
              </View>
            </View>

            <View style={styles.benefitList}>
              {[
                'Unlimited photo menu scans in any language',
                'Instant Top 3 Picks + Avoid/Caution safety flags',
                'Polite bilingual Waiter Hacks for cleaner swaps',
                'Table Mode: scan once for up to 3 body profiles',
              ].map((benefit) => (
                <View key={benefit} style={styles.benefitRow}>
                  <View style={styles.benefitCheck}>
                    <Ionicons
                      name="checkmark"
                      size={13}
                      color={colors.textOnPrimary}
                    />
                  </View>
                  <Text style={styles.benefitText}>{benefit}</Text>
                </View>
              ))}
            </View>

            {paywallError ? (
              <View style={styles.paywallErrorCard} accessibilityRole="alert">
                <Ionicons
                  name="information-circle-outline"
                  size={18}
                  color={colors.safety.caution.text}
                />
                <Text style={styles.paywallErrorText}>{paywallError}</Text>
              </View>
            ) : null}

            <Text style={styles.trialFootnote}>
              No charge today. Cancel anytime before day 7 in your App Store or
              Google Play settings.
            </Text>
          </View>
        );
    }
  };

  const isCalibration = step === 7;
  const isPaywall = step === 9;
  const canAdvance = canAdvanceStep(step, draft);

  const primaryCtaLabel = (() => {
    if (step === 0) return 'Personalize My Plate';
    if (step === 1) return trimmedName ? `Continue as ${trimmedName}` : 'Continue';
    if (step === 6) return 'Build My CleanPlate Profile';
    if (step === 8) return 'Unlock Clean Plate';
    if (step === 9) return 'Start 7-Day Free Trial';
    return 'Continue';
  })();

  return (
    <>
      <OnboardingShell
        stepIndex={step}
        totalSteps={TOTAL_ONBOARDING_STEPS}
        canGoBack={step > 0 && !isCalibration}
        onBack={goBack}
        rightActionLabel={step === 1 ? 'Skip' : undefined}
        onRightAction={step === 1 ? goNext : undefined}
        hideProgress={step === 0}
        hideFooter={isCalibration}
        primaryCtaLabel={primaryCtaLabel}
        primaryCtaDisabled={!canAdvance}
        primaryCtaLoading={isFinishing}
        primaryCtaTone={step === 0 || step === 9 ? 'accent' : 'charcoal'}
        onPrimaryCta={isPaywall ? handleOpenPaywall : goNext}
        secondaryCtaLabel={isPaywall ? 'Try 1 Free Scan First' : undefined}
        onSecondaryCta={isPaywall ? finalizeOnboarding : undefined}
        scrollable={!isCalibration}
      >
        {renderStepContent()}
      </OnboardingShell>

      <SourcesModal
        visible={sourcesVisible}
        onClose={() => setSourcesVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  stepContainer: {
    gap: spacing.base,
    paddingBottom: spacing.base,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  versionPill: {
    marginLeft: 'auto',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  versionPillText: {
    ...typography.micro,
    color: colors.accentDark,
    letterSpacing: 0.7,
  },
  heroCopy: {
    gap: spacing.xs,
  },
  displayTitle: {
    ...typography.h1,
    fontSize: 27,
    lineHeight: 33,
    color: colors.textPrimary,
  },
  leadSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  miniPhotoStrip: {
    flexDirection: 'row',
    gap: spacing.sm,
    height: 72,
    width: '100%',
  },
  miniPhotoTile: {
    flex: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  miniPhotoImg: {
    width: '100%',
    height: '100%',
  },
  transformCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.md,
    ...shadows.elevated,
  },
  menuSnippetBox: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: 5,
  },
  snippetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  snippetLabel: {
    ...typography.micro,
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  menuLine: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  transformArrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  transformLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  transformBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  transformBadgeText: {
    ...typography.micro,
    color: colors.textOnPrimary,
  },
  topPicksBox: {
    gap: spacing.sm,
  },
  topPicksLabel: {
    ...typography.micro,
    color: colors.accentDark,
    letterSpacing: 0.8,
  },
  previewPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    padding: spacing.sm,
  },
  previewPickMuted: {
    opacity: 0.85,
  },
  previewScoreHigh: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.score.highBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewScoreHighText: {
    ...typography.label,
    color: colors.score.high,
    fontWeight: '700',
  },
  previewScoreWarn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.score.mediumBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewScoreWarnText: {
    ...typography.label,
    color: colors.score.medium,
    fontWeight: '700',
  },
  previewPickText: {
    flex: 1,
    gap: 2,
  },
  previewDishTitle: {
    ...typography.label,
    color: colors.textPrimary,
  },
  previewDishMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  eyebrow: {
    ...typography.micro,
    color: colors.accentDark,
    letterSpacing: 1,
  },
  h1Title: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  inputCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.xs,
    marginTop: spacing.sm,
    ...shadows.card,
  },
  inputLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  nameInput: {
    ...typography.h2,
    color: colors.textPrimary,
    paddingVertical: spacing.xs,
  },
  privacyNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  privacyNoteText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  cardList: {
    gap: spacing.sm,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.base,
    ...shadows.card,
  },
  cardPressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.94,
  },
  modeIconWrap: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTextWrap: {
    flex: 1,
    gap: 2,
  },
  modeTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  modeSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  secondarySection: {
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  secondaryToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  secondaryToggleText: {
    ...typography.label,
    color: colors.primaryDark,
    flex: 1,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.base,
    ...shadows.card,
  },
  optionCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  optionTextWrap: {
    flex: 1,
    gap: 3,
  },
  optionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  optionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  optionDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  optionBadge: {
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  optionBadgeText: {
    ...typography.micro,
    color: colors.primaryDark,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
  },
  switchTextWrap: {
    flex: 1,
    gap: 2,
  },
  checklistCard: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    padding: spacing.base,
    gap: spacing.sm,
  },
  checklistHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  checklistTitle: {
    ...typography.label,
    color: colors.primaryDark,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  checklistDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginTop: 7,
  },
  checklistItem: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    flex: 1,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  blockLabel: {
    ...typography.micro,
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.base,
    paddingVertical: 9,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  allergenChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
  },
  allergenChipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    ...typography.label,
    color: colors.textPrimary,
  },
  chipTextSelected: {
    color: colors.textOnPrimary,
  },
  chipSubBadge: {
    ...typography.micro,
    color: colors.textMuted,
  },
  chipSubBadgeSelected: {
    color: colors.primarySoft,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avoidInput: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.base,
    paddingVertical: 12,
    ...typography.body,
    color: colors.textPrimary,
  },
  addButton: {
    width: 46,
    height: 46,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avoidPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.safety.avoid.bg,
    borderWidth: 1,
    borderColor: colors.safety.avoid.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  avoidPillText: {
    ...typography.caption,
    color: colors.safety.avoid.text,
    fontWeight: '600',
  },
  frustrationIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frustrationIconSelected: {
    backgroundColor: colors.primary,
  },
  groundedBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  groundedBadgeText: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 0.7,
  },
  sourcesCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.md,
    ...shadows.card,
  },
  sourcesTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  sourcesBody: {
    ...typography.body,
    color: colors.textSecondary,
  },
  boldText: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  authorityPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  authorityChip: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  authorityChipText: {
    ...typography.micro,
    color: colors.textPrimary,
  },
  viewSourcesButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  viewSourcesText: {
    ...typography.label,
    color: colors.primaryDark,
    flex: 1,
    marginLeft: spacing.sm,
  },
  ackCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: spacing.base,
  },
  ackCardAccepted: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  ackText: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    flex: 1,
    lineHeight: 20,
  },
  trialBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentMuted,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  trialBadgeText: {
    ...typography.micro,
    color: colors.accentDark,
    letterSpacing: 0.8,
  },
  pricingCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.accent,
    padding: spacing.base,
    gap: spacing.md,
    ...shadows.elevated,
  },
  pricingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  pricingCol: {
    flex: 1,
    gap: 2,
  },
  planLabel: {
    ...typography.caption,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  planPrice: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  planSub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  saveBadge: {
    backgroundColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  saveBadgeText: {
    ...typography.micro,
    color: colors.textOnPrimary,
  },
  pricingDivider: {
    height: 1,
    backgroundColor: colors.borderSubtle,
  },
  benefitList: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  benefitCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitText: {
    ...typography.body,
    color: colors.textPrimary,
    flex: 1,
  },
  paywallErrorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.safety.caution.bg,
    borderWidth: 1,
    borderColor: colors.safety.caution.border,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  paywallErrorText: {
    ...typography.bodySmall,
    color: colors.safety.caution.text,
    flex: 1,
  },
  trialFootnote: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
