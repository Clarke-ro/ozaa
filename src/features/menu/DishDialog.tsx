import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { TextField } from '@/ui/TextField';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Minus, Plus, UtensilsCrossed, X } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { guestFont, useTheme } from '@/ui/theme';
import { DishChoices } from './DishChoices';
import { DishPrice } from './DishPrice';
import { STORE_WIDE } from './storeLayout';
import { useDishOrder } from './useDishOrder';

/**
 * A dish on the online page, opened over the menu (design canvas, Clarke 30 Nov 2026): a pop-up
 * with the photo on the left on desktop, a sheet from the bottom with the photo on top on phones.
 * Choices, quantity and Add work as on the dish page (same rules, useDishOrder).
 */
export function DishDialog({
  slug,
  itemId,
  onClose,
}: {
  slug: string;
  itemId: string | null;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const wide = width >= STORE_WIDE;
  return (
    <Modal
      visible={itemId !== null}
      transparent
      animationType={wide ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.backdrop,
          wide ? styles.backdropWide : styles.backdropPhone,
          { backgroundColor: theme.scrim },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        {itemId ? (
          <DishBody key={itemId} slug={slug} itemId={itemId} wide={wide} onClose={onClose} />
        ) : null}
      </View>
    </Modal>
  );
}

function DishBody({
  slug,
  itemId,
  wide,
  onClose,
}: {
  slug: string;
  itemId: string;
  wide: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const dish = useDishOrder(slug, itemId, onClose);
  const { item } = dish;
  if (!item) return null;

  const cardWidth = Math.min(1120, width - 48);
  const photoSize = Math.min(520, Math.round(cardWidth * 0.46));
  const close = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.close')}
      onPress={onClose}
      style={[styles.close, { backgroundColor: wide ? theme.wash : theme.white }]}
    >
      <X size={18} color={theme.text} strokeWidth={2} />
    </Pressable>
  );
  const photo = (
    <View
      style={[
        styles.photo,
        { backgroundColor: theme.wash },
        wide ? { width: photoSize, height: photoSize, borderRadius: 14 } : styles.photoPhone,
      ]}
    >
      {item.photo ? (
        <VenueImage
          url={item.photo.url}
          alt={item.photo.alt ?? item.name.en}
          blurhash={item.photo.blurhash}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <UtensilsCrossed size={36} color={theme.meta} />
      )}
      {wide ? null : <View style={styles.closeOnPhoto}>{close}</View>}
    </View>
  );
  const chips = [
    ...dish.facts.map((f) => f.text),
    ...item.dietary.map((d) => t(`dietary.${d}`)),
    ...(item.dietaryCustom ?? []),
  ];
  const details = (
    <>
      <View style={styles.titleRow}>
        <Text
          variant="display-m"
          style={[styles.flex, wide ? styles.titleWide : styles.title]}
          accessibilityRole="header"
        >
          {item.name.en}
        </Text>
        {wide ? close : null}
      </View>
      <DishPrice item={item} currency={dish.currency} size="title" />
      {item.description.en ? (
        <Text variant="body" style={[wide && styles.descWide, { color: theme.muted }]}>
          {item.description.en}
        </Text>
      ) : null}
      {chips.length ? (
        <View style={styles.chips}>
          {chips.map((chip) => (
            <View key={chip} style={[styles.chip, { backgroundColor: theme.wash }]}>
              <Text variant="caption" style={styles.strong}>
                {chip}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <DishChoices
        groups={item.modifierGroups}
        picks={dish.picks}
        onPick={dish.pick}
        missingId={dish.showMissing ? (dish.missing?.id ?? null) : null}
        money={dish.money}
      />
      <TextField
        accessibilityLabel={t('menu.note')}
        placeholder={t('menu.note')}
        placeholderTextColor={theme.meta}
        value={dish.note}
        onChangeText={dish.setNote}
        maxLength={140}
        style={[styles.note, { borderColor: theme.line, color: theme.text }]}
      />
    </>
  );
  const footer = dish.canOrder ? (
    <View
      style={[
        styles.footer,
        !wide && [
          styles.footerPhone,
          { borderColor: theme.line, paddingBottom: Math.max(insets.bottom, tokens.space[4]) },
        ],
      ]}
    >
      {dish.showMissing && dish.missing ? (
        <Text variant="caption" accessibilityLiveRegion="polite" style={{ color: theme.error }}>
          {t('menu.choose', { group: dish.missing.name.en })}
        </Text>
      ) : null}
      <View style={styles.footerRow}>
        <View style={[styles.stepper, { backgroundColor: theme.wash }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('menu.less')}
            disabled={dish.count <= dish.limits.min}
            onPress={dish.less}
            style={[
              styles.step,
              { backgroundColor: theme.white },
              dish.count <= dish.limits.min && styles.off,
            ]}
          >
            <Minus size={18} color={theme.text} strokeWidth={2.5} />
          </Pressable>
          <Text variant="title" style={styles.qty}>
            {dish.count}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('menu.more')}
            disabled={dish.count >= dish.limits.max}
            onPress={dish.more}
            style={[
              styles.step,
              { backgroundColor: theme.white },
              dish.count >= dish.limits.max && styles.off,
            ]}
          >
            <Plus size={18} color={theme.text} strokeWidth={2.5} />
          </Pressable>
        </View>
        <View style={styles.flex}>
          <Button
            label={
              item.available ? t('menu.add', { price: dish.money(dish.total) }) : t('menu.soldOut')
            }
            disabled={!item.available}
            onPress={dish.submit}
          />
        </View>
      </View>
    </View>
  ) : null;

  if (wide) {
    return (
      <View
        accessibilityViewIsModal
        style={[
          styles.card,
          { width: cardWidth, maxHeight: Math.min(760, height - 48), backgroundColor: theme.white },
        ]}
      >
        {photo}
        <View style={styles.side}>
          <ScrollView contentContainerStyle={styles.sideBody}>{details}</ScrollView>
          {footer}
        </View>
      </View>
    );
  }
  return (
    <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: theme.white }]}>
      <ScrollView contentContainerStyle={styles.sheetBody}>
        {photo}
        <View style={styles.phoneDetails}>{details}</View>
      </ScrollView>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  backdropWide: { alignItems: 'center', justifyContent: 'center' },
  backdropPhone: { justifyContent: 'flex-end' },
  card: {
    flexDirection: 'row',
    gap: tokens.space[8],
    padding: tokens.space[6],
    borderRadius: 20,
    borderCurve: 'continuous',
  },
  side: { flex: 1, minWidth: 0 },
  sideBody: { gap: tokens.space[4], paddingBottom: tokens.space[4] },
  sheet: {
    height: '94%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  sheetBody: { paddingBottom: tokens.space[4] },
  phoneDetails: { padding: tokens.space[4], gap: tokens.space[4] },
  photo: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  photoPhone: { height: 300 },
  closeOnPhoto: { position: 'absolute', top: tokens.space[4], right: tokens.space[4] },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[4] },
  flex: { flex: 1 },
  title: { fontSize: 26, lineHeight: 32 },
  titleWide: { fontSize: 34, lineHeight: 42 },
  descWide: { fontSize: 17, lineHeight: 26 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  chip: {
    borderRadius: tokens.radius.full,
    paddingHorizontal: tokens.space[3],
    paddingVertical: 4,
  },
  strong: { fontFamily: guestFont.strong },
  note: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    fontSize: 16,
    fontFamily: guestFont.regular,
  },
  footer: { gap: tokens.space[2], paddingTop: tokens.space[4] },
  footerPhone: {
    paddingHorizontal: tokens.space[4],
    paddingTop: tokens.space[3],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    padding: 4,
    borderRadius: tokens.radius.full,
  },
  step: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  // A stepper at its limit fades, so it doesn't look tappable.
  off: { opacity: 0.4 },
  qty: { minWidth: 32, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
