import { Pressable, StyleSheet, View } from 'react-native';
import { TextField } from '@/ui/TextField';
import { useFocusRing } from '@/ui/useFocusRing';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';
import { hapticSelection } from '@/lib/haptics';
import { VENUE_SWATCHES } from '@/theme/palette';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { Segmented, TitledSection } from '../../kit';
import { FieldLabel } from './FieldLabel';
import { buttonLook, isHex, normaliseHex, type Tint } from './look';

/** Venue colour, its code with the contrast check, and the button text colour. */
export function ColourSection({
  accent,
  onAccent,
  tint,
  onTint,
}: {
  accent: string;
  onAccent: (hex: string) => void;
  tint: Tint;
  onTint: (tint: Tint) => void;
}) {
  const theme = useTheme();
  const { ring, focusProps } = useFocusRing();
  const { t } = useTranslation();
  const bad = !isHex(accent);
  const look = buttonLook(accent, tint);
  const inkName =
    look.ink === '#FFFFFF' ? t('ownerBranding.tints.light') : t('ownerBranding.tints.dark');
  return (
    <TitledSection title={t('ownerBranding.colourTitle')} cardStyle={styles.card}>
      <View style={styles.block}>
        <FieldLabel>{t('ownerBranding.colour')}</FieldLabel>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={t('ownerBranding.colour')}
          style={styles.swatches}
        >
          {VENUE_SWATCHES.map((s) => {
            const on = s.hex.toUpperCase() === accent.toUpperCase();
            return (
              <Pressable
                key={s.hex}
                accessibilityRole="radio"
                accessibilityLabel={t(`ownerBranding.swatch.${s.id}`)}
                aria-checked={on}
                onPress={() => {
                  void hapticSelection();
                  onAccent(s.hex);
                }}
                // Canvas: the picked swatch gets a dark ring with a white gap inside it.
                style={[
                  styles.swatch,
                  { backgroundColor: s.hex },
                  on && {
                    borderWidth: 2,
                    borderColor: theme.text,
                    boxShadow: `inset 0 0 0 3px ${theme.surface}`,
                  },
                ]}
              >
                {on ? (
                  <Check size={16} color={buttonLook(s.hex, 'auto').ink} strokeWidth={3} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.checkRow}>
        <View style={[styles.hexPill, { borderColor: bad ? theme.error : theme.line }, ring]}>
          <View style={[styles.dot, { backgroundColor: bad ? theme.wash : accent }]} />
          <TextField
            inBox
            {...focusProps}
            accessibilityLabel={t('ownerBranding.hex')}
            value={accent}
            onChangeText={(text) => onAccent(text.length >= 6 ? normaliseHex(text) : text)}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={7}
            style={[styles.hexInput, { color: theme.text }]}
          />
        </View>
        {bad ? (
          <Text variant="caption" style={{ color: theme.error }}>
            {t('ownerBranding.hexError')}
          </Text>
        ) : (
          <View style={styles.note} accessibilityLiveRegion="polite">
            <Check size={16} color={look.readable ? theme.success : theme.error} />
            <Text variant="caption" style={{ color: look.readable ? theme.success : theme.error }}>
              {t(look.readable ? 'ownerBranding.readsWell' : 'ownerBranding.readsBadly', {
                ink: inkName,
                ratio: look.ratio.toFixed(1),
              })}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.block}>
        <FieldLabel>{t('ownerBranding.tint')}</FieldLabel>
        <Segmented<Tint>
          equal
          label={t('ownerBranding.tint')}
          value={tint}
          onChange={onTint}
          options={[
            { id: 'auto', label: t('ownerBranding.tints.auto') },
            { id: 'light', label: t('ownerBranding.tints.light') },
            { id: 'dark', label: t('ownerBranding.tints.dark') },
          ]}
        />
        <Text variant="caption" style={{ color: theme.meta }}>
          {t('ownerBranding.tintHint')}
        </Text>
      </View>
    </TitledSection>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20, gap: tokens.space[5] },
  block: { gap: tokens.space[2] },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[3] },
  hexPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    paddingHorizontal: tokens.space[4],
    borderWidth: 1,
    borderRadius: 22,
  },
  dot: { width: 18, height: 18, borderRadius: 9 },
  hexInput: {
    width: 84,
    alignSelf: 'stretch',
    fontFamily: fontFamily.strong,
    fontSize: 15,
    padding: 0,
  },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
});
