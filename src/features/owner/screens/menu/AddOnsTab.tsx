import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { MenuItem, ModifierGroup } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { PlainTable } from '../../kit';
import type { Editing } from './AddOnGroupSheet';
import { blankGroup, sizeGroup } from './addOnPresets';

/**
 * The Add-ons tab: add-on groups many dishes share, as a plain table (name, options, how many
 * dishes use it). Tap a name to edit it; New sizes and New group start one. Editing happens in the
 * add-on sheet, which the Menu screen opens.
 */
export function AddOnsTab({
  library,
  dishes,
  onOpen,
}: {
  library: ModifierGroup[];
  dishes: MenuItem[];
  onOpen: (editing: Editing) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const usedBy = (id: string) => dishes.filter((d) => d.modifierGroupIds?.includes(id)).length;
  const muted = { color: theme.muted };

  return (
    <View style={styles.stack}>
      <View style={styles.toolbar}>
        <Text variant="caption" style={[styles.count, muted]}>
          {t('ownerMenu.addOns', { count: library.length })}
        </Text>
        <Button
          label={t('ownerMenu.library.newSizes')}
          tone="secondary"
          size="md"
          onPress={() =>
            onOpen({
              isNew: true,
              group: sizeGroup({
                name: t('ownerMenu.sizeName'),
                sizes: [
                  t('ownerMenu.sizeSmall'),
                  t('ownerMenu.sizeMedium'),
                  t('ownerMenu.sizeLarge'),
                ],
              }),
            })
          }
        />
        <Button
          label={t('ownerMenu.library.new')}
          size="md"
          onPress={() => onOpen({ isNew: true, group: blankGroup() })}
        />
      </View>
      {library.length === 0 ? (
        <Text style={muted}>{t('ownerMenu.library.empty')}</Text>
      ) : (
        <PlainTable
          rows={library}
          rowKey={(group) => group.id}
          columns={[
            {
              id: 'name',
              label: t('ownerMenu.table.name'),
              flex: 2,
              cell: (group) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onOpen({ isNew: false, group })}
                  style={({ pressed }) => [styles.name, pressed && { opacity: 0.6 }]}
                >
                  <Text numberOfLines={1} style={styles.strong}>
                    {group.name.en}
                  </Text>
                </Pressable>
              ),
            },
            {
              id: 'options',
              label: t('ownerMenu.table.options'),
              flex: 1,
              cell: (group) => (
                <Text style={[styles.text, muted]}>
                  {t('ownerMenu.library.options', { count: group.options.length })}
                </Text>
              ),
            },
            {
              id: 'used',
              label: t('ownerMenu.table.usedBy'),
              flex: 1,
              cell: (group) => (
                <Text style={[styles.text, muted]}>
                  {t('ownerMenu.dishCount', { count: usedBy(group.id) })}
                </Text>
              ),
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[4] },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  count: { flex: 1 },
  name: { minHeight: 44, justifyContent: 'center' },
  strong: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
  text: { fontSize: 14, lineHeight: 20 },
});
