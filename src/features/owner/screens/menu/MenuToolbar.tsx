import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CircleCheck, CircleOff, Percent, Search, X } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { fontFamily, useTheme } from '@/ui/theme';
import { ChipRow, RowMenu } from '../../kit';

/**
 * Above the dishes. Wide screens get one row (canvas "Owner page structure · Menu › Items"): the
 * search box, a chip per section with its dish count, Change prices, a ⋮ menu for marking
 * everything listed sold out or back on, and Add dish, the page's one filled button. Phones stack
 * the search and ⋮ (with Change prices inside) over the chips; Add dish is the + by the title.
 */
export function MenuToolbar({
  query,
  onQuery,
  section,
  onSection,
  chips,
  busy,
  onAllOff,
  onAllOn,
  onPrices,
  wide,
  onAddDish,
}: {
  query: string;
  onQuery: (next: string) => void;
  section: string;
  onSection: (id: string) => void;
  /** "All" first, then each section in guest order, each with its dish count. */
  chips: { id: string; label: string; count: number }[];
  busy: boolean;
  onAllOff: () => void;
  onAllOn: () => void;
  onPrices: () => void;
  wide: boolean;
  onAddDish: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const prices = {
    label: t('ownerMenu.prices.action'),
    icon: Percent,
    onPress: onPrices,
    disabled: busy,
  };
  const more = (
    <RowMenu
      label={t('ownerMenu.moreActions')}
      actions={[
        ...(wide ? [] : [prices]),
        { label: t('ownerMenu.allOffShort'), icon: CircleOff, onPress: onAllOff, disabled: busy },
        { label: t('ownerMenu.allOnShort'), icon: CircleCheck, onPress: onAllOn, disabled: busy },
      ]}
    />
  );
  const sectionChips = (
    <ChipRow<string>
      label={t('ownerMenu.sections')}
      value={section}
      onChange={onSection}
      items={chips}
    />
  );
  const search = (
    <View
      style={[
        styles.search,
        wide && styles.searchWide,
        { backgroundColor: theme.surface, borderColor: theme.line },
      ]}
    >
      <Search size={16} color={theme.muted} />
      <TextInput
        value={query}
        onChangeText={onQuery}
        placeholder={t('ownerMenu.search')}
        placeholderTextColor={theme.meta}
        accessibilityLabel={t('ownerMenu.search')}
        returnKeyType="search"
        style={[styles.input, { color: theme.text }]}
      />
      {query ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerFeedback.clear')}
          onPress={() => onQuery('')}
          hitSlop={tokens.space[2]}
        >
          <X size={18} color={theme.muted} />
        </Pressable>
      ) : null}
    </View>
  );

  if (wide)
    return (
      <View style={styles.row}>
        {search}
        <View style={styles.chips}>{sectionChips}</View>
        <Button
          label={prices.label}
          tone="secondary"
          size="md"
          onPress={onPrices}
          disabled={busy}
        />
        {more}
        <Button label={t('ownerMenu.addDish')} size="md" onPress={onAddDish} />
      </View>
    );
  return (
    <View style={styles.stack}>
      <View style={styles.row}>
        {search}
        {more}
      </View>
      {sectionChips}
    </View>
  );
}

const styles = StyleSheet.create({
  // Search and the section chips read as one block, so they sit close together.
  stack: { gap: tokens.space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  // A 40 px pill, 1 px edge: slimmer than the canvas's 48 so the list starts higher.
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    height: 40,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: tokens.radius.full,
  },
  // Wide: a fixed 300 px box, so the chips get the rest of the row.
  searchWide: { flexGrow: 0, flexShrink: 0, flexBasis: 300 },
  chips: { flex: 1, minWidth: 0 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 40,
    fontFamily: fontFamily.regular,
    fontSize: 15,
  },
});
