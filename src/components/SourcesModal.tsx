import React from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from 'react-native-safe-area-context';
import { OFFICIAL_SOURCES, type OfficialSource } from '../../shared/sources';
import { colors, radius, shadows, spacing, typography } from '../theme/tokens';

export interface SourcesModalProps {
  visible: boolean;
  onClose: () => void;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function SourcesModal({ visible, onClose }: SourcesModalProps) {
  const handleOpenSource = async (source: OfficialSource) => {
    void Haptics.selectionAsync();
    try {
      const supported = await Linking.canOpenURL(source.url);
      if (supported) {
        await Linking.openURL(source.url);
      }
    } catch (error) {
      console.warn('Could not open source URL:', source.url, error);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.eyebrow}>OFFICIAL GUIDELINES</Text>
            <Text style={styles.title}>Health & Food Safety Sources</Text>
          </View>
          <Pressable
            onPress={() => {
              void Haptics.selectionAsync();
              onClose();
            }}
            style={styles.closeButton}
            accessibilityRole="button"
            accessibilityLabel="Close official sources"
          >
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.disclaimerCard}>
            <View style={styles.disclaimerHeader}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={colors.primaryDark}
              />
              <Text style={styles.disclaimerTitle}>Informational Guidance Only</Text>
            </View>
            <Text style={styles.disclaimerBody}>
              Clean Plate is grounded in publicly published food safety and nutrition
              guidelines from FDA, EU 1169/2011, NHS, CDC, ACOG, ADA, and NIH. Menu scores
              and ingredient flags are estimates for informational purposes only and do not
              constitute medical advice, diagnosis, or treatment. Always confirm allergens
              and preparation details with restaurant staff, and consult your healthcare
              provider for personal medical questions.
            </Text>
          </View>

          <Text style={styles.sectionLabel}>
            {OFFICIAL_SOURCES.length} Tappable Public Authorities
          </Text>

          {OFFICIAL_SOURCES.map((source) => (
            <Pressable
              key={source.id}
              onPress={() => {
                void handleOpenSource(source);
              }}
              style={({ pressed }) => [
                styles.sourceCard,
                pressed && styles.sourceCardPressed,
              ]}
              accessibilityRole="link"
              accessibilityLabel={`${source.authority}: ${source.topic}`}
            >
              <View style={styles.sourceTopRow}>
                <View style={styles.authorityBadge}>
                  <Text style={styles.authorityText}>{source.authority}</Text>
                </View>
                <View style={styles.linkRow}>
                  <Text style={styles.hostText}>{getHostname(source.url)}</Text>
                  <Ionicons
                    name="open-outline"
                    size={15}
                    color={colors.primaryDark}
                  />
                </View>
              </View>
              <Text style={styles.sourceTopic}>{source.topic}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.base,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  headerTextWrap: {
    flex: 1,
    paddingRight: spacing.md,
  },
  eyebrow: {
    ...typography.micro,
    color: colors.primaryDark,
    letterSpacing: 1,
    marginBottom: 2,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  disclaimerCard: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryMuted,
    borderRadius: radius.lg,
    padding: spacing.base,
    gap: spacing.xs,
  },
  disclaimerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  disclaimerTitle: {
    ...typography.label,
    color: colors.primaryDark,
  },
  disclaimerBody: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  sectionLabel: {
    ...typography.caption,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: spacing.xs,
  },
  sourceCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.base,
    gap: spacing.sm,
    ...shadows.card,
  },
  sourceCardPressed: {
    backgroundColor: colors.surfaceElevated,
    transform: [{ scale: 0.99 }],
  },
  sourceTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  authorityBadge: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  authorityText: {
    ...typography.micro,
    color: colors.textPrimary,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hostText: {
    ...typography.caption,
    color: colors.primaryDark,
  },
  sourceTopic: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '500',
  },
});
