import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { APP_IMAGES } from '../assets/media';
import { colors, radius, shadows, spacing, typography } from '../theme/tokens';

export interface FoodCollageHeroProps {
  mainImage?: ImageSourcePropType;
  topRightImage?: ImageSourcePropType;
  bottomRightImage?: ImageSourcePropType;
  caption?: string;
  height?: number;
}

export function FoodCollageHero({
  mainImage = APP_IMAGES.heroDiningWoman,
  topRightImage = APP_IMAGES.freshProduceCollage,
  bottomRightImage = APP_IMAGES.coupleDining,
  caption = 'Real Menus · Real Food',
  height = 192,
}: FoodCollageHeroProps) {
  return (
    <View style={[styles.collageContainer, { height }]}>
      <View style={styles.leftColumn}>
        <Image
          source={mainImage}
          style={styles.photoFill}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
        {caption ? (
          <View style={styles.captionBadge}>
            <View style={styles.captionDot} />
            <Text style={styles.captionText} numberOfLines={1}>
              {caption}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.rightColumn}>
        <View style={styles.rightTile}>
          <Image
            source={topRightImage}
            style={styles.photoFill}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        </View>
        <View style={styles.rightTile}>
          <Image
            source={bottomRightImage}
            style={styles.photoFill}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        </View>
      </View>
    </View>
  );
}

export interface EditorialPhotoBannerProps {
  source: ImageSourcePropType;
  eyebrow?: string;
  title: string;
  height?: number;
}

export function EditorialPhotoBanner({
  source,
  eyebrow,
  title,
  height = 132,
}: EditorialPhotoBannerProps) {
  return (
    <View style={[styles.bannerContainer, { height }]}>
      <Image
        source={source}
        style={styles.photoFill}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <View style={styles.bannerTopWash} pointerEvents="none" />
      <View style={styles.bannerScrim} pointerEvents="none">
        {eyebrow ? (
          <Text style={styles.bannerEyebrow} numberOfLines={1}>
            {eyebrow}
          </Text>
        ) : null}
        <Text style={styles.bannerTitle} numberOfLines={2}>
          {title}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  collageContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  leftColumn: {
    flex: 58,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    position: 'relative',
    ...shadows.card,
  },
  rightColumn: {
    flex: 42,
    gap: spacing.sm,
  },
  rightTile: {
    flex: 1,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    ...shadows.card,
  },
  photoFill: {
    width: '100%',
    height: '100%',
  },
  captionBadge: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    right: spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(30, 27, 24, 0.78)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: '90%',
  },
  captionDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  captionText: {
    ...typography.micro,
    color: colors.textOnPrimary,
    letterSpacing: 0.4,
  },
  bannerContainer: {
    width: '100%',
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    position: 'relative',
    ...shadows.card,
  },
  bannerTopWash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(30, 27, 24, 0.16)',
  },
  bannerScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(30, 27, 24, 0.72)',
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: 2,
  },
  bannerEyebrow: {
    ...typography.micro,
    color: colors.accentMuted,
    letterSpacing: 0.9,
  },
  bannerTitle: {
    ...typography.h3,
    fontSize: 16,
    lineHeight: 21,
    color: colors.textOnPrimary,
  },
});
