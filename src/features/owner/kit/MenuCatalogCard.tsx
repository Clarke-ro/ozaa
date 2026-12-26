import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { CardGrid } from './CardGrid';
import { CategoryBar, type CategoryBarItem } from './CategoryBar';
import { cardStyle } from './cardStyle';

/**
 * Shared white catalog card used by both Register and the Owner Menu page:
 * CategoryBar ("All" + section chips + Filter button) above a responsive grid of FoodCards.
 * `scrollable` lets split-pane workspaces (Register desktop/tablet) scroll their dish grid
 * independently while standard pages (Owner Menu, phones) flow inside OwnerPage's ScrollView.
 */
export function MenuCatalogCard({
  categories,
  section,
  onSection,
  filterCount = 0,
  onOpenFilter,
  statusNote,
  columns,
  gap,
  scrollable = false,
  compactPad = false,
  onGridWidth,
  empty,
  testID,
  children,
}: {
  categories: CategoryBarItem[];
  section: string;
  onSection: (id: string) => void;
  filterCount?: number;
  onOpenFilter?: () => void;
  /** Optional caption shown between CategoryBar and the grid (e.g. "Showing 3 dishes"). */
  statusNote?: string | null;
  columns: number;
  gap: number;
  /** True inside fixed split-pane layouts where the catalog owns its own ScrollView. */
  scrollable?: boolean;
  /** Tighter 12 px inner padding on phones (< 840 px). */
  compactPad?: boolean;
  onGridWidth?: (width: number) => void;
  /** Shown instead of the grid when no dishes match. */
  empty?: ReactNode;
  testID?: string;
  children: ReactNode[];
}) {
  const theme = useTheme();
  const handleLayout = onGridWidth ? (width: number) => onGridWidth(Math.round(width)) : undefined;

  const grid =
    children.length === 0 ? (
      (empty ?? null)
    ) : (
      <CardGrid columns={columns} gap={gap}>
        {children}
      </CardGrid>
    );

  return (
    <View
      style={[
        cardStyle(theme),
        scrollable ? styles.scrollableCard : compactPad ? styles.phoneCard : styles.flowCard,
      ]}
    >
      <View
        style={styles.inner}
        testID={testID}
        onLayout={
          !scrollable && handleLayout ? (e) => handleLayout(e.nativeEvent.layout.width) : undefined
        }
      >
        <CategoryBar
          items={categories}
          value={section}
          filterCount={filterCount}
          onChange={onSection}
          onOpenFilter={onOpenFilter}
        />

        {statusNote ? (
          <Text variant="caption" style={{ color: theme.muted }}>
            {statusNote}
          </Text>
        ) : null}

        {scrollable ? (
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator
            onLayout={handleLayout ? (e) => handleLayout(e.nativeEvent.layout.width) : undefined}
          >
            {grid}
          </ScrollView>
        ) : (
          grid
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollableCard: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    padding: tokens.space[4],
    overflow: 'hidden',
  },
  flowCard: { padding: tokens.space[4] },
  phoneCard: { padding: tokens.space[3] },
  inner: { flex: 1, minHeight: 0, gap: tokens.space[4] },
  scroll: { flex: 1, minHeight: 0 },
  scrollContent: { paddingBottom: tokens.space[4] },
});
