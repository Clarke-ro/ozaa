import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, X } from 'lucide-react-native';
import { pesewas } from '@/lib/brand';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { cardStyle } from '../../kit';
import { SetupField } from './SetupField';
import { checkDish, type DishDraft, type SetupDish } from './setupMenu';

/**
 * Setup's Menu step (BUILD.md 5b.8, design canvas), in two short parts: tick the sections, then
 * add a few dishes with a name, price and section. Sections the venue already has stay ticked.
 * Photos, sizes and add-ons come later, in Menu.
 */
export function MenuStep({
  part,
  chips,
  existing,
  picked,
  onPicked,
  dishes,
  onDishes,
  currency,
  onImport,
}: {
  /** Which half: tick the sections, or add the dishes (design canvas, one question a screen). */
  part: 'sections' | 'dishes';
  /** Every section to offer as a chip: the venue's own, the suggestions, then any typed. */
  chips: string[];
  /** Sections the venue has already: always ticked. */
  existing: string[];
  picked: string[];
  onPicked: (picked: string[]) => void;
  dishes: SetupDish[];
  onDishes: (dishes: SetupDish[]) => void;
  currency: string;
  onImport?: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const sections = [...new Set([...existing, ...picked])];
  const [draft, setDraft] = useState<DishDraft>({ name: '', price: '', section: '' });
  const [failed, setFailed] = useState<'name' | 'price' | 'section' | null>(null);
  const [other, setOther] = useState<string | null>(null);
  const section = draft.section || sections[0] || '';
  const money = (amount: number) => formatMoney(pesewas(amount), currency);
  // "GH₵" for the price label: the currency's own symbol, without the number.
  const symbol = money(0).replace(/[\d.,\s]/g, '');

  const toggle = (name: string) =>
    onPicked(picked.includes(name) ? picked.filter((n) => n !== name) : [...picked, name]);
  const add = () => {
    const check = checkDish({ ...draft, section }, sections);
    if (!check.ok) {
      setFailed(check.field);
      return;
    }
    onDishes([...dishes, check.dish]);
    setDraft({ name: '', price: '', section });
    setFailed(null);
  };
  const addOther = () => {
    const name = (other ?? '').trim();
    if (name && !picked.includes(name)) onPicked([...picked, name]);
    setOther(null);
  };

  return (
    <View style={styles.stack}>
      {part === 'sections' && onImport ? (
        <Pressable
          accessibilityRole="button"
          onPress={onImport}
          style={[styles.importLink, { borderColor: theme.line, backgroundColor: theme.wash }]}
        >
          <Text variant="body-strong" style={{ color: theme.ink }}>
            {t('ownerMenu.import.setupCta')}
          </Text>
        </Pressable>
      ) : null}
      {part === 'sections' ? (
        <View style={styles.group}>
          <View style={styles.chips}>
            {chips.map((name) => {
              const locked = existing.includes(name);
              const on = locked || picked.includes(name);
              return (
                <Pressable
                  key={name}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on, disabled: locked }}
                  aria-checked={on}
                  disabled={locked}
                  onPress={() => toggle(name)}
                  style={[
                    styles.chip,
                    on
                      ? { backgroundColor: theme.text, borderColor: theme.text }
                      : { backgroundColor: theme.white, borderColor: theme.line },
                  ]}
                >
                  <Text variant="body-strong" style={{ color: on ? theme.white : theme.text }}>
                    {name}
                  </Text>
                </Pressable>
              );
            })}
            {other === null ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setOther('')}
                style={[styles.chip, styles.dashed, { borderColor: theme.meta }]}
              >
                <Plus size={14} color={theme.muted} strokeWidth={2.5} />
                <Text variant="body-strong" style={{ color: theme.muted }}>
                  {t('ownerSetup.menu.other')}
                </Text>
              </Pressable>
            ) : null}
          </View>
          {other !== null ? (
            <View style={styles.row}>
              <View style={styles.flex}>
                <SetupField
                  label={t('ownerSetup.menu.sectionName')}
                  value={other}
                  onChangeText={setOther}
                  onSubmitEditing={addOther}
                  autoFocus
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('ownerSetup.menu.addSection')}
                onPress={addOther}
                style={[styles.round, { backgroundColor: theme.text }]}
              >
                <Plus size={18} color={theme.white} strokeWidth={2.5} />
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}
      {part === 'dishes' ? (
        <View style={styles.group}>
          <View style={[cardStyle(theme), styles.card]}>
            {dishes.map((dish, index) => (
              <View
                key={`${dish.name}-${index}`}
                style={[styles.dish, { borderColor: theme.line }]}
              >
                <View style={styles.flex}>
                  <Text variant="body-strong">{dish.name}</Text>
                  <Text variant="caption" style={{ color: theme.muted }}>
                    {dish.section}
                  </Text>
                </View>
                <Text variant="body-strong">{money(dish.pricePesewas)}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('ownerSetup.menu.remove', { name: dish.name })}
                  onPress={() => onDishes(dishes.filter((_, i) => i !== index))}
                  hitSlop={6}
                  style={[styles.remove, { backgroundColor: theme.wash }]}
                >
                  <X size={14} color={theme.muted} strokeWidth={2.5} />
                </Pressable>
              </View>
            ))}
            <View style={styles.form}>
              <SetupField
                label={t('ownerSetup.menu.dishName')}
                placeholder={t('ownerSetup.menu.dishNameHint')}
                value={draft.name}
                onChangeText={(name) => setDraft({ ...draft, name })}
                error={failed === 'name' ? t('ownerSetup.menu.err.name') : undefined}
              />
              <SetupField
                label={t('ownerSetup.menu.price', { currency: symbol })}
                placeholder="45.00"
                keyboardType="decimal-pad"
                value={draft.price}
                onChangeText={(price) => setDraft({ ...draft, price })}
                error={failed === 'price' ? t('ownerSetup.menu.err.price') : undefined}
              />
              {sections.length > 0 ? (
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel={t('ownerSetup.menu.section')}
                  style={styles.chips}
                >
                  {sections.map((name) => {
                    const on = name === section;
                    return (
                      <Pressable
                        key={name}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: on }}
                        aria-checked={on}
                        onPress={() => setDraft({ ...draft, section: name })}
                        style={[styles.small, { backgroundColor: on ? theme.tint : theme.wash }]}
                      >
                        <Text
                          variant="caption"
                          style={[styles.strong, { color: on ? theme.badgeInk : theme.text }]}
                        >
                          {name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <Text variant="caption" style={{ color: theme.error }}>
                  {t('ownerSetup.menu.err.section')}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={add}
                style={({ pressed }) => [
                  styles.add,
                  { borderColor: theme.text },
                  pressed && { backgroundColor: theme.wash },
                ]}
              >
                <Plus size={16} color={theme.text} strokeWidth={2.5} />
                <Text variant="body-strong">{t('ownerSetup.menu.addDish')}</Text>
              </Pressable>
            </View>
          </View>
          <Text variant="caption" style={{ color: theme.meta }}>
            {t('ownerSetup.menu.later')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[6] },
  group: { gap: tokens.space[3] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1] + 2,
    minHeight: 40,
    paddingHorizontal: tokens.space[3] + 2,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
  },
  dashed: { borderStyle: 'dashed' },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: tokens.space[2] },
  flex: { flex: 1, minWidth: 0 },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  card: { paddingHorizontal: tokens.space[4], paddingVertical: tokens.space[2] },
  dish: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  remove: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: { gap: tokens.space[3], paddingVertical: tokens.space[3] },
  small: {
    minHeight: 32,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.owner.controls.radius,
    justifyContent: 'center',
  },
  strong: { fontFamily: fontFamily.strong },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[2],
    minHeight: 48,
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1.5,
  },
  importLink: {
    paddingVertical: tokens.space[3],
    paddingHorizontal: tokens.space[4],
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
  },
});
