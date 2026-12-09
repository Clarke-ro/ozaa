import { Pressable, StyleSheet } from 'react-native';
import { EllipsisVertical, type LucideIcon } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { AnchoredMenu, useAnchoredMenu } from './AnchoredMenu';

export type RowAction = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

const MENU_WIDTH = tokens.space[16] * 3 + tokens.space[4];

/** The "⋮" button on a list row and the small menu of actions it opens under itself. */
export function RowMenu({
  label,
  actions,
  icon: Icon = EllipsisVertical,
  header,
}: {
  label: string;
  actions: RowAction[];
  /** The button's icon: ⋮ by default; Menu's header uses ☰ (Clarke, 9 Dec 2026). */
  icon?: LucideIcon;
  /**
   * In a page header: as tall as the header buttons beside it (40 px), white with a grey edge like
   * them (Clarke, 9 Dec 2026: the ☰ was smaller than View menu).
   */
  header?: boolean;
}) {
  const theme = useTheme();
  const { anchor, at, open, close } = useAnchoredMenu();

  return (
    <>
      <Pressable
        ref={anchor}
        accessibilityRole="button"
        accessibilityLabel={label}
        aria-expanded={at !== null}
        onPress={open}
        style={({ pressed }) => [
          styles.button,
          header
            ? [
                styles.header,
                {
                  borderColor: theme.line,
                  backgroundColor: pressed ? theme.wash : theme.surface,
                },
              ]
            : { backgroundColor: pressed ? theme.line : theme.wash },
        ]}
      >
        <Icon size={header ? 20 : 18} color={theme.text} />
      </Pressable>
      <AnchoredMenu at={at} onClose={close} label={label} width={MENU_WIDTH}>
        {actions.map(({ label: name, icon: Icon, onPress, destructive, disabled }) => {
          const ink = disabled ? theme.meta : destructive ? theme.error : theme.text;
          return (
            <Pressable
              key={name}
              accessibilityRole="menuitem"
              accessibilityLabel={name}
              aria-disabled={disabled}
              disabled={disabled}
              onPress={() => {
                close();
                onPress();
              }}
              style={({ pressed }) => [styles.item, pressed && { backgroundColor: theme.wash }]}
            >
              <Icon size={18} color={ink} />
              <Text variant="body" style={{ color: ink }} numberOfLines={1}>
                {name}
              </Text>
            </Pressable>
          );
        })}
      </AnchoredMenu>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: tokens.touchTarget - tokens.space[2],
    height: tokens.touchTarget - tokens.space[2],
    borderRadius: tokens.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Matches the slim header buttons (Button with SlimButtons): 40 px, 1 px edge, 8 px corners.
  header: {
    width: 40,
    height: 40,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: tokens.touchTarget,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.sm,
  },
});
