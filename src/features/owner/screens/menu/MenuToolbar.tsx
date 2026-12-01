import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CircleCheck, CircleOff, Percent } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { ChipRow, RowMenu, SearchBox } from '../../kit';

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
    <SearchBox value={query} onChange={onQuery} label={t('ownerMenu.search')} fixed={wide} />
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
  chips: { flex: 1, minWidth: 0 },
});
