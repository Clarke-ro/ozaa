import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import type { BusinessCategory } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { BACKDROPS } from './backdrops';
import { VENUE_KINDS } from './venueKinds';

/**
 * "What kind of place is it?": one tile per kind, each with its food photo, a name and a short
 * line. The picked one has a dark ring; Setup's backdrop changes to its photo.
 */
export function KindPicker({
  value,
  onChange,
}: {
  value: BusinessCategory;
  onChange: (kind: BusinessCategory) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { wide } = useOwnerLayout();
  return (
    <View style={styles.block}>
      <Text variant="body-strong">{t('ownerSetup.kind.title')}</Text>
      <View accessibilityRole="radiogroup" style={styles.grid}>
        {VENUE_KINDS.map((kind) => {
          const on = kind === value;
          return (
            <Pressable
              key={kind}
              accessibilityRole="radio"
              aria-checked={on}
              onPress={() => onChange(kind)}
              style={({ pressed }) => [
                styles.tile,
                wide ? styles.tileWide : styles.tilePhone,
                {
                  borderColor: on ? theme.text : theme.line,
                  borderWidth: on ? 2 : 1,
                  backgroundColor: pressed ? theme.wash : theme.surface,
                },
              ]}
            >
              <Image source={BACKDROPS[kind]} style={styles.thumb} contentFit="cover" />
              <Text style={styles.name} numberOfLines={1}>
                {t(`ownerSetup.kind.${kind}.name`)}
              </Text>
              <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={2}>
                {t(`ownerSetup.kind.${kind}.sub`)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: tokens.space[2] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  tile: { gap: 4, padding: tokens.space[3], borderRadius: tokens.radius.md },
  // Four across on a wide screen, two on a phone.
  tileWide: { width: '23.5%' },
  tilePhone: { width: '48.5%' },
  thumb: { width: 32, height: 32, borderRadius: 16, marginBottom: 4 },
  name: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
  sub: { fontSize: 13, lineHeight: 18 },
});
