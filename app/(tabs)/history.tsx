import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ScanHistoryItem } from '../../shared/types';
import { useProfile } from '../../src/contexts/ProfileContext';
import {
  colors,
  getScorePalette,
  radius,
  shadows,
  spacing,
  typography,
} from '../../src/theme/tokens';

function formatHistoryDate(iso: string): string {
  try {
    const date = new Date(iso);
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function HistoryScreen() {
  const router = useRouter();
  const { scanHistory, renameScan, deleteScan } = useProfile();

  const [renamingItem, setRenamingItem] = useState<ScanHistoryItem | null>(null);
  const [draftName, setDraftName] = useState('');

  const handleOpenRename = (item: ScanHistoryItem) => {
    void Haptics.selectionAsync();
    setRenamingItem(item);
    setDraftName(item.analysis.restaurantName);
  };

  const handleSaveRename = async () => {
    if (!renamingItem) return;
    const trimmed = draftName.trim();
    if (!trimmed) return;
    void Haptics.selectionAsync();
    await renameScan(renamingItem.id, trimmed);
    setRenamingItem(null);
    setDraftName('');
  };

  const handleConfirmDelete = (item: ScanHistoryItem) => {
    void Haptics.selectionAsync();
    Alert.alert(
      'Delete Menu Scan?',
      `Remove "${item.analysis.restaurantName}" from your local scan history?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteScan(item.id);
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>LOCAL ARCHIVE</Text>
        <Text style={styles.title}>Scan History</Text>
        <Text style={styles.subtitle}>
          {scanHistory.length === 0
            ? 'Menus stay privately on your device.'
            : `${scanHistory.length} saved ${scanHistory.length === 1 ? 'menu' : 'menus'} — tap any to re-open or switch Table Mode`}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {scanHistory.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="time-outline" size={30} color={colors.primaryDark} />
            </View>
            <Text style={styles.emptyTitle}>No Menu Scans Yet</Text>
            <Text style={styles.emptyBody}>
              Scan your first restaurant menu to save dish scores, waiter hacks,
              and re-score anytime with Table Mode.
            </Text>
            <Pressable
              onPress={() => {
                void Haptics.selectionAsync();
                router.push('/(tabs)');
              }}
              style={styles.scanCta}
            >
              <Ionicons name="scan-outline" size={18} color={colors.textOnPrimary} />
              <Text style={styles.scanCtaText}>Scan a Menu</Text>
            </Pressable>
          </View>
        ) : (
          scanHistory.map((item) => {
            const topScore =
              item.analysis.dishes.length > 0
                ? Math.max(...item.analysis.dishes.map((d) => d.score))
                : 0;
            const scorePalette = getScorePalette(topScore);
            const isForeign =
              item.analysis.detectedLanguage.trim().toLowerCase() !==
              item.analysis.targetLanguage.trim().toLowerCase();

            return (
              <View key={item.id} style={styles.historyCard}>
                <Pressable
                  onPress={() => {
                    void Haptics.selectionAsync();
                    router.push({
                      pathname: '/results',
                      params: { scanId: item.id },
                    });
                  }}
                  style={({ pressed }) => [
                    styles.cardMainTap,
                    pressed && styles.cardPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.analysis.restaurantName} scan`}
                >
                  <View style={styles.cardTopRow}>
                    <Text style={styles.restaurantName} numberOfLines={1}>
                      {item.analysis.restaurantName}
                    </Text>

                    {topScore > 0 ? (
                      <View
                        style={[
                          styles.scoreBadge,
                          { backgroundColor: scorePalette.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.scoreBadgeText,
                            { color: scorePalette.color },
                          ]}
                        >
                          Top {topScore}/10
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.metaRow}>
                    <Text style={styles.metaText}>
                      {formatHistoryDate(item.createdAt)}
                    </Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.metaText}>{item.profileLabel}</Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.metaText}>
                      {item.analysis.dishes.length} dishes
                    </Text>
                    {isForeign ? (
                      <View style={styles.langPill}>
                        <Text style={styles.langPillText}>
                          {item.analysis.detectedLanguage.toUpperCase()}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </Pressable>

                <View style={styles.cardActionRow}>
                  <Pressable
                    onPress={() => handleOpenRename(item)}
                    style={styles.actionButton}
                    accessibilityRole="button"
                    accessibilityLabel={`Rename ${item.analysis.restaurantName}`}
                  >
                    <Ionicons
                      name="pencil-outline"
                      size={15}
                      color={colors.textSecondary}
                    />
                    <Text style={styles.actionText}>Rename</Text>
                  </Pressable>

                  <View style={styles.actionDivider} />

                  <Pressable
                    onPress={() => handleConfirmDelete(item)}
                    style={styles.actionButton}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${item.analysis.restaurantName}`}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={15}
                      color={colors.safety.avoid.text}
                    />
                    <Text style={styles.deleteActionText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Rename Modal */}
      <Modal
        visible={renamingItem !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setRenamingItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rename Restaurant</Text>
            <Text style={styles.modalSubtitle}>
              Give this menu scan a name you’ll recognize later.
            </Text>

            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Restaurant name"
              placeholderTextColor={colors.textMuted}
              style={styles.modalInput}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => void handleSaveRename()}
            />

            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setRenamingItem(null)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleSaveRename()}
                disabled={draftName.trim().length === 0}
                style={[
                  styles.modalSaveBtn,
                  draftName.trim().length === 0 && styles.modalSaveBtnDisabled,
                ]}
              >
                <Text style={styles.modalSaveText}>Save</Text>
              </Pressable>
            </View>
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
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.base,
    paddingBottom: spacing.md,
    gap: 3,
  },
  eyebrow: {
    ...typography.micro,
    color: colors.primaryDark,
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
  scrollContent: {
    padding: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.lg,
    ...shadows.card,
  },
  emptyIconWrap: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  emptyBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  scanCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    paddingVertical: 13,
    marginTop: spacing.xs,
  },
  scanCtaText: {
    ...typography.label,
    color: colors.textOnPrimary,
  },
  historyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.card,
  },
  cardMainTap: {
    padding: spacing.base,
    gap: spacing.sm,
  },
  cardPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  restaurantName: {
    ...typography.h3,
    color: colors.textPrimary,
    flex: 1,
  },
  scoreBadge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  scoreBadgeText: {
    ...typography.micro,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  metaDot: {
    ...typography.caption,
    color: colors.textMuted,
  },
  langPill: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  langPillText: {
    ...typography.micro,
    color: colors.primaryDark,
  },
  cardActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.surfaceElevated,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  actionDivider: {
    width: 1,
    height: 18,
    backgroundColor: colors.border,
  },
  actionText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  deleteActionText: {
    ...typography.caption,
    color: colors.safety.avoid.text,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(22, 32, 25, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadows.floating,
  },
  modalTitle: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  modalSubtitle: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  modalInput: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    ...typography.body,
    color: colors.textPrimary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  modalCancelBtn: {
    paddingHorizontal: spacing.base,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  modalCancelText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  modalSaveBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  modalSaveBtnDisabled: {
    opacity: 0.45,
  },
  modalSaveText: {
    ...typography.label,
    color: colors.textOnPrimary,
  },
});
