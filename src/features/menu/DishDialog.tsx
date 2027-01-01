import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { TextField } from '@/ui/TextField';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Minus, Plus, X } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { guestFont, useTheme } from '@/ui/theme';
import { DishChoices } from './DishChoices';
import { DishPlate } from './DishPlate';
import { DishPrice } from './DishPrice';
import { PopularNote } from './PopularNote';
import { STORE_WIDE } from './storeLayout';
import { useDishOrder } from './useDishOrder';

/**
 * A dish on the online page, opened over the menu (design canvas, Clarke 30 Nov 2026; restyled to
 * match the dish cards, 12 Dec 2026): a pop-up with the photo as a round plate on a soft panel on
 * the left on desktop, a sheet from the bottom with the plate half over its top edge on phones.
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
  if (!item) {
    if (dish.loading) {
      return (
        <View style={[styles.loadingCard, { backgroundColor: theme.white }]}>
          <ActivityIndicator color={theme.ink} />
        </View>
      );
    }
    return (
      <View accessibilityViewIsModal style={[styles.missingCard, { backgroundColor: theme.white }]}>
        <Text variant="body" style={[styles.centerText, { color: theme.muted }]}>
          {t('menu.dishUnavailable')}
        </Text>
        <Button label={t('common.close')} tone="secondary" onPress={onClose} />
      </View>
    );
  }

  const cardWidth = Math.min(1040, width - 48);
  const panelWidth = Math.round(cardWidth * 0.42);
  const plateSize = Math.min(320, panelWidth - 80);
  const photos = item.photo ? [item.photo, ...(item.gallery ?? [])] : [];
  const close = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('common.close')}
      onPress={onClose}
      style={[styles.close, { backgroundColor: theme.wash }]}
    >
      <X size={18} color={theme.text} strokeWidth={2} />
    </Pressable>
  );
  const photo = wide ? (
    <View style={[styles.panel, { width: panelWidth, backgroundColor: theme.wash }]}>
      <DishPlate photos={photos} name={item.name.en} size={plateSize} />
    </View>
  ) : (
    <View style={styles.platePhone} pointerEvents="box-none">
      <DishPlate photos={photos} name={item.name.en} size={PLATE_PHONE} ring />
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
        <View style={[styles.flex, styles.titleBlock, !wide && styles.centered]}>
          <PopularNote item={item} center={!wide} />
          <Text
            variant="display-m"
            style={[wide ? styles.titleWide : [styles.title, styles.centerText]]}
            accessibilityRole="header"
          >
            {item.name.en}
          </Text>
          <DishPrice item={item} currency={dish.currency} size="title" />
        </View>
        {wide ? close : null}
      </View>
      {item.description.en ? (
        <Text
          variant="body"
          style={[wide ? styles.descWide : styles.centerText, { color: theme.muted }]}
        >
          {item.description.en}
        </Text>
      ) : null}
      {chips.length ? (
        <View style={[styles.chips, !wide && styles.chipsCenter]}>
          {chips.map((chip) => (
            <View key={chip} style={[styles.chip, { backgroundColor: theme.wash }]}>
              <Text variant="caption" style={styles.strong}>
                {chip}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {item.allergens?.length ? (
        <Text variant="caption" style={[!wide && styles.centerText, { color: theme.muted }]}>
          {t('menu.contains', {
            list: item.allergens
              .map((a) => t(`ownerMenu.allergen.${a}`, { defaultValue: a }))
              .join(', '),
          })}
        </Text>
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
          { width: cardWidth, height: Math.min(720, height - 48), backgroundColor: theme.white },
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
    <View accessibilityViewIsModal pointerEvents="box-none" style={styles.sheetWrap}>
      <View style={[styles.sheet, { backgroundColor: theme.white }]}>
        <ScrollView contentContainerStyle={styles.sheetBody}>
          <View style={styles.phoneDetails}>{details}</View>
        </ScrollView>
        {footer}
        <View style={styles.closeOnSheet}>{close}</View>
      </View>
      {photo}
    </View>
  );
}

// The plate on a phone sits half above the sheet's top edge.
const PLATE_PHONE = 200;

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  backdropWide: { alignItems: 'center', justifyContent: 'center' },
  backdropPhone: { justifyContent: 'flex-end' },
  card: {
    flexDirection: 'row',
    borderRadius: 28,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // The soft panel on the left of the pop-up, with the round plate in the middle.
  panel: { alignItems: 'center', justifyContent: 'center' },
  side: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: tokens.space[8],
    paddingTop: tokens.space[6],
    paddingBottom: tokens.space[6],
  },
  sideBody: { gap: tokens.space[4], paddingBottom: tokens.space[4] },
  // Room above the sheet for the top half of the plate.
  sheetWrap: { height: '92%', paddingTop: PLATE_PHONE / 2 },
  sheet: {
    flex: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  sheetBody: { paddingTop: PLATE_PHONE / 2 + tokens.space[4], paddingBottom: tokens.space[4] },
  phoneDetails: { paddingHorizontal: tokens.space[4], gap: tokens.space[4] },
  platePhone: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  closeOnSheet: { position: 'absolute', top: tokens.space[3], right: tokens.space[3] },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[4] },
  titleBlock: { gap: tokens.space[2] },
  centered: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  chipsCenter: { justifyContent: 'center' },
  flex: { flex: 1 },
  title: { fontSize: 24, lineHeight: 30 },
  titleWide: { fontSize: 28, lineHeight: 34 },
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
  loadingCard: {
    width: 120,
    height: 120,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingCard: {
    width: 280,
    maxWidth: '88%',
    padding: tokens.space[6],
    borderRadius: 24,
    alignItems: 'center',
    gap: tokens.space[4],
  },
});
