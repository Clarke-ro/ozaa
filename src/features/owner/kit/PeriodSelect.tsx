import { useContext, type ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { SlimButtons } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { AnchoredMenu, useAnchoredMenu } from './AnchoredMenu';

const MENU_WIDTH = tokens.space[16] * 3;

/**
 * A dropdown for the period a report covers ("Last 30 days"), made to sit in the page header
 * on the right of the title. The open choice is ticked as well as bold.
 */
export function PeriodSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  /** What the choice is about, e.g. "Period", read out before the current value. */
  label: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (next: T) => void;
  /** A small icon before the value, e.g. a calendar (Sales, Clarke's picture). */
  icon?: ReactNode;
}) {
  const theme = useTheme();
  // Matches the slim header buttons beside it on a phone.
  const slim = useContext(SlimButtons);
  const { anchor, at, open, close } = useAnchoredMenu();
  const current = options.find((o) => o.id === value)?.label ?? '';

  return (
    <>
      <Pressable
        ref={anchor}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current}`}
        aria-expanded={at !== null}
        onPress={open}
        style={({ pressed }) => [
          styles.button,
          slim && styles.slim,
          { borderColor: theme.line, backgroundColor: pressed ? theme.wash : theme.surface },
        ]}
      >
        {icon}
        <Text numberOfLines={1} style={styles.label}>
          {current}
        </Text>
        <ChevronDown size={18} color={theme.text} />
      </Pressable>
      <AnchoredMenu at={at} onClose={close} label={label} width={MENU_WIDTH}>
        {options.map((option) => {
          const on = option.id === value;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="menuitem"
              accessibilityLabel={option.label}
              aria-selected={on}
              onPress={() => {
                close();
                if (!on) onChange(option.id);
              }}
              style={({ pressed }) => [styles.item, pressed && { backgroundColor: theme.wash }]}
            >
              <Text variant={on ? 'body-strong' : 'body'} style={styles.flex} numberOfLines={1}>
                {option.label}
              </Text>
              {on ? <Check size={18} color={theme.ink} /> : null}
            </Pressable>
          );
        })}
      </AnchoredMenu>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    // Canvas: a 48 px pill with a light grey edge, like the secondary buttons.
    minHeight: tokens.owner.controls.height,
    paddingHorizontal: tokens.space[4],
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  slim: { minHeight: 40, paddingHorizontal: tokens.space[3], gap: tokens.space[1] },
  label: { fontSize: 15, lineHeight: 20 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    minHeight: tokens.touchTarget,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.sm,
  },
  flex: { flex: 1 },
});
