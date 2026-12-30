import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Coffee from 'lucide-react-native/icons/coffee';
import Flame from 'lucide-react-native/icons/flame';
import Sandwich from 'lucide-react-native/icons/sandwich';
import UtensilsCrossed from 'lucide-react-native/icons/utensils-crossed';
import Wine from 'lucide-react-native/icons/wine';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import {
  STARTER_MENU_TEMPLATES,
  templatePriceRange,
  type StarterMenuTemplate,
  type StarterMenuTemplateId,
} from '../templates/menuTemplates';

const TEMPLATE_ICON: Record<StarterMenuTemplateId, typeof UtensilsCrossed> = {
  ghanaian_kitchen: UtensilsCrossed,
  cafe_bakery: Coffee,
  grill_lounge: Flame,
  fast_food: Sandwich,
  bar_drinks: Wine,
};

/**
 * Gallery of starter menu templates inside Add Menu. Picking a template previews its
 * sections and sample dishes; "Customize & add" loads every item into ImportReviewStep.
 */
export function TemplatePickerPanel({
  currency,
  busy,
  onUseTemplate,
}: {
  currency: string;
  busy: boolean;
  onUseTemplate: (template: StarterMenuTemplate) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [selectedId, setSelectedId] = useState<StarterMenuTemplateId>('ghanaian_kitchen');
  const selected =
    STARTER_MENU_TEMPLATES.find((tpl) => tpl.id === selectedId) ?? STARTER_MENU_TEMPLATES[0]!;
  const previewDishes = selected.dishes.slice(0, 5);
  const moreCount = Math.max(0, selected.dishes.length - previewDishes.length);

  return (
    <View style={styles.stack}>
      <View
        style={styles.list}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('ownerMenu.templates.pickLabel')}
      >
        {STARTER_MENU_TEMPLATES.map((tpl) => {
          const active = tpl.id === selected.id;
          const Icon = TEMPLATE_ICON[tpl.id];
          const range = templatePriceRange(tpl);
          const meta = t('ownerMenu.templates.meta', {
            sections: tpl.sections.length,
            dishes: tpl.dishes.length,
            min: formatMoney(range.minPesewas, currency),
            max: formatMoney(range.maxPesewas, currency),
          });
          return (
            <Pressable
              key={tpl.id}
              accessibilityRole="radio"
              aria-checked={active}
              accessibilityState={{ checked: active }}
              accessibilityLabel={t(`ownerMenu.templates.items.${tpl.id}.title`)}
              onPress={() => setSelectedId(tpl.id)}
              style={({ pressed }) => [
                styles.card,
                {
                  borderColor: active ? theme.text : theme.line,
                  backgroundColor: active ? theme.white : pressed ? theme.wash : theme.bg,
                },
              ]}
            >
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: active ? theme.fill : theme.white,
                    borderColor: active ? theme.fill : theme.line,
                  },
                ]}
              >
                <Icon size={17} color={active ? theme.onFill : theme.text} strokeWidth={2} />
              </View>
              <View style={styles.cardBody}>
                <Text variant="body-strong" style={{ color: theme.text }}>
                  {t(`ownerMenu.templates.items.${tpl.id}.title`)}
                </Text>
                <Text variant="caption" style={{ color: theme.muted }} numberOfLines={1}>
                  {t(`ownerMenu.templates.items.${tpl.id}.subtitle`)}
                </Text>
                <Text variant="caption" style={{ color: theme.meta }}>
                  {meta}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.previewBox, { borderColor: theme.line, backgroundColor: theme.bg }]}>
        <Text variant="caption" style={{ color: theme.muted, fontFamily: theme.fonts.strong }}>
          {t('ownerMenu.templates.includedSections', {
            sections: selected.sections.join(' · '),
          })}
        </Text>
        <View style={styles.previewRows}>
          {previewDishes.map((dish) => (
            <View
              key={`${dish.section}-${dish.name}`}
              style={[styles.previewRow, { borderTopColor: theme.line }]}
            >
              <Text
                variant="caption"
                style={[styles.dishName, { color: theme.text }]}
                numberOfLines={1}
              >
                {dish.name}
              </Text>
              <Text
                variant="caption"
                style={{ color: theme.muted, fontFamily: theme.fonts.strong }}
              >
                {formatMoney(dish.pricePesewas, currency)}
              </Text>
            </View>
          ))}
          {moreCount > 0 ? (
            <Text variant="caption" style={{ color: theme.meta }}>
              {t('ownerMenu.templates.moreDishes', { count: moreCount })}
            </Text>
          ) : null}
        </View>
      </View>

      <Button
        label={t('ownerMenu.templates.useButton')}
        loading={busy}
        onPress={() => onUseTemplate(selected)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[3] },
  list: { gap: tokens.space[2] },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderRadius: 10,
    borderWidth: 1.5,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: { flex: 1, minWidth: 0, gap: 2 },
  previewBox: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    padding: tokens.space[3],
    gap: tokens.space[2],
  },
  previewRows: { gap: 6 },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  dishName: { flex: 1, minWidth: 0 },
});
