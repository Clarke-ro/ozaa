import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { TextField } from '@/ui/TextField';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Minus, Plus } from 'lucide-react-native';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { ErrorState, LoadingState } from '@/ui/states';
import { tokens } from '@/theme/tokens';
import { guestFont, useTheme } from '@/ui/theme';
import { SHADOW_INK } from '@/theme/palette';
import { DishPrice } from './DishPrice';
import { DishChoices } from './DishChoices';
import { DishPlate } from './DishPlate';
import { PopularNote } from './PopularNote';
import { RelatedDishes } from './RelatedDishes';
import { useDishOrder } from './useDishOrder';
import { guestHomeHref, useGuestSession } from '@/features/session';

/**
 * One dish: the photo as a round plate (with small round photos to switch, if there are more), what
 * is in it, the venue's add-on choices, then − 1 + and Add with the full price at the bottom
 * (Clarke's design, 12 Dec 2026, to match the dish cards).
 */
export function ItemScreen({ slug, itemId }: { slug: string; itemId: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tableCode = useGuestSession((state) => (state.slug === slug ? state.tableCode : null));
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(tableCode ? `/${slug}/menu` : guestHomeHref(slug, null));
  };
  const dish = useDishOrder(slug, itemId, goBack);
  const { item, canOrder, currency, money, count, limits, missing, showMissing, total } = dish;

  if (dish.loading) return <LoadingState />;
  if (!item) return <ErrorState onRetry={goBack} />;
  const { related, facts } = dish;
  const submit = dish.submit;

  return (
    <View style={[styles.fill, { backgroundColor: theme.white }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <View
          style={[styles.hero, { backgroundColor: theme.wash, paddingTop: insets.top + HERO_TOP }]}
        >
          <DishPlate
            photos={item.photo ? [item.photo, ...(item.gallery ?? [])] : []}
            name={item.name.en}
            size={Math.min(PLATE_MAX, width - 96)}
          />
        </View>
        <View style={styles.body}>
          <View style={styles.titleBlock}>
            <PopularNote item={item} center />
            <Text variant="display-m" style={styles.title} accessibilityRole="header">
              {item.name.en}
            </Text>
            <DishPrice item={item} currency={currency} size="title" />
          </View>
          {item.description.en ? (
            <Text variant="body" style={[styles.center, { color: theme.muted }]}>
              {item.description.en}
            </Text>
          ) : null}
          {facts.length || item.dietary.length || item.dietaryCustom?.length ? (
            <View style={styles.chips}>
              {facts.map((f) => (
                <View key={f.text} style={[styles.chip, { borderColor: theme.line }]}>
                  <f.icon size={14} color={theme.muted} />
                  <Text variant="caption">{f.text}</Text>
                </View>
              ))}
              {item.dietary.map((d) => (
                <View key={d} style={[styles.chip, { borderColor: theme.line }]}>
                  <Text variant="caption">{t(`dietary.${d}`)}</Text>
                </View>
              ))}
              {(item.dietaryCustom ?? []).map((d) => (
                <View key={d} style={[styles.chip, { borderColor: theme.line }]}>
                  <Text variant="caption">{d}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {item.allergens?.length ? (
            <Text variant="caption" style={[styles.center, { color: theme.muted }]}>
              {t('menu.contains', {
                list: item.allergens
                  // Standard allergens have names; ones the owner typed show as written.
                  .map((a) => t(`ownerMenu.allergen.${a}`, { defaultValue: a }))
                  .join(', '),
              })}
            </Text>
          ) : null}

          <DishChoices
            groups={item.modifierGroups}
            picks={dish.picks}
            onPick={dish.pick}
            missingId={showMissing ? (missing?.id ?? null) : null}
            money={money}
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

          <RelatedDishes
            dishes={related}
            money={money}
            onOpen={(id) => router.replace(`/${slug}/menu/${id}`)}
          />
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        onPress={goBack}
        style={[styles.back, { top: insets.top + 8, backgroundColor: theme.white }]}
      >
        <ArrowLeft size={22} color={theme.black} />
      </Pressable>

      {canOrder ? (
        <View
          style={[
            styles.footer,
            {
              paddingBottom: Math.max(insets.bottom, 12),
              backgroundColor: theme.white,
              borderTopColor: theme.line,
            },
          ]}
        >
          {showMissing && missing ? (
            <Text variant="caption" accessibilityLiveRegion="polite" style={{ color: theme.error }}>
              {t('menu.choose', { group: missing.name.en })}
            </Text>
          ) : null}
          <View style={styles.footerRow}>
            <View style={[styles.stepper, { backgroundColor: theme.wash }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('menu.less')}
                aria-disabled={count <= limits.min}
                disabled={count <= limits.min}
                onPress={dish.less}
                style={[
                  styles.step,
                  { backgroundColor: theme.white },
                  count <= limits.min && styles.off,
                ]}
              >
                <Minus size={18} color={theme.text} strokeWidth={2.5} />
              </Pressable>
              <Text variant="title" style={styles.qty}>
                {count}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('menu.more')}
                aria-disabled={count >= limits.max}
                disabled={count >= limits.max}
                onPress={dish.more}
                style={[
                  styles.step,
                  { backgroundColor: theme.white },
                  count >= limits.max && styles.off,
                ]}
              >
                <Plus size={18} color={theme.text} strokeWidth={2.5} />
              </Pressable>
            </View>
            <View style={styles.flex}>
              <Button
                label={item.available ? t('menu.add', { price: money(total) }) : t('menu.soldOut')}
                disabled={!item.available}
                onPress={submit}
              />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

// Space for the back button above the photo.
const HERO_TOP = 56;
// Largest plate, for wide screens. Phones shrink it to fit.
const PLATE_MAX = 260;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // The soft panel behind the photo, with rounded bottom corners (the original look).
  hero: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingHorizontal: tokens.space[5],
    paddingBottom: tokens.space[8],
    borderBottomLeftRadius: tokens.radius.xl + 4,
    borderBottomRightRadius: tokens.radius.xl + 4,
  },
  body: { padding: 20, gap: 16 },
  titleBlock: { alignItems: 'center', gap: 8 },
  title: { textAlign: 'center' },
  center: { textAlign: 'center' },
  flex: { flex: 1 },
  // A stepper at its limit fades, so it doesn't look tappable.
  off: { opacity: 0.4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 32,
  },
  group: { gap: 8 },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 4, borderRadius: 999 },
  step: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  qty: { minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
  note: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 12,
    fontSize: 16,
    fontFamily: guestFont.regular,
  },
  back: {
    position: 'absolute',
    left: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: SHADOW_INK,
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
