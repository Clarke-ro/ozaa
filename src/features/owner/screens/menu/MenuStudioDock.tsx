import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ListOrdered, type LucideIcon } from 'lucide-react-native';
import ArrowDownUp from 'lucide-react-native/icons/arrow-down-up';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import LayoutTemplate from 'lucide-react-native/icons/layout-template';
import Palette from 'lucide-react-native/icons/palette';
import PanelRightClose from 'lucide-react-native/icons/panel-right-close';
import PanelRightOpen from 'lucide-react-native/icons/panel-right-open';
import Printer from 'lucide-react-native/icons/printer';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import Type from 'lucide-react-native/icons/type';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import type { StudioTool } from './menuStudioLayout';

type ToolDef = {
  id: StudioTool;
  icon: LucideIcon;
  labelKey: string;
  accentDot?: boolean;
};

const STUDIO_TOOLS: readonly ToolDef[] = [
  { id: 'template', icon: LayoutTemplate, labelKey: 'ownerMenu.studioBar.template' },
  { id: 'layout', icon: LayoutGrid, labelKey: 'ownerMenu.studioBar.layout' },
  { id: 'color', icon: Palette, labelKey: 'ownerMenu.studioBar.color', accentDot: true },
  { id: 'font', icon: Type, labelKey: 'ownerMenu.studioBar.font' },
  { id: 'reorder', icon: ArrowDownUp, labelKey: 'ownerMenu.grid.reorder' },
];

/**
 * Right-hand vertical customization dock styled after the clean RowMenu popup card:
 * - Collapsed: narrow icon-only vertical card on the right of the iPhone preview.
 * - Expanded: clean labeled tool list beside the full customization workspace.
 */
export function MenuStudioDock({
  expanded,
  activeTool,
  accent,
  onToggleExpand,
  onPickTool,
  onSections,
  onPrintMenu,
  onFullBranding,
}: {
  expanded: boolean;
  activeTool: StudioTool;
  accent: string;
  onToggleExpand: () => void;
  onPickTool: (tool: StudioTool) => void;
  onSections: () => void;
  onPrintMenu?: () => void;
  onFullBranding: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (!expanded) {
    return (
      <View
        testID="menu-studio-dock"
        style={[styles.collapsedCard, { backgroundColor: theme.surface, borderColor: theme.line }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerMenu.studioBar.customize')}
          accessibilityState={{ expanded: false }}
          onPress={onToggleExpand}
          style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: theme.wash }]}
        >
          <PanelRightOpen size={18} color={theme.text} strokeWidth={2} />
        </Pressable>

        <View style={[styles.divider, { backgroundColor: theme.line }]} />

        {STUDIO_TOOLS.map(({ id, icon: Icon, labelKey, accentDot }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={t(labelKey)}
            onPress={() => onPickTool(id)}
            style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: theme.wash }]}
          >
            <Icon size={18} color={theme.text} strokeWidth={1.9} />
            {accentDot ? (
              <View
                style={[styles.dotBadge, { backgroundColor: accent, borderColor: theme.surface }]}
              />
            ) : null}
          </Pressable>
        ))}

        <View style={[styles.divider, { backgroundColor: theme.line }]} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerMenu.sections')}
          onPress={onSections}
          style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: theme.wash }]}
        >
          <ListOrdered size={18} color={theme.text} strokeWidth={1.9} />
        </Pressable>

        {onPrintMenu ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ownerMenu.print.button')}
            onPress={onPrintMenu}
            style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: theme.wash }]}
          >
            <Printer size={18} color={theme.text} strokeWidth={1.9} />
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View testID="menu-studio-dock" style={[styles.expandedRail, { borderRightColor: theme.line }]}>
      <View style={styles.expandedHead}>
        <Text variant="body-strong" style={{ color: theme.text }}>
          {t('ownerMenu.studioBar.customize')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerMenu.studioBar.collapseTools')}
          accessibilityState={{ expanded: true }}
          onPress={onToggleExpand}
          style={({ pressed }) => [styles.collapseBtn, pressed && { backgroundColor: theme.wash }]}
        >
          <PanelRightClose size={17} color={theme.muted} strokeWidth={2} />
        </Pressable>
      </View>

      <View style={[styles.divider, { backgroundColor: theme.line }]} />

      <View style={styles.list}>
        {STUDIO_TOOLS.map(({ id, icon: Icon, labelKey, accentDot }) => {
          const active = activeTool === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              aria-selected={active}
              onPress={() => onPickTool(id)}
              style={({ pressed }) => [
                styles.listRow,
                active && { backgroundColor: theme.wash },
                pressed && !active && { backgroundColor: theme.wash },
              ]}
            >
              <Icon size={17} color={active ? theme.text : theme.muted} strokeWidth={2} />
              <Text
                variant="caption"
                numberOfLines={1}
                style={[
                  styles.listLabel,
                  {
                    color: active ? theme.text : theme.muted,
                    fontFamily: active ? theme.fonts.strong : theme.fonts.regular,
                  },
                ]}
              >
                {t(labelKey)}
              </Text>
              {accentDot ? <View style={[styles.inlineDot, { backgroundColor: accent }]} /> : null}
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.divider, { backgroundColor: theme.line }]} />

      <View style={styles.list}>
        <Pressable
          accessibilityRole="button"
          onPress={onSections}
          style={({ pressed }) => [styles.listRow, pressed && { backgroundColor: theme.wash }]}
        >
          <ListOrdered size={17} color={theme.text} strokeWidth={1.9} />
          <Text
            variant="caption"
            numberOfLines={1}
            style={[styles.listLabel, { color: theme.text }]}
          >
            {t('ownerMenu.sections')}
          </Text>
        </Pressable>

        {onPrintMenu ? (
          <Pressable
            accessibilityRole="button"
            onPress={onPrintMenu}
            style={({ pressed }) => [styles.listRow, pressed && { backgroundColor: theme.wash }]}
          >
            <Printer size={17} color={theme.text} strokeWidth={1.9} />
            <Text
              variant="caption"
              numberOfLines={1}
              style={[styles.listLabel, { color: theme.text }]}
            >
              {t('ownerMenu.print.button')}
            </Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={onFullBranding}
          style={({ pressed }) => [styles.listRow, pressed && { backgroundColor: theme.wash }]}
        >
          <SlidersHorizontal size={17} color={theme.muted} strokeWidth={1.9} />
          <Text
            variant="caption"
            numberOfLines={1}
            style={[styles.listLabel, { color: theme.muted }]}
          >
            {t('ownerMenu.studioBar.moreBranding')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  collapsedCard: {
    width: 52,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 6,
    gap: 4,
    alignItems: 'center',
    boxShadow: '0 4px 16px rgba(17, 17, 17, 0.06)',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotBadge: {
    position: 'absolute',
    right: 7,
    bottom: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  divider: { alignSelf: 'stretch', height: StyleSheet.hairlineWidth, marginVertical: 2 },
  expandedRail: {
    width: 192,
    borderRightWidth: StyleSheet.hairlineWidth,
    padding: tokens.space[3],
    gap: tokens.space[2],
  },
  expandedHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  collapseBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: 2 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  listLabel: { flex: 1, fontSize: 13.5, lineHeight: 18 },
  inlineDot: { width: 10, height: 10, borderRadius: 5 },
});
